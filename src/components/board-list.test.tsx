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

function background(index: number): unknown {
  return StyleSheet.flatten(screen.getByTestId(`row-${index}`).props.style).backgroundColor;
}

describe('squareHint', () => {
  it('says what a tap does for each kind of square', () => {
    const board = sampleBoard();
    expect(squareHint(board.squares[0])).toBe('Tap to mark done, hold to edit');
    expect(squareHint(board.squares[2])).toBe('Tap to change');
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
    expect(screen.getByLabelText('Square 1, Try pottery, to do')).toHaveTextContent(
      '1Try pottery',
    );
    expect(screen.getByLabelText('Square 2, See a comet, done')).toHaveTextContent(
      '2See a cometDone!',
    );
    expect(screen.getByLabelText('Square 3, free')).toHaveTextContent('3★ Free square');
    expect(screen.getByLabelText('Square 4, empty')).toHaveTextContent('4+ Add a goal');
    expect(screen.getAllByText('Done!')).toHaveLength(1);
  });

  it('colours done and free rows alike, and bingo rows differently', async () => {
    await renderList(sampleBoard(), [1]);
    const done = background(2);
    expect(done).not.toBe(background(0));
    expect(background(1)).not.toBe(done);
    expect(background(1)).not.toBe(background(0));
    expect(background(3)).toBe(background(0));
  });

  it('colours a done row like a free one when it is not in a bingo', async () => {
    await renderList(sampleBoard());
    expect(background(1)).toBe(background(2));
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
