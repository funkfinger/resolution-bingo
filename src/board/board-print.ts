/**
 * The board as one printed page, in HTML. Pure: no React, no printing.
 *
 * This is the one place the card is drawn outside the shared components
 * (`SquareTile`, `BannerLetters`): a print dialog takes HTML, not React Native
 * views. It follows docs/design/design-spec.md by hand, so a change to the
 * card's look there has to be made here too. Colours come from the light
 * palette in `src/theme.ts`, whatever the phone is set to: paper is light. In black and white the
 * same card is drawn in ink on white (`docs/features/print-board.md`).
 */
import { APP_NAME } from '@/app-name';
import { LOGO_PATHS } from '@/components/funkfinger-logo-paths';
import { blotRotation } from '@/components/square-text';
import { lightPalette } from '@/theme';

import { BOARD_SIZE, findBingos, isCompleted, isFree, type Board, type Square } from './board';
import { qrSvg } from './print-qr';

export type PrintOptions = {
  /**
   * True prints the board as it stands: a blot on each done goal, mustard
   * behind a finished line. False prints a clean card, to daub by hand.
   */
  daubed: boolean;
  /** False prints the card in black on white, to save a home printer's ink. Colour if left out. */
  colour?: boolean;
  /**
   * True for the phone's print dialog on iOS. Its renderer does not keep a CSS page margin
   * as a margin: it lays the page out narrower by the margin and then enlarges the result to
   * the paper's width, so the card comes out about a sixth taller and runs onto a second page
   * (seen 2026-12-15). On iOS the page has no CSS margin and the card a little room at the top.
   */
  ios?: boolean;
  /**
   * A picture for each square that has a photo, by the square's place, as
   * something an <img> can show without asking anyone (a data: address).
   * Printed only on a daubed card, and only on goals that are done.
   */
  photos?: Readonly<Record<number, string>>;
};

/**
 * Sizes in points (1/72 inch). The card is 7 inches wide, which leaves a
 * margin on both US Letter (8.5in) and A4 (8.27in). Rules, padding and type
 * are the phone card's (348pt wide), scaled by about 1.45.
 */
const CARD = 504;
const OUTER_RULE = 6;
const RULE = 4;
const SQUARE = (CARD - OUTER_RULE * 2 - RULE * (BOARD_SIZE - 1)) / BOARD_SIZE;
const PADDING = 6;
const BLOT_INSET = 3;
/** The goal under a photo: small, so the picture keeps most of the square. */
const CAPTION = 10;

/**
 * Goal type by length. Unlike the phone's table (`squareTextFit`), nothing is
 * cut off: the smallest size fits the longest goal the editor allows. A goal
 * with a word too long for its size drops a size, so words aren't broken.
 */
const STEPS: readonly { upTo: number; longestWord: number; size: number }[] = [
  { upTo: 12, longestWord: 7, size: 24 },
  { upTo: 28, longestWord: 10, size: 18 },
  { upTo: 44, longestWord: 12, size: 15 },
  { upTo: Infinity, longestWord: Infinity, size: 13 },
];

