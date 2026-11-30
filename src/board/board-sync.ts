import { createBoard, type Board, type Square } from './board';

/** What this device knows about the server copy of the board. */
export type SyncState = {
  /** Whose server board the local one was last merged with; null if never. */
  userId: string | null;
  /** Squares changed here that the server has not confirmed yet. */
  pending: number[];
};

export const INITIAL_SYNC_STATE: SyncState = { userId: null, pending: [] };

/** Server squares by position. Positions the server has no row for are empty. */
export type RemoteSquares = ReadonlyMap<number, Square>;

const EMPTY_SQUARE: Square = { title: '', completedAt: null };

/**
 * Decides what the board looks like after meeting the server, and which
 * squares still have to be sent up.
 *
 * - Same account as last time: the server wins, except for unsent changes.
 * - First sign-in on this device: goals written before signing in are kept
 *   wherever the account has no goal yet, so nobody's board is lost.
 * - A different account: the board on the device belongs to someone else, so
 *   it is replaced by this account's board.
 */
export function planSync(
  local: Board,
  state: SyncState,
  userId: string,
  remote: RemoteSquares,
): { board: Board; state: SyncState } {
  let base = local;
  let pending: number[];
  if (state.userId === userId) {
    pending = state.pending;
  } else if (state.userId === null) {
    pending = local.squares.flatMap((square, position) =>
      square.title !== '' && (remote.get(position)?.title ?? '') === '' ? [position] : [],
    );
  } else {
    base = createBoard();
    pending = [];
  }

  const unsent = new Set(pending);
  return {
    board: {
      squares: base.squares.map((square, position) =>
        unsent.has(position) ? square : (remote.get(position) ?? EMPTY_SQUARE),
      ),
    },
    state: { userId, pending },
  };
}
