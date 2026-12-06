import { SHARE_SITE } from '@/links';

import { normalizeInviteCode } from './friends-remote';
import { offerInvite } from './invited';

/**
 * Invite links: an address that carries my invite code, so a friend who taps
 * it has nothing to type (`docs/features/links.md`). With the app installed
 * the phone opens the app; without it, the page there shows the code and
 * where to get the app.
 *
 * The code rides after the `#`, the one part of an address a browser never
 * sends to the server, so it stays out of the web host's logs.
 */

/** The app's own scheme (`app.json`), for links that never touch the web. */
const SCHEME = 'resolutionbingo';
/** Longer than any code the server makes; anything past it isn't one. */
const LONGEST_CODE = 20;

/** The address to send a friend. */
export function inviteLink(code: string): string {
  return `${SHARE_SITE}/invite#${normalizeInviteCode(code)}`;
}

type Parts = { path: string; hash: string };

/** An address of ours taken apart, or null when it is someone else's or not an address. */
function ours(address: string): Parts | null {
  const hosted = /^https?:\/\/bingo\.funkfinger\.com(?::\d+)?(\/[^?#]*)?(?:\?[^#]*)?(?:#(.*))?$/i;
  const schemed = new RegExp(`^${SCHEME}:\\/\\/\\/?([^?#]*)(?:\\?[^#]*)?(?:#(.*))?$`, 'i');
  // A path inside the app, as the router names it once the rest is gone.
  const inside = /^(\/[^?#]*)(?:\?[^#]*)?(?:#(.*))?$/.exec(address);
  if (inside) return { path: inside[1], hash: inside[2] ?? '' };
  const web = hosted.exec(address);
  if (web) return { path: web[1] ?? '/', hash: web[2] ?? '' };
  const own = schemed.exec(address);
  if (own) return { path: `/${own[1]}`, hash: own[2] ?? '' };
  return null;
}

const INVITE = /^\/invite(?:\/([^/]*))?\/?$/i;

/** Whether an address is an invite link of ours, with a code or without. */
export function isInviteLink(address: string): boolean {
  const parts = ours(address.trim());
  return parts !== null && INVITE.test(parts.path);
}

/**
 * Where an address with no screen of its own leads (the router's "not
 * found", and `systemPath`): an invite link to Friends, its code kept for
 * the screen when it has one; anything else to the board. Nobody is left on
 * a "page not found".
 */
export function placeFor(address: string): '/' | '/friends' {
  const code = inviteCodeFrom(address);
  if (code !== null) offerInvite(code);
  return isInviteLink(address) ? '/friends' : '/';
}

/**
 * The invite code an address carries, as the server stores codes, or null
 * when it isn't an invite link of ours. The code is after the `#`
 * (`/invite#AB12CD34EF`); a code in the path (`/invite/AB12CD34EF`) is read
 * too, in case a link was written by hand.
 */
export function inviteCodeFrom(address: string): string | null {
  const parts = ours(address.trim());
  if (parts === null) return null;
  const match = INVITE.exec(parts.path);
  if (!match) return null;
  const code = normalizeInviteCode(parts.hash !== '' ? parts.hash : (match[1] ?? ''));
  return code !== '' && code.length <= LONGEST_CODE ? code : null;
}

/**
 * Where an address the phone handed the app should lead (Expo Router's
 * `redirectSystemPath`). An invite link keeps its code for the Friends screen
 * and goes there. Any other address on the share site has no screen in the
 * app, so it goes to the board, not to "page not found". Everything else
 * (a notification, the development tools) is left as it came.
 */
export function systemPath(path: string): string {
  try {
    // With its code or without: a link that lost its code still means Friends.
    if (isInviteLink(path)) return placeFor(path);
    return /^https?:\/\/bingo\.funkfinger\.com(?:[:/?#]|$)/i.test(path.trim()) ? '/' : path;
  } catch {
    // Never crash here: the app is still starting.
    return '/';
  }
}
