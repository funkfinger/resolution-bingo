import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { loadChoice, notNow } from '@/notifications/notifications';
import type { Permission, Push } from '@/notifications/push';

import { NOTIFICATIONS_ASK_COPY, NotificationsDialog } from './notifications-dialog';

const rpc = jest.fn();
const client = { rpc } as unknown as SupabaseClient;

function phone(permission: Permission, afterAsking: Permission = permission) {
  return {
    supported: true,
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => afterAsking),
    token: jest.fn(async () => 'token-1'),
    mark: jest.fn(async (): Promise<string | null> => 'phone-mark'),
  } satisfies Push;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockResolvedValue({ error: null });
});

const NEWS = 'You and Ada are friends now! 🎉';

describe('NotificationsDialog', () => {
  it('stays shut until there is news of a new friend', async () => {
    const push = phone('undetermined');
    await render(<NotificationsDialog client={client} news={null} push={push} />);
    await waitFor(() => expect(push.permission).toHaveBeenCalled());
    expect(screen.queryByText(NOTIFICATIONS_ASK_COPY.title)).not.toBeOnTheScreen();
  });

  it('asks with the news, and shows Apple\'s question only after a yes', async () => {
    const push = phone('undetermined', 'granted');
    await render(<NotificationsDialog client={client} news={NEWS} push={push} />);
    expect(await screen.findByText(NEWS)).toBeOnTheScreen();
    expect(screen.getByText(NOTIFICATIONS_ASK_COPY.about)).toBeOnTheScreen();
    expect(push.ask).not.toHaveBeenCalled();

    await userEvent.setup().press(screen.getByRole('button', { name: NOTIFICATIONS_ASK_COPY.yes }));
    await waitFor(() => expect(screen.queryByText(NEWS)).not.toBeOnTheScreen());
    expect(push.ask).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('save_phone_token', {
      token: 'token-1',
      phone: 'phone-mark',
    });
    expect(await loadChoice()).toBe('on');
  });

  it('takes "Not now" for an answer and never asks the phone', async () => {
    const push = phone('undetermined');
    await render(<NotificationsDialog client={client} news={NEWS} push={push} />);
    await userEvent
      .setup()
      .press(await screen.findByRole('button', { name: NOTIFICATIONS_ASK_COPY.no }));
    expect(screen.queryByText(NEWS)).not.toBeOnTheScreen();
    expect(push.ask).not.toHaveBeenCalled();
    expect(await loadChoice()).toBe('later');
  });

  it('just says the news, with no question, to someone who has already answered', async () => {
    await notNow();
    const push = phone('undetermined');
    await render(<NotificationsDialog client={client} news={NEWS} push={push} />);
    expect(await screen.findByText(NEWS)).toBeOnTheScreen();
    expect(screen.queryByText(NOTIFICATIONS_ASK_COPY.title)).not.toBeOnTheScreen();
  });

  it('says so, and stays open, when a yes cannot reach the server', async () => {
    rpc.mockResolvedValue({ error: new Error('offline') });
    const push = phone('undetermined', 'granted');
    await render(<NotificationsDialog client={client} news={NEWS} push={push} />);
    await userEvent
      .setup()
      .press(await screen.findByRole('button', { name: NOTIFICATIONS_ASK_COPY.yes }));
    expect(await screen.findByText(NOTIFICATIONS_ASK_COPY.failed)).toBeOnTheScreen();
    expect(screen.getByText(NEWS)).toBeOnTheScreen();
  });
});
