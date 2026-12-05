import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { loadChoice, notNow } from '@/notifications/notifications';
import type { Permission, Push } from '@/notifications/push';

import { NOTIFICATIONS_BUTTON_COPY, NotificationsButton } from './notifications-button';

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

describe('NotificationsButton', () => {
  it('is not there for someone who has never been asked', async () => {
    const push = phone('undetermined');
    await render(<NotificationsButton client={client} push={push} />);
    await waitFor(() => expect(push.permission).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('turns notifications on for someone who said "Not now", then goes', async () => {
    await notNow();
    const push = phone('undetermined', 'granted');
    await render(<NotificationsButton client={client} push={push} />);
    const button = await screen.findByRole('button', { name: NOTIFICATIONS_BUTTON_COPY.label });
    expect(push.ask).not.toHaveBeenCalled();

    await userEvent.setup().press(button);
    await waitFor(() => expect(screen.queryByRole('button')).not.toBeOnTheScreen());
    expect(push.ask).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('save_push_token', { token: 'token-1' });
    expect(await loadChoice()).toBe('on');
  });

  it('offers another go when turning on cannot reach the server', async () => {
    await notNow();
    rpc.mockResolvedValue({ error: new Error('offline') });
    await render(<NotificationsButton client={client} push={phone('undetermined', 'granted')} />);
    await userEvent
      .setup()
      .press(await screen.findByRole('button', { name: NOTIFICATIONS_BUTTON_COPY.label }));
    expect(
      await screen.findByRole('button', { name: NOTIFICATIONS_BUTTON_COPY.failed }),
    ).toBeOnTheScreen();
  });

  it('is not there when the phone itself says no', async () => {
    await notNow();
    const push = phone('denied');
    await render(<NotificationsButton client={client} push={push} />);
    await waitFor(() => expect(push.permission).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});
