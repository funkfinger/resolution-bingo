// @ts-check
/**
 * The page. An invite link ("/invite") gets the invite page and no request
 * is made at all. Otherwise: read the share id from the address, ask the server for the card,
 * draw it, then fetch any photos the owner chose to show and put each in its
 * square. Nothing is kept on the visitor's device and nothing is sent
 * anywhere else.
 */
import {
  cardFrom,
  cardHtml,
  escapeHtml,
  finishedLines,
  inviteCodeFrom,
  inviteHtml,
  isInvitePath,
  photoPositions,
  picturedSquareHtml,
  reportHref,
  shareIdFrom,
} from './card.js';
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';

const HOME = 'https://www.funkfinger.com/bingo/';
const MADE_WITH = `<a href="${HOME}">Made with Funkfinger Bingo</a>`;

/**
 * The one call. Resolves to the server's answer: a card, or null for an id
 * that matches nothing. Rejects when the server can't be reached.
 * @param {string} shareId
 * @returns {Promise<unknown>}
 */
async function askServer(shareId) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/shared_board`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ share_id: shareId }),
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}

/**
 * One photo, as an address the page can show it from: the picture is held in
 * memory, so the page never learns where the server keeps it. Resolves to
 * null when the server won't show one (the owner turned photos off, say) or
 * what arrived isn't a picture. Rejects when the server can't be reached.
 * @param {string} shareId
 * @param {number} position
 * @returns {Promise<string | null>}
 */
async function fetchPhoto(shareId, position) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/shared-photo`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ share_id: shareId, square: position }),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) return null;
  const picture = await response.blob();
  if (picture.type !== 'image/jpeg' || picture.size === 0) return null;
  return URL.createObjectURL(picture);
}

/**
 * Puts a photo in its square, once it has arrived and can be drawn. A photo
 * that doesn't arrive, for any reason, leaves the square as it was drawn:
 * a done goal with its blot. Nobody is told.
 * @param {string} shareId
 * @param {import('./card.js').Card} card
 * @param {number} position
 * @param {boolean} inLine
 */
async function showPhoto(shareId, card, position, inLine) {
  /** @type {string | null} */
  let src = null;
  try {
    src = await fetchPhoto(shareId, position);
    if (src === null) return;
    // Wait until the picture can be drawn, so the square changes in one go.
    const picture = new Image();
    picture.src = src;
    await picture.decode();

    const square = document.querySelectorAll('.grid > .square')[position];
    if (!square) throw new Error('The card is no longer on the page');
    square.outerHTML = picturedSquareHtml(card.squares[position], inLine, src);
  } catch {
    if (src !== null) URL.revokeObjectURL(src);
  }
}

/**
 * @param {string} title for the browser's tab
 * @param {string} body
 * @param {string} foot
 */
function show(title, body, foot) {
  document.title = title;
  const page = /** @type {HTMLElement} */ (document.getElementById('page'));
  page.innerHTML = `${body}\n<footer class="foot">${foot}</footer>`;
  page.removeAttribute('aria-busy');
}

function showMissing() {
  show(
    'Funkfinger Bingo',
    '<div class="note"><h1>This card isn&rsquo;t being shared</h1>' +
      '<p>The link may have been turned off or replaced. ' +
      'Whoever sent it can make you a new one.</p></div>',
    MADE_WITH,
  );
}

function showUnreachable() {
  show(
    'Funkfinger Bingo',
    '<div class="note"><h1>We couldn&rsquo;t fetch the card just now</h1>' +
      '<p>Give it another go in a moment.</p>' +
      // The same address again: the only way to retry without a script to press.
      `<p><a href="${escapeHtml(location.pathname)}">Try again</a></p></div>`,
    MADE_WITH,
  );
}

/**
 * An invite link, for someone without the app. The code is read from the
 * address and written on the page; it is sent nowhere, and this page asks
 * the server for nothing.
 */
function showInvite() {
  show(
    'You\u2019re invited \u2022 Funkfinger Bingo',
    inviteHtml(inviteCodeFrom(location.pathname, location.hash)),
    MADE_WITH,
  );
}

async function start() {
  if (isInvitePath(location.pathname)) {
    // A second link tapped on the same page changes only what is after the "#".
    addEventListener('hashchange', showInvite);
    return showInvite();
  }

  const shareId = shareIdFrom(location.pathname);
  if (shareId === null) return showMissing();

  let answer;
  try {
    answer = await askServer(shareId);
  } catch {
    return showUnreachable();
  }
  const card = cardFrom(answer);
  if (card === null) return showMissing();

  show(
    `${card.title} • Funkfinger Bingo`,
    `<div class="card">${cardHtml(card)}</div>`,
    `${MADE_WITH} <a class="report" href="${escapeHtml(reportHref(shareId))}">Report this card</a>`,
  );

  // The card is on the page. Photos, when the owner shows them, follow.
  const inLine = new Set(finishedLines(card).flat());
  for (const position of photoPositions(answer, card)) {
    void showPhoto(shareId, card, position, inLine.has(position));
  }
}

void start();
