// @ts-check
/**
 * Everything about the shared card that can be worked out without a browser:
 * the share id in the address, the server's answer turned into a card, its
 * finished lines, its count, which squares have a photo, and its HTML; and
 * the invite page: the code in an invite link and the page's HTML. No fetch,
 * no document.
 *
 * The card's look follows the app's (`src/board/board-print.ts` and
 * `docs/design/design-spec.md`). The card is drawn in
 * three places: the app, its printed page, and here. A change to its look has
 * to be made in each.
 */

export const BOARD_SIZE = 5;
export const SQUARE_COUNT = BOARD_SIZE * BOARD_SIZE;

/**
 * @typedef {{ title: string, done: boolean, free: boolean }} Square
 * @typedef {{ title: string, squares: Square[] }} Card
 */

/** A share id as the server makes them: 22 URL-safe characters. */
const SHARE_ID = /^[A-Za-z0-9_-]{22}$/;

/**
 * The share id in an address's path ("/abc…"), or null when there is none.
 * Anything that isn't shaped like an id is never sent to the server.
 * @param {string} pathname
 * @returns {string | null}
 */
export function shareIdFrom(pathname) {
  const parts = pathname.split('/').filter((part) => part !== '');
  if (parts.length !== 1) return null;
  return SHARE_ID.test(parts[0]) ? parts[0] : null;
}

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The server's answer as a card of 25 squares, or null when there is no card
 * (the id matched nothing) or the answer isn't one we understand. Squares the
 * answer leaves out are empty. What it says beyond what the page draws is
 * dropped here.
 * @param {unknown} answer what `shared_board` returned
 * @returns {Card | null}
 */
export function cardFrom(answer) {
  if (!isRecord(answer) || !Array.isArray(answer.squares)) return null;

  /** @type {Square[]} */
  const squares = Array.from({ length: SQUARE_COUNT }, () => ({
    title: '',
    done: false,
    free: false,
  }));
  for (const row of answer.squares) {
    if (!isRecord(row)) continue;
    const { position } = row;
    if (typeof position !== 'number' || !Number.isInteger(position)) continue;
    if (position < 0 || position >= SQUARE_COUNT) continue;
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    const free = row.is_free === true && title === '';
    // Only a goal can be done: an empty or free square has nothing to do.
    squares[position] = { title, free, done: row.done === true && title !== '' };
  }

  const named = typeof answer.title === 'string' ? answer.title.trim() : '';
  const year = typeof answer.year === 'number' ? ` ${answer.year}` : '';
  // The app calls an unnamed board "My Goals 2027"; here it isn't mine.
  return { title: named === '' ? `Goals${year}` : named, squares };
}

/** Every line that counts as a bingo: 5 rows, 5 columns, 2 diagonals. */
export const LINES = (() => {
  const range = Array.from({ length: BOARD_SIZE }, (_, i) => i);
  return [
    ...range.map((r) => range.map((c) => r * BOARD_SIZE + c)),
    ...range.map((c) => range.map((r) => r * BOARD_SIZE + c)),
    range.map((i) => i * BOARD_SIZE + i),
    range.map((i) => i * BOARD_SIZE + (BOARD_SIZE - 1 - i)),
  ];
})();

/**
 * The finished lines, each as its square indexes. A line is finished when
 * every square is done or free and at least one is done, as in the app.
 * @param {Card} card
 * @returns {number[][]}
 */
export function finishedLines(card) {
  return LINES.filter((line) => {
    const squares = line.map((index) => card.squares[index]);
    return squares.every((s) => s.done || s.free) && squares.some((s) => s.done);
  });
}

/**
 * "3 of 24 done", and the bingos when there are any. Free squares aren't goals.
 * @param {Card} card
 * @returns {string}
 */
export function progressLine(card) {
  const done = card.squares.filter((square) => square.done).length;
  const goals = card.squares.filter((square) => !square.free).length;
  const bingos = finishedLines(card).length;
  const parts = [`${done} of ${goals} done`];
  if (bingos > 0) parts.push(bingos === 1 ? '1 bingo' : `${bingos} bingos`);
  return parts.join(' • ');
}

/** @type {Record<string, string>} */
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Makes text safe to put inside HTML, as content or as an attribute. Every
 * word a person wrote goes through this before it reaches the page.
 * @param {string} text
 * @returns {string}
 */
export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

/**
 * Goal type by length, biggest first: 1 to 4. Nothing is cut off, so the
 * smallest fits the longest goal the app allows (60 characters). A goal with
 * a word too long for its size drops a size, so words aren't broken.
 */
