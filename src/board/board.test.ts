import {
  BOARD_SIZE,
  BOARD_TITLE_MAX,
  boardYear,
  CAPTION_MAX,
  completedCount,
  CENTER_SQUARE,
  createBoard,
  createStarterBoard,
  emptyPlaces,
  isSealed,
  isUntouchedStarter,
  sealBoard,
  seenBoard,
  unsealBoard,
  defaultBoardTitle,
  findBingos,
  goalCount,
  isBlackout,
  isFree,
  LINES,
  setBoardTitle,
  setSquareCaption,
  setSquareFree,
  setSquareTitle,
  SQUARE_COUNT,
  swapSquares,
  toggleSquare,
  type Board,
  sealFreedPlaces,
} from './board';

const NOW = new Date('2027-01-01T12:00:00.000Z');

describe('swapSquares', () => {
  const card = toggleSquare(setSquareTitle(createStarterBoard(), 0, 'Kayak a lake'), 0, NOW);

  it('trades two squares, done and free ones too, and nothing else moves', () => {
    const moved = swapSquares(card, 0, CENTER_SQUARE);
    expect(moved.squares[CENTER_SQUARE]).toEqual(card.squares[0]);
    expect(isFree(moved.squares[0])).toBe(true);
    moved.squares.forEach((square, index) => {
      if (index !== 0 && index !== CENTER_SQUARE) expect(square).toBe(card.squares[index]);
    });
  });

  it('keeps the name, and leaves the board it was given alone', () => {
    const named = setBoardTitle(card, 'Big year');
    const moved = swapSquares(named, 0, 1);
    expect(moved.title).toBe('Big year');
    expect(named.squares[0].title).toBe('Kayak a lake');
  });

  it('changes nothing when a square is dropped on its own place', () => {
    expect(swapSquares(card, 3, 3)).toBe(card);
  });

  it('can finish a line', () => {
    let row = createBoard();
    for (let i = 0; i < 5; i++)
      row = toggleSquare(setSquareTitle(row, i === 4 ? 9 : i, `G${i}`), i === 4 ? 9 : i, NOW);
    expect(findBingos(row)).toHaveLength(0);
    expect(findBingos(swapSquares(row, 9, 4))).toEqual([[0, 1, 2, 3, 4]]);
  });

  it('refuses a place off the card', () => {
    expect(() => swapSquares(card, 0, SQUARE_COUNT)).toThrow();
  });
});

/** A board with every square titled and the given indexes completed. */
function boardWithDone(done: number[]): Board {
  let board = createBoard();
  for (let i = 0; i < SQUARE_COUNT; i++) board = setSquareTitle(board, i, `Goal ${i}`);
  for (const i of done) board = toggleSquare(board, i, NOW);
  return board;
}

describe('createBoard', () => {
  it('makes 25 empty, incomplete squares', () => {
    const board = createBoard();
    expect(board.squares).toHaveLength(25);
    expect(board.squares.every((s) => s.title === '' && s.completedAt === null)).toBe(true);
  });

  it('gives each square its own object', () => {
    const board = createBoard();
    expect(board.squares[0]).not.toBe(board.squares[1]);
  });
});

describe('setSquareTitle', () => {
  it('sets a trimmed title without mutating the original', () => {
    const board = createBoard();
    const next = setSquareTitle(board, 3, '  Try pottery  ');
    expect(next.squares[3].title).toBe('Try pottery');
    expect(board.squares[3].title).toBe('');
  });

  it('keeps completion when a done square is renamed', () => {
    const board = setSquareTitle(boardWithDone([4]), 4, 'Renamed');
    expect(board.squares[4]).toEqual({
      title: 'Renamed',
      completedAt: NOW.toISOString(),
    });
  });

  it('clears completion when the title is cleared', () => {
    const board = setSquareTitle(boardWithDone([4]), 4, '   ');
    expect(board.squares[4]).toEqual({ title: '', completedAt: null });
  });

  it.each([-1, 25, 1.5, NaN])('rejects index %p', (index) => {
    expect(() => setSquareTitle(createBoard(), index, 'x')).toThrow(RangeError);
  });
});

describe('toggleSquare', () => {
  it('completes a titled square with the given time', () => {
    const board = toggleSquare(setSquareTitle(createBoard(), 0, 'Go camping'), 0, NOW);
    expect(board.squares[0].completedAt).toBe('2027-01-01T12:00:00.000Z');
  });

  it('un-completes a completed square', () => {
    const board = toggleSquare(boardWithDone([7]), 7, NOW);
    expect(board.squares[7].completedAt).toBeNull();
  });

  it('leaves an empty square alone', () => {
    const board = createBoard();
    expect(toggleSquare(board, 0, NOW)).toBe(board);
  });

  it('does not mutate the original', () => {
    const board = boardWithDone([]);
    toggleSquare(board, 0, NOW);
    expect(board.squares[0].completedAt).toBeNull();
  });

  it('rejects an out-of-range index', () => {
    expect(() => toggleSquare(createBoard(), 25, NOW)).toThrow(RangeError);
  });
});

