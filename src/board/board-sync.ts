import {
  CENTER_SQUARE,
  createBoard,
  createStarterBoard,
  isFree,
  isSealed,
  isUntouchedStarter,
  type Board,
  type Square,
} from './board';

/** What this device knows about the server copy of the board. */
export type SyncState = {
  /** Whose server board the local one was last merged with; null if never. */
  userId: string | null;
  /** Squares changed here that the server has not confirmed yet. */
  pending: number[];
  /** The board's title was changed here and the server has not confirmed it. Left out otherwise. */
  titlePending?: true;
  /** The card was sealed or unsealed here and the server has not confirmed it. Left out otherwise. */
  sealedPending?: true;
  /**
   * Squares moved here that the server has not confirmed, oldest first. Left out when there
   * are none, so states saved before moves existed still load.
   */
  moves?: Move[];
};

/**
 * Two squares that swapped places here, and what each place holds after the swap. The server
 * is told the result, not "swap", so telling it twice does no harm (`swap_squares`).
 */
export type Move = { a: number; b: number; atA: Square; atB: Square };

/** Notes a move for the server, after any not yet sent. */
export function noteMove(state: SyncState, move: Move): SyncState {
  return { ...state, moves: [...(state.moves ?? []), move] };
}

/** The server has the oldest move. */
export function noteMoveSent(state: SyncState): SyncState {
  const [, ...rest] = state.moves ?? [];
  const { moves: _sent, ...others } = state;
  return rest.length === 0 ? others : { ...others, moves: rest };
}

/** The places a move not yet sent will set, which the server's copy can't speak for yet. */
export function movingPlaces(state: SyncState): Set<number> {
  return new Set((state.moves ?? []).flatMap((move) => [move.a, move.b]));
}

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
 *   board is lost. A card nobody has touched gives the account nothing: its
 *   free middle square is how every card starts, not a choice, so it does not
 *   land on a board the account already has.
 * - A different account: the board on the device belongs to someone else, so
 *   it is replaced by this account's board.
 *
 * An account with no board yet gets the starting card, middle square free.
 *
 * The board's title follows the same three rules; an empty title means
 * "not named yet". So does the seal: on a first sign-in, a card sealed here
 * seals the account's, but an unsealed one leaves the account's as it is.
 */
export function planSync(
  local: Board,
  state: SyncState,
  userId: string,
  remote: RemoteSquares,
  remoteTitle = '',
  remoteSealed = false,
): { board: Board; state: SyncState } {
  const localTitle = local.title ?? '';
  // No squares and no name: this account has not had a card before.
  const firstCard = remote.size === 0 && remoteTitle === '';
  let base = local;
  let pending: number[];
  let titlePending = false;
  let sealedPending = false;
  let moves: Move[] = [];
  if (state.userId === userId) {
    pending = state.pending;
    titlePending = state.titlePending === true;
    sealedPending = state.sealedPending === true;
    moves = state.moves ?? [];
  } else if (state.userId === null) {
    titlePending = localTitle !== '' && remoteTitle === '';
    sealedPending = isSealed(local) && !remoteSealed;
    pending =
      isUntouchedStarter(local) && !firstCard
        ? []
        : local.squares.flatMap((square, position) =>
            isFilled(square) && !isFilled(remote.get(position)) ? [position] : [],
          );
  } else if (firstCard) {
    base = createStarterBoard();
    pending = [CENTER_SQUARE];
  } else {
    base = createBoard();
    pending = [];
  }

  // A move not yet sent speaks for its two places, as an unsent change does.
  const unsent = new Set([...pending, ...moves.flatMap((move) => [move.a, move.b])]);
  const title = titlePending ? localTitle : remoteTitle;
  const sealed = sealedPending ? isSealed(local) : remoteSealed;
  return {
    board: {
      ...(title === '' ? {} : { title }),
      ...(sealed ? { sealed: true as const } : {}),
      squares: base.squares.map((square, position) =>
        unsent.has(position) ? square : (remote.get(position) ?? EMPTY_SQUARE),
      ),
    },
    state: {
      userId,
      pending,
      ...(titlePending ? { titlePending } : {}),
      ...(sealedPending ? { sealedPending: true as const } : {}),
      ...(moves.length > 0 ? { moves } : {}),
    },
  };
}
