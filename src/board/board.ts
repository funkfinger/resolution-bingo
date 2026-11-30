/** Pure board rules. No React, no storage — everything here is unit-testable. */

export const BOARD_SIZE = 5;
export const SQUARE_COUNT = BOARD_SIZE * BOARD_SIZE;

export type Square = {
  /** Empty string means the square has not been filled in yet. */
  title: string;
  /** ISO timestamp of completion, or null while still to do. */
  completedAt: string | null;
};

/** Squares are stored row by row: index = row * BOARD_SIZE + column. */
export type Board = {
  squares: Square[];
};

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

/** Sets a square's goal. Clearing the title also clears its completion. */
export function setSquareTitle(board: Board, index: number, title: string): Board {
  assertIndex(index);
  const trimmed = title.trim();
  const current = board.squares[index];
  return replaceSquare(board, index, {
    title: trimmed,
    completedAt: trimmed === '' ? null : current.completedAt,
  });
}

/** Marks a square done, or not done if it already was. Empty squares can't be completed. */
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

/** The fully completed lines, each as its square indexes. */
export function findBingos(board: Board): number[][] {
  return LINES.filter((line) => line.every((i) => isCompleted(board.squares[i]))).map((line) => [
    ...line,
  ]);
}

export function completedCount(board: Board): number {
  return board.squares.filter(isCompleted).length;
}

export function isBlackout(board: Board): boolean {
  return completedCount(board) === SQUARE_COUNT;
}
