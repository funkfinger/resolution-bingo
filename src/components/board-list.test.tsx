import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import {
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';
import { squareHint } from '@/components/board-grid';

import { BoardList } from './board-list';

/** Square 1 is a goal, 2 a done goal, 3 free; the rest are empty. */
function sampleBoard(): Board {
  let board = setSquareTitle(createBoard(), 0, 'Try pottery');
  board = toggleSquare(setSquareTitle(board, 1, 'See a comet'), 1);
  return setSquareFree(board, 2, true);
}

async function renderList(board: Board, bingoSquares: number[] = []) {
  const onPressSquare = jest.fn();
  const onLongPressSquare = jest.fn();
  await render(
    <BoardList
      board={board}
      bingoSquares={new Set(bingoSquares)}
      onPressSquare={onPressSquare}
      onLongPressSquare={onLongPressSquare}
    />,
  );
  return { user: userEvent.setup(), onPressSquare, onLongPressSquare };
}

/** The background of a row's number tile. */
function tile(index: number): unknown {
  return StyleSheet.flatten(screen.getByTestId(`row-number-${index}`).props.style).backgroundColor;
}

describe('squareHint', () => {
  it('says what a tap does for each kind of square', () => {
    const board = sampleBoard();
    expect(squareHint(board.squares[0])).toBe('Tap for details, hold to mark done');
    expect(squareHint(board.squares[1])).toBe('Tap for details, hold to mark not done');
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
        onLongPressSquare={jest.fn()}
      />,
    );
    expect(screen.getAllByTestId('cheer-pill')).toHaveLength(1);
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

  it('reports a tap and a hold with the square index', async () => {
    const { user, onPressSquare, onLongPressSquare } = await renderList(sampleBoard());
    await user.press(screen.getByLabelText('Square 4, empty'));
    expect(onPressSquare).toHaveBeenCalledWith(3);
    expect(onLongPressSquare).not.toHaveBeenCalled();

    await user.longPress(screen.getByLabelText('Square 1, Try pottery, to do'));
    expect(onLongPressSquare).toHaveBeenCalledWith(0);
    expect(onPressSquare).toHaveBeenCalledTimes(1);
  });

  it('scrolls', async () => {
    await renderList(sampleBoard());
    expect(screen.getByTestId('board-list').type).toBe('RCTScrollView');
  });
});