const STEPS = [
  { upTo: 12, longestWord: 7 },
  { upTo: 28, longestWord: 10 },
  { upTo: 44, longestWord: 12 },
];

/**
 * @param {string} title
 * @returns {1 | 2 | 3 | 4}
 */
export function textStep(title) {
  const longestWord = Math.max(...title.split(/\s+/).map((word) => word.length));
  const found = STEPS.findIndex(
    (step) => title.length <= step.upTo && longestWord <= step.longestWord,
  );
  return /** @type {1 | 2 | 3 | 4} */ (found === -1 ? STEPS.length + 1 : found + 1);
}

/** How many ways the dauber blot is turned; the stylesheet has one class each. */
const BLOT_TURNS = 4;

// The free square's star, from the design spec; the same paths as the app's.
const STAR =
  '<svg class="star" viewBox="0 0 32 32" aria-hidden="true">' +
  '<path d="M16.0 1.5L19.29 11.47L29.79 11.52L21.33 17.73L24.52 27.73L16.0 21.6L7.48 27.73L10.67 17.73L2.21 11.52L12.71 11.47Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>' +
  '<path d="M16 16L16.0 1.5L19.29 11.47ZM16 16L29.79 11.52L21.33 17.73ZM16 16L24.52 27.73L16.0 21.6ZM16 16L7.48 27.73L10.67 17.73ZM16 16L2.21 11.52L12.71 11.47Z" fill="currentColor"/>' +
  '</svg>';

/**
 * One square. No inline styles: sizes and turns are classes, so the page can
 * forbid inline styles and scripts outright.
 * @param {Square} square
 * @param {number} index
 * @param {boolean} inLine
 * @returns {string}
 */
function squareHtml(square, index, inLine) {
  const line = inLine ? ' line' : '';
  if (square.free) {
    return `<li class="square free${line}"><span class="free-label">Free</span>${STAR}</li>`;
  }
  if (square.title === '') return '<li class="square empty"><span class="sr">Empty</span></li>';

  const text = escapeHtml(square.title);
  const size = `size-${textStep(square.title)}`;
  if (!square.done) return `<li class="square${line}"><span class="goal ${size}">${text}</span></li>`;

  // As in the app, the goal is written twice: in ink on the square, and in
  // the blot's text colour clipped to the blot, so it reads on both sides of
  // the blot's edge. A screen reader gets it once.
  return (
    `<li class="square done${line}"><span class="goal ${size}">${text}<span class="sr">, done</span></span>` +
    `<span class="blot turn-${index % BLOT_TURNS}" aria-hidden="true">` +
    `<span class="blot-text"><span class="goal ${size}">${text}</span></span>` +
    `</span></li>`
  );
}

/**
 * The squares that have a photo to show, lowest first. The server lists them
 * in `photos`, and only when the card's owner turned photos on for the link;
 * a server from before photos sends no list at all. Anything that isn't a
 * done goal on this card is dropped, so a photo is never asked for, or drawn,
 * anywhere else.
 * @param {unknown} answer what `shared_board` returned
 * @param {Card} card the same answer as a card
 * @returns {number[]}
 */
export function photoPositions(answer, card) {
  if (!isRecord(answer) || !Array.isArray(answer.photos)) return [];
  /** @type {Set<number>} */
  const positions = new Set();
  for (const position of answer.photos) {
    if (typeof position !== 'number' || !Number.isInteger(position)) continue;
    if (position < 0 || position >= SQUARE_COUNT) continue;
    if (card.squares[position].done) positions.add(position);
  }
  return [...positions].sort((a, b) => a - b);
}

/**
 * A done goal with its photo, as on the printed card: the picture fills the
 * square in the blot's place and the goal sits on a band along the bottom,
 * in full. It takes the place of the square `cardHtml` drew once the picture
 * has arrived. The picture is decoration to a screen reader, which hears the
 * goal as before.
 * @param {Square} square a done goal
 * @param {boolean} inLine
 * @param {string} src the picture's address: an object URL made on the page
 * @returns {string}
 */
export function picturedSquareHtml(square, inLine, src) {
  const line = inLine ? ' line' : '';
  return (
    `<li class="square done pictured${line}">` +
    `<img class="photo" src="${escapeHtml(src)}" alt="" />` +
    `<span class="caption">${escapeHtml(square.title)}<span class="sr">, done</span></span>` +
    `</li>`
  );
}

/**
 * The card: banner, title, count and the ruled grid, every goal in full.
 * @param {Card} card
 * @returns {string}
 */
