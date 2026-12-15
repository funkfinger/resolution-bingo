import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import {
  Alert,
  AppState,
  Keyboard,
  Share,
  StyleSheet,
  type AlertButton,
  type AppStateStatus,
} from 'react-native';

import { useAccount } from '@/account/use-user-id';
import { createBoard, setSquareTitle } from '@/board/board';
import { loadFriendBoard } from '@/friends/friend-board';
import {
  acceptInvite,
  loadMyFriends,
  removeFriend,
  type MyFriends,
} from '@/friends/friends-remote';

import { announce, notNow } from '@/notifications/notifications';
import { clearDestination, openDestination } from '@/notifications/opened';
import { clearInvite, offerInvite, waitingInvite } from '@/friends/invited';
import { INVITE_COPY } from './invite-dialog';
import { tappedAgain } from '@/menu-again';
import { fonts, lightPalette } from '@/theme';

import {
  CODE_PLACEHOLDER,
  FriendsScreen,
  INVITE_WAITING,
  UNNAMED_FRIEND,
  friendsMessage,
  removedMessage,
  shareMessage,
} from './friends-screen';

jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn() }));
jest.mock('@/friends/friends-remote', () => ({
  ...jest.requireActual<typeof import('@/friends/friends-remote')>('@/friends/friends-remote'),
  loadMyFriends: jest.fn(),
  acceptInvite: jest.fn(),
  removeFriend: jest.fn(),
}));

jest.mock('@/notifications/notifications', () => ({
  ...jest.requireActual<typeof import('@/notifications/notifications')>(
    '@/notifications/notifications',
  ),
  announce: jest.fn(async () => {}),
}));
jest.mock('@/friends/friend-board', () => ({ loadFriendBoard: jest.fn() }));
jest.mock('@/friends/cheers-remote', () => ({
  ...jest.requireActual<typeof import('@/friends/cheers-remote')>('@/friends/cheers-remote'),
  loadCheers: jest.fn().mockResolvedValue([]),
}));

const account = jest.mocked(useAccount);
const loadBoard = jest.mocked(loadFriendBoard);
const load = jest.mocked(loadMyFriends);
const accept = jest.mocked(acceptInvite);
const client = {} as SupabaseClient;

const alone: MyFriends = { code: 'AB12CD34EF', friends: [] };
const withAda: MyFriends = {
  code: 'AB12CD34EF',
  friends: [{ id: 'ada', name: 'Ada' }],
};

let share: jest.SpyInstance;
// What listens for the app coming back to the front.
let heard: ((state: AppStateStatus) => void)[];

beforeEach(async () => {
  jest.clearAllMocks();
  // An answer about notifications is kept on the phone; each test starts unasked.
  await AsyncStorage.clear();
  clearDestination();
  clearInvite();
  account.mockReturnValue('me');
  load.mockResolvedValue(alone);
  heard = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    heard.push(listener as (state: AppStateStatus) => void);
    return { remove: () => {} } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
});

async function renderReady() {
  await render(<FriendsScreen client={client} />);
  await screen.findByText('AB12C D34EF');
  return userEvent.setup();
}

async function enterCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.type(screen.getByLabelText("Friend's invite code"), code);
  await user.press(screen.getByRole('button', { name: 'Add friend' }));
}

describe('shareMessage', () => {
  it('carries the code in one piece, so it can be copied in one go', () => {
    expect(shareMessage('AB12CD34EF')).toBe(
      'Be my friend on Funkfinger Bingo! Tap https://bingo.funkfinger.com/invite#AB12CD34EF ' +
        'or type in my invite code: AB12CD34EF',
    );
  });
});

describe('friendsMessage', () => {
  it('celebrates a new friend by name', () => {
    expect(friendsMessage({ id: 'a', name: 'Ada' }, false)).toBe('You and Ada are friends now! 🎉');
  });
  it('copes with a friend who has no name, or is missing from the list', () => {
    expect(friendsMessage({ id: 'a', name: '' }, false)).toMatch(/You and your friend are friends/);
    expect(friendsMessage(undefined, false)).toMatch(/You and your friend are friends/);
  });
  it('is relaxed about a code entered twice', () => {
    expect(friendsMessage({ id: 'a', name: 'Ada' }, true)).toBe(
      'You and Ada are already friends. Nothing more to do!',
    );
  });
});

