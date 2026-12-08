/**
 * Every screen on a window wider than a phone (an iPad): what is on it stays
 * in a column in the middle, phone-wide except for the board. See `src/layout.ts`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet, useWindowDimensions } from 'react-native';

import { useAccount } from '@/account/use-user-id';
import { PHONE_WIDTH } from '@/layout';

import { AccountScreen } from './account-screen';
import { BoardScreen } from './board-screen';
import { ConnectScreen } from './connect-screen';
import { FriendsScreen } from './friends-screen';
import { IntroScreens } from './intro-screens';
import { MenuBar } from './menu-bar';
import { SquareDetails } from './square-details';
import { SquareEditor } from './square-editor';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn(), useUserId: jest.fn() }));

/** An 11-inch iPad and an iPhone, both in portrait. */
const IPAD = 834;
const PHONE = 390;

const atWidth = (width: number) =>
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 1194, scale: 2, fontScale: 1 });

type Node = { props: { style?: unknown; contentContainerStyle?: unknown }; parent: Node | null };
type Padded = { paddingHorizontal?: number } | undefined;

/** The side padding of the nearest thing at or above `node` that sets one. */
function sidePadding(node: Node | null): number {
  for (let at = node; at !== null; at = at.parent) {
    // A scrolling screen pads what scrolls, not the scroller.
    for (const style of [at.props.style, at.props.contentContainerStyle]) {
      const padding = StyleSheet.flatten(style as never) as Padded;
      if (typeof padding?.paddingHorizontal === 'number') return padding.paddingHorizontal;
    }
  }
  throw new Error('nothing here sets a side padding');
}

const hidden = { includeHiddenElements: true };

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.mocked(useAccount).mockReturnValue(null);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

describe('the board screen', () => {
  async function boardPadding(width: number) {
    atWidth(width);
    await render(<BoardScreen />);
    await screen.findByLabelText('My bingo board');
    return sidePadding(screen.getByTestId('board-screen'));
  }

  it('keeps its 21pt margins on a phone', async () => {
    expect(await boardPadding(PHONE)).toBe(21);
  });

  it("gives the card a wider column on an iPad, half the window's height, so it reaches the bottom", async () => {
    const padding = await boardPadding(IPAD);
    // The column is 597pt of the 834 (half of 1194), with the usual 21pt inside it.
    expect(padding).toBe(118 + 21);
    // The banner, title, count, card and hint all sit between these margins.
    expect(IPAD - 2 * padding).toBeGreaterThan(PHONE_WIDTH - 2 * 21);
    expect(screen.getAllByRole('button', { name: /^Square \d+/ })).toHaveLength(25);
  });
});

describe('the other screens on an iPad', () => {
  beforeEach(() => atWidth(IPAD));

  it('holds the square details to a phone-wide card', async () => {
    await render(
      <SquareDetails
        square={{ title: 'Fly a kite', completedAt: null }}
        index={0}
        onToggleDone={jest.fn()}
        onEdit={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    const padding = sidePadding(screen.getByTestId('square-details-top'));
    expect(IPAD - 2 * padding).toBe(PHONE_WIDTH - 2 * 24);
  });

  it('holds the goal editor to a phone-wide dialog', async () => {
    await render(<SquareEditor initialTitle="" onSave={jest.fn()} onCancel={jest.fn()} />);
    expect(sidePadding(screen.getByLabelText('Edit square'))).toBe(24 + 197);
  });

  it('sizes the splash letters for the column, not the screen', async () => {
    await render(<IntroScreens offerConnect onDone={jest.fn()} onConnect={jest.fn()} />);
    expect(sidePadding(screen.getByRole('header', { name: 'Bingo' }))).toBe(16 + 197);
    const letter = StyleSheet.flatten(screen.getAllByText('B', hidden)[0].props.style);
    expect(letter.fontSize).toBeCloseTo((PHONE_WIDTH - 32) / 5);
  });

  it('holds Connect! to the column', async () => {
    await render(<ConnectScreen client={null} onDone={jest.fn()} />);
    expect(sidePadding(screen.getByRole('header', { name: 'Connect!' }))).toBe(21 + 197);
  });

  it('holds Account to the column', async () => {
    await render(<AccountScreen client={null} onLeave={jest.fn()} />);
    expect(sidePadding(screen.getByRole('header', { name: 'Account' }))).toBe(21 + 197);
  });

  it('holds Friends to the column', async () => {
    await render(<FriendsScreen client={null} />);
    expect(sidePadding(screen.getByRole('header', { name: 'Friends' }))).toBe(21 + 197);
  });

  it('keeps the menu’s items under the column while the bar runs edge to edge', async () => {
    await render(<MenuBar routes={['index', 'connect']} current="index" onGo={jest.fn()} />);
    expect(sidePadding(screen.getByRole('tab', { name: 'Board' }))).toBe(197);
  });
});

describe('the other screens on a phone', () => {
  it('leaves the menu alone', async () => {
    atWidth(PHONE);
    await render(<MenuBar routes={['index', 'connect']} current="index" onGo={jest.fn()} />);
    expect(sidePadding(screen.getByRole('tab', { name: 'Board' }))).toBe(0);
  });
});
