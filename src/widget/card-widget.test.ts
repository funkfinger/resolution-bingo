import {
  type Board,
  CENTER_SQUARE,
  createBoard,
  createStarterBoard,
  defaultBoardTitle,
  setBoardTitle,
  setSquareTitle,
  toggleSquare,
} from '@/board/board';

import { cardForWidget, EMPTY_CARD } from './card-widget';

function filled(): Board {
  let board = createStarterBoard();
  for (let i = 0; i < 25; i++) {
    if (i !== CENTER_SQUARE) board = setSquareTitle(board, i, `Goal ${i}`);
  }
  return board;
}

function done(board: Board, indexes: number[], start = 1): Board {
  return indexes.reduce(
    (b, i, n) => toggleSquare(b, i, new Date(Date.UTC(2027, 0, start + n))),
    board,
  );
}

describe('cardForWidget', () => {
  it('asks for the card to be filled while it has no goals', () => {
    const props = cardForWidget(createStarterBoard());
    expect(props.summary).toBe('Open the app to fill your card');
    expect(props.cells[CENTER_SQUARE]).toBe('free');
    expect(props.cells.filter((c) => c === 'empty')).toHaveLength(24);
    expect(props.next).toBe('');
  });

  it('shows goals to do and done, with the counts', () => {
    const props = cardForWidget(done(filled(), [0, 7]));
    expect(props.cells[0]).toBe('done');
    expect(props.cells[7]).toBe('done');
    expect(props.cells[1]).toBe('todo');
    expect(props.done).toBe(2);
    expect(props.goals).toBe(24);
    expect(props.bingos).toBe(0);
    expect(props.summary).toBe('2 of 24 done');
    expect(props.short).toBe('2/24');
  });

  it('marks a finished line, free square included, as bingo', () => {
    // The middle row: 10, 11, (12 free), 13, 14.
    const props = cardForWidget(done(filled(), [10, 11, 13, 14]));
    expect([10, 11, 12, 13, 14].map((i) => props.cells[i])).toEqual(Array(5).fill('bingo'));
    expect(props.words[12]).toBe('');
    expect(props.bingos).toBe(1);
    expect(props.summary).toBe('4 of 24 done • 1 bingo');
    expect(props.short).toBe('4/24 · 1 bingo');
  });

  it('counts more than one bingo', () => {
    const props = cardForWidget(done(filled(), [10, 11, 13, 14, 2, 7, 17, 22]));
    expect(props.bingos).toBe(2);
    expect(props.short).toBe('8/24 · 2 bingos');
  });

  it('says so on a blackout', () => {
    const all = Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== CENTER_SQUARE);
    const props = cardForWidget(done(filled(), all));
    expect(props.summary).toBe('BLACKOUT! Every square done');
    expect(props.short).toBe('BLACKOUT!');
  });

  it('suggests an open goal, picked at random', () => {
    const board = done(filled(), [0, 1, 2]);
    // Open goals in order: 3..11, 13..24 (21 of them).
    expect(cardForWidget(board, '', () => 0).next).toBe('Goal 3');
    expect(cardForWidget(board, '', () => 0.999).next).toBe('Goal 24');
    expect(cardForWidget(board, '', () => 1).next).toBe('Goal 24');
  });

  it('never suggests a goal that is done, a free square or an empty one', () => {
    let board = setSquareTitle(createStarterBoard(), 4, 'Only this');
    board = setSquareTitle(board, 5, 'Done already');
    board = done(board, [5]);
    for (const r of [0, 0.3, 0.6, 0.99]) {
      expect(cardForWidget(board, '', () => r).next).toBe('Only this');
    }
  });

  it('keeps the last suggestion while it is still open', () => {
    const board = filled();
    expect(cardForWidget(board, 'Goal 7', () => 0).next).toBe('Goal 7');
    expect(cardForWidget(done(board, [7]), 'Goal 7', () => 0).next).toBe('Goal 0');
  });

  it('suggests nothing on a blackout', () => {
    const all = Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== CENTER_SQUARE);
    expect(cardForWidget(done(filled(), all)).next).toBe('');
  });

  it('uses the card title, or the one the app shows', () => {
    expect(cardForWidget(setBoardTitle(filled(), 'Year of fun', 2027)).title).toBe('Year of fun');
    expect(cardForWidget(createBoard()).title).toBe(defaultBoardTitle());
  });

  it('hands over the goals for the large size', () => {
    const props = cardForWidget(filled());
    expect(props.words[0]).toBe('Goal 0');
    expect(props.words).toHaveLength(25);
  });

  it('starts the widget with an empty card', () => {
    expect(EMPTY_CARD.cells).toHaveLength(25);
    expect(EMPTY_CARD.words).toHaveLength(25);
  });
});