describe('FriendsScreen', () => {
  it('points to Connect! when there is no backend', async () => {
    await render(<FriendsScreen />);
    expect(screen.getByText(/Friends are for connected boards/)).toBeOnTheScreen();
    expect(load).not.toHaveBeenCalled();
  });

  it('points a signed-out person to Connect!, without loading anything', async () => {
    account.mockReturnValue(null);
    await render(<FriendsScreen client={client} />);
    expect(screen.getByText(/Tap Connect! below/)).toBeOnTheScreen();
    expect(load).not.toHaveBeenCalled();
  });

  it('waits quietly while the stored session is being read', async () => {
    account.mockReturnValue(undefined);
    await render(<FriendsScreen client={client} />);
    expect(screen.getByLabelText('Loading your friends')).toBeOnTheScreen();
    expect(screen.queryByText(/Tap Connect! below/)).not.toBeOnTheScreen();
  });

  it('shows my code, readable on screen and spelled out for a screen reader', async () => {
    await renderReady();
    expect(load).toHaveBeenCalledWith(client, 'me');
    expect(screen.getByLabelText('Your invite code: A B 1 2 C D 3 4 E F')).toBeOnTheScreen();
    // One line at any text size: shrunk to fit, never wrapped.
    expect(screen.getByText('AB12C D34EF').props).toMatchObject({
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
    });
    expect(screen.getByText(/Nobody here yet/)).toBeOnTheScreen();
  });

  it('copies my code when it is tapped, as it is typed in', async () => {
    load.mockResolvedValue({ code: 'AB12CD34EF', friends: [] });
    const copy = jest.fn(async () => true);
    await render(<FriendsScreen client={client} clipboard={{ copy }} />);
    await userEvent
      .setup()
      .press(await screen.findByRole('button', { name: 'Your invite code: A B 1 2 C D 3 4 E F' }));
    expect(copy).toHaveBeenCalledWith('AB12CD34EF');
    expect(await screen.findByText('Copied!')).toBeOnTheScreen();
  });

  it("opens a friend's card from the list, and comes back", async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue({ id: 'b1', board: setSquareTitle(createBoard(), 0, 'Fly a kite') });
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: 'Ada' }));
    expect(loadBoard).toHaveBeenCalledWith(client, 'ada', expect.any(Number));
    expect(await screen.findByText('Fly a kite')).toBeOnTheScreen();
    expect(screen.queryByText('AB12C D34EF')).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Back to friends' }));
    expect(screen.getByText('AB12C D34EF')).toBeOnTheScreen();
  });

  it("goes back to the list from a friend's card when Friends is tapped in the menu", async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue({ id: 'b1', board: setSquareTitle(createBoard(), 0, 'Fly a kite') });
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: 'Ada' }));
    expect(await screen.findByText('Fly a kite')).toBeOnTheScreen();
    // Another place tapped again changes nothing here.
    await act(async () => tappedAgain('account'));
    expect(screen.getByText('Fly a kite')).toBeOnTheScreen();
    await act(async () => tappedAgain('friends'));
    expect(screen.getByText('AB12C D34EF')).toBeOnTheScreen();
    expect(screen.queryByText('Fly a kite')).not.toBeOnTheScreen();
  });

  it('opens the card of a friend with no name yet', async () => {
    load.mockResolvedValue({
      code: 'AB12CD34EF',
      friends: [{ id: 'x', name: '' }],
    });
    loadBoard.mockResolvedValue(null);
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: UNNAMED_FRIEND }));
    expect(await screen.findByText(/No card here yet/)).toBeOnTheScreen();
  });

  it('lists my friends first, above my code and the box for theirs', async () => {
    load.mockResolvedValue(withAda);
    await renderReady();
    const texts = screen
      .getAllByText(/^(Your friends|Your invite code|Got a friend's code\?)$/)
      .map((element) => element.props.children);
    expect(texts[0]).toBe('Your friends');
    expect(texts).toHaveLength(3);
  });

  it('shares my code', async () => {
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: 'Share my code' }));
    expect(share).toHaveBeenCalledWith({ message: shareMessage('AB12CD34EF') });
  });

  it('shrugs off a share that fails', async () => {
    share.mockRejectedValue(new Error('no share sheet'));
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: 'Share my code' }));
    expect(screen.getByText('AB12C D34EF')).toBeOnTheScreen();
  });

  it('lists friends, with a stand-in for a friend with no name', async () => {
    load.mockResolvedValue({
      code: 'AB12CD34EF',
      friends: [
        { id: 'ada', name: 'Ada' },
        { id: 'x', name: '' },
      ],
    });
    await renderReady();
    expect(screen.getByText('Ada')).toBeOnTheScreen();
    expect(screen.getByText(UNNAMED_FRIEND)).toBeOnTheScreen();
    expect(screen.queryByText(/Nobody here yet/)).not.toBeOnTheScreen();
  });

  it('offers another go when friends cannot be loaded', async () => {
    load.mockRejectedValueOnce(new Error('offline'));
    await render(<FriendsScreen client={client} />);
    expect(await screen.findByText(/couldn't reach the server/)).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('AB12C D34EF')).toBeOnTheScreen();
  });

  it('will not send an empty code', async () => {
    const user = await renderReady();
    expect(screen.getByRole('button', { name: 'Add friend' })).toBeDisabled();
    await user.type(screen.getByLabelText("Friend's invite code"), ' - ', {
      submitEditing: true,
    });
    expect(screen.getByRole('button', { name: 'Add friend' })).toBeDisabled();
    expect(accept).not.toHaveBeenCalled();
  });

  it('adds a friend from their code and celebrates', async () => {
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const user = await renderReady();
    load.mockResolvedValue(withAda);

    await enterCode(user, 'zz99y x88ww');
    expect((await screen.findAllByText('You and Ada are friends now! 🎉'))[0]).toBeOnTheScreen();
    expect(accept).toHaveBeenCalledWith(client, 'zz99y x88ww');
    expect(screen.getByText('Ada')).toBeOnTheScreen();
    expect(screen.getByLabelText("Friend's invite code")).toHaveProp('value', '');
    // Ada's phone hears she has a new friend.
    expect(announce).toHaveBeenCalledWith(client, { kind: 'friend', other: 'ada' });
  });

  it("keeps the box for a friend's code above the keyboard", async () => {
    load.mockResolvedValue(alone);
    await render(<FriendsScreen client={client} />);
    const list = await screen.findByTestId('friends-scroll');
    // The box is at the bottom of the list, right where the keyboard comes up.
    expect(list).toHaveProp('automaticallyAdjustKeyboardInsets', true);
    expect(list).toHaveProp('keyboardShouldPersistTaps', 'handled');
    expect(list).toContainElement(screen.getByLabelText("Friend's invite code"));
  });

  it('sends the code from the keyboard too', async () => {
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const user = await renderReady();
    load.mockResolvedValue(withAda);
    await user.type(screen.getByLabelText("Friend's invite code"), 'ZZ99YX88WW', {
      submitEditing: true,
    });
    expect((await screen.findAllByText('You and Ada are friends now! 🎉'))[0]).toBeOnTheScreen();
  });

  it('is relaxed when the code belongs to someone who is already a friend', async () => {
    load.mockResolvedValue(withAda);
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const user = await renderReady();
    await enterCode(user, 'ZZ99YX88WW');
    expect(await screen.findByText(/You and Ada are already friends/)).toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  it('has no card about notifications: the checkboxes under each friend are the way in', async () => {
    load.mockResolvedValue(withAda);
    await renderReady();
    expect(await screen.findByRole('checkbox', { name: 'Ada: square' })).not.toBeChecked();
    expect(screen.queryByText('Hear the cheers?')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Hear the cheers' })).not.toBeOnTheScreen();
  });

  it('asks about notifications in a dialog as part of adding a friend', async () => {
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    const user = await renderReady();
    load.mockResolvedValue(withAda);
    await enterCode(user, 'ZZ99YX88WW');
    // The dialog carries the good news and the question, with the keyboard out of the way.
    const dialog = await screen.findByLabelText('Hear the cheers?');
    expect(dialog).toHaveProp('accessibilityViewIsModal', true);
    // The news is said once, in the dialog.
    expect(screen.getAllByText('You and Ada are friends now! 🎉')).toHaveLength(1);
    expect(within(dialog).getByText('You and Ada are friends now! 🎉')).toBeOnTheScreen();
    expect(dialog).toContainElement(screen.getByRole('button', { name: 'Yes, tell me' }));
    expect(dismiss).toHaveBeenCalled();

    await user.press(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByText('Hear the cheers?')).not.toBeOnTheScreen();
    expect(screen.queryByText('You and Ada are friends now! 🎉')).not.toBeOnTheScreen();
    // The way back is the checkboxes under the new friend, empty for now.
    expect(screen.getByRole('checkbox', { name: 'Ada: bingo' })).not.toBeChecked();
  });

  it('says the news in the list to someone who has answered about notifications', async () => {
    await notNow();
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const user = await renderReady();
    load.mockResolvedValue(withAda);
    await enterCode(user, 'ZZ99YX88WW');
    expect(await screen.findByText('You and Ada are friends now! 🎉')).toBeOnTheScreen();
    expect(screen.queryByText('Hear the cheers?')).not.toBeOnTheScreen();
    // Typing another code clears it.
    await user.type(screen.getByLabelText("Friend's invite code"), 'A');
    expect(screen.queryByText('You and Ada are friends now! 🎉')).not.toBeOnTheScreen();
  });

  it('lists friends in a table, and none when there is nobody', async () => {
    await renderReady();
    expect(screen.queryByTestId('friends-table')).not.toBeOnTheScreen();
    await screen.unmount();

    load.mockResolvedValue({
      code: 'AB12CD34EF',
      friends: [
        { id: 'ada', name: 'Ada' },
        { id: 'bo', name: 'Bo' },
      ],
    });
    await renderReady();
    const table = within(screen.getByTestId('friends-table'));
    expect(table.getAllByRole('button').map((row) => row.props.accessibilityLabel)).toEqual([
      'Ada',
      'Bo',
    ]);
  });

  it('opens no dialog for a code entered twice', async () => {
    load.mockResolvedValue(withAda);
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const user = await renderReady();
    await enterCode(user, 'ZZ99YX88WW');
    expect(await screen.findByText(/You and Ada are already friends/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Hear the cheers?')).not.toBeOnTheScreen();
  });

  it("opens a friend's card straight from a tapped notification, then lets go of it", async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue({ id: 'b1', board: setSquareTitle(createBoard(), 0, 'Fly a kite') });
    openDestination({ screen: 'friends', friend: 'ada' });
    await render(<FriendsScreen client={client} />);
    expect(await screen.findByText('Fly a kite')).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Back to friends' }));
    expect(screen.getByText('AB12C D34EF')).toBeOnTheScreen();
  });

  it('shows the list for a notification about someone who is no longer a friend', async () => {
    load.mockResolvedValue(withAda);
    openDestination({ screen: 'friends', friend: 'someone-else' });
    await renderReady();
    expect(screen.getByRole('button', { name: 'Ada' })).toBeOnTheScreen();
  });

  it('reads the list again for a tapped notification about a friend made since', async () => {
    loadBoard.mockResolvedValue({ id: 'b1', board: setSquareTitle(createBoard(), 0, 'Fly a kite') });
    await renderReady();
    expect(screen.queryByRole('button', { name: 'Ada' })).not.toBeOnTheScreen();

    // Ada typed my code on her phone; hers says so, and I tap it.
    load.mockResolvedValue(withAda);
    await act(async () => openDestination({ screen: 'friends', friend: 'ada' }));
    expect(await screen.findByText('Fly a kite')).toBeOnTheScreen();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reads the list once when it opens from a tapped notification', async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue({ id: 'b1', board: createBoard() });
    openDestination({ screen: 'friends', friend: 'ada' });
    await render(<FriendsScreen client={client} />);
    await screen.findByRole('button', { name: 'Back to friends' });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("reads a friend's card again when a notification about it is tapped while it is open", async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue({ id: 'b1', board: setSquareTitle(createBoard(), 0, 'Fly a kite') });
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: 'Ada' }));
    expect(await screen.findByText('Fly a kite')).toBeOnTheScreen();

    loadBoard.mockResolvedValue({ id: 'b1', board: setSquareTitle(createBoard(), 0, 'See a comet') });
    await act(async () => openDestination({ screen: 'friends', friend: 'ada' }));
    expect(await screen.findByText('See a comet')).toBeOnTheScreen();
  });

  it("leaves one friend's card for another's when their notification is tapped", async () => {
    load.mockResolvedValue({
      code: 'AB12CD34EF',
      friends: [
        { id: 'ada', name: 'Ada' },
        { id: 'bo', name: 'Bo' },
      ],
    });
    loadBoard.mockImplementation(async (_client, friend) => ({
      id: `board-${friend}`,
      board: setSquareTitle(createBoard(), 0, friend === 'bo' ? 'Bake bread' : 'Fly a kite'),
    }));
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: 'Ada' }));
    expect(await screen.findByText('Fly a kite')).toBeOnTheScreen();

    await act(async () => openDestination({ screen: 'friends', friend: 'bo' }));
    expect(await screen.findByText('Bake bread')).toBeOnTheScreen();
  });

  describe('coming back to the front', () => {
    it('reads the list again, so a friend made meanwhile is there', async () => {
      await renderReady();
      load.mockResolvedValue(withAda);
      await act(async () => heard.forEach((listener) => listener('background')));
      expect(load).toHaveBeenCalledTimes(1);
      await act(async () => heard.forEach((listener) => listener('active')));
      expect(await screen.findByRole('button', { name: 'Ada' })).toBeOnTheScreen();
    });

    it('keeps the list on the screen when it cannot be read again', async () => {
      load.mockResolvedValue(withAda);
      await renderReady();
      load.mockRejectedValue(new Error('offline'));
      await act(async () => heard.forEach((listener) => listener('active')));
      expect(load).toHaveBeenCalledTimes(2);
      expect(screen.getByRole('button', { name: 'Ada' })).toBeOnTheScreen();
    });
  });

  it('still celebrates when the list cannot be refreshed afterwards', async () => {
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    const user = await renderReady();
    load.mockRejectedValue(new Error('offline'));
    await enterCode(user, 'ZZ99YX88WW');
    expect((await screen.findAllByText('You and your friend are friends now! 🎉'))[0]).toBeOnTheScreen();
    expect(screen.getByText('AB12C D34EF')).toBeOnTheScreen();
  });

  it('is kind about a code that matches nobody, and clears the note on typing', async () => {
    accept.mockResolvedValue({ kind: 'unknown-code' });
    const user = await renderReady();
    await enterCode(user, 'NOPE');
    expect(await screen.findByText(/doesn't match anyone yet/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Friend's invite code")).toHaveProp('value', 'NOPE');

    await user.type(screen.getByLabelText("Friend's invite code"), '1');
    expect(screen.queryByText(/doesn't match anyone yet/)).not.toBeOnTheScreen();
  });

  it('suggests a breather after too many wrong codes', async () => {
    accept.mockResolvedValue({ kind: 'too-many' });
    const user = await renderReady();
    await enterCode(user, 'ZZ99YX88WW');
    expect(await screen.findByText(/try again in an hour/)).toBeOnTheScreen();
  });

  it('is playful about my own code', async () => {
    accept.mockResolvedValue({ kind: 'own-code' });
    const user = await renderReady();
    await enterCode(user, 'AB12CD34EF');
    expect(await screen.findByText(/That's your own code!/)).toBeOnTheScreen();
  });

  it('says the server could not be reached when offline, and lets me try again', async () => {
    accept.mockRejectedValueOnce(new Error('Network request failed'));
    const user = await renderReady();
    await enterCode(user, 'ZZ99YX88WW');
    expect(await screen.findByText(/couldn't reach the server/)).toBeOnTheScreen();

    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    load.mockResolvedValue(withAda);
    await user.press(screen.getByRole('button', { name: 'Add friend' }));
    expect((await screen.findAllByText('You and Ada are friends now! 🎉'))[0]).toBeOnTheScreen();
  });
});

describe('the look of Friends', () => {
  const look = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style);

  it('is boxes of paper on the darker page under a slab title, as Account is', async () => {
    load.mockResolvedValue(withAda);
    await renderReady();
    expect(screen.getByTestId('friends-page')).toHaveStyle({
      backgroundColor: lightPalette.backgroundDeep,
    });
    expect(look('Friends')).toMatchObject({
      fontFamily: fonts.display,
      color: lightPalette.accent,
    });
    for (const id of ['section-friends', 'section-code', 'section-add']) {
      const box = StyleSheet.flatten(screen.getByTestId(id).props.style);
      // Square, with a thin rule: a button's 3pt stays the heavier line.
      expect(box).toMatchObject({
        backgroundColor: lightPalette.background,
        borderWidth: 2,
        borderColor: lightPalette.squareBorder,
      });
      expect(box.borderRadius).toBeUndefined();
    }
  });

  it('keeps the table of friends in a box, under its label', async () => {
    load.mockResolvedValue(withAda);
    await renderReady();
    const friends = screen.getByTestId('section-friends');
    expect(friends).toContainElement(screen.getByText('Your friends'));
    expect(friends).toContainElement(screen.getByTestId('friends-table'));
  });

  it('centres my invite code in its box', async () => {
    await renderReady();
    expect(look('AB12C D34EF').textAlign).toBe('center');
  });

  it('keeps a box for "Nobody here yet", so the words are on paper', async () => {
    await renderReady();
    const friends = screen.getByTestId('section-friends');
    expect(friends).toContainElement(screen.getByText(/Nobody here yet/));
    expect(friends).toHaveStyle({ backgroundColor: lightPalette.background, borderWidth: 2 });
  });

  it('asks for a code in words, never with a made-up code that looks typed', async () => {
    await renderReady();
    const box = screen.getByLabelText("Friend's invite code");
    expect(box.props.placeholder).toBe(CODE_PLACEHOLDER);
    expect(CODE_PLACEHOLDER).not.toMatch(/\d/);
    expect(box.props.placeholderTextColor).toBe(lightPalette.textMuted);
  });

  it('outlines "Add friend", faded on paper until there is a code to send', async () => {
    const user = await renderReady();
    const add = () => StyleSheet.flatten(screen.getByRole('button', { name: 'Add friend' }).props.style);
    expect(add()).toMatchObject({
      backgroundColor: lightPalette.backgroundDeep,
      borderColor: lightPalette.squareBorder,
      opacity: 0.5,
    });
    await user.type(screen.getByLabelText("Friend's invite code"), 'ZZ99YX88WW');
    expect(add().opacity).not.toBe(0.5);
  });

  it('sets its words in the app’s faces, never a weight of the phone’s own', async () => {
    load.mockResolvedValue(withAda);
    await renderReady();
    for (const text of [
      'Friends',
      'Your friends',
      'Ada',
      'See card ›',
      'Your invite code',
      'AB12C D34EF',
      'Share my code',
      "Got a friend's code?",
      'Add friend',
    ]) {
      const style = look(text);
      expect(Object.values(fonts)).toContain(style.fontFamily);
      expect(style.fontWeight).toBeUndefined();
    }
    const box = StyleSheet.flatten(screen.getByLabelText("Friend's invite code").props.style);
    expect(box.fontFamily).toBe(fonts.semiBold);
    expect(box.fontWeight).toBeUndefined();
  });

  it('has the app’s buttons: the code to share filled, across its box', async () => {
    await renderReady();
    const button = StyleSheet.flatten(
      screen.getByRole('button', { name: 'Share my code' }).props.style,
    );
    expect(button).toMatchObject({
      backgroundColor: lightPalette.accent,
      borderWidth: 3,
      height: 48,
    });
    expect(button.borderRadius).toBeUndefined();
  });
});

describe('removing a friend from their card', () => {
  it('goes back to the list without them, with my new invite code', async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue(null);
    jest.mocked(removeFriend).mockResolvedValue('ZZ99YX88WW');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const user = await renderReady();

    await user.press(screen.getByRole('button', { name: /Ada/ }));
    await user.press(await screen.findByRole('button', { name: 'Remove friend' }));
    const buttons = alert.mock.calls[0][2] as AlertButton[];
    await act(async () => buttons.find((button) => button.text === 'Remove')?.onPress?.());

    expect(removeFriend).toHaveBeenCalledWith(client, 'ada');
    expect(await screen.findByText('ZZ99Y X88WW')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Ada/ })).not.toBeOnTheScreen();
    expect(screen.getByText(removedMessage({ id: 'ada', name: 'Ada' }))).toBeOnTheScreen();
  });

  it('has words for a friend with no name', () => {
    expect(removedMessage({ id: 'x', name: '' })).toBe(
      'They won’t see your card any more. Your invite code is new.',
    );
  });
});

describe('an invite link', () => {
  const THEIRS = 'ZZ99ZZ99ZZ';
  const box = () => screen.getByLabelText("Friend's invite code");
  const dialog = () => screen.queryByLabelText(INVITE_COPY.title);
  const inDialog = () => within(screen.getByLabelText(INVITE_COPY.title));

  it('opens a dialog of its own with the friend’s code, and adds nobody yet', async () => {
    offerInvite(THEIRS);
    await renderReady();
    expect(inDialog().getByText('ZZ99Z Z99ZZ')).toBeOnTheScreen();
    expect(inDialog().getByText(INVITE_COPY.about)).toBeOnTheScreen();
    expect(accept).not.toHaveBeenCalled();
    // The box down the page is left alone.
    expect(box().props.value).toBe('');
  });

  it('is forgotten once the dialog has it', async () => {
    offerInvite(THEIRS);
    await renderReady();
    expect(waitingInvite()).toBeNull();
  });

  it('adds the friend with one tap, shuts, and celebrates', async () => {
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    offerInvite(THEIRS);
    const user = await renderReady();
    load.mockResolvedValue(withAda);
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.add }));
    expect(accept).toHaveBeenCalledWith(client, THEIRS);
    expect(await screen.findByText('You and Ada are friends now! 🎉')).toBeOnTheScreen();
    expect(dialog()).toBeNull();
    expect(announce).toHaveBeenCalledWith(client, { kind: 'friend', other: 'ada' });
  });

  it('shuts on "Not now" and adds nobody', async () => {
    offerInvite(THEIRS);
    const user = await renderReady();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.notNow }));
    expect(dialog()).toBeNull();
    expect(accept).not.toHaveBeenCalled();
  });

  it('says so in the dialog when the code matches nobody, with only Close left', async () => {
    accept.mockResolvedValue({ kind: 'unknown-code' });
    offerInvite(THEIRS);
    const user = await renderReady();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.add }));
    expect(await inDialog().findByText(/doesn't match anyone yet/)).toBeOnTheScreen();
    expect(inDialog().queryByRole('button', { name: INVITE_COPY.add })).toBeNull();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.close }));
    expect(dialog()).toBeNull();
  });

  it('says so when it is my own link', async () => {
    accept.mockResolvedValue({ kind: 'own-code' });
    offerInvite(THEIRS);
    const user = await renderReady();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.add }));
    expect(await inDialog().findByText(/a friend who needs to tap this link/)).toBeOnTheScreen();
  });

  it('is relaxed in the dialog about a friend I already have', async () => {
    load.mockResolvedValue(withAda);
    accept.mockResolvedValue({ kind: 'friends', friendId: 'ada' });
    offerInvite(THEIRS);
    const user = await renderReady();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.add }));
    expect(
      await inDialog().findByText('You and Ada are already friends. Nothing more to do!'),
    ).toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  it('says so in the dialog when the server cannot be reached, and can be shut', async () => {
    accept.mockRejectedValue(new Error('offline'));
    offerInvite(THEIRS);
    const user = await renderReady();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.add }));
    expect(await inDialog().findByText(/couldn't reach the server/)).toBeOnTheScreen();
  });

  it('arrives while the screen is open', async () => {
    await renderReady();
    await act(() => offerInvite(THEIRS));
    expect(inDialog().getByText('ZZ99Z Z99ZZ')).toBeOnTheScreen();
  });

  it('opens again when the same link is tapped again', async () => {
    offerInvite(THEIRS);
    const user = await renderReady();
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.notNow }));
    await act(() => offerInvite(THEIRS));
    expect(inDialog().getByText('ZZ99Z Z99ZZ')).toBeOnTheScreen();
  });

  it('comes forward over a friend’s card that was open', async () => {
    load.mockResolvedValue(withAda);
    loadBoard.mockResolvedValue({ id: 'board-ada', board: createBoard() });
    const user = await renderReady();
    await user.press(screen.getByRole('button', { name: /Ada/ }));
    await act(() => offerInvite(THEIRS));
    expect(inDialog().getByText('ZZ99Z Z99ZZ')).toBeOnTheScreen();
  });

  it('leaves a code typed in the box alone', async () => {
    const user = await renderReady();
    await user.type(box(), 'QQ11Q');
    await act(() => offerInvite(THEIRS));
    await user.press(inDialog().getByRole('button', { name: INVITE_COPY.notNow }));
    expect(box().props.value).toBe('QQ11Q');
  });

  it('waits for someone who is not connected yet, and tells them so', async () => {
    account.mockReturnValue(null);
    offerInvite(THEIRS);
    await render(<FriendsScreen client={client} />);
    expect(screen.getByText(new RegExp(INVITE_WAITING))).toBeOnTheScreen();
    expect(waitingInvite()).toBe(THEIRS);
  });

  it('says nothing of a code to someone not connected who has none waiting', async () => {
    account.mockReturnValue(null);
    await render(<FriendsScreen client={client} />);
    expect(screen.queryByText(new RegExp(INVITE_WAITING))).toBeNull();
  });
});
