import { createBoard, setSquareTitle, toggleSquare, type Board } from '@/board/board';

import { BOUNCE_MS, FLOOD_ROW_MS, SWEEP_STEP_MS, sweepEnd, sweepOrder } from './sweep';

function done(indexes: number[]): Board {
  let board = createBoard();
  for (let i = 0; i < 25; i++) board = setSquareTitle(board, i, `Goal ${i + 1}`);
  for (const i of indexes) board = toggleSquare(board, i);
  return board;
}

describe('sweepOrder', () => {
  it('runs along a new line one square at a time', () => {
    expect(sweepOrder(done([0, 1, 2, 3]), done([0, 1, 2, 3, 4]))).toEqual(
      [0, 1, 2, 3, 4].map((index, k) => ({ index, at: k * SWEEP_STEP_MS })),
    );
  });

  it('is nothing when no line was finished', () => {
    expect(sweepOrder(done([0]), done([0, 1]))).toEqual([]);
  });

  it('leaves out squares already mustard from a line before', () => {
    // The top row was done; finishing the first column sweeps the four below it.
    const before = done([0, 1, 2, 3, 4, 5, 10, 15]);
    const after = done([0, 1, 2, 3, 4, 5, 10, 15, 20]);
    expect(sweepOrder(before, after)).toEqual(
      [5, 10, 15, 20].map((index, k) => ({ index, at: (k + 1) * SWEEP_STEP_MS })),
    );
  });

  it('sweeps two lines finished at once together, each square once and as early as it can', () => {
    // Square 4 finishes the top row and the last column.
    const others = [0, 1, 2, 3, 9, 14, 19, 24];
    const order = sweepOrder(done(others), done([...others, 4]));
    expect(order.map((step) => step.index).sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 9, 14, 19, 24,
    ]);
    expect(order.find((step) => step.index === 4)?.at).toBe(0);
    expect(order).toEqual([...order].sort((a, b) => a.at - b.at || a.index - b.index));
  });

  it('floods a blackout row by row, from the top', () => {
    const all = Array.from({ length: 25 }, (_, i) => i);
    const order = sweepOrder(done([]), done(all));
    expect(order).toHaveLength(25);
    for (const step of order) expect(step.at).toBe(Math.floor(step.index / 5) * FLOOD_ROW_MS);
  });

  it('skips what was mustard already when it floods', () => {
    // With 24 goals done every square but the last is on a finished line already.
    const all = Array.from({ length: 24 }, (_, i) => i);
    expect(sweepOrder(done(all), done([...all, 24]))).toEqual([
      { index: 24, at: 4 * FLOOD_ROW_MS },
    ]);
  });
});

describe('sweepEnd', () => {
  it('is when the last square has bounced', () => {
    expect(
      sweepEnd([
        { index: 0, at: 0 },
        { index: 4, at: 240 },
      ]),
    ).toBe(240 + BOUNCE_MS);
    expect(sweepEnd([])).toBe(BOUNCE_MS);
  });
});
