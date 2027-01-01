import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { loadChoice, notNow, turnOn } from './notifications';
import type { Permission, Push } from './push';
import { useNotifications } from './use-notifications';

const rpc = jest.fn();
const client = { rpc } as unknown as SupabaseClient;

function phone(permission: Permission, afterAsking: Permission = permission): Push {
  return {
    supported: true,
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => afterAsking),
    token: jest.fn(async () => 'token-1'),
    mark: jest.fn(async (): Promise<string | null> => 'phone-mark'),
  };
}

async function started(push: Push) {
  const hook = await renderHook(() => useNotifications(client, push));
  await waitFor(() => expect(hook.result.current.state).not.toBe('loading'));
  return hook;
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockResolvedValue({ error: null });
});

describe('useNotifications', () => {
  it('starts unasked', async () => {
    const hook = await started(phone('undetermined'));
    expect(hook.result.current.state).toBe('unasked');
  });

  it('remembers what was said before', async () => {
    await notNow();
    expect((await started(phone('undetermined'))).result.current.state).toBe('later');
    await turnOn(client, phone('granted'));
    expect((await started(phone('granted'))).result.current.state).toBe('on');
  });

  it("is blocked when the phone's settings say no, whatever was chosen", async () => {
    await turnOn(client, phone('granted'));
    expect((await started(phone('denied'))).result.current.state).toBe('blocked');
  });

  it('is off when the yes was on another install of the phone', async () => {
    await turnOn(client, phone('granted'));
    expect((await started(phone('undetermined'))).result.current.state).toBe('off');
  });

  it('turns on, off and "not now"', async () => {
    const hook = await started(phone('undetermined', 'granted'));
    await act(async () => hook.result.current.turnOn());
    await waitFor(() => expect(hook.result.current.state).toBe('on'));

    await act(async () => hook.result.current.turnOff());
    expect(hook.result.current.state).toBe('off');
    await waitFor(async () => expect(await loadChoice()).toBe('off'));

    await act(async () => hook.result.current.notNow());
    expect(hook.result.current.state).toBe('later');
  });

  it('becomes blocked when Apple is told no', async () => {
    const hook = await started(phone('undetermined', 'denied'));
    await act(async () => hook.result.current.turnOn());
    await waitFor(() => expect(hook.result.current.state).toBe('blocked'));
  });

  it('says so when turning on did not go through, and stays as it was', async () => {
    rpc.mockResolvedValue({ error: new Error('offline') });
    const hook = await started(phone('granted'));
    await act(async () => hook.result.current.turnOn());
    await waitFor(() => expect(hook.result.current.failed).toBe(true));
    expect(hook.result.current.state).toBe('unasked');
  });

  it('has nothing to offer in a browser', async () => {
    const push = { ...phone('undetermined'), supported: false };
    const hook = await renderHook(() => useNotifications(client, push));
    expect(hook.result.current.state).toBe('unavailable');
    expect(push.permission).not.toHaveBeenCalled();
  });
});
