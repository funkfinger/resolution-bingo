import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import {
  boardYear,
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';
import { loadCheers, removeCheer, sendCheer, type Cheer } from '@/friends/cheers-remote';
import { announce } from '@/notifications/notifications';
import { loadFriendBoard } from '@/friends/friend-board';
import { lightPalette } from '@/theme';

import { FRIEND_NOT_SEALED, FriendBoard, friendBoardTitle, possessive } from './friend-board';

jest.mock('@/notifications/notifications', () => ({ announce: jest.fn(async () => {}) }));
jest.mock('@/friends/friend-board', () => ({ loadFriendBoard: jest.fn() }));
jest.mock('@/friends/cheers-remote', () => ({
  ...jest.requireActual<typeof import('@/friends/cheers-remote')>('@/friends/cheers-remote'),
  loadCheers: jest.fn(),
  sendCheer: jest.fn(),
  removeCheer: jest.fn(),
}));

const load = jest.mocked(loadFriendBoard);
const loadTheCheers = jest.mocked(loadCheers);
const send = jest.mocked(sendCheer);
const remove = jest.mocked(removeCheer);
const client = {} as SupabaseClient;
const ada = { id: 'ada', name: 'Ada' };

/** A top row of four done goals and a free square: one bingo. */
function adasBoard(): Board {
  let board = createBoard();
  ['Fly a kite', 'Go bowling', 'Bake bread', 'See the sea'].forEach((goal, index) => {
    board = toggleSquare(setSquareTitle(board, index, goal), index);
  });
  board = setSquareFree(board, 4, true);
  return { ...setSquareTitle(board, 7, 'Learn three chords on the ukulele'), sealed: true };
}

async function renderBoard(board: Board | null = adasBoard(), friend = ada) {
  load.mockResolvedValue(board === null ? null : { id: 'b1', board });
  const onBack = jest.fn();
  await render(<FriendBoard
      client={client}
      userId="me"
      friend={friend}
      onBack={onBack}
      onRemoved={jest.fn()}
    />);
  await screen.findByText(`${possessive(friend.name)} card`);
  return { user: userEvent.setup(), onBack };
}

beforeEach(() => {
  jest.clearAllMocks();
  loadTheCheers.mockResolvedValue([]);
  send.mockResolvedValue();
  remove.mockResolvedValue();
});

describe('possessive and friendBoardTitle', () => {
  it('copes with names ending in s and with no name', () => {
    expect(possessive('Ada')).toBe("Ada's");
    expect(possessive('Chris')).toBe("Chris'");
    expect(possessive('')).toBe("Your friend's");
    expect(friendBoardTitle('Ada', 2027)).toBe("Ada's Goals 2027");
  });
});

describe('a friend still setting up their card', () => {
  it('says it is not sealed yet, and shows no daubs or bingos', async () => {
    const { sealed: _sealed, ...unsealed } = adasBoard();
    await renderBoard(unsealed);
    expect(screen.getByText(FRIEND_NOT_SEALED)).toBeOnTheScreen();
    expect(screen.getByText('0 of 24 done')).toBeOnTheScreen();
  });

  it('says nothing of it once sealed', async () => {
    await renderBoard();
    expect(screen.queryByText(FRIEND_NOT_SEALED)).toBeNull();
  });
});

describe('FriendBoard', () => {
  it("asks for this year's board of that friend", async () => {
    await renderBoard();
    await screen.findByTestId('board-card');
    expect(load).toHaveBeenCalledWith(client, 'ada', boardYear());
  });

  it('shows whose card it is, its name, the count and the bingo', async () => {
    await renderBoard({ ...adasBoard(), title: 'Year of Yes' });
    expect(await screen.findByRole('header', { name: 'Year of Yes' })).toBeOnTheScreen();
    expect(screen.getByText("Ada's card")).toBeOnTheScreen();
    expect(screen.getByText('4 of 24 done • 1 bingo')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^square-\d+$/)).toHaveLength(25);
  });

  it('calls an unnamed board after the friend', async () => {
    await renderBoard();
    expect(await screen.findByRole('header', { name: friendBoardTitle('Ada') })).toBeOnTheScreen();
  });

  it('is the card as its owner sees it, but daubed in blue', async () => {
    await renderBoard();
    const card = await screen.findByTestId('board-card');
    expect(StyleSheet.flatten(card.props.style).backgroundColor).toBe(lightPalette.squareBorder);
    expect(screen.getByText('Learn three chords on the ukulele')).toHaveStyle({
      color: lightPalette.squareText,
    });
    const blot = screen.getByTestId('blot-0');
    expect(StyleSheet.flatten(blot.props.style).backgroundColor).toBe(lightPalette.friendDone);
    expect(within(blot).getByText('Fly a kite')).toHaveStyle({
      color: lightPalette.friendDoneText,
    });
  });

  it('shows a goal in full when tapped, with nothing to change', async () => {
    const { user } = await renderBoard();
    await user.press(await screen.findByTestId('square-7'));
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent(
      'Learn three chords on the ukulele',
    );
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Not done yet');
    expect(screen.queryByRole('button', { name: 'Mark done' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('square-details-goal')).not.toBeOnTheScreen();
  });

  it('leaves a done goal done when tapped or held', async () => {
    const { user } = await renderBoard();
    await user.press(await screen.findByTestId('square-0'));
    await user.press(screen.getByRole('button', { name: 'Close' }));
    await user.longPress(screen.getByTestId('square-0'));
    expect(screen.queryByRole('button', { name: 'Not done yet' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByTestId('blot-0')).toBeOnTheScreen();
    expect(screen.getByText('4 of 24 done • 1 bingo')).toBeOnTheScreen();
  });

  it('explains a free square and does nothing for an empty one', async () => {
    const { user } = await renderBoard();
    await user.press(await screen.findByTestId('square-20'));
    expect(screen.queryByTestId('square-details-goal')).not.toBeOnTheScreen();
    await user.press(screen.getByTestId('square-4'));
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent(/No goal needed/);
  });

  it('says so kindly when the friend has no card yet', async () => {
    await renderBoard(null);
    expect(await screen.findByText(/No card here yet/)).toBeOnTheScreen();
    expect(screen.queryByTestId('board-card')).not.toBeOnTheScreen();
  });

  it('stands in for a name the friend has not got yet', async () => {
    await renderBoard(adasBoard(), { id: 'x', name: '' });
    expect(screen.getByText("Your friend's card")).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: friendBoardTitle('') })).toBeOnTheScreen();
  });

  it('goes back to the friends list', async () => {
    const { user, onBack } = await renderBoard();
    await user.press(screen.getByRole('button', { name: 'Back to friends' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('offers another go when the server cannot be reached, and loads on the second try', async () => {
    load.mockRejectedValueOnce(new Error('offline'));
    const onBack = jest.fn();
    await render(
      <FriendBoard client={client} userId="me" friend={ada} onBack={onBack} onRemoved={jest.fn()} />,
    );
    expect(await screen.findByText(/couldn't reach the server/)).toBeOnTheScreen();
    load.mockResolvedValue({ id: 'b1', board: adasBoard() });
    await userEvent.setup().press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('board-card')).toBeOnTheScreen();
    expect(load).toHaveBeenCalledTimes(2);
  });

  describe('cheers', () => {
    const others: Cheer[] = [
      { position: 7, from: 'bob', emoji: '🎉' },
      { position: 7, from: 'cy', emoji: '🎉' },
      { position: 0, from: 'bob', emoji: '❤️' },
    ];

    async function openGoal(cheers: Cheer[] = others) {
      loadTheCheers.mockResolvedValue(cheers);
      const { user } = await renderBoard();
      await screen.findByLabelText(/Learn three chords on the ukulele, to do/);
      await user.press(screen.getByTestId('square-7'));
      return user;
    }

    it("asks for the board's cheers once the board is there", async () => {
      await renderBoard();
      await screen.findByTestId('board-card');
      expect(loadTheCheers).toHaveBeenCalledWith(client, 'b1');
    });

    it('says how many cheers a square has', async () => {
      loadTheCheers.mockResolvedValue(others);
      await renderBoard();
      expect(
        await screen.findByLabelText(
          'Square 8, Learn three chords on the ukulele, to do, 2 cheers',
        ),
      ).toBeOnTheScreen();
      expect(screen.getByLabelText('Square 1, Fly a kite, done, 1 cheer')).toBeOnTheScreen();
      expect(screen.getAllByTestId('cheer-pill')).toHaveLength(2);
    });

    it('offers the five cheers on a goal, done or not, and none on a free square', async () => {
      const user = await openGoal();
      expect(screen.getByText('Tap one to cheer Ada on.')).toBeOnTheScreen();
      expect(screen.getByTestId('cheer-count-🎉')).toHaveTextContent('2');
      await user.press(screen.getByRole('button', { name: 'Close' }));
      await user.press(screen.getByTestId('square-0'));
      expect(screen.getByRole('button', { name: 'Heart' })).toBeOnTheScreen();
      await user.press(screen.getByRole('button', { name: 'Close' }));
      await user.press(screen.getByTestId('square-4'));
      expect(screen.queryByRole('button', { name: 'Heart' })).not.toBeOnTheScreen();
    });

    it('sends my cheer, shows it at once and counts it on the card', async () => {
      const user = await openGoal();
      await user.press(screen.getByRole('button', { name: 'Fire' }));
      expect(send).toHaveBeenCalledWith(client, 'b1', 7, 'me', '🔥');
      expect(screen.getByRole('button', { name: 'Fire' })).toBeSelected();
      expect(screen.getByText('You sent 🔥. Tap it again to take it back.')).toBeOnTheScreen();
      await user.press(screen.getByRole('button', { name: 'Close' }));
      expect(screen.getByLabelText(/ukulele, to do, 3 cheers/)).toBeOnTheScreen();
      // Their phone hears about it, once the cheer is in.
      expect(announce).toHaveBeenCalledWith(client, { kind: 'cheer', board: 'b1', square: 7 });
    });

    it('changes my cheer and takes it back', async () => {
      const user = await openGoal([...others, { position: 7, from: 'me', emoji: '🔥' }]);
      await screen.findByText('You sent 🔥. Tap it again to take it back.');
      await user.press(screen.getByRole('button', { name: 'Clapping' }));
      expect(send).toHaveBeenCalledWith(client, 'b1', 7, 'me', '👏');
      expect(screen.getByRole('button', { name: 'Fire' })).not.toBeSelected();
      await user.press(screen.getByRole('button', { name: 'Clapping' }));
      expect(remove).toHaveBeenCalledWith(client, 'b1', 7, 'me');
      // Taking a cheer back is not news.
      expect(announce).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Tap one to cheer Ada on.')).toBeOnTheScreen();
    });

    it('puts things back and says so kindly when a cheer does not get through', async () => {
      send.mockRejectedValue(new Error('offline'));
      const user = await openGoal();
      await user.press(screen.getByRole('button', { name: 'Fire' }));
      expect(await screen.findByText(/That cheer didn't get through/)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Fire' })).not.toBeSelected();
      // The next try clears the message.
      send.mockResolvedValue();
      await user.press(screen.getByRole('button', { name: 'Fire' }));
      expect(screen.queryByText(/That cheer didn't get through/)).not.toBeOnTheScreen();
    });

    it('still shows the card when its cheers cannot be loaded', async () => {
      loadTheCheers.mockRejectedValue(new Error('offline'));
      await renderBoard();
      expect(await screen.findByTestId('board-card')).toBeOnTheScreen();
      expect(screen.queryByTestId('cheer-pill')).not.toBeOnTheScreen();
    });
  });
});

describe('remove and report', () => {
  it('are in reach under the card, and when there is no card', async () => {
    await renderBoard();
    expect(screen.getByRole('button', { name: 'Remove friend' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Report' })).toBeOnTheScreen();
  });

  it('are in reach when the friend has no card', async () => {
    await renderBoard(null);
    expect(screen.getByRole('button', { name: 'Remove friend' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Report' })).toBeOnTheScreen();
  });
});
