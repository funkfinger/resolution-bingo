/** Pure board rules. No React, no storage — everything here is unit-testable. */

export const BOARD_SIZE = 5;
export const SQUARE_COUNT = BOARD_SIZE * BOARD_SIZE;

export type Square = {
  /** Empty string means the square has not been filled in yet. */
  title: string;
  /** ISO timestamp of completion, or null while still to do. */
  completedAt: string | null;
  /**
   * A free square has no goal and counts toward bingos as it is. Left out
   * (not false) on ordinary squares, so boards saved before free squares
   * existed still load.
   */
  free?: true;
  /**
   * On a free square only: sealing made it free from an empty one, so unsealing makes it empty
   * again (`docs/features/seal-the-card.md`). Left out otherwise, as on the middle square or one
   * made free by hand.
   */
  bySeal?: true;
  /**
   * A short line under the goal's photo, like the strip under a Polaroid. Left out when there
   * is none, so boards saved before captions still load. It stays with a goal reworded or
   * marked not done, and goes when the goal does.
   */
  caption?: string;
};

/** The longest a photo's caption may be, in characters (the server holds no more). */
export const CAPTION_MAX = 80;

/** Squares are stored row by row: index = row * BOARD_SIZE + column. */
export type Board = {
  squares: Square[];
  /**
   * The name the person gave their board. Left out until they choose one, so
   * boards saved before titles existed still load; see `defaultBoardTitle`.
   */
  title?: string;
  /**
   * Sealed: the goals are set and squares are daubed. Unsealed (left out): the card is being set
   * up, and squares are edited and moved, not daubed (`docs/features/seal-the-card.md`).
   */
  sealed?: true;
};

export const BOARD_TITLE_MAX = 30;

export function isSealed(board: Board): boolean {
  return board.sealed === true;
}

/** Squares with neither a goal nor free: what sealing would make free. */
export function emptyPlaces(board: Board): number[] {
  return board.squares.flatMap((square, index) =>
    square.title === '' && !isFree(square) ? [index] : [],
  );
}

/** Seals the card: every empty square becomes a free square, marked as made free by sealing. */
export function sealBoard(board: Board): Board {
  const squares = board.squares.map((square) =>
    square.title === '' && !isFree(square)
      ? { title: '', completedAt: null, free: true as const, bySeal: true as const }
      : square,
  );
  return { ...board, squares, sealed: true };
}

/** Free squares that sealing made: what unsealing makes empty again. */
export function sealFreedPlaces(board: Board): number[] {
  return board.squares.flatMap((square, index) =>
    isFree(square) && square.bySeal === true ? [index] : [],
  );
}

/**
 * Unseals the card to edit it. Done marks stay, out of sight until it is sealed again. Squares
 * that sealing made free are empty again; any other free square stays free.
 */
export function unsealBoard(board: Board): Board {
  if (!isSealed(board)) return board;
  const { sealed: _sealed, ...rest } = board;
  const squares = rest.squares.map((square) =>
    isFree(square) && square.bySeal === true ? { title: '', completedAt: null } : square,
  );
  return { ...rest, squares };
}

/**
 * The card as its owner sees it: while it is unsealed, nothing is daubed. Done marks kept from
 * before unsealing (or sent by a phone from before sealing) show again once it is sealed.
 */
export function seenBoard(board: Board): Board {
  if (isSealed(board) || !board.squares.some((square) => square.completedAt !== null)) {
    return board;
  }
  return {
    ...board,
    squares: board.squares.map((square) =>
      square.completedAt === null ? square : { ...square, completedAt: null },
    ),
  };
}

/**
 * The year a board started now belongs to. From November on, people are
 * planning next year's resolutions.
 */
export function boardYear(now: Date = new Date()): number {
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

export function createBoard(): Board {
  return {
    squares: Array.from({ length: SQUARE_COUNT }, () => ({
      title: '',
      completedAt: null,
    })),
  };
}

/** The middle square of the card. */
export const CENTER_SQUARE = Math.floor(SQUARE_COUNT / 2);

/**
 * The board a person starts with: empty, with the middle square free, as on
 * a bingo card. It is an ordinary free square, so they can give it a goal.
 */
export function createStarterBoard(): Board {
  return setSquareFree(createBoard(), CENTER_SQUARE, true);
}

/** Whether nothing has been done to the board since it was started. */
export function isUntouchedStarter(board: Board): boolean {
  return (
    (board.title ?? '') === '' &&
    !isSealed(board) &&
    board.squares.every((square, index) =>
      index === CENTER_SQUARE
        ? isFree(square)
        : square.title === '' && !isFree(square) && square.completedAt === null,
    )
  );
}

/** What a board is called until its owner names it. */
export function defaultBoardTitle(year: number = boardYear()): string {
  return `My Goals ${year}`;
}

/**
 * Names the board. An empty title, or the default typed out, goes back to the
 * default. Anything past the limit is cut off.
 */
export function setBoardTitle(board: Board, title: string, year: number = boardYear()): Board {
  const trimmed = title.trim().slice(0, BOARD_TITLE_MAX).trim();
  const next = trimmed === defaultBoardTitle(year) ? '' : trimmed;
  if (next === (board.title ?? '')) return board;
  if (next === '') {
    const { title: _old, ...rest } = board;
    return rest;
  }
  return { ...board, title: next };
}

function assertIndex(index: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= SQUARE_COUNT) {
    throw new RangeError(`Square index out of range: ${index}`);
  }
}

