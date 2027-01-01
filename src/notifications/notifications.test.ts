import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  NOTIFICATIONS_STORAGE_KEY,
  announce,
  destinationFor,
  forgetThisPhone,
  keepFresh,
  loadChoice,
  notNow,
  signOut,
  turnOff,
  turnOn,
} from './notifications';
import type { Permission, Push } from './push';

const rpc = jest.fn();
const invoke = jest.fn();
const authSignOut = jest.fn();
const client = {
  rpc,
  functions: { invoke },
  auth: { signOut: authSignOut },
} as unknown as SupabaseClient;

/** A phone that answers as told. */
function phone(permission: Permission, afterAsking: Permission = permission) {
  const push = {
    supported: true,
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => afterAsking),
    token: jest.fn(async () => 'token-1'),
    mark: jest.fn(async (): Promise<string | null> => 'phone-mark'),
  };
  return push satisfies Push;
}

const saved = async () =>
  JSON.parse((await AsyncStorage.getItem(NOTIFICATIONS_STORAGE_KEY)) ?? 'null');

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  rpc.mockResolvedValue({ error: null });
  invoke.mockResolvedValue({ data: { told: 1 }, error: null });
  authSignOut.mockResolvedValue({ error: null });
});

describe('turnOn', () => {
  it("asks the phone, then hands its token to the person's account", async () => {
    const push = phone('undetermined', 'granted');
    expect(await turnOn(client, push)).toBe('on');
    expect(push.ask).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('save_phone_token', {
      token: 'token-1',
      phone: 'phone-mark',
    });
    expect(await loadChoice()).toBe('on');
  });

  it('hands over the token alone when the phone cannot make its mark', async () => {
    const push = phone('granted');
    push.mark.mockResolvedValue(null);
    expect(await turnOn(client, push)).toBe('on');
    expect(rpc).toHaveBeenCalledWith('save_push_token', { token: 'token-1' });
  });

  it('does not ask again when the phone already said yes', async () => {
    const push = phone('granted');
    expect(await turnOn(client, push)).toBe('on');
    expect(push.ask).not.toHaveBeenCalled();
  });

  it('is blocked, and keeps nothing, when the phone says no', async () => {
    const push = phone('undetermined', 'denied');
    expect(await turnOn(client, push)).toBe('blocked');
    expect(rpc).not.toHaveBeenCalled();
    expect(await loadChoice()).toBeNull();
  });

  it('changes nothing when the server cannot be reached', async () => {
    rpc.mockResolvedValue({ error: new Error('offline') });
    expect(await turnOn(client, phone('granted'))).toBe('failed');
    expect(await loadChoice()).toBeNull();
  });

  it('changes nothing when the phone has no token to give', async () => {
    const push = phone('granted');
    push.token.mockRejectedValue(new Error('no network'));
    expect(await turnOn(client, push)).toBe('failed');
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('turnOff', () => {
  it('has the server forget this phone, and remembers the no', async () => {
    await turnOn(client, phone('granted'));
    await turnOff(client);
    expect(rpc).toHaveBeenLastCalledWith('remove_push_token', { token: 'token-1' });
    expect(await saved()).toEqual({ choice: 'off' });
  });

  it('remembers the no even when the server cannot be reached', async () => {
    await turnOn(client, phone('granted'));
    rpc.mockRejectedValue(new Error('offline'));
    await turnOff(client);
    expect(await loadChoice()).toBe('off');
  });

  it('asks the server nothing when this phone never gave a token', async () => {
    await turnOff(client);
    expect(rpc).not.toHaveBeenCalled();
    expect(await loadChoice()).toBe('off');
  });
});

describe('notNow', () => {
  it('remembers that the card was answered', async () => {
    await notNow();
    expect(await loadChoice()).toBe('later');
  });
});

describe('loadChoice', () => {
  it('is null for nothing saved, or for something unreadable', async () => {
    expect(await loadChoice()).toBeNull();
    await AsyncStorage.setItem(NOTIFICATIONS_STORAGE_KEY, 'not json');
    expect(await loadChoice()).toBeNull();
    await AsyncStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify({ choice: 'maybe' }));
    expect(await loadChoice()).toBeNull();
  });
});

describe('signing out', () => {
  it('takes the token back first, and keeps the yes for next time', async () => {
    await turnOn(client, phone('granted'));
    const order: string[] = [];
    rpc.mockImplementation(async (name: string) => {
      order.push(name);
      return { error: null };
    });
    authSignOut.mockImplementation(async () => {
      order.push('signOut');
      return { error: null };
    });

    await signOut(client);
    expect(order).toEqual(['remove_push_token', 'signOut']);
    expect(await saved()).toEqual({ choice: 'on' });
  });

  it('signs out all the same when there is no token, or the server is away', async () => {
    await signOut(client);
    expect(rpc).not.toHaveBeenCalled();
    expect(authSignOut).toHaveBeenCalledTimes(1);

    await turnOn(client, phone('granted'));
    rpc.mockRejectedValue(new Error('offline'));
    await forgetThisPhone(client);
    await signOut(client);
    expect(authSignOut).toHaveBeenCalledTimes(2);
  });
});

describe('keepFresh', () => {
  it('hands the token over again for someone who said yes', async () => {
    await turnOn(client, phone('granted'));
    await forgetThisPhone(client);
    rpc.mockClear();
    await keepFresh(client, phone('granted'));
    expect(rpc).toHaveBeenCalledWith('save_phone_token', {
      token: 'token-1',
      phone: 'phone-mark',
    });
    expect(await saved()).toEqual({ choice: 'on', token: 'token-1' });
  });

  it('does nothing for someone who never said yes, or whose phone now says no', async () => {
    await keepFresh(client, phone('granted'));
    await notNow();
    await keepFresh(client, phone('granted'));
    expect(rpc).not.toHaveBeenCalled();

    await turnOn(client, phone('granted'));
    rpc.mockClear();
    await keepFresh(client, phone('denied'));
    expect(rpc).not.toHaveBeenCalled();
  });

  it('shrugs when it cannot', async () => {
    await turnOn(client, phone('granted'));
    rpc.mockRejectedValue(new Error('offline'));
    await expect(keepFresh(client, phone('granted'))).resolves.toBeUndefined();
  });
});

describe('announce', () => {
  it('asks the notify function, saying what happened', async () => {
    await announce(client, { kind: 'cheer', board: 'board-1', square: 3 });
    expect(invoke).toHaveBeenCalledWith('notify', {
      body: { kind: 'cheer', board: 'board-1', square: 3 },
    });
  });

  it('never throws', async () => {
    invoke.mockRejectedValue(new Error('offline'));
    await expect(announce(client, { kind: 'bingo', board: 'board-1' })).resolves.toBeUndefined();
  });
});

describe('destinationFor', () => {
  it("sends a cheer to that goal's details on my board", () => {
    expect(destinationFor({ kind: 'cheer', position: 7 })).toEqual({ screen: 'board', square: 7 });
  });

  it("sends a bingo or a new friend to that friend's card", () => {
    expect(destinationFor({ kind: 'bingo', friend: 'pat' })).toEqual({
      screen: 'friends',
      friend: 'pat',
    });
    expect(destinationFor({ kind: 'friend', friend: 'pat' })).toEqual({
      screen: 'friends',
      friend: 'pat',
    });
    expect(destinationFor({ kind: 'goal', friend: 'pat' })).toEqual({
      screen: 'friends',
      friend: 'pat',
    });
    expect(destinationFor({ kind: 'friend' })).toEqual({ screen: 'friends' });
  });

  it('goes nowhere for anything else', () => {
    for (const data of [
      null,
      undefined,
      'cheer',
      {},
      { kind: 'reminder' },
      { kind: 'cheer' },
      { kind: 'cheer', position: 25 },
      { kind: 'cheer', position: -1 },
      { kind: 'cheer', position: 1.5 },
      { kind: 'cheer', position: '3' },
    ]) {
      expect(destinationFor(data)).toBeNull();
    }
  });
});
