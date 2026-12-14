import { render, screen, userEvent } from '@testing-library/react-native';

import { createBoard, setSquareFree, setSquareTitle } from '@/board/board';
import { saveBoard } from '@/board/board-storage';
import { useMyCheers } from '@/friends/use-my-cheers';
import { clearDestination, openDestination } from '@/notifications/opened';

import { BoardScreen } from './board-screen';

jest.mock('@/friends/use-my-cheers', () => ({ useMyCheers: jest.fn() }));
jest.mock('expo-print', () => ({ printAsync: jest.fn(() => Promise.resolve()) }));

const mine = jest.mocked(useMyCheers);
const refresh = jest.fn();

async function renderBoard() {
  let board = setSquareTitle(createBoard(), 0, 'Fly a kite');
  board = setSquareTitle(board, 1, 'Go bowling');
  board = setSquareFree(board, 2, true);
  await saveBoard({ ...board, sealed: true });
  await render(<BoardScreen />);
  await screen.findByLabelText('My bingo board');
  return userEvent.setup();
}

beforeEach(() => {
  jest.clearAllMocks();
  clearDestination();
  mine.mockReturnValue({
    cheers: [
      { position: 0, from: 'ada', emoji: '🎉' },
      { position: 0, from: 'bob', emoji: '❤️' },
      // Left on a square that has since been made free: not shown.
      { position: 2, from: 'ada', emoji: '🔥' },
    ],
    names: new Map([['ada', 'Ada']]),
    refresh,
  });
});

describe('cheers on my own board', () => {
  it("opens a goal's details from a tapped notification, and lets go of it on closing", async () => {
    openDestination({ screen: 'board', square: 0 });
    const user = await renderBoard();
    expect(screen.getByLabelText('Ada: Party popper')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Ada: Party popper')).not.toBeOnTheScreen();
  });

  it('counts them on the squares that have a goal', async () => {
    await renderBoard();
    expect(screen.getByLabelText('Square 1, Fly a kite, to do, 2 cheers')).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 2, Go bowling, to do')).toBeOnTheScreen();
    expect(screen.getAllByTestId('cheer-pill')).toHaveLength(1);
  });

  it("says who cheered in the square's details, and looks for new ones when they open", async () => {
    const user = await renderBoard();
    await user.press(screen.getByLabelText('Square 1, Fly a kite, to do, 2 cheers'));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByText('2 cheers')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ada: Party popper')).toBeOnTheScreen();
    expect(screen.getByLabelText('A friend: Heart')).toBeOnTheScreen();
    // My own squares are not mine to cheer.
    expect(screen.queryByRole('button', { name: 'Heart' })).not.toBeOnTheScreen();
  });

  it('shows nothing about cheers on a goal without any, or on a free square', async () => {
    const user = await renderBoard();
    await user.press(screen.getByLabelText('Square 2, Go bowling, to do'));
    expect(screen.queryByTestId('square-details-more')).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Cancel' }));
    await user.press(screen.getByLabelText('Square 3, free'));
    expect(screen.queryByTestId('square-details-more')).not.toBeOnTheScreen();
  });
});
