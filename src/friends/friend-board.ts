import type { SupabaseClient } from '@supabase/supabase-js';

import { createBoard, type Board } from '@/board/board';
import { squareFromRow, type SquareRow } from '@/board/board-remote';

/** A friend's board and its id on the server, which cheers are kept under. */
export type FriendBoardData = { id: string; board: Board };

/**
 * A friend's board for the year, to look at. null when they have none yet.
 * The database only hands over boards and squares of friends, so asking for
 * anyone else's comes back as none. Throws when the server can't be reached.
 */
export async function loadFriendBoard(
  client: SupabaseClient,
  friendId: string,
  year: number,
): Promise<FriendBoardData | null> {
  const found = await client
    .from('boards')
    .select('id, title, sealed')
    .eq('owner_id', friendId)
    .eq('year', year)
    .maybeSingle();
  if (found.error) throw found.error;
  if (!found.data) return null;

  const rows = await client
    .from('squares')
    .select('position, title, completed_at, is_free, photo_caption')
    .eq('board_id', (found.data as { id: string }).id);
  if (rows.error) throw rows.error;

  // Squares nobody has touched have no row; they stay empty.
  const board = createBoard();
  for (const row of rows.data as SquareRow[]) {
    if (row.position >= 0 && row.position < board.squares.length) {
      board.squares[row.position] = squareFromRow(row);
    }
  }
  const {
    id,
    title: stored,
    sealed,
  } = found.data as { id: string; title: string | null; sealed?: boolean };
  const title = (stored ?? '').trim();
  return {
    id,
    board: {
      ...board,
      ...(title === '' ? {} : { title }),
      ...(sealed === true ? { sealed: true as const } : {}),
    },
  };
}
