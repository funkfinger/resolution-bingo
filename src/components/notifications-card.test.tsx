import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { loadChoice, notNow } from '@/notifications/notifications';
import type { Permission, Push } from '@/notifications/push';

import { NOTIFICATIONS_CARD_COPY, NotificationsCard } from './notifications-card';

const rpc = jest.fn();
const client = { rpc } as unknown as SupabaseClient;

function phone(permission: Permission, afterAsking: Permission = permission) {
  return {
    supported: true,
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => afterAsking),
    token: jest.fn(async () => 'token-1'),
  } satisfies Push;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockResolvedValue({ error: null });
});

describe('NotificationsCard', () => {
  it('asks someone who has never been asked, promising no reminders', async () => {
    const push = phone('undetermined');
    await render(<NotificationsCard client={client} push={push} />);
    expect(await screen.findByText(NOTIFICATIONS_CARD_COPY.title)).toBeOnTheScreen();
    expect(screen.getByText(/Never a reminder/)).toBeOnTheScreen();
    // Apple's own question waits for a yes.
    expect(push.ask).not.toHaveBeenCalled();
  });

  it("on yes, shows Apple's question, hands the token over and goes away", async () => {
    const push = phone('undetermined', 'granted');
    await render(<NotificationsCard client={client} push={push} />);
    await userEvent.setup().press(await screen.findByRole('button', { name: 'Yes, tell me' }));

    await waitFor(() => expect(screen.queryByText(NOTIFICATIONS_CARD_COPY.title)).toBeNull());
    expect(push.ask).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('save_push_token', { token: 'token-1' });
  });

  it('on "not now", goes away for good and asks Apple nothing', async () => {
    const push = phone('undetermined');
    await render(<NotificationsCard client={client} push={push} />);
    await userEvent.setup().press(await screen.findByRole('button', { name: 'Not now' }));
    expect(screen.queryByText(NOTIFICATIONS_CARD_COPY.title)).toBeNull();
    await waitFor(async () => expect(await loadChoice()).toBe('later'));
    expect(push.ask).not.toHaveBeenCalled();
  });

  it('is not shown to someone who already answered', async () => {
    await notNow();
    const push = phone('undetermined');
    await render(<NotificationsCard client={client} push={push} />);
    await waitFor(() => expect(push.permission).toHaveBeenCalled());
    expect(screen.queryByText(NOTIFICATIONS_CARD_COPY.title)).toBeNull();
  });

  it('is not shown to someone whose phone says no', async () => {
    const push = phone('denied');
    await render(<NotificationsCard client={client} push={push} />);
    await waitFor(() => expect(push.permission).toHaveBeenCalled());
    expect(screen.queryByText(NOTIFICATIONS_CARD_COPY.title)).toBeNull();
  });

  it('says so when the yes did not go through, and stays to try again', async () => {
    rpc.mockResolvedValue({ error: new Error('offline') });
    await render(<NotificationsCard client={client} push={phone('granted')} />);
    await userEvent.setup().press(await screen.findByRole('button', { name: 'Yes, tell me' }));
    expect(await screen.findByText(NOTIFICATIONS_CARD_COPY.failed)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes, tell me' })).toBeOnTheScreen();
  });
});