function replaceSquare(board: Board, index: number, square: Square): Board {
  const squares = board.squares.slice();
  squares[index] = square;
  return { ...board, squares };
}

/**
 * Sets a square's goal. Clearing the title also clears its completion. Giving
 * a free square a goal makes it an ordinary square; clearing one leaves it free.
 */
export function setSquareTitle(board: Board, index: number, title: string): Board {
  assertIndex(index);
  const trimmed = title.trim();
  const current = board.squares[index];
  if (trimmed === '' && isFree(current)) return board;
  return replaceSquare(board, index, {
    title: trimmed,
    completedAt: trimmed === '' ? null : current.completedAt,
    // Reworded, the goal keeps its photo, so its caption too; emptied, both go.
    ...(trimmed !== '' && current.caption !== undefined ? { caption: current.caption } : {}),
  });
}

/**
 * Sets the caption under a goal's photo. Trimmed and cut to `CAPTION_MAX`; empty takes it off.
 * Only a goal has one: an empty or free square is left as it is.
 */
export function setSquareCaption(board: Board, index: number, caption: string): Board {
  assertIndex(index);
  const current = board.squares[index];
  if (current.title === '') return board;
  const next = [...caption.trim()].slice(0, CAPTION_MAX).join('').trim();
  if (next === (current.caption ?? '')) return board;
  const { caption: _old, ...rest } = current;
  return replaceSquare(board, index, next === '' ? rest : { ...rest, caption: next });
}

/**
 * Makes a square free, dropping any goal it had, or turns a free square back
 * into an empty one.
 */
export function setSquareFree(board: Board, index: number, free: boolean): Board {
  assertIndex(index);
  if (isFree(board.squares[index]) === free) return board;
  return replaceSquare(
    board,
    index,
    free ? { title: '', completedAt: null, free: true } : { title: '', completedAt: null },
  );
}

/**
 * Moves the square at `from` to `to`, and the one at `to` to `from`: a swap, so nothing else on
 * the card moves (`docs/features/move-squares.md`). Anything moves, done or free.
 */
export function swapSquares(board: Board, from: number, to: number): Board {
  assertIndex(from);
  assertIndex(to);
  if (from === to) return board;
  const squares = [...board.squares];
  [squares[from], squares[to]] = [squares[to], squares[from]];
  return { ...board, squares };
}

/** Marks a square done, or not done if it already was. Empty and free squares can't be completed. */
export function toggleSquare(board: Board, index: number, now: Date = new Date()): Board {
  assertIndex(index);
  const current = board.squares[index];
  if (current.title === '') return board;
  return replaceSquare(board, index, {
    ...current,
    completedAt: current.completedAt === null ? now.toISOString() : null,
  });
}

function buildLines(): number[][] {
  const range = Array.from({ length: BOARD_SIZE }, (_, i) => i);
  const rows = range.map((r) => range.map((c) => r * BOARD_SIZE + c));
  const columns = range.map((c) => range.map((r) => r * BOARD_SIZE + c));
  const diagonals = [
    range.map((i) => i * BOARD_SIZE + i),
    range.map((i) => i * BOARD_SIZE + (BOARD_SIZE - 1 - i)),
  ];
  return [...rows, ...columns, ...diagonals];
}

/** Every line that counts as a bingo: 5 rows, 5 columns, 2 diagonals. */
export const LINES: readonly (readonly number[])[] = buildLines();

export function isCompleted(square: Square): boolean {
  return square.completedAt !== null;
}

export function isFree(square: Square): boolean {
  return square.free === true;
}

/** A line or board is finished when every square is a done goal or free, with at least one done goal. */
function isFinished(squares: readonly Square[]): boolean {
  return squares.every((s) => isCompleted(s) || isFree(s)) && squares.some(isCompleted);
}

/**
 * The finished lines, each as its square indexes. Free squares fill their
 * place, but a line of nothing but free squares is not a bingo: there has to
 * be something to celebrate.
 */
export function findBingos(board: Board): number[][] {
  return LINES.filter((line) => isFinished(line.map((i) => board.squares[i]))).map((line) => [
    ...line,
  ]);
}

/** Goals done. Free squares are not goals, so they are not counted. */
export function completedCount(board: Board): number {
  return board.squares.filter(isCompleted).length;
}

/** How many squares are for goals: all of them except the free ones. */
export function goalCount(board: Board): number {
  return board.squares.filter((square) => !isFree(square)).length;
}

export function isBlackout(board: Board): boolean {
  return isFinished(board.squares);
}
