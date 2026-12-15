import type { SupabaseClient } from '@supabase/supabase-js';

import { supabase } from '@/account/supabase';
import { announce } from '@/notifications/notifications';

import { boardYear, isFree, type Square } from './board';
import type { Move, RemoteSquares } from './board-sync';

/** One person's board on the server, as loaded when it was opened. */
export type RemoteBoard = {
  squares: RemoteSquares;
  /** Empty until the owner names the board. */
  title: string;
  /** Whether the owner has sealed the card (`docs/features/seal-the-card.md`). */
  sealed: boolean;
  saveSquare: (position: number, square: Square) => Promise<void>;
  saveTitle: (title: string) => Promise<void>;
  /** Seals the card, or unseals it. */
  saveSealed: (sealed: boolean) => Promise<void>;
  /**
   * Swaps two squares on the server, with the cheers on them. Fine to send twice: the server
   * does nothing if it already holds what the move says.
   */
  swapSquares: (move: Move) => Promise<void>;
  /** Tells friends about a goal just done. The server decides whether it is news. Never throws. */
  announceGoal: (position: number, photo?: boolean) => Promise<void>;
  /** Tells friends about a finished line. The server decides whether there is news. Never throws. */
  announceBingo: () => Promise<void>;
};

export type SquareRow = {
  position: number;
  title: string;
  completed_at: string | null;
  is_free: boolean;
  /** Made free by sealing (`docs/features/seal-the-card.md`). Left out where it is not asked for. */
  free_by_seal?: boolean;
  /** Empty when there is none. Left out by a server from before captions. */
  photo_caption?: string;
};

/** A square as the app holds it, from its row on the server. */
export function squareFromRow(row: SquareRow): Square {
  if (row.is_free) {
    return {
      title: '',
      completedAt: null,
      free: true,
      ...(row.free_by_seal ? { bySeal: true } : {}),
    };
  }
  return {
    title: row.title,
    completedAt: row.completed_at === null ? null : new Date(row.completed_at).toISOString(),
    ...(row.photo_caption ? { caption: row.photo_caption } : {}),
  };
}

/** Finds the user's board for the year, creating it on first use, and loads its squares. */
export async function openRemoteBoard(
  client: SupabaseClient,
  userId: string,
  year: number,
): Promise<RemoteBoard> {
  // Friends' boards are visible too, so ask for our own explicitly.
  const found = await client
    .from('boards')
    .select('id, title, sealed')
    .eq('owner_id', userId)
    .eq('year', year)
    .maybeSingle();
  if (found.error) throw found.error;

  let boardId: string;
  let title: string;
  let sealed: boolean;
  if (found.data) {
    boardId = found.data.id;
    title = found.data.title ?? '';
    sealed = found.data.sealed === true;
  } else {
    const created = await client.from('boards').insert({ year }).select('id, title').single();
    if (created.error) throw created.error;
    boardId = created.data.id;
    title = created.data.title ?? '';
    sealed = false;
  }

  const rows = await client
    .from('squares')
    .select('position, title, completed_at, is_free, free_by_seal, photo_caption')
    .eq('board_id', boardId);
  if (rows.error) throw rows.error;

  const squares = new Map<number, Square>();
  for (const row of rows.data as SquareRow[]) {
    squares.set(row.position, squareFromRow(row));
  }

  return {
    squares,
    title,
    sealed,
    async saveTitle(next) {
      const updated = await client.from('boards').update({ title: next }).eq('id', boardId);
      if (updated.error) throw updated.error;
    },
    async saveSealed(next) {
      const updated = await client.from('boards').update({ sealed: next }).eq('id', boardId);
      if (updated.error) throw updated.error;
    },
    // Update first, insert if there was nothing to update. An upsert would also
    // try to write board_id and position, which the database does not allow.
    async saveSquare(position, square) {
      const values = {
        title: square.title,
        completed_at: square.completedAt,
        is_free: isFree(square),
        free_by_seal: isFree(square) && square.bySeal === true,
        photo_caption: square.caption ?? '',
      };
      const updated = await client
        .from('squares')
        .update(values)
        .eq('board_id', boardId)
        .eq('position', position)
        .select('position');
      if (updated.error) throw updated.error;
      if (updated.data.length > 0) return;

      const inserted = await client
        .from('squares')
        .insert({ board_id: boardId, position, ...values });
      if (inserted.error) throw inserted.error;
    },
    async swapSquares({ a, b, atA, atB }) {
      const swapped = await client.rpc('swap_squares', {
        board: boardId,
        a,
        b,
        a_title: atA.title,
        a_completed_at: atA.completedAt,
        a_free: isFree(atA),
        b_title: atB.title,
        b_completed_at: atB.completedAt,
        b_free: isFree(atB),
      });
      if (swapped.error) throw swapped.error;
    },
    announceGoal: (position, photo = false) =>
      announce(client, { kind: 'goal', board: boardId, square: position, photo }),
    announceBingo: () => announce(client, { kind: 'bingo', board: boardId }),
  };
}

/** Opens the signed-in user's board for the current board year. */
export async function openMyBoard(userId: string): Promise<RemoteBoard> {
  if (supabase === null) throw new Error('No backend is configured');
  return openRemoteBoard(supabase, userId, boardYear());
}
