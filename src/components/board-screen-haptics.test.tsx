import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';

import { createBoard, setSquareTitle, toggleSquare, type Board } from '@/board/board';
import { loadBoard, saveBoard } from '@/board/board-storage';
import { saveBoardView } from '@/board/board-view';
import { type Haptics } from '@/haptics/haptics';
import { lightPalette } from '@/theme';

import { BoardScreen } from './board-screen';

jest.mock('@/components/bingo-sign', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    BingoSign: ({ text, onDone }: { text: string; onDone: () => void }) =>
      createElement(Text, { onPress: onDone, testID: 'sign' }, text),
  };
});

/** A sealed card, being played, with its first `count` squares goals and `done` of them done. */
function titled(count: number, done: number[] = []): Board {
  let board = createBoard();
  for (let i = 0; i < count; i++) board = setSquareTitle(board, i, `Goal ${i + 1}`);
  for (const i of done) board = toggleSquare(board, i);
  return { ...board, sealed: true };
}

/** The same card being set up, where squares are moved. */
function settingUp(count: number): Board {
  const { sealed: _sealed, ...board } = titled(count);
  return board;
}

let felt: string[];
let heard: string[];
const sounds = { daub: () => heard.push('thump'), yay: () => heard.push('yay') };
const haptics: Haptics = {
  daub: () => felt.push('daub'),
  bingo: () => felt.push('bingo'),
  blackout: () => felt.push('blackout'),
};

async function renderWith(board: Board) {
  await saveBoard(board);
  await render(<BoardScreen haptics={haptics} sounds={sounds} />);
  await screen.findByLabelText('My bingo board');
  return userEvent.setup();
}

const hidden = { includeHiddenElements: true };
const palette = lightPalette;
const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.press(screen.getByRole('button', { name }));
/** Ticks or unticks Done in a goal's details. */
const tick = (user: ReturnType<typeof userEvent.setup>) =>
  user.press(screen.getByRole('checkbox', { name: 'Done' }));

beforeEach(async () => {
  felt = [];
  heard = [];
  await AsyncStorage.clear();
});

afterEach(() => jest.restoreAllMocks());

describe('the daub landing', () => {
  it('waits for Save: the card behind the details is not daubed yet', async () => {
    const user = await renderWith(titled(5));
    await user.press(screen.getByTestId('square-0'));
    await tick(user);

    // Ticked in the details, but nothing has landed on the card.
    expect(screen.getByRole('checkbox', { name: 'Done' })).toBeChecked();
    expect(screen.queryByTestId('blot-0', hidden)).toBeNull();
    expect(screen.getByText(/0 of 25 done/, hidden)).toBeTruthy();
    expect(felt).toEqual([]);
    expect(heard).toEqual([]);

    await press(user, 'Save');
    expect(screen.getByText(/1 of 25 done/)).toBeOnTheScreen();
    // The blot arrives on the card. How it drops in is `landing-blot.test.tsx`'s: read here, its
    // first frame raced the clock and was sometimes over on a slow CI runner (2026-12-13).
    expect(screen.getByTestId('blot-0')).toBeOnTheScreen();
    expect(felt).toEqual(['daub']);
    expect(heard).toEqual(['thump']);
  });

  it('flicks ink from the blot as it lands, and only then', async () => {
    // Held mid-flight: the specks are gone in 420 ms, which a slow CI runner could miss (2026-12-13).
    const never = { start: () => {}, stop: () => {}, reset: () => {} };
    jest.spyOn(Animated, 'timing').mockReturnValue(never);
    jest.spyOn(Animated, 'spring').mockReturnValue(never);
    const user = await renderWith(titled(5, [1]));
    expect(screen.queryAllByTestId('ink-speck')).toHaveLength(0);
    await user.press(screen.getByTestId('square-0'));
    await tick(user);
    await press(user, 'Save');
    expect(await screen.findAllByTestId('ink-speck')).not.toHaveLength(0);
  });

  it('settles into a blot like any other', async () => {
    const user = await renderWith(titled(5, [1]));
    await user.press(screen.getByTestId('square-0'));
    await tick(user);
    await press(user, 'Save');
    const settled = () => StyleSheet.flatten(screen.getByTestId('blot-0').props.style);
    await waitFor(() => expect(settled().opacity).toBeUndefined(), { timeout: 4000 });
    expect(settled().transform).toEqual(
      StyleSheet.flatten(screen.getByTestId('blot-1').props.style).transform.map((part: object) =>
        'rotate' in part ? { rotate: expect.any(String) } : part,
      ),
    );
  });

  it('is not felt for rewording a goal while the card is set up', async () => {
    const user = await renderWith(settingUp(5));
    await user.press(screen.getByTestId('square-0'));
    await user.type(screen.getByLabelText('Goal'), '!');
    await press(user, 'Save');
    expect(felt).toEqual([]);
    expect(heard).toEqual([]);
    expect(screen.getByLabelText('Square 1, Goal 1!, to do')).toBeOnTheScreen();
  });

  it('is not felt for looking at a goal, or at one already done', async () => {
    const user = await renderWith(titled(5, [1]));
    await user.press(screen.getByTestId('square-0'));
    await press(user, 'Save');
    await user.press(screen.getByTestId('square-1'));
    await press(user, 'Cancel');
    expect(felt).toEqual([]);
    expect(heard).toEqual([]);
    // A blot that was there is not dropped again.
    expect(StyleSheet.flatten(screen.getByTestId('blot-1').props.style).opacity).toBeUndefined();
  });

  it('is not felt when the daub is taken back', async () => {
    const user = await renderWith(titled(5, [1]));
    await user.press(screen.getByTestId('square-1'));
    await tick(user);
    await press(user, 'Save');
    expect(felt).toEqual([]);
    expect(heard).toEqual([]);
    expect(screen.queryByTestId('blot-1')).toBeNull();
  });

  it('is not felt for a goal marked done and straight back', async () => {
    const user = await renderWith(titled(5));
    await user.press(screen.getByTestId('square-0'));
    await tick(user);
    await tick(user);
    await press(user, 'Save');
    expect(felt).toEqual([]);
    expect(screen.queryByTestId('blot-0')).toBeNull();
    expect(screen.getByText(/0 of 25 done/)).toBeOnTheScreen();
  });

  it('is felt in the list as well, where there is no blot to drop', async () => {
    await saveBoardView('list');
    const user = await renderWith(titled(5));
    await user.press(screen.getByTestId('row-0'));
    await tick(user);
    await press(user, 'Save');
    expect(felt).toEqual(['daub']);
  });
});