/** The point size a goal is printed at. */
export function printTextSize(title: string): number {
  const text = title.trim();
  const longestWord = Math.max(...text.split(/\s+/).map((word) => word.length));
  // The last step takes everything, so there is always a match.
  const step =
    STEPS.find(
      (candidate) => text.length <= candidate.upTo && longestWord <= candidate.longestWord,
    ) ?? STEPS[STEPS.length - 1];
  return step.size;
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Makes text safe to put inside HTML, as content or as an attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

// The free square's star, from the design spec; the same paths as `NauticalStar`.
const STAR =
  '<svg class="star" viewBox="0 0 32 32" aria-hidden="true">' +
  '<path d="M16.0 1.5L19.29 11.47L29.79 11.52L21.33 17.73L24.52 27.73L16.0 21.6L7.48 27.73L10.67 17.73L2.21 11.52L12.71 11.47Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
  '<path d="M16 16L16.0 1.5L19.29 11.47ZM16 16L29.79 11.52L21.33 17.73ZM16 16L24.52 27.73L16.0 21.6ZM16 16L7.48 27.73L10.67 17.73ZM16 16L2.21 11.52L12.71 11.47Z" fill="currentColor"/>' +
  '</svg>';

function squareHtml(
  square: Square,
  index: number,
  inLine: boolean,
  daubed: boolean,
  photo: string | undefined,
): string {
  const line = inLine ? ' line' : '';
  if (isFree(square)) {
    return `<div class="square free${line}"><span class="free-label">FREE</span>${STAR}</div>`;
  }
  // An empty square is blank paper: room to write a goal in by hand.
  if (square.title === '') return '<div class="square"></div>';

  const goal = `<span class="goal" style="font-size:${printTextSize(square.title)}pt">${escapeHtml(square.title)}</span>`;
  if (!daubed || !isCompleted(square)) return `<div class="square${line}">${goal}</div>`;

  // A photo is the proof, so it takes the blot's place: the picture fills the
  // square and the goal sits on a band under it, in the blot's colour (or the
  // line's mustard), still in full.
  if (photo !== undefined) {
    return (
      `<div class="square done pictured${line}">` +
      `<img class="photo" src="${escapeHtml(photo)}" alt="">` +
      `<span class="caption">${escapeHtml(square.title)}</span>` +
      `</div>`
    );
  }

  // As on the phone, the goal is printed twice: in ink on the square, and in
  // the blot's text colour clipped to the blot, so it reads on both sides of
  // the blot's edge.
  const turn = blotRotation(index);
  return (
    `<div class="square done${line}">${goal}` +
    `<div class="blot" style="transform:rotate(${turn}deg)">` +
    `<div class="blot-text" style="transform:rotate(${-turn}deg)">${goal}</div>` +
    `</div></div>`
  );
}

/** The colours a card is printed in: the light palette, or black and white. */
function inks(colour: boolean) {
  const p = lightPalette;
  if (colour) {
    return {
      text: p.text,
      rule: p.squareBorder,
      paper: p.background,
      square: p.square,
      squareText: p.squareText,
      line: p.bingo,
      lineText: p.bingoText,
      done: p.done,
      doneText: p.doneText,
      quiet: p.textMuted,
    };
  }
  return {
    text: p.text,
    rule: p.text,
    paper: '#fff',
    square: '#fff',
    squareText: p.text,
    line: hatch(-45, '#e2e2e2'),
    lineText: p.text,
    done: hatch(45, '#cfcfcf'),
    doneText: p.text,
    quiet: '#6f6f6f',
  };
}

/** Light grey lines on white: a fill a home printer puts little ink into. */
function hatch(angle: number, grey: string): string {
  return `repeating-linear-gradient(${angle}deg, #fff 0, #fff 4pt, ${grey} 4pt, ${grey} 5.5pt)`;
}

function css(colour: boolean, ios: boolean): string {
  const p = inks(colour);
  const stripe = 3;
  const outline = 3;
  const shadow = 5;
  // The letters' outline is the letter repeated around itself, as in
  // `OutlinedText`, then once more down and right for the solid shadow.
  const letterShadow = [
    [-outline, -outline],
    [0, -outline],
    [outline, -outline],
    [-outline, 0],
    [outline, 0],
    [-outline, outline],
    [0, outline],
    [outline, outline],
    [shadow, shadow],
  ]
    .map(([x, y]) => `${x}pt ${y}pt 0 ${p.rule}`)
    .join(',');

  return `
@page { margin: ${ios ? '0' : '0.5in'}; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; background: #fff; }
body { font-family: 'Barlow Condensed', 'Avenir Next Condensed', 'Arial Narrow', sans-serif; color: ${p.text}; }
.card { width: ${CARD}pt; margin: 0 auto; padding-top: ${ios ? 22 : 4}pt; break-inside: avoid; page-break-inside: avoid; }
.banner { display: grid; grid-template-columns: repeat(${BOARD_SIZE}, 1fr); column-gap: ${RULE}pt; padding: 0 ${OUTER_RULE}pt; height: 90pt; overflow: hidden; background: repeating-linear-gradient(to bottom, ${p.rule} 0, ${p.rule} ${stripe}pt, ${p.paper} ${stripe}pt, ${p.paper} ${stripe * 2}pt); }
.banner span { font-family: 'Alfa Slab One', Rockwell, Georgia, serif; font-size: 64pt; line-height: 90pt; text-align: center; color: ${p.paper}; text-shadow: ${letterShadow}; }
.title { margin: 6pt 0 6pt; font-size: 34pt; line-height: 1.05; font-weight: 700; color: ${p.squareText}; overflow-wrap: anywhere; }
.grid { display: grid; grid-template-columns: repeat(${BOARD_SIZE}, ${SQUARE}pt); grid-auto-rows: ${SQUARE}pt; gap: ${RULE}pt; padding: ${OUTER_RULE}pt; background: ${p.rule}; }
.square { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: ${PADDING}pt; overflow: hidden; background: ${p.square}; color: ${p.squareText}; }
.goal { font-weight: 600; line-height: 1.05; text-align: center; overflow-wrap: anywhere; }
.line { background: ${p.line}; color: ${p.lineText}; }
.line .goal { font-weight: 700; }
.blot { position: absolute; top: ${BLOT_INSET}pt; right: ${BLOT_INSET}pt; bottom: ${BLOT_INSET}pt; left: ${BLOT_INSET}pt; border-radius: 46% 42% 47% 41%; overflow: hidden; background: ${p.done}; color: ${p.doneText}; }
.blot-text { position: absolute; top: ${-BLOT_INSET}pt; right: ${-BLOT_INSET}pt; bottom: ${-BLOT_INSET}pt; left: ${-BLOT_INSET}pt; display: flex; align-items: center; justify-content: center; padding: ${PADDING}pt; }
.pictured { padding: 0; justify-content: flex-end; }
.photo { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; }
.caption { position: relative; width: 100%; padding: 2pt 3pt 3pt; font-size: ${CAPTION}pt; font-weight: 700; line-height: 1.05; text-align: center; overflow-wrap: anywhere; background: ${p.done}; color: ${p.doneText}; }
.line .caption { background: ${p.line}; color: ${p.lineText}; }
.free-label { font-size: 16pt; font-weight: 700; font-style: italic; letter-spacing: 0.12em; }
.star { width: 46pt; height: 46pt; margin-top: 2pt; }
.foot { margin-top: 8pt; }
.marks { display: flex; align-items: center; gap: 8pt; }
.logo { height: 32pt; width: auto; }
.made { margin: 3pt 0 0; font-size: 9pt; font-weight: 600; letter-spacing: 0.08em; color: ${p.quiet}; }
.qr { width: 40pt; height: 40pt; }
${colour ? '' : blackAndWhite(p)}`;
}

/**
 * What black and white changes beyond the colours: the blot is outlined, its goal shows the
 * hatching through, and a photo is grey with its goal on a white band.
 */
function blackAndWhite(p: ReturnType<typeof inks>): string {
  return `
.blot { border: 2pt solid ${p.rule}; }
.photo { filter: grayscale(1); }
.caption, .line .caption { background: #fff; color: ${p.text}; border-top: 1.5pt solid ${p.rule}; }
`;
}

/** The Funkfinger logo, the maker's mark, as in `FunkfingerLogo` (the same paths and box). */
function logoSvg(color: string): string {
  const paths = LOGO_PATHS.map((d) => `<path d="${d}"/>`).join('');
  return `<svg class="logo" viewBox="70 70 660 700" fill="${color}" role="img" aria-label="Funkfinger">${paths}</svg>`;
}

/**
 * The title's size: 34pt, smaller for a long one so it stays on one or two lines and the card
 * on one page. A title can be 30 characters plus the year (`BOARD_TITLE_MAX`).
 */
export function titleSize(title: string): number {
  const length = [...title].length;
  return length <= TITLE_FULL ? 34 : Math.max(20, Math.floor((34 * TITLE_FULL) / length));
}
const TITLE_FULL = 20;

// The card's two faces. With no connection the page falls back to the
// condensed and slab faces the phone already has.
const FONTS =
  'https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Barlow+Condensed:ital,wght@0,600;0,700;1,700&display=block';

/**
 * One page of HTML showing the board as a printed card: the BINGO banner, the
 * title, and the ruled grid with every goal in full. A done goal with a photo
 * is printed as its photo, on a daubed card.
 */
export function boardPrintHtml(
  board: Board,
  title: string,
  { daubed, colour = true, photos = {}, ios = false }: PrintOptions,
): string {
  // A clean card shows nothing that was done, so it has no finished lines.
  const inLine = new Set(daubed ? findBingos(board).flat() : []);
  const squares = board.squares
    .map((square, index) => squareHtml(square, index, inLine.has(index), daubed, photos[index]))
    .join('\n');
  const letters = [...'BINGO'].map((letter) => `<span>${letter}</span>`).join('');
  const name = escapeHtml(title);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
<link rel="stylesheet" href="${escapeHtml(FONTS)}">
<style>${css(colour, ios)}</style>
</head>
<body>
<main class="card">
<div class="banner" role="img" aria-label="Bingo">${letters}</div>
<h1 class="title" style="font-size: ${titleSize(title)}pt">${name}</h1>
<div class="grid">
${squares}
</div>
<footer class="foot">
<div class="marks">
${logoSvg(colour ? lightPalette.squareBorder : lightPalette.text)}
${qrSvg(lightPalette.text)}
</div>
<p class="made">Generated with ${escapeHtml(APP_NAME)}</p>
</footer>
</main>
</body>
</html>`;
}
