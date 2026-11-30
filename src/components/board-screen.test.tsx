import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';

import {
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';
import { BOARD_STORAGE_KEY, loadBoard, saveBoard } from '@/board/board-storage';

import { BoardScreen, bingoMessage } from './board-screen';

async function renderWith(board?: Board) {
  if (board) await saveBoard(board);
  await render(<BoardScreen />);
  await screen.findByText('My Bingo Board');
  return userEvent.setup();
}

function titled(count: number): Board {
  let board = createBoard();
  for (let i = 0; i < count; i++) board = setSquareTitle(board, i, `Goal ${i + 1}`);
  return board;
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('bingoMessage', () => {
  it('says nothing without a bingo', () => {
    expect(bingoMessage(0, false)).toBeNull();
  });
  it('celebrates one line', () => {
    expect(bingoMessage(1, false)).toBe('Bingo!');
  });
  it('counts several lines', () => {
    expect(bingoMessage(3, false)).toBe('Bingo! 3 lines');
  });
  it('celebrates a blackout over a line count', () => {
    expect(bingoMessage(12, true)).toBe('Blackout! You did everything!');
  });
});

describe('BoardScreen', () => {
  it('shows 25 empty squares on first launch', async () => {
    await renderWith();
    expect(screen.getAllByRole('button')).toHaveLength(25);
    expect(screen.getByText('0 of 25 done')).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 1, empty')).toBeOnTheScreen();
  });

  it('adds a goal to an empty square and saves it', async () => {
    const user = await renderWith();
    await user.press(screen.getByLabelText('Square 1, empty'));
    await user.type(screen.getByLabelText('Goal'), 'Try pottery');
    await user.press(screen.getByText('Save'));

    expect(screen.getByLabelText('Square 1, Try pottery, to do')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();
    expect((await loadBoard()).squares[0].title).toBe('Try pottery');
  });

  it('leaves the square empty when adding is cancelled', async () => {
    const user = await renderWith();
    await user.press(screen.getByLabelText('Square 2, empty'));
    await user.type(screen.getByLabelText('Goal'), 'Never mind');
    await user.press(screen.getByText('Cancel'));

    expect(screen.getByLabelText('Square 2, empty')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem(BOARD_STORAGE_KEY)).toBeNull();
  });

  it('marks a goal done and back again', async () => {
    const user = await renderWith(titled(1));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    expect(screen.getByLabelText('Square 1, Goal 1, done')).toBeOnTheScreen();
    expect(screen.getByText('1 of 25 done')).toBeOnTheScreen();
    expect((await loadBoard()).squares[0].completedAt).not.toBeNull();

    await user.press(screen.getByLabelText('Square 1, Goal 1, done'));
    expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
    expect(screen.getByText('0 of 25 done')).toBeOnTheScreen();
  });

  it('edits an existing goal on long press', async () => {
    const user = await renderWith(titled(1));
    await user.longPress(screen.getByLabelText('Square 1, Goal 1, to do'));
    const input = screen.getByLabelText('Goal');
    expect(input.props.value).toBe('Goal 1');
    await user.clear(input);
    await user.type(input, 'See a comet');
    await user.press(screen.getByText('Save'));

    expect(screen.getByLabelText('Square 1, See a comet, to do')).toBeOnTheScreen();
  });

  it('celebrates when the fifth square in a row is completed', async () => {
    let board = titled(5);
    for (let i = 0; i < 4; i++) board = toggleSquare(board, i);
    const user = await renderWith(board);
    expect(screen.queryByText('Bingo!')).not.toBeOnTheScreen();

    await user.press(screen.getByLabelText('Square 5, Goal 5, to do'));
    expect(screen.getByText('Bingo!')).toBeOnTheScreen();
  });

  it('restores a saved board on launch', async () => {
    await renderWith(toggleSquare(titled(3), 2));
    expect(screen.getByLabelText('Square 3, Goal 3, done')).toBeOnTheScreen();
    expect(screen.getByText('1 of 25 done')).toBeOnTheScreen();
  });

  it('makes a square free, which counts for a bingo but not as a goal', async () => {
    let board = createBoard();
    for (const i of [0, 1, 2, 3]) board = toggleSquare(setSquareTitle(board, i, `Goal ${i}`), i);
    const user = await renderWith(board);
    expect(screen.getByText('4 of 25 done')).toBeOnTheScreen();

    await user.press(screen.getByLabelText('Square 5, empty'));
    await user.press(screen.getByText('Or make this a free square'));

    expect(screen.getByLabelText('Square 5, free')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();
    expect(screen.getByText('4 of 24 done')).toBeOnTheScreen();
    expect(screen.getByText('Bingo!')).toBeOnTheScreen();
    expect((await loadBoard()).squares[4].free).toBe(true);
  });

  it('opens a free square to change it, without marking it done', async () => {
    const user = await renderWith(setSquareFree(createBoard(), 6, true));
    await user.press(screen.getByLabelText('Square 7, free'));
    await user.press(screen.getByText('Make it an empty square again'));
    expect(screen.getByLabelText('Square 7, empty')).toBeOnTheScreen();
  });

  it('turns a free square into a goal', async () => {
    const user = await renderWith(setSquareFree(createBoard(), 6, true));
    await user.press(screen.getByLabelText('Square 7, free'));
    await user.type(screen.getByLabelText('Goal'), 'Fly a kite');
    await user.press(screen.getByText('Save'));
    expect(screen.getByLabelText('Square 7, Fly a kite, to do')).toBeOnTheScreen();
  });
});
