import type { SupabaseClient } from '@supabase/supabase-js';

import { supabase } from '@/account/supabase';
import { SQUARE_COUNT, boardYear } from '@/board/board';

import type { Photo } from './photo';

/**
 * Photos kept in the account (`docs/features/square-details.md`). The only
 * file that knows where they live: a private bucket in Supabase Storage,
 * where the server lets me see my own and my friends', and lets only me add,
 * replace or remove mine (`supabase/migrations/20261206000000_photos.sql`).
 *
 * A photo's name says whose it is and where it goes:
 * `<my id>/<my board's id>/<square>.jpg`. One name per square.
 */

export const PHOTO_BUCKET = 'photos';

/** How long a link to a photo works, in seconds. A new one is made each time the card opens. */
export const LINK_SECONDS = 60 * 60;

/** A photo in the account: a link that shows it for a while, and a name for the phone's cache. */
export type KeptPhoto = { uri: string; cacheKey: string };

/** The photos in the account, by the square's place (0 to 24). */
export type KeptPhotos = Readonly<Record<number, KeptPhoto>>;

export const NONE_KEPT: KeptPhotos = {};

/** One card's photos in the account. Everything else takes one of these, so tests pass a fake. */
export type PhotoStore = {
  /** The squares that have a photo in the account. */
  kept: () => Promise<KeptPhotos>;
  /** Puts the square's photo in the account, in place of any that was there. */
  send: (index: number, photo: Photo) => Promise<void>;
  /** Takes the square's photo out of the account. Fine if there was none. */
  remove: (index: number) => Promise<void>;
};

/** Reads a file on the phone. */
export type ReadFile = (uri: string) => Promise<ArrayBuffer>;

const readFromPhone: ReadFile = async (uri) => (await fetch(uri)).arrayBuffer();

export const photoFolder = (userId: string, boardId: string) => `${userId}/${boardId}`;
export const photoPath = (userId: string, boardId: string, index: number) =>
  `${photoFolder(userId, boardId)}/${index}.jpg`;

/** Which square a file in a board's folder is for; null for anything else. */
export function squareOf(fileName: string): number | null {
  const match = /^(\d{1,2})\.jpg$/.exec(fileName);
  if (match === null) return null;
  const index = Number(match[1]);
  return index < SQUARE_COUNT && String(index) === match[1] ? index : null;
}

/** The photos of one board. */
export function photoStore(
  client: SupabaseClient,
  userId: string,
  boardId: string,
  read: ReadFile = readFromPhone,
): PhotoStore {
  const bucket = client.storage.from(PHOTO_BUCKET);
  const folder = photoFolder(userId, boardId);

  return {
    async kept() {
      const listed = await bucket.list(folder, { limit: 100 });
      if (listed.error) throw listed.error;
      const found: { index: number; path: string; changed: string }[] = [];
      for (const file of listed.data) {
        const index = squareOf(file.name);
        if (index !== null) {
          found.push({
            index,
            path: `${folder}/${file.name}`,
            changed: file.updated_at ?? file.created_at ?? '',
          });
        }
      }
      if (found.length === 0) return NONE_KEPT;

      const links = await bucket.createSignedUrls(
        found.map((file) => file.path),
        LINK_SECONDS,
      );
      if (links.error) throw links.error;
      const kept: Record<number, KeptPhoto> = {};
      for (const file of found) {
        const link = links.data.find((made) => made.path === file.path);
        // A replaced photo has a new date, so the phone doesn't show the old one from its cache.
        if (link?.signedUrl) {
          kept[file.index] = { uri: link.signedUrl, cacheKey: `${file.path}@${file.changed}` };
        }
      }
      return kept;
    },

    async send(index, photo) {
      const sent = await bucket.upload(photoPath(userId, boardId, index), await read(photo.uri), {
        contentType: 'image/jpeg',
        upsert: true,
      });
      if (sent.error) throw sent.error;
    },

    async remove(index) {
      const removed = await bucket.remove([photoPath(userId, boardId, index)]);
      if (removed.error) throw removed.error;
    },
  };
}

/**
 * The photos of the person's board for the year, or null if the account has
 * no board yet (the board makes it the first time it meets the server).
 */
export async function openPhotoStore(
  client: SupabaseClient,
  userId: string,
  year: number,
  read?: ReadFile,
): Promise<PhotoStore | null> {
  // Friends' boards are visible too, so ask for our own explicitly.
  const found = await client
    .from('boards')
    .select('id')
    .eq('owner_id', userId)
    .eq('year', year)
    .maybeSingle();
  if (found.error) throw found.error;
  if (!found.data) return null;
  return photoStore(client, userId, (found.data as { id: string }).id, read);
}

/** The signed-in person's photos for the current board year. */
export async function openMyPhotoStore(userId: string): Promise<PhotoStore | null> {
  if (supabase === null) throw new Error('No backend is configured');
  return openPhotoStore(supabase, userId, boardYear());
}

/**
 * Takes every photo the person has out of the account, on every board. Used
 * before the account is deleted: deleting it removes rows, not files. Throws
 * if any could not be listed or removed.
 */
export async function removeAllPhotos(client: SupabaseClient, userId: string): Promise<void> {
  const bucket = client.storage.from(PHOTO_BUCKET);
  const folders = await bucket.list(userId, { limit: 1000 });
  if (folders.error) throw folders.error;
  for (const folder of folders.data) {
    const files = await bucket.list(`${userId}/${folder.name}`, { limit: 1000 });
    if (files.error) throw files.error;
    if (files.data.length === 0) continue;
    const removed = await bucket.remove(
      files.data.map((file) => `${userId}/${folder.name}/${file.name}`),
    );
    if (removed.error) throw removed.error;
  }
}
