import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { createBoard, setSquareTitle, toggleSquare, type Board } from '@/board/board';
import { saveBoard } from '@/board/board-storage';
import { RATING_STORAGE_KEY } from '@/rating/rating';

import { BoardScreen } from './board-screen';

// The real sign takes itself away after a while; here it goes when pressed.
jest.mock('@/components/bingo-sign', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    BingoSign: ({ text, onDone }: { text: string; onDone: () => void }) =>
      createElement(Text, { onPress: onDone, testID: 'sign' }, text),
  };
});

function titled(count: number, done: number[]): Board {
  let board = createBoard();
  for (let i = 0; i < count; i++) board = setSquareTitle(board, i, `Goal ${i + 1}`);
  for (const i of done) board = toggleSquare(board, i);
  return board;
}

const reviews = {
  available: jest.fn(() => Promise.resolve(true)),
  ask: jest.fn(() => Promise.resolve()),
};
const quiet = { daub: () => {}, bingo: () => {}, blackout: () => {} };

/** Sealed unless `settingUp`: squares are daubed only on a sealed card. */
async function renderWith(board: Board, settingUp = false) {
  await saveBoard(settingUp ? board : { ...board, sealed: true });
  await render(<BoardScreen reviews={reviews} haptics={quiet} />);
  await screen.findByLabelText('My bingo board');
  return userEvent.setup();
}

async function daub(user: ReturnType<typeof userEvent.setup>, id: string) {
  await user.press(screen.getByTestId(id));
  await user.press(screen.getByRole('checkbox', { name: 'Done' }));
  await user.press(screen.getByRole('button', { name: 'Save' }));
}

/** The sign comes once the daub has landed and the mustard has swept the line. */
const theSign = () => screen.findByTestId('sign', {}, { timeout: 5000 });

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe('asking for a rating', () => {
  it('waits for the BINGO! sign to finish, then asks', async () => {
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    await daub(user, 'square-4');
    const sign = await theSign();
    expect(reviews.ask).not.toHaveBeenCalled();

    await user.press(sign);
    await waitFor(() => expect(reviews.ask).toHaveBeenCalledTimes(1));
    expect(await AsyncStorage.getItem(RATING_STORAGE_KEY)).not.toBeNull();
  });

  it('does not ask again at the next bingo', async () => {
    const user = await renderWith(titled(10, [0, 1, 2, 3, 5, 6, 7, 8]));
    await daub(user, 'square-4');
    await user.press(await theSign());
    await waitFor(() => expect(reviews.ask).toHaveBeenCalledTimes(1));
    await daub(user, 'square-9');
    await user.press(await theSign());
    await waitFor(() => expect(reviews.available).toHaveBeenCalledTimes(1));
    expect(reviews.ask).toHaveBeenCalledTimes(1);
  });

  it('does not ask for a goal that finishes no line', async () => {
    const user = await renderWith(titled(5, []));
    await daub(user, 'square-0');
    expect(reviews.available).not.toHaveBeenCalled();
    expect(reviews.ask).not.toHaveBeenCalled();
  });

  it('asks once the SEALED! sign has finished, the first good moment', async () => {
    const user = await renderWith(titled(25, []), true);
    // Sealed as VoiceOver does it, at once.
    await fireEvent(screen.getByRole('button', { name: 'Seal my card' }), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    const sign = await theSign();
    expect(sign).toHaveTextContent('SEALED!');
    expect(reviews.ask).not.toHaveBeenCalled();

    await user.press(sign);
    await waitFor(() => expect(reviews.ask).toHaveBeenCalledTimes(1));
    expect(await AsyncStorage.getItem(RATING_STORAGE_KEY)).not.toBeNull();
  });

  it('does not ask again at a bingo soon after sealing', async () => {
    await AsyncStorage.setItem(RATING_STORAGE_KEY, String(Date.now()));
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    await daub(user, 'square-4');
    await user.press(await theSign());
    await waitFor(() => expect(reviews.available).not.toHaveBeenCalled());
    expect(reviews.ask).not.toHaveBeenCalled();
  });
});