export function cardHtml(card) {
  const inLine = new Set(finishedLines(card).flat());
  const letters = [...'BINGO'].map((letter) => `<span>${letter}</span>`).join('');
  const squares = card.squares
    .map((square, index) => squareHtml(square, index, inLine.has(index)))
    .join('\n');
  return (
    `<div class="banner" role="img" aria-label="Bingo">${letters}</div>\n` +
    `<h1 class="title">${escapeHtml(card.title)}</h1>\n` +
    `<p class="progress">${escapeHtml(progressLine(card))}</p>\n` +
    `<ol class="grid">\n${squares}\n</ol>`
  );
}

/** Where the app is on the App Store. */
export const APP_STORE = 'https://apps.apple.com/app/id6841231389';

/** The longest invite code the page will show. The app's are 10 today. */
const LONGEST_CODE = 20;

/**
 * Whether an address's path is the invite page: "/invite", or "/invite/"
 * and one more part (a code). A share id is 22 characters, so the two never
 * meet.
 * @param {string} pathname
 * @returns {boolean}
 */
export function isInvitePath(pathname) {
  const parts = pathname.split('/').filter((part) => part !== '');
  return parts[0] === 'invite' && parts.length <= 2;
}

/**
 * What someone typed or was sent, as a code: letters and digits only, in
 * capitals. Null when nothing is left or it is too long to be one.
 * @param {string} text
 * @returns {string | null}
 */
function codeFrom(text) {
  // A browser hands over a space as "%20": read it as the space it was.
  let plain = text;
  try {
    plain = decodeURIComponent(text);
  } catch {
    // Not an encoding we can read: take it as written.
  }
  const code = plain.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return code === '' || code.length > LONGEST_CODE ? null : code;
}

/**
 * The invite code in an invite link, or null when there is none. It is
 * looked for after the "#" first ("/invite#AB12CD34EF"), the part of an
 * address a browser never sends to a server, then in the path
 * ("/invite/AB12CD34EF").
 * @param {string} pathname
 * @param {string} hash the address from its "#" on, or ""
 * @returns {string | null}
 */
export function inviteCodeFrom(pathname, hash) {
  if (!isInvitePath(pathname)) return null;
  const parts = pathname.split('/').filter((part) => part !== '');
  return codeFrom(hash) ?? codeFrom(parts[1] ?? '');
}

/**
 * A code in groups of five, so it can be read out and typed: "AB12C D34EF".
 * @param {string} code
 * @returns {string[]}
 */
export function codeGroups(code) {
  return code.match(/.{1,5}/g) ?? [];
}

/**
 * The invite page, for someone who doesn't have the app (with the app, the
 * link opens it and this is never seen): what the link is, the code when
 * there is one, the steps, and the App Store. With no code the page is the
 * same without the code and the step that uses it.
 * @param {string | null} code as `inviteCodeFrom` gives it
 * @returns {string}
 */
export function inviteHtml(code) {
  const letters = [...'BINGO'].map((letter) => `<span>${letter}</span>`).join('');
  const store = escapeHtml(APP_STORE);
  const groups =
    code === null ? '' : codeGroups(code).map((group) => `<span>${escapeHtml(group)}</span>`).join(' ');
  return (
    `<div class="card"><div class="banner" role="img" aria-label="Bingo">${letters}</div></div>\n` +
    `<div class="invite">\n` +
    `<h1>You&rsquo;re invited to Funkfinger Bingo!</h1>\n` +
    `<p class="lede">A friend wants to swap bingo cards with you: 25 fun things you each want ` +
    `to do this year, daubed off as you go, with cheers along the way.</p>\n` +
    (code === null
      ? ''
      : `<p class="code-label">Your friend&rsquo;s invite code</p>\n<p class="code">${groups}</p>\n`) +
    `<ol class="steps">\n` +
    `<li>Get the app. It&rsquo;s free, for iPhone and iPad.</li>\n` +
    `<li>Tap <strong>Connect!</strong></li>\n` +
    `<li>Open <strong>Friends</strong>.</li>\n` +
    (code === null
      ? ''
      : `<li>Type in the code. Or just tap your friend&rsquo;s link again and it fills itself in!</li>\n`) +
    `</ol>\n` +
    `<p><a class="get" href="${store}">Get it on the App Store</a></p>\n` +
    `</div>`
  );
}

/**
 * The address that writes to us about a card. The id goes in the message so
 * we can find the card; the reader adds what is wrong.
 * @param {string} shareId
 * @returns {string}
 */
export function reportHref(shareId) {
  const subject = encodeURIComponent('Report a shared card');
  const body = encodeURIComponent(`Card: ${shareId}\n\nWhat is wrong with it:\n`);
  return `mailto:info@funkfinger.com?subject=${subject}&body=${body}`;
}