describe('LINES', () => {
  it('has 5 rows, 5 columns and 2 diagonals of 5 squares each', () => {
    expect(LINES).toHaveLength(12);
    expect(LINES.every((line) => line.length === BOARD_SIZE)).toBe(true);
  });

  it('contains the expected rows, columns and diagonals', () => {
    expect(LINES).toContainEqual([0, 1, 2, 3, 4]);
    expect(LINES).toContainEqual([20, 21, 22, 23, 24]);
    expect(LINES).toContainEqual([0, 5, 10, 15, 20]);
    expect(LINES).toContainEqual([4, 9, 14, 19, 24]);
    expect(LINES).toContainEqual([0, 6, 12, 18, 24]);
    expect(LINES).toContainEqual([4, 8, 12, 16, 20]);
  });
});

describe('findBingos', () => {
  it('finds nothing on a fresh board', () => {
    expect(findBingos(createBoard())).toEqual([]);
  });

  it('finds nothing with four in a row', () => {
    expect(findBingos(boardWithDone([0, 1, 2, 3]))).toEqual([]);
  });

  it.each(LINES.map((line) => [line]))('detects line %p', (line) => {
    expect(findBingos(boardWithDone([...line]))).toEqual([line]);
  });

  it('finds a row and a column that cross', () => {
    const bingos = findBingos(boardWithDone([10, 11, 12, 13, 14, 2, 7, 17, 22]));
    expect(bingos).toEqual([
      [10, 11, 12, 13, 14],
      [2, 7, 12, 17, 22],
    ]);
  });

  it('loses the bingo when a square is un-completed', () => {
    const board = toggleSquare(boardWithDone([0, 1, 2, 3, 4]), 2, NOW);
    expect(findBingos(board)).toEqual([]);
  });

  it('finds all 12 lines on a full board', () => {
    const all = Array.from({ length: SQUARE_COUNT }, (_, i) => i);
    expect(findBingos(boardWithDone(all))).toHaveLength(12);
  });
});

describe('completedCount and isBlackout', () => {
  it('counts completed squares', () => {
    expect(completedCount(boardWithDone([1, 5, 9]))).toBe(3);
  });

  it('is a blackout only when all 25 are done', () => {
    const all = Array.from({ length: SQUARE_COUNT }, (_, i) => i);
    expect(isBlackout(boardWithDone(all))).toBe(true);
    expect(isBlackout(boardWithDone(all.slice(1)))).toBe(false);
  });
});

describe('boardYear', () => {
  it('is the current year for most of the year', () => {
    expect(boardYear(new Date(2027, 0, 1))).toBe(2027);
    expect(boardYear(new Date(2027, 9, 31))).toBe(2027);
  });
  it('is next year from November, when people plan resolutions', () => {
    expect(boardYear(new Date(2026, 10, 1))).toBe(2027);
    expect(boardYear(new Date(2026, 11, 31))).toBe(2027);
  });
});

describe('free squares', () => {
  /** A board of goals with the given indexes free and the given indexes done. */
  function boardWithFree(free: number[], done: number[] = []): Board {
    let board = boardWithDone(done);
    for (const i of free) board = setSquareFree(board, i, true);
    return board;
  }

  it('are not free until made so', () => {
    expect(createBoard().squares.some(isFree)).toBe(false);
  });

  it('drop the goal and its completion when a square is made free', () => {
    const board = setSquareFree(boardWithDone([4]), 4, true);
    expect(board.squares[4]).toEqual({ title: '', completedAt: null, free: true });
  });

  it('go back to an empty square', () => {
    const board = setSquareFree(setSquareFree(createBoard(), 4, true), 4, false);
    expect(board.squares[4]).toEqual({ title: '', completedAt: null });
  });

  it('change nothing when the square is already that way', () => {
    const board = createBoard();
    expect(setSquareFree(board, 4, false)).toBe(board);
    const free = setSquareFree(board, 4, true);
    expect(setSquareFree(free, 4, true)).toBe(free);
  });

  it('reject an out-of-range index', () => {
    expect(() => setSquareFree(createBoard(), 25, true)).toThrow(RangeError);
  });

  it('become an ordinary square when given a goal', () => {
    const board = setSquareTitle(setSquareFree(createBoard(), 4, true), 4, 'Fly a kite');
    expect(board.squares[4]).toEqual({ title: 'Fly a kite', completedAt: null });
  });

  it('stay free when saved with no goal', () => {
    const free = setSquareFree(createBoard(), 4, true);
    expect(setSquareTitle(free, 4, '   ')).toBe(free);
  });

  it('cannot be marked done', () => {
    const free = setSquareFree(createBoard(), 4, true);
    expect(toggleSquare(free, 4, NOW)).toBe(free);
  });

  it('fill their place in a bingo', () => {
    expect(findBingos(boardWithFree([2], [0, 1, 3, 4]))).toEqual([[0, 1, 2, 3, 4]]);
    expect(findBingos(boardWithFree([2], [0, 1, 3]))).toEqual([]);
  });

  it('do not make a bingo by themselves', () => {
    expect(findBingos(boardWithFree([0, 1, 2, 3, 4]))).toEqual([]);
    expect(findBingos(boardWithFree([0, 1, 2, 3], [4]))).toEqual([[0, 1, 2, 3, 4]]);
  });

  it('are left out of the goals to do', () => {
    const board = boardWithFree([0, 12, 24], [1, 2]);
    expect(goalCount(board)).toBe(22);
    expect(completedCount(board)).toBe(2);
    expect(goalCount(createBoard())).toBe(SQUARE_COUNT);
  });

  it('count toward a blackout, which still needs a goal done', () => {
    const all = Array.from({ length: SQUARE_COUNT }, (_, i) => i);
    expect(isBlackout(boardWithFree([12], all))).toBe(true);
    expect(isBlackout(boardWithFree([12], all.slice(1)))).toBe(false);
    expect(isBlackout(boardWithFree(all))).toBe(false);
  });
});

