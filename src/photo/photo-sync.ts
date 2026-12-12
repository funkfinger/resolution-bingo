import AsyncStorage from '@react-native-async-storage/async-storage';

import { SQUARE_COUNT } from '@/board/board';

import { NO_PHOTOS, withPhoto, withoutPhoto, type Photo, type Photos } from './photo';
import type { KeptPhoto, KeptPhotos } from './photo-store';

/**
 * Keeping the phone's photos and the account's in step: what still has to go
 * up or come off, and what to draw. Rules only; the hook does the sending.
 *
 * The phone's copy is the working copy, like the board's. A photo taken here
 * is shown from the phone at once and sent when it can be. A photo that is
 * only in the account (taken on another device) is shown from there.
 */

export const PHOTO_SYNC_STORAGE_KEY = 'photo-sync.v1';

/** What this phone knows about the photos in the account. */
export type PhotoSync = {
  /** Whose account the phone's photos were last settled with; null if never. */
  userId: string | null;
  /** Squares whose photo on this phone has not reached the account yet. */
  unsent: number[];
  /** Squares whose photo was taken off here and may still be in the account. */
  removed: number[];
};

export const INITIAL_PHOTO_SYNC: PhotoSync = { userId: null, unsent: [], removed: [] };

const without = (list: number[], index: number) =>
  list.includes(index) ? list.filter((other) => other !== index) : list;
const withIndex = (list: number[], index: number) =>
  list.includes(index) ? list : [...list, index];

/** A photo was added or replaced on this phone. */
export function noteAdded(state: PhotoSync, index: number): PhotoSync {
  return {
    ...state,
    unsent: withIndex(state.unsent, index),
    removed: without(state.removed, index),
  };
}

/** A photo was taken off on this phone. */
export function noteRemoved(state: PhotoSync, index: number): PhotoSync {
  return {
    ...state,
    unsent: without(state.unsent, index),
    removed: withIndex(state.removed, index),
  };
}

/** The account has the square's photo. */
export function noteSent(state: PhotoSync, index: number): PhotoSync {
  return { ...state, unsent: without(state.unsent, index) };
}

/** The account no longer has the square's photo. */
export function noteGone(state: PhotoSync, index: number): PhotoSync {
  return { ...state, removed: without(state.removed, index) };
}

/**
 * Settles the phone's photos with whoever just signed in, the way the board
 * does (`planSync`):
 *
 * - Same account as last time: nothing changes; what was waiting still is.
 * - First sign-in on this phone: every photo taken before signing in goes to
 *   the account. Nothing is taken out of the account.
 * - A different account: the photos on the phone belong to someone else, so
 *   the phone forgets them. Nothing of theirs is sent to this account.
 */
export function planPhotoSync(
  photos: Photos,
  state: PhotoSync,
  userId: string,
): { photos: Photos; state: PhotoSync } {
  if (state.userId === userId) return { photos, state };
  if (state.userId === null) {
    return { photos, state: { userId, unsent: Object.keys(photos).map(Number), removed: [] } };
  }
  return { photos: NO_PHOTOS, state: { userId, unsent: [], removed: [] } };
}

/**
 * After squares `a` and `b` swap places, each one's photo goes with it. Works on the phone's
 * photos: a photo only in the account must be copied to the phone first and handed in as
 * `brought`, by the place it was at. The account is told by the usual notes: a place that now
 * has a photo sends it, a place that had one and now has none takes it off. Sending is
 * replacing, so telling the account twice does no harm.
 */
export function swapPhotos(
  photos: Photos,
  kept: KeptPhotos,
  state: PhotoSync,
  a: number,
  b: number,
  brought: Photos = NO_PHOTOS,
): { photos: Photos; state: PhotoSync } {
  const hidden = (index: number) => state.removed.includes(index);
  const at = (index: number) => photos[index] ?? brought[index];
  const had = (index: number) => at(index) !== undefined || (!hidden(index) && index in kept);
  const fromA = at(a);
  const fromB = at(b);
  let next = withoutPhoto(withoutPhoto(photos, a), b);
  let notes = state;
  for (const [place, photo] of [
    [a, fromB],
    [b, fromA],
  ] as const) {
    if (photo !== undefined) {
      next = withPhoto(next, place, photo);
      notes = noteAdded(notes, place);
    } else if (had(place)) {
      notes = noteRemoved(notes, place);
    }
  }
  return { photos: next, state: notes };
}

/** A photo as drawn: from the phone, from the account, or the phone's with the account's to fall back on. */
export type ShownPhoto = Photo & {
  /** A name for the phone's picture cache, for a photo shown from the account. */
  cacheKey?: string;
  /** The account's copy, for when the phone has cleared its own away. */
  spare?: KeptPhoto;
};

export type ShownPhotos = Readonly<Record<number, ShownPhoto>>;

/**
 * What to draw on each square. The phone's photo first. The account's when
 * the phone has none, unless it was taken off here and that hasn't reached
 * the account yet. A size of 0 means the phone has not seen the picture.
 */
export function shownPhotos(photos: Photos, kept: KeptPhotos, state: PhotoSync): ShownPhotos {
  const shown: Record<number, ShownPhoto> = {};
  for (const [key, link] of Object.entries(kept)) {
    const index = Number(key);
    if (!state.removed.includes(index)) shown[index] = { ...link, width: 0, height: 0 };
  }
  for (const [key, photo] of Object.entries(photos)) {
    const index = Number(key);
    // An unsent photo is newer than what the account has: that is no spare for it.
    const spare = state.unsent.includes(index) ? undefined : kept[index];
    shown[index] = spare === undefined ? photo : { ...photo, spare };
  }
  return shown;
}

const places = (value: unknown): number[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (index): index is number =>
              Number.isInteger(index) && index >= 0 && index < SQUARE_COUNT,
          ),
        ),
      ]
    : [];

/** What the phone remembers. Anything unreadable counts as never settled. */
export async function loadPhotoSync(): Promise<PhotoSync> {
  try {
    const raw = await AsyncStorage.getItem(PHOTO_SYNC_STORAGE_KEY);
    if (raw === null) return INITIAL_PHOTO_SYNC;
    const saved = JSON.parse(raw) as Partial<Record<keyof PhotoSync, unknown>> | null;
    if (typeof saved !== 'object' || saved === null) return INITIAL_PHOTO_SYNC;
    return {
      userId: typeof saved.userId === 'string' && saved.userId !== '' ? saved.userId : null,
      unsent: places(saved.unsent),
      removed: places(saved.removed),
    };
  } catch {
    return INITIAL_PHOTO_SYNC;
  }
}

export async function savePhotoSync(state: PhotoSync): Promise<void> {
  await AsyncStorage.setItem(PHOTO_SYNC_STORAGE_KEY, JSON.stringify(state));
}