describe('a sign that is earned', () => {
  it('sweeps the line once the daub lands, with a stronger tap, then the sign and a cheer', async () => {
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    const mustard = (index: number) =>
      StyleSheet.flatten(screen.getByTestId(`square-${index}`).props.style).backgroundColor ===
      palette.bingo;
    await user.press(screen.getByTestId('square-4'));
    await tick(user);
    // The line is not drawn on the card, nor counted, until the daub lands.
    expect(screen.getByText(/4 of 25 done$/, hidden)).toBeTruthy();
    await press(user, 'Save');
    expect(felt).toEqual(['daub']);
    // Counted at once, but not mustard while the daub is still dropping.
    expect(screen.getByText(/5 of 25 done • 1 bingo/)).toBeOnTheScreen();
    expect([0, 1, 2, 3, 4].some(mustard)).toBe(false);
    await waitFor(() => expect(felt).toEqual(['daub', 'bingo']), { timeout: 5000 });
    await screen.findByTestId('sign', {}, { timeout: 5000 });
    expect([0, 1, 2, 3, 4].every(mustard)).toBe(true);
    // A thump for the daub, then a cheer with the sign.
    expect(heard).toEqual(['thump', 'yay']);
  });

  it.each([
    ['after the sign has gone', true],
    ['while the sign is still up', false],
  ])('is felt again for the same line, taken back and done again %s', async (_, waitForSign) => {
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    const daub = async () => {
      await user.press(screen.getByTestId('square-4'));
      await tick(user);
      await press(user, 'Save');
    };
    await daub();
    await waitFor(() => expect(felt).toEqual(['daub', 'bingo']), { timeout: 5000 });
    const sign = await screen.findByTestId('sign', {}, { timeout: 5000 });
    if (waitForSign) await user.press(sign);
    await user.press(screen.getByTestId('square-4'));
    await tick(user);
    await press(user, 'Save');
    await daub();
    await waitFor(() => expect(felt).toEqual(['daub', 'bingo', 'daub', 'bingo']), {
      timeout: 5000,
    });
    await waitFor(() => expect(heard).toEqual(['thump', 'yay', 'thump', 'yay']), {
      timeout: 5000,
    });
  });

  it('gives the success one for a blackout', async () => {
    const all = Array.from({ length: 24 }, (_, i) => i);
    const user = await renderWith(titled(25, all));
    await user.press(screen.getByTestId('square-24'));
    await tick(user);
    await press(user, 'Save');
    await waitFor(() => expect(felt).toEqual(['daub', 'blackout']), { timeout: 5000 });
    await waitFor(() => expect(heard).toEqual(['thump', 'yay']), { timeout: 5000 });
  });

  it('shows the sign straight away in the list, where there is no daub to land', async () => {
    await saveBoardView('list');
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    await user.press(screen.getByTestId('row-4'));
    await tick(user);
    await press(user, 'Save');
    expect(screen.getByTestId('sign')).toBeOnTheScreen();
    await waitFor(() => expect(felt).toEqual(['daub', 'bingo']));
    expect(heard).toEqual(['thump', 'yay']);
  });

  it('turns the line mustard at once, with reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    await user.press(screen.getByTestId('square-4'));
    await tick(user);
    await press(user, 'Save');
    await screen.findByTestId('sign', {}, { timeout: 2000 });
    expect(felt).toEqual(['daub', 'bingo']);
    jest.restoreAllMocks();
  });

  it('gives nothing more if the screen has gone by then', async () => {
    const user = await renderWith(titled(5, [0, 1, 2, 3]));
    await user.press(screen.getByTestId('square-4'));
    await tick(user);
    await press(user, 'Save');
    await screen.unmount();
    await new Promise((done) => setTimeout(done, 400));
    expect(felt).toEqual(['daub']);
    expect(heard).toEqual(['thump']);
  });
});

describe('moving a square on the card', () => {
  it('picks a held square up with a light tap, and plays nothing more', async () => {
    await renderWith(settingUp(3));
    await fireEvent(screen.getByTestId('square-0'), 'longPress');
    expect(felt).toEqual(['daub']);
    expect(heard).toEqual([]);
    expect(screen.getByTestId('lifted-0')).toBeOnTheScreen();
  });

  it('swaps two squares on the card and keeps them that way', async () => {
    await renderWith(settingUp(3));
    await fireEvent(screen.getByTestId('square-0'), 'accessibilityAction', {
      nativeEvent: { actionName: 'moveRight' },
    });
    await screen.findByLabelText('Square 1, Goal 2, to do');
    expect(screen.getByLabelText('Square 2, Goal 1, to do')).toBeOnTheScreen();
    expect((await loadBoard()).squares[1].title).toBe('Goal 1');
    expect(felt).toEqual([]);
  });
});