describe('board title', () => {
  it('is "My Goals" and the year until the person names the board', () => {
    expect(defaultBoardTitle(2027)).toBe('My Goals 2027');
    expect(defaultBoardTitle(new Date(2026, 10, 30).getFullYear() + 1)).toBe('My Goals 2027');
  });

  it("is the person's own once they choose one", () => {
    const board = setBoardTitle(createBoard(), "  Funkfinger's Goals  ", 2027);
    expect(board.title).toBe("Funkfinger's Goals");
  });

  it('keeps the squares when the board is named', () => {
    const board = setSquareTitle(createBoard(), 3, 'Pottery');
    expect(setBoardTitle(board, 'Mine', 2027).squares).toBe(board.squares);
  });

  it('goes back to the default when cleared, or when the default is typed out', () => {
    const named = setBoardTitle(createBoard(), 'Mine', 2027);
    expect(setBoardTitle(named, '   ', 2027)).toEqual(createBoard());
    expect(setBoardTitle(named, 'My Goals 2027', 2027)).toEqual(createBoard());
    expect('title' in setBoardTitle(named, '', 2027)).toBe(false);
  });

  it('cuts a long title off at the limit', () => {
    const board = setBoardTitle(createBoard(), 'x'.repeat(BOARD_TITLE_MAX + 5), 2027);
    expect(board.title).toHaveLength(BOARD_TITLE_MAX);
  });

  it('returns the same board when nothing changes', () => {
    const fresh = createBoard();
    expect(setBoardTitle(fresh, '', 2027)).toBe(fresh);
    const named = setBoardTitle(fresh, 'Mine', 2027);
    expect(setBoardTitle(named, ' Mine ', 2027)).toBe(named);
  });
});

describe('the card a person starts with', () => {
  it('is empty but for a free middle square', () => {
    const board = createStarterBoard();
    expect(CENTER_SQUARE).toBe(12);
    board.squares.forEach((square, index) => {
      expect(isFree(square)).toBe(index === 12);
      expect(square.title).toBe('');
    });
    expect(goalCount(board)).toBe(24);
    expect(findBingos(board)).toEqual([]);
  });

  it('lets the middle square be given a goal like any other', () => {
    const board = setSquareTitle(createStarterBoard(), CENTER_SQUARE, 'Learn to juggle');
    expect(isFree(board.squares[CENTER_SQUARE])).toBe(false);
    expect(goalCount(board)).toBe(25);
  });

  it('is untouched until anything about it changes', () => {
    const starter = createStarterBoard();
    expect(isUntouchedStarter(starter)).toBe(true);
    expect(isUntouchedStarter(createBoard())).toBe(false);
    expect(isUntouchedStarter(setSquareTitle(starter, 0, 'Nap'))).toBe(false);
    expect(isUntouchedStarter(setSquareFree(starter, 3, true))).toBe(false);
    expect(isUntouchedStarter(setSquareFree(starter, CENTER_SQUARE, false))).toBe(false);
    expect(isUntouchedStarter(setBoardTitle(starter, 'Mine'))).toBe(false);
  });
});

