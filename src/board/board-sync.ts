import { createBoard, isFree, type Board, type Square } from './board';

/** What this device knows about the server copy of the board. */
export type SyncState = {
  /** Whose server board the local one was last merged with; null if never. */
  userId: string | null;
  /** Squares changed here that the server has not confirmed yet. */
  pending: number[];
  /** The board's title was changed here and the server has not confirmed it. Left out otherwise. */
  titlePending?: true;
};

export const INITIAL_SYNC_STATE: SyncState = { userId: null, pending: [] };

/** Server squares by position. Positions the server has no row for are empty. */
export type RemoteSquares = ReadonlyMap<number, Square>;

const EMPTY_SQUARE: Square = { title: '', completedAt: null };

/** Whether anyone has put anything in the square: a goal, or a free space. */
const isFilled = (square: Square | undefined) =>
  square !== undefined && (square.title !== '' || isFree(square));

/**
 * Decides what the board looks like after meeting the server, and which
 * squares still have to be sent up.
 *
 * - Same account as last time: the server wins, except for unsent changes.
 * - First sign-in on this device: goals and free squares set before signing
 *   in are kept wherever the account's square is still empty, so nobody's
 *   board is lost.
 * - A different account: the board on the device belongs to someone else, so
 *   it is replaced by this account's board.
 *
 * The board's title follows the same three rules; an empty title means
 * "not named yet".
 */
export function planSync(
  local: Board,
  state: SyncState,
  userId: string,
  remote: RemoteSquares,
  remoteTitle = '',
): { board: Board; state: SyncState } {
  const localTitle = local.title ?? '';
  let base = local;
  let pending: number[];
  let titlePending = false;
  if (state.userId === userId) {
    pending = state.pending;
    titlePending = state.titlePending === true;
  } else if (state.userId === null) {
    titlePending = localTitle !== '' && remoteTitle === '';
    pending = local.squares.flatMap((square, position) =>
      isFilled(square) && !isFilled(remote.get(position)) ? [position] : [],
    );
  } else {
    base = createBoard();
    pending = [];
  }

  const unsent = new Set(pending);
  const title = titlePending ? localTitle : remoteTitle;
  return {
    board: {
      ...(title === '' ? {} : { title }),
      squares: base.squares.map((square, position) =>
        unsent.has(position) ? square : (remote.get(position) ?? EMPTY_SQUARE),
      ),
    },
    state: { userId, pending, ...(titlePending ? { titlePending } : {}) },
  };
}
