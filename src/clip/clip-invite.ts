import { normalizeInviteCode } from '@/friends/friends-remote';

import { type AppGroup } from './app-group';

/**
 * A friend's invite the App Clip left for the app (`docs/features/app-clip.md`).
 * Someone without the app taps an invite link; the clip shows the invite and
 * keeps the code in the App Group (`targets/clip/InviteCode.swift`, `Handover`).
 * Once the app is installed and opened, it takes the code from there, once.
 */

/** The key the clip writes under. Must match `Handover.key` in the Swift. */
export const CLIP_INVITE_KEY = 'clipInvite';
/** Longer than any code the server makes; anything past it isn't one. */
const LONGEST_CODE = 20;

/**
 * The code the clip left, as the server stores codes, or null when there is
 * none. Taken means gone: it is removed whatever it held, so a code is offered
 * once and a broken one never comes back.
 */
export function takeClipInvite(group: AppGroup): string | null {
  let kept: string | null;
  try {
    kept = group.get(CLIP_INVITE_KEY);
  } catch {
    return null;
  }
  if (kept === null) return null;
  try {
    group.remove(CLIP_INVITE_KEY);
  } catch {
    // Offered anyway; at worst it is offered again next time.
  }
  const code = normalizeInviteCode(kept);
  return code !== '' && code.length <= LONGEST_CODE ? code : null;
}