describe('a caption on a photo', () => {
  const done = toggleSquare(setSquareTitle(createBoard(), 0, 'Bake bread'), 0, NOW);
  const captioned = setSquareCaption(done, 0, '  still warm!  ');

  it('is trimmed and kept on the goal', () => {
    expect(captioned.squares[0].caption).toBe('still warm!');
  });

  it('is cut to its limit, counting an emoji as one', () => {
    const long = setSquareCaption(done, 0, '🍞'.repeat(CAPTION_MAX + 5));
    expect([...(long.squares[0].caption ?? '')]).toHaveLength(CAPTION_MAX);
  });

  it('comes off when emptied, leaving no trace on the square', () => {
    expect(setSquareCaption(captioned, 0, ' ').squares[0]).not.toHaveProperty('caption');
  });

  it('changes nothing when it is the same', () => {
    expect(setSquareCaption(captioned, 0, 'still warm!')).toBe(captioned);
  });

  it('is only for a goal: an empty or free square is left alone', () => {
    const board = setSquareFree(createBoard(), 3, true);
    expect(setSquareCaption(board, 3, 'hi')).toBe(board);
    expect(setSquareCaption(board, 4, 'hi')).toBe(board);
  });

  it('stays when the goal is reworded or marked not done, and goes when it is emptied or freed', () => {
    expect(setSquareTitle(captioned, 0, 'Bake sourdough').squares[0].caption).toBe('still warm!');
    expect(toggleSquare(captioned, 0, NOW).squares[0].caption).toBe('still warm!');
    expect(setSquareTitle(captioned, 0, '').squares[0]).not.toHaveProperty('caption');
    expect(setSquareFree(captioned, 0, true).squares[0]).not.toHaveProperty('caption');
  });

  it('moves with its square', () => {
    expect(swapSquares(captioned, 0, 7).squares[7].caption).toBe('still warm!');
  });
});

describe('sealing the card', () => {
  const card = toggleSquare(setSquareTitle(createStarterBoard(), 0, 'Kayak a lake'), 0, NOW);

  it('starts unsealed', () => {
    expect(isSealed(createStarterBoard())).toBe(false);
    expect(isSealed(createBoard())).toBe(false);
  });

  it('makes every empty square free, and keeps goals and done marks', () => {
    expect(emptyPlaces(card)).toHaveLength(SQUARE_COUNT - 2);
    const sealed = sealBoard(card);
    expect(isSealed(sealed)).toBe(true);
    expect(emptyPlaces(sealed)).toEqual([]);
    expect(sealed.squares[0]).toBe(card.squares[0]);
    expect(goalCount(sealed)).toBe(1);
  });

  it('marks the squares sealing makes free, and only those', () => {
    const sealed = sealBoard(card);
    expect(sealed.squares[1]).toEqual({ title: '', completedAt: null, free: true, bySeal: true });
    // The middle square was free from the start: no mark.
    expect(sealed.squares[CENTER_SQUARE]).toEqual(card.squares[CENTER_SQUARE]);
    expect(sealFreedPlaces(sealed)).toHaveLength(23);
    expect(sealFreedPlaces(sealed)).not.toContain(CENTER_SQUARE);
    expect(sealFreedPlaces(card)).toEqual([]);
  });

  it('unseals keeping everything, and gives back the squares that were empty', () => {
    const byHand = setSquareFree(card, 4, true);
    const unsealed = unsealBoard(sealBoard(byHand));
    expect(isSealed(unsealed)).toBe(false);
    // Goals, the done mark, the middle square and one made free by hand are as they were.
    expect(unsealed.squares).toEqual(byHand.squares);
    expect(isFree(unsealed.squares[4])).toBe(true);
    expect(isFree(unsealed.squares[1])).toBe(false);
    expect(unsealBoard(card)).toBe(card);
  });

  it('drops the mark once a sealed free square is given a goal', () => {
    const goal = setSquareTitle(sealBoard(card), 1, 'Fly a kite');
    expect(goal.squares[1]).not.toHaveProperty('bySeal');
    expect(unsealBoard(goal).squares[1].title).toBe('Fly a kite');
  });

  it('shows no daubs while unsealed, and shows them again once sealed', () => {
    const unsealed = unsealBoard(sealBoard(card));
    expect(completedCount(seenBoard(unsealed))).toBe(0);
    expect(seenBoard(unsealed).squares[0].title).toBe('Kayak a lake');
    const sealed = sealBoard(card);
    expect(seenBoard(sealed)).toBe(sealed);
    expect(completedCount(seenBoard(sealed))).toBe(1);
  });

  it('keeps the seal when the card is renamed or its name cleared', () => {
    const sealed = sealBoard(card);
    expect(isSealed(setBoardTitle(sealed, 'Mine', 2027))).toBe(true);
    expect(isSealed(setBoardTitle(setBoardTitle(sealed, 'Mine', 2027), '', 2027))).toBe(true);
  });

  it('is not an untouched card once sealed', () => {
    expect(isUntouchedStarter(sealBoard(createStarterBoard()))).toBe(false);
  });
});
