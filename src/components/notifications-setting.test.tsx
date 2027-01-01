import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { loadChoice, turnOn } from '@/notifications/notifications';
import type { Permission, Push } from '@/notifications/push';

import { NOTIFICATIONS_SETTING_COPY, NotificationsSetting } from './notifications-setting';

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

describe('NotificationsSetting', () => {
  it('is off until turned on, and says what it is for', async () => {
    await render(<NotificationsSetting client={client} push={phone('undetermined')} />);
    expect(await screen.findByRole('radio', { name: 'Notifications off' })).toBeChecked();
    expect(screen.getByText(NOTIFICATIONS_SETTING_COPY.about)).toBeOnTheScreen();
  });

  it('turns on, asking the phone first', async () => {
    const push = phone('undetermined', 'granted');
    await render(<NotificationsSetting client={client} push={push} />);
    await userEvent.setup().press(await screen.findByRole('radio', { name: 'Notifications on' }));
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Notifications on' })).toBeChecked(),
    );
    expect(push.ask).toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith('save_phone_token', {
      token: 'token-1',
      phone: 'phone-mark',
    });
  });

  it('turns off, and the server forgets this phone', async () => {
    await turnOn(client, phone('granted'));
    await render(<NotificationsSetting client={client} push={phone('granted')} />);
    expect(await screen.findByRole('radio', { name: 'Notifications on' })).toBeChecked();

    await userEvent.setup().press(screen.getByRole('radio', { name: 'Notifications off' }));
    expect(screen.getByRole('radio', { name: 'Notifications off' })).toBeChecked();
    await waitFor(async () => expect(await loadChoice()).toBe('off'));
    expect(rpc).toHaveBeenLastCalledWith('remove_push_token', { token: 'token-1' });
  });

  it("points to the phone's Settings when they say no", async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await render(<NotificationsSetting client={client} push={phone('denied')} />);
    expect(await screen.findByText(NOTIFICATIONS_SETTING_COPY.blocked)).toBeOnTheScreen();
    expect(screen.queryByRole('radio')).toBeNull();

    await userEvent.setup().press(screen.getByRole('link', { name: 'Open Settings' }));
    expect(open).toHaveBeenCalled();
    open.mockRestore();
  });

  it('says so when turning on did not go through', async () => {
    rpc.mockResolvedValue({ error: new Error('offline') });
    await render(<NotificationsSetting client={client} push={phone('granted')} />);
    await userEvent.setup().press(await screen.findByRole('radio', { name: 'Notifications on' }));
    expect(await screen.findByText(NOTIFICATIONS_SETTING_COPY.failed)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Notifications off' })).toBeChecked();
  });

  it('is not there at all in a browser', async () => {
    const push = { ...phone('undetermined'), supported: false };
    await render(<NotificationsSetting client={client} push={push} />);
    expect(screen.queryByText('Notifications')).toBeNull();
  });
});
