import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import {
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';
import { squareHint } from '@/components/board-grid';

import { BoardList, dropPlace } from './board-list';

/** Square 1 is a goal, 2 a done goal, 3 free; the rest are empty. */
function sampleBoard(): Board {
  let board = setSquareTitle(createBoard(), 0, 'Try pottery');
  board = toggleSquare(setSquareTitle(board, 1, 'See a comet'), 1);
  return setSquareFree(board, 2, true);
}

async function renderList(board: Board, bingoSquares: number[] = []) {
  const onPressSquare = jest.fn();
  await render(
    <BoardList board={board} bingoSquares={new Set(bingoSquares)} onPressSquare={onPressSquare} />,
  );
  return { user: userEvent.setup(), onPressSquare };
}

/** The background of a row's number tile. */
function tile(index: number): unknown {
  return StyleSheet.flatten(screen.getByTestId(`row-number-${index}`).props.style).backgroundColor;
}

describe('squareHint', () => {
  it('says what a tap does for each kind of square', () => {
    const board = sampleBoard();
    expect(squareHint(board.squares[0])).toBe('Tap for details, or to mark it done');
    expect(squareHint(board.squares[1])).toBe('Tap for details, or to mark it not done');
    expect(squareHint(board.squares[2])).toBe('Tap for details');
    expect(squareHint(board.squares[3])).toBe('Tap to add a goal');
  });
});

describe('BoardList', () => {
  it('shows all 25 squares in board order', async () => {
    await renderList(sampleBoard());
    const rows = screen.getAllByRole('button');
    expect(rows).toHaveLength(25);
    expect(rows.map((row) => row.props.testID)).toEqual(
      Array.from({ length: 25 }, (_, i) => `row-${i}`),
    );
    expect(screen.getByText('1')).toBeOnTheScreen();
    expect(screen.getByText('25')).toBeOnTheScreen();
  });

  it('shows each square as a goal, done, free or empty', async () => {
    await renderList(sampleBoard());
    expect(screen.getByLabelText('Square 1, Try pottery, to do')).toHaveTextContent('1Try pottery');
    expect(screen.getByLabelText('Square 2, See a comet, done')).toHaveTextContent(
      '2See a cometDone',
    );
    expect(screen.getByLabelText('Square 3, free')).toHaveTextContent('3Free square');
    expect(screen.getByLabelText('Square 4, empty')).toHaveTextContent('4Add a goal');
    expect(screen.getAllByText('Done')).toHaveLength(1);
  });

  it('shows how many cheers a goal has, and says so', async () => {
    await render(
      <BoardList
        board={sampleBoard()}
        bingoSquares={new Set()}
        cheerCounts={new Map([[1, 2]])}
        onPressSquare={jest.fn()}
      />,
    );
    expect(screen.getAllByTestId('cheer-pill')).toHaveLength(1);
    // Under the goal, not beside it: the two share a column.
    const words = within(screen.getByTestId('row-words-1'));
    expect(words.getByText('See a comet')).toBeOnTheScreen();
    // "Done" and the cheers on one line under the goal, in that order.
    const under = within(screen.getByTestId('row-under-1'));
    expect(under.getByText('Done')).toBeOnTheScreen();
    expect(under.getByTestId('cheer-pill')).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 2, See a comet, done, 2 cheers')).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 1, Try pottery, to do')).toBeOnTheScreen();
  });

  it('daubs the number of a done goal, and only a done goal', async () => {
    await renderList(sampleBoard());
    expect(screen.getByTestId('row-blot-1')).toBeOnTheScreen();
    // The blot sits on the number, in the middle of the row, however tall a long goal makes it.
    expect(StyleSheet.flatten(screen.getByTestId('row-blot-1').props.style)).toMatchObject({
      top: '50%',
      height: 40,
      marginTop: -20,
    });
    expect(screen.queryByTestId('row-blot-0')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('row-blot-2')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('row-blot-3')).not.toBeOnTheScreen();
  });

  it('shows where each square sits on the card, beside its number', async () => {
    // A picture only, so it is hidden from VoiceOver.
    const hidden = { includeHiddenElements: true };
    await renderList(createBoard());
    // Square 1 is the top left cell; square 10 is the end of the second row; 25 the last.
    expect(screen.getByTestId('row-place-0-cell', hidden)).toHaveStyle({ left: 0, top: 0 });
    expect(screen.getByTestId('row-place-9-cell', hidden)).toHaveStyle({ left: 20, top: 5 });
    expect(screen.getByTestId('row-place-24-cell', hidden)).toHaveStyle({ left: 20, top: 20 });
    expect(screen.getAllByTestId(/^row-place-\d+$/, hidden)).toHaveLength(25);
  });

  it('marks a free square with the star', async () => {
    await renderList(sampleBoard());
    expect(screen.getAllByTestId('nautical-star')).toHaveLength(1);
    expect(screen.getByText('Free square')).toHaveStyle({ textTransform: 'uppercase' });
  });

  it('shows a row in a line with a different background and heavier text', async () => {
    await renderList(sampleBoard(), [1]);
    expect(tile(1)).not.toBe(tile(0));
    expect(tile(2)).toBe(tile(0));
    expect(screen.getByText('See a comet')).toHaveStyle({ fontFamily: 'BarlowCondensed_700Bold' });
    expect(screen.getByText('Try pottery')).toHaveStyle({
      fontFamily: 'BarlowCondensed_600SemiBold',
    });
    // Done is still told by the blot and the word, not by the colour.
    expect(screen.getByTestId('row-blot-1')).toBeOnTheScreen();
  });

  it('does not look like a checklist', async () => {
    await renderList(sampleBoard());
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    for (const text of screen.getAllByText(/./)) {
      expect(StyleSheet.flatten(text.props.style).textDecorationLine).toBeUndefined();
    }
  });

  it('reports a tap with the square index, and a hold is a tap', async () => {
    const { user, onPressSquare } = await renderList(sampleBoard());
    await user.press(screen.getByLabelText('Square 4, empty'));
    expect(onPressSquare).toHaveBeenLastCalledWith(3);

    await user.longPress(screen.getByLabelText('Square 1, Try pottery, to do'));
    expect(onPressSquare).toHaveBeenLastCalledWith(0);
    expect(onPressSquare).toHaveBeenCalledTimes(2);
  });

  it('scrolls', async () => {
    await renderList(sampleBoard());
    expect(screen.getByTestId('board-list').type).toBe('RCTScrollView');
  });
});

