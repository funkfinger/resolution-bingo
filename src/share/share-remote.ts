import type { SupabaseClient } from '@supabase/supabase-js';

import { SHARE_SITE } from '@/links';

/**
 * Whether my card has a share link, and whether the link shows my photos.
 * `no-board` is a card that has not reached the server yet: there is nothing
 * there to share.
 */
export type ShareState =
  | { status: 'no-board' }
  | { status: 'off'; boardId: string }
  | { status: 'on'; boardId: string; shareId: string; photos: boolean };

/** The address that shows a shared card to anyone who has it. */
export function shareLink(shareId: string): string {
  return `${SHARE_SITE}/${shareId}`;
}

/** What goes into the share sheet with the link. */
export function shareMessage(shareId: string): string {
  return `Here's my bingo card: ${shareLink(shareId)}`;
}

/**
 * Finds my card for the year on the server and whether it is shared. Throws
 * when the server can't be reached.
 */
export async function loadShare(
  client: SupabaseClient,
  userId: string,
  year: number,
): Promise<ShareState> {
  // Friends' boards are visible too, so ask for our own explicitly.
  const found = await client
    .from('boards')
    .select('id')
    .eq('owner_id', userId)
    .eq('year', year)
    .maybeSingle();
  if (found.error) throw found.error;
  if (!found.data) return { status: 'no-board' };
  const boardId = (found.data as { id: string }).id;

  const { data, error } = await client.rpc('my_board_link', { board: boardId });
  if (error) throw error;
  const link = data as { share_id?: unknown; photos?: unknown } | null;
  return typeof link?.share_id === 'string' && link.share_id !== ''
    ? { status: 'on', boardId, shareId: link.share_id, photos: link.photos === true }
    : { status: 'off', boardId };
}

/**
 * Makes a link for my card and returns its id. A card that already has one
 * gets a new one, and the old link stops working.
 */
export async function makeShare(client: SupabaseClient, boardId: string): Promise<string> {
  const { data, error } = await client.rpc('share_my_board', { board: boardId });
  if (error) throw error;
  if (typeof data !== 'string' || data === '') throw new Error('The server made no link');
  return data;
}

/** Stops sharing my card. The link stops working at once. */
export async function stopShare(client: SupabaseClient, boardId: string): Promise<void> {
  const { error } = await client.rpc('stop_sharing_my_board', { board: boardId });
  if (error) throw error;
}

/**
 * Turns photos on or off for my card's link, and returns what the server now
 * has. Throws when the card isn't shared: there is no link to set it on.
 */
export async function setSharePhotos(
  client: SupabaseClient,
  boardId: string,
  shown: boolean,
): Promise<boolean> {
  const { data, error } = await client.rpc('set_my_share_photos', { board: boardId, shown });
  if (error) throw error;
  if (typeof data !== 'boolean') throw new Error('The card is not shared');
  return data;
}
