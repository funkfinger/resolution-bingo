import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { removeFriend, reportFriend } from '@/friends/friends-remote';

import { FRIEND_SAFETY_COPY, FriendSafety } from './friend-safety';

jest.mock('@/friends/friends-remote', () => ({
  removeFriend: jest.fn(),
  reportFriend: jest.fn(),
}));

const remove = jest.mocked(removeFriend);
const report = jest.mocked(reportFriend);
const client = {} as SupabaseClient;
const ada = { id: 'ada', name: 'Ada' };

let alert: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  remove.mockResolvedValue('NEWCODE123');
  report.mockResolvedValue();
});

/** The latest question asked: its title, its words and its buttons. */
const asked = () => alert.mock.calls.at(-1) as [string, string, AlertButton[]];
/** Taps one of the latest question's buttons. */
const choose = (text: string) =>
  act(async () => {
    asked()[2].find((button) => button.text === text)?.onPress?.();
  });

async function renderSafety(friend = ada) {
  const onRemoved = jest.fn();
  await render(<FriendSafety client={client} friend={friend} onRemoved={onRemoved} />);
  return { user: userEvent.setup(), onRemoved };
}

describe('removing a friend', () => {
  it('asks first, saying what goes and that the invite code changes', async () => {
    const { user, onRemoved } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Remove friend' }));

    const [title, message, buttons] = asked();
    expect(title).toBe('Remove Ada?');
    expect(message).toBe(FRIEND_SAFETY_COPY.removeAsk);
    expect(buttons.map((button) => [button.text, button.style])).toEqual([
      ['Keep', 'cancel'],
      ['Remove', 'destructive'],
    ]);
    expect(remove).not.toHaveBeenCalled();
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it('removes them on "Remove" and hands back the new invite code', async () => {
    const { user, onRemoved } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Remove friend' }));
    await choose('Remove');

    expect(remove).toHaveBeenCalledWith(client, 'ada');
    expect(onRemoved).toHaveBeenCalledWith('NEWCODE123');
  });

  it('does nothing on "Keep"', async () => {
    const { user, onRemoved } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Remove friend' }));
    await choose('Keep');
    expect(remove).not.toHaveBeenCalled();
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it('says so when it did not get through, and can be tried again', async () => {
    remove.mockRejectedValueOnce(new Error('offline'));
    const { user, onRemoved } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Remove friend' }));
    await choose('Remove');
    expect(screen.getByText(FRIEND_SAFETY_COPY.failed)).toBeOnTheScreen();
    expect(onRemoved).not.toHaveBeenCalled();

    await user.press(screen.getByRole('button', { name: 'Remove friend' }));
    await choose('Remove');
    expect(onRemoved).toHaveBeenCalledWith('NEWCODE123');
  });

  it('has words for a friend with no name', async () => {
    const { user } = await renderSafety({ id: 'x', name: '' });
    await user.press(screen.getByRole('button', { name: 'Remove friend' }));
    expect(asked()[0]).toBe('Remove this friend?');
  });
});

describe('reporting a friend', () => {
  it('asks what is wrong, and says they will not be told', async () => {
    const { user } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Report' }));

    const [title, message, buttons] = asked();
    expect(title).toBe('Report Ada?');
    expect(message).toBe(FRIEND_SAFETY_COPY.reportAsk);
    expect(buttons.map((button) => button.text)).toEqual([
      'Something on their card',
      'A photo',
      'Their name',
      'Something else',
      'Cancel',
    ]);
    expect(report).not.toHaveBeenCalled();
  });

  it.each([
    ['Something on their card', 'card'],
    ['A photo', 'photo'],
    ['Their name', 'name'],
    ['Something else', 'other'],
  ])('sends "%s" as %s, says thanks and offers to remove them', async (label, reason) => {
    const { user, onRemoved } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Report' }));
    await choose(label);

    expect(report).toHaveBeenCalledWith(client, 'ada', reason);
    expect(screen.getByText(FRIEND_SAFETY_COPY.reported)).toBeOnTheScreen();
    const [title, message, buttons] = asked();
    expect(title).toBe('Thanks for telling us');
    expect(message).toBe('Want to remove Ada as a friend too?');
    expect(buttons.map((button) => button.text)).toEqual(['Not now', 'Remove']);
    expect(onRemoved).not.toHaveBeenCalled();

    await choose('Remove');
    expect(remove).toHaveBeenCalledWith(client, 'ada');
    expect(onRemoved).toHaveBeenCalledWith('NEWCODE123');
  });

  it('sends nothing on "Cancel"', async () => {
    const { user } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Report' }));
    await choose('Cancel');
    expect(report).not.toHaveBeenCalled();
  });

  it('says so when the report did not get through, and offers nothing more', async () => {
    report.mockRejectedValueOnce(new Error('offline'));
    const { user } = await renderSafety();
    await user.press(screen.getByRole('button', { name: 'Report' }));
    await choose('Their name');
    expect(screen.getByText(FRIEND_SAFETY_COPY.failed)).toBeOnTheScreen();
    expect(alert).toHaveBeenCalledTimes(1);
  });
});