describe('dropPlace', () => {
  // Three rows: 0 to 48, 51 to 99 (taller text would make one taller), 102 to 150.
  const rows = [
    { y: 0, height: 48 },
    { y: 51, height: 48 },
    { y: 102, height: 48 },
  ];

  it('stays put for a small nudge', () => {
    expect(dropPlace(rows, 1, 10)).toBe(1);
    expect(dropPlace(rows, 1, -20)).toBe(1);
  });

  it('lands on the row under the middle of the dragged one', () => {
    expect(dropPlace(rows, 0, 60)).toBe(1);
    expect(dropPlace(rows, 0, 110)).toBe(2);
    expect(dropPlace(rows, 2, -100)).toBe(0);
  });

  it('lands on the first or last row when dragged past it', () => {
    expect(dropPlace(rows, 1, -500)).toBe(0);
    expect(dropPlace(rows, 1, 500)).toBe(2);
  });

  it("stays put while the rows haven't been measured", () => {
    expect(dropPlace([], 4, 200)).toBe(4);
  });
});

describe('moving rows', () => {
  async function renderMovable(board: Board) {
    const onMoveSquare = jest.fn();
    await render(
      <BoardList
        board={board}
        bingoSquares={new Set()}
        onPressSquare={jest.fn()}
        onMoveSquare={onMoveSquare}
      />,
    );
    return onMoveSquare;
  }
  const act = (index: number, actionName: string) =>
    fireEvent(screen.getByTestId(`row-grip-${index}`), 'accessibilityAction', {
      nativeEvent: { actionName },
    });

  it('gives every row a grip, named for what it moves', async () => {
    await renderMovable(sampleBoard());
    expect(screen.getAllByLabelText(/^Move /)).toHaveLength(25);
    expect(screen.getByLabelText('Move Try pottery, square 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Move free square, square 3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Move empty square, square 4')).toBeOnTheScreen();
  });

  it('moves a square one place up or down for VoiceOver', async () => {
    const onMoveSquare = await renderMovable(sampleBoard());
    await act(1, 'moveDown');
    expect(onMoveSquare).toHaveBeenLastCalledWith(1, 2);
    await act(1, 'moveUp');
    expect(onMoveSquare).toHaveBeenLastCalledWith(1, 0);
  });

  it('goes nowhere past the ends of the list', async () => {
    const onMoveSquare = await renderMovable(sampleBoard());
    await act(0, 'moveUp');
    await act(24, 'moveDown');
    expect(onMoveSquare).not.toHaveBeenCalled();
  });

  it("has no grips when the rows can't be moved", async () => {
    await renderList(sampleBoard());
    expect(screen.queryByTestId('row-grip-0')).toBeNull();
  });
});
