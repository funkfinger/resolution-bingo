import { render, screen, userEvent } from '@testing-library/react-native';

import {
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';

import { BoardGrid, squareHint, squareLabel } from './board-grid';

const LONG = 'Cook through five recipes from the book on the shelf';

function sample(): Board {
  let board = createBoard();
  board = setSquareTitle(board, 0, 'Fly a kite');
  board = setSquareTitle(board, 1, LONG);
  board = setSquareTitle(board, 2, 'Go bowling');
  board = toggleSquare(board, 2);
  board = setSquareFree(board, 3, true);
  return board;
}

async function renderGrid(bingoSquares: number[] = []) {
  const onPressSquare = jest.fn();
  const onLongPressSquare = jest.fn();
  await render(
    <BoardGrid
      board={sample()}
      bingoSquares={new Set(bingoSquares)}
      onPressSquare={onPressSquare}
      onLongPressSquare={onLongPressSquare}
    />,
  );
  return { onPressSquare, onLongPressSquare, user: userEvent.setup() };
}

describe('squareLabel and squareHint', () => {
  const board = sample();
  it.each([
    [0, 'Square 1, Fly a kite, to do', 'Tap to mark done, hold to edit'],
    [2, 'Square 3, Go bowling, done', 'Tap to mark done, hold to edit'],
    [3, 'Square 4, free', 'Tap to change'],
    [4, 'Square 5, empty', 'Tap to add a goal'],
  ])('describe square %i', (index, label, hint) => {
    expect(squareLabel(index, board.squares[index])).toBe(label);
    expect(squareHint(board.squares[index])).toBe(hint);
  });
});

describe('BoardGrid', () => {
  it('draws 25 squares', async () => {
    await renderGrid();
    expect(screen.getAllByRole('button')).toHaveLength(25);
  });

  it('sets a short goal large and a long one small, cut off rather than broken', async () => {
    await renderGrid();
    expect(screen.getByText('Fly a kite')).toHaveStyle({ fontSize: 18 });
    expect(screen.getByText('Fly a kite')).toHaveProp('numberOfLines', 2);
    expect(screen.getByText(LONG)).toHaveStyle({ fontSize: 12 });
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 4);
    expect(screen.getByText(LONG)).toHaveProp('ellipsizeMode', 'tail');
  });

  it('daubs a done goal, and only a done goal', async () => {
    await renderGrid();
    expect(screen.getByTestId('blot-2')).toHaveStyle({ transform: [{ rotate: '12deg' }] });
    expect(screen.queryByTestId('blot-0')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('blot-3')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('blot-4')).not.toBeOnTheScreen();
  });

  it('prints a done goal on the square and again on the blot, in different colours', async () => {
    await renderGrid();
    const [onSquare, onBlot] = screen.getAllByText('Go bowling');
    expect(onSquare.props.style).not.toEqual(onBlot.props.style);
    expect(onBlot).toHaveStyle({ fontSize: 18 });
    expect(screen.getAllByText('Fly a kite')).toHaveLength(1);
  });

  it('marks a free square with its label and star, and no blot', async () => {
    await renderGrid();
    expect(screen.getByText('FREE')).toBeOnTheScreen();
    expect(screen.getAllByTestId('nautical-star')).toHaveLength(1);
  });

  it('shows a line with a different background and heavier text', async () => {
    await renderGrid([2, 3]);
    const [inLine] = screen.getAllByText('Go bowling');
    const notInLine = screen.getByText('Fly a kite');
    expect(inLine.props.style).not.toEqual(notInLine.props.style);
    expect(inLine).toHaveStyle({ fontFamily: 'BarlowCondensed_700Bold' });
    expect(notInLine).toHaveStyle({ fontFamily: 'BarlowCondensed_600SemiBold' });
    expect(screen.getByTestId('square-2')).not.toHaveStyle(
      screen.getByTestId('square-0').props.style,
    );
    // The blot stays on a done goal in a line.
    expect(screen.getByTestId('blot-2')).toBeOnTheScreen();
  });

  it('reports taps and holds by square', async () => {
    const { onPressSquare, onLongPressSquare, user } = await renderGrid();
    await user.press(screen.getByLabelText('Square 5, empty'));
    await user.longPress(screen.getByLabelText('Square 1, Fly a kite, to do'));
    expect(onPressSquare).toHaveBeenCalledWith(4);
    expect(onLongPressSquare).toHaveBeenCalledWith(0);
  });
});
