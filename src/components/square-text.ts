import type { Size } from '@/components/card-layout';

/**
 * How a goal is set inside a square. The square's size is known before the
 * goal is drawn, so the type size is worked out from it: the largest at which
 * no word is broken and every line fits (docs/design/design-spec.md). Only a
 * goal that fits at no size is cut off with an ellipsis.
 */
export type SquareTextFit = { fontSize: number; lineHeight: number; lines: number };

/** The space between a square's edge and its goal, on every side. */
export const SQUARE_PADDING = 4;

/** Tried largest first. */
const SIZES = [18, 17, 16, 15, 14, 13, 12] as const;
/** Smaller than a goal is normally set: only to keep a long word in one piece. */
const LONG_WORD_SIZES = [11, 10, 9] as const;
const SMALLEST = SIZES[SIZES.length - 1];

const LINE_HEIGHT = 1.05;

/**
 * Text can't be measured before it is drawn, so widths are estimated from the
 * letters: Barlow Condensed Bold's advance widths, in ems, rounded up into a
 * few groups. Bold because a goal on a completed line is bold, and it must
 * not re-wrap when the line completes.
 */
const WIDTHS: readonly (readonly [string, number])[] = [
  [" iIjl'.,|`", 0.22],
  ['ft!:;()', 0.31],
  ['r-[]"', 0.35],
  ['syz/*', 0.42],
  ['ABCDEFGHJKLOPQRSTUVXYZ4~', 0.49],
  ['MN', 0.55],
  ['w&#', 0.62],
  ['mW', 0.69],
  ['%@', 0.77],
];
/** Every other letter and digit in the font. */
const OTHER_WIDTH = 0.45;
/** Emoji and other wide characters outside the font. */
const WIDE_WIDTH = 1.1;
/** Room for a renderer that sets the type a little wider than the font file says. */
const SLACK = 1.03;

const widthOf = new Map<string, number>(
  WIDTHS.flatMap(([letters, width]) => [...letters].map((letter) => [letter, width] as const)),
);

/** About how wide a piece of text is, in ems. */
export function textWidth(text: string): number {
  let width = 0;
  for (const letter of text) {
    const wide = (letter.codePointAt(0) ?? 0) > 0x2000;
    width += widthOf.get(letter) ?? (wide ? WIDE_WIDTH : OTHER_WIDTH);
  }
  return width * SLACK;
}

const SPACE = textWidth(' ');

/**
 * How many lines the words take when no line is wider than `across` ems, or
 * null if one word alone is wider than that and would be broken.
 */
function linesNeeded(words: readonly number[], across: number): number | null {
  let lines = 0;
  let used = Infinity; // so the first word starts the first line
  for (const word of words) {
    if (word > across) return null;
    if (used + SPACE + word > across) {
      lines += 1;
      used = word;
    } else {
      used += SPACE + word;
    }
  }
  return lines;
}

const lineHeightAt = (fontSize: number) => Math.round(fontSize * LINE_HEIGHT * 10) / 10;

export function squareTextFit(title: string, square: Size): SquareTextFit {
  const across = square.width - 2 * SQUARE_PADDING;
  // Inside the blot's height with a little to spare, so daubing a goal
  // doesn't leave its first and last lines hanging over the blot's edge.
  const down = Math.min(square.height - 2 * SQUARE_PADDING, blotHeight(square) * BLOT_TEXT);
  const words = title
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '')
    .map(textWidth);

  const at = (fontSize: number) => {
    const lineHeight = lineHeightAt(fontSize);
    return {
      fontSize,
      lineHeight,
      // As many as the square holds: if the estimate is a line short, the
      // extra line still shows.
      lines: Math.max(1, Math.floor(down / lineHeight)),
      needed: linesNeeded(words, across / fontSize),
    };
  };
  const usual = SIZES.map(at);
  const smallest = usual[usual.length - 1];
  // Below the usual sizes only when a word is too wide at all of them.
  const candidates = smallest.needed === null ? [...usual, ...LONG_WORD_SIZES.map(at)] : usual;

  const { fontSize, lineHeight, lines } =
    // Everything fits.
    candidates.find((size) => size.needed !== null && size.needed <= size.lines) ??
    // Too many lines at every size: the smallest that keeps words whole, cut off.
    candidates.find((size) => size.fontSize <= SMALLEST && size.needed !== null) ??
    // A word too wide even at the smallest size is broken whatever is done.
    smallest;
  return { fontSize, lineHeight, lines };
}

/** The dauber blot is turned a little differently on each square, in degrees. */
const BLOT_TURNS = [-8, 5, 12, -4] as const;

/** The dauber blot's not-quite-round corners, shared by everything that draws one. */
export const BLOT_CORNERS = {
  borderTopLeftRadius: '46%',
  borderTopRightRadius: '42%',
  borderBottomRightRadius: '47%',
  borderBottomLeftRadius: '41%',
} as const;

export function blotRotation(index: number): number {
  return BLOT_TURNS[index % BLOT_TURNS.length];
}

/** The blot stays close to round: at most this many times as tall as wide. */
const BLOT_TALLEST = 1.25;
/** How much of the blot's height a goal's lines may take. */
const BLOT_TEXT = 0.9;
/** The gap between the blot and the square's edge. */
export const BLOT_INSET = 2;

function blotHeight(square: Size): number {
  return Math.min(
    square.height - 2 * BLOT_INSET,
    (square.width - 2 * BLOT_INSET) * BLOT_TALLEST,
  );
}

/** How far the blot sits from the top and bottom of its square. */
export function blotInsetY(square: Size): number {
  return (square.height - blotHeight(square)) / 2;
}
