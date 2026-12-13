import AsyncStorage from '@react-native-async-storage/async-storage';

import { SQUARE_COUNT } from '@/board/board';

/**
 * A photo on a goal that is done (`docs/features/square-details.md`): the
 * rules, the words and what this phone remembers. No camera and no files in
 * here; those are in `camera.ts`.
 *
 * This is the phone's side. Keeping a photo in the account is in
 * `photo-store.ts` and `photo-sync.ts`.
 */

export const PHOTOS_STORAGE_KEY = 'photos.v1';

/** A photo is made no longer than this on its longer side before it is kept. */
export const PHOTO_LONG_EDGE = 1600;

/** How hard the JPEG is squeezed, 0 to 1. */
export const PHOTO_QUALITY = 0.7;

/** A photo as kept: where its file is, and its size in pixels. */
export type Photo = { uri: string; width: number; height: number };

/** The photos on this card, by the square's place (0 to 24). One each. */
export type Photos = Readonly<Record<number, Photo>>;

export const NO_PHOTOS: Photos = {};

/**
 * What to resize a picture to so its longer side is `PHOTO_LONG_EDGE`. One
 * side is enough: the other follows. null when it is already small enough,
 * or when the phone did not say how big it is (it is then only re-encoded).
 */
export function shrinkTo(
  width: number,
  height: number,
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= PHOTO_LONG_EDGE) return null;
  return width >= height ? { width: PHOTO_LONG_EDGE } : { height: PHOTO_LONG_EDGE };
}

export function withPhoto(photos: Photos, index: number, photo: Photo): Photos {
  return { ...photos, [index]: photo };
}

export function withoutPhoto(photos: Photos, index: number): Photos {
  if (!(index in photos)) return photos;
  const rest = { ...photos };
  delete rest[index];
  return rest;
}

/** The words. A photo is a nice extra, never something owed. */
export const PHOTO_COPY = {
  take: 'Take photo',
  choose: 'Choose photo',
  remove: 'Remove photo',
  /** Over the two buttons in a done goal's drawer (Jay, 2026-12-13). */
  invite: 'Add photographic evidence?',
  label: 'A photo of this goal, done',
  /** The caption's field, on the strip under the photo. */
  captionHint: 'Add a caption',
  captionLabel: 'Caption',
  working: 'Getting your photo ready…',
  noCamera:
    'Funkfinger Bingo isn’t allowed to use the camera. You can turn that on in Settings, or choose a photo instead.',
  problem: 'That photo didn’t work. Another one might.',
  cantMove:
    'That goal’s photo couldn’t come along just now, so it stayed put. Try again in a moment.',
} as const;

const isPhoto = (value: unknown): value is Photo =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Photo).uri === 'string' &&
  (value as Photo).uri !== '' &&
  typeof (value as Photo).width === 'number' &&
  typeof (value as Photo).height === 'number';

/** What the phone remembers. Anything unreadable counts as no photo. */
export async function loadPhotos(): Promise<Photos> {
  try {
    const raw = await AsyncStorage.getItem(PHOTOS_STORAGE_KEY);
    if (raw === null) return NO_PHOTOS;
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== 'object' || saved === null) return NO_PHOTOS;
    const photos: Record<number, Photo> = {};
    for (const [key, value] of Object.entries(saved)) {
      const index = Number(key);
      if (Number.isInteger(index) && index >= 0 && index < SQUARE_COUNT && isPhoto(value)) {
        photos[index] = { uri: value.uri, width: value.width, height: value.height };
      }
    }
    return photos;
  } catch {
    return NO_PHOTOS;
  }
}

export async function savePhotos(photos: Photos): Promise<void> {
  await AsyncStorage.setItem(PHOTOS_STORAGE_KEY, JSON.stringify(photos));
}
