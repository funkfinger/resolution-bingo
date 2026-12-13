import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent } from '@testing-library/react-native';

import { createBoard, setSquareTitle, toggleSquare } from '@/board/board';
import { saveBoard } from '@/board/board-storage';
import { type Camera } from '@/photo/camera';
import { PHOTO_COPY, type Photo } from '@/photo/photo';

import { BoardScreen } from './board-screen';

jest.mock('expo-print', () => ({ printAsync: jest.fn(() => Promise.resolve()) }));

// The real board, with what the screen asks of it written down.
const mockToggled = jest.fn();
const mockTold = jest.fn();
jest.mock('@/board/use-board', () => {
  const actual = jest.requireActual<typeof import('@/board/use-board')>('@/board/use-board');
  return {
    useBoard: (...given: Parameters<typeof actual.useBoard>) => {
      const real = actual.useBoard(...given);
      return {
        ...real,
        toggle: (index: number, quiet?: boolean) => {
          mockToggled(index, quiet);
          real.toggle(index, quiet);
        },
        tellFriends: (index: number, photo: boolean) => {
          mockTold(index, photo);
          real.tellFriends(index, photo);
        },
      };
    },
  };
});

const kite: Photo = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
const camera: Camera = {
  take: jest.fn(async () => ({ kind: 'photo' as const, photo: kite })),
  choose: jest.fn(async () => ({ kind: 'photo' as const, photo: kite })),
  copy: jest.fn(async () => kite),
};

/** "Fly a kite" is to do; "Go bowling" is done. */
async function renderBoard() {
  let board = setSquareTitle(createBoard(), 0, 'Fly a kite');
  board = toggleSquare(setSquareTitle(board, 1, 'Go bowling'), 1);
  await saveBoard(board);
  await render(<BoardScreen camera={camera} />);
  await screen.findByLabelText('My bingo board');
  return userEvent.setup();
}

const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.press(screen.getByRole('button', { name }));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe('telling friends about a goal marked done', () => {
  it('waits until the details close, and says it has a photo when one was added', async () => {
    const user = await renderBoard();
    await user.press(screen.getByLabelText(/Fly a kite/));
    await press(user, 'Mark done');
    // Marked done quietly: nothing is said while the details are open.
    expect(mockToggled).toHaveBeenCalledWith(0, true);
    expect(mockTold).not.toHaveBeenCalled();

    await press(user, PHOTO_COPY.take);
    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    expect(mockTold).not.toHaveBeenCalled();

    await press(user, 'Close');
    expect(mockTold).toHaveBeenCalledWith(0, true);
  });

  it('says there is no photo when none was added', async () => {
    const user = await renderBoard();
    await user.press(screen.getByLabelText(/Fly a kite/));
    await press(user, 'Mark done');
    await press(user, 'Close');
    expect(mockTold).toHaveBeenCalledWith(0, false);
  });

  it('lets go of it when the details are left for the editor', async () => {
    const user = await renderBoard();
    await user.press(screen.getByLabelText(/Fly a kite/));
    await press(user, 'Mark done');
    await press(user, 'Edit');
    expect(mockTold).toHaveBeenCalledWith(0, false);
  });

  it('takes a daub back out loud: there is nothing to wait for', async () => {
    const user = await renderBoard();
    await user.press(screen.getByLabelText(/Go bowling/));
    await press(user, 'Not done yet');
    expect(mockToggled).toHaveBeenCalledWith(1, false);
  });
});
