import type { SupabaseClient } from '@supabase/supabase-js';

import {
  acceptInvite,
  formatInviteCode,
  loadMyFriends,
  normalizeInviteCode,
  removeFriend,
  reportFriend,
} from './friends-remote';

type Profile = { id: string; display_name: string };
type RpcAnswer = {
  data: unknown;
  error: { code: string; message: string } | null;
};

/**
 * Just enough of the Supabase client for what friends-remote uses. `profiles`
 * holds what row-level security would let the caller see: themselves and
 * their friends. `code` is what `my_friend_code` answers; `rpc` is what
 * `enter_invite_code` answers.
 */
function fakeClient(
  profiles: Profile[],
  options: { failOn?: string; rpc?: RpcAnswer; code?: string | null } = {},
) {
  const rpcCalls: [string, unknown][] = [];
  const from = () => {
    const filters: ((row: Profile) => boolean)[] = [];
    const run = (single: boolean) => {
      if (options.failOn === 'select friends') {
        return { data: null, error: new Error('select friends failed') };
      }
      const result = profiles.filter((row) => filters.every((matches) => matches(row)));
      return { data: single ? (result[0] ?? null) : result, error: null };
    };
    const builder = {
      select: () => builder,
      neq: (key: keyof Profile, value: unknown) => (
        filters.push((row) => row[key] !== value),
        builder
      ),
      maybeSingle: async () => run(true),
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(run(false)).then(resolve, reject),
    };
    return builder;
  };
  const rpc = async (name: string, args: unknown) => {
    rpcCalls.push([name, args]);
    if (name === 'my_friend_code') {
      if (options.failOn === 'my code') return { data: null, error: new Error('my code failed') };
      return { data: options.code === undefined ? 'AB12CD34EF' : options.code, error: null };
    }
    return options.rpc ?? { data: null, error: null };
  };
  return { client: { from, rpc } as unknown as SupabaseClient, rpcCalls };
}

const me: Profile = { id: 'me', display_name: 'Me' };

describe('normalizeInviteCode', () => {
  it('accepts a code however it was written down', () => {
    expect(normalizeInviteCode('  ab12c-d34ef ')).toBe('AB12CD34EF');
    expect(normalizeInviteCode('AB12C D34EF')).toBe('AB12CD34EF');
    expect(normalizeInviteCode(' - ')).toBe('');
  });
});

describe('formatInviteCode', () => {
  it('splits a code into groups of five', () => {
    expect(formatInviteCode('AB12CD34EF')).toBe('AB12C D34EF');
    expect(formatInviteCode('')).toBe('');
  });
});

describe('loadMyFriends', () => {
  it('returns my code and no friends when I have none', async () => {
    const { client } = fakeClient([me]);
    expect(await loadMyFriends(client, 'me')).toEqual({
      code: 'AB12CD34EF',
      friends: [],
    });
  });

  it('lists friends by name, with unnamed friends last, and never me', async () => {
    const { client } = fakeClient([
      { id: 'z', display_name: 'zoe' },
      { id: 'n', display_name: '  ' },
      me,
      { id: 'a', display_name: 'Ada Lovelace' },
      { id: 'n2', display_name: '' },
    ]);
    const { friends } = await loadMyFriends(client, 'me');
    expect(friends).toEqual([
      { id: 'a', name: 'Ada Lovelace' },
      { id: 'z', name: 'zoe' },
      { id: 'n', name: '' },
      { id: 'n2', name: '' },
    ]);
  });

  it('fails when the account has no profile', async () => {
    const { client } = fakeClient([], { code: null });
    await expect(loadMyFriends(client, 'me')).rejects.toThrow('No profile for this account');
  });

  it('asks the server for my code, which cannot be read from profiles', async () => {
    const { client, rpcCalls } = fakeClient([me]);
    await loadMyFriends(client, 'me');
    expect(rpcCalls).toEqual([['my_friend_code', undefined]]);
  });

  it.each(['my code', 'select friends'])('fails when "%s" fails', async (failOn) => {
    const { client } = fakeClient([me], { failOn });
    await expect(loadMyFriends(client, 'me')).rejects.toThrow(`${failOn} failed`);
  });
});

describe('acceptInvite', () => {
  it('sends the tidied code and returns the new friend', async () => {
    const { client, rpcCalls } = fakeClient([me], {
      rpc: { data: { result: 'friends', friend_id: 'friend-id' }, error: null },
    });
    expect(await acceptInvite(client, ' zz99y-x88ww ')).toEqual({
      kind: 'friends',
      friendId: 'friend-id',
    });
    expect(rpcCalls).toEqual([['enter_invite_code', { code: 'ZZ99YX88WW' }]]);
  });

  it('says so when nobody has the code', async () => {
    const { client } = fakeClient([me], { rpc: { data: { result: 'unknown-code' }, error: null } });
    expect(await acceptInvite(client, 'NOPE')).toEqual({ kind: 'unknown-code' });
  });

  it('says so when the code is my own', async () => {
    const { client } = fakeClient([me], { rpc: { data: { result: 'own-code' }, error: null } });
    expect(await acceptInvite(client, 'AB12CD34EF')).toEqual({ kind: 'own-code' });
  });

  it('says so when there were too many wrong codes', async () => {
    const { client } = fakeClient([me], { rpc: { data: { result: 'too-many' }, error: null } });
    expect(await acceptInvite(client, 'AB12CD34EF')).toEqual({ kind: 'too-many' });
  });

  it.each([null, {}, { result: 'friends' }, { result: 'something new' }])(
    'throws on an answer it does not know: %j',
    async (data) => {
      const { client } = fakeClient([me], { rpc: { data, error: null } });
      await expect(acceptInvite(client, 'AB12CD34EF')).rejects.toThrow('does not know');
    },
  );

  it('throws anything else, such as being offline or signed out', async () => {
    const error = { code: '', message: 'TypeError: Network request failed' };
    const { client } = fakeClient([me], { rpc: { data: null, error } });
    await expect(acceptInvite(client, 'AB12CD34EF')).rejects.toBe(error);
  });
});

describe('removeFriend', () => {
  it('asks the server to end the friendship and answers with my new code', async () => {
    const { client, rpcCalls } = fakeClient([], { rpc: { data: 'NEWCODE123', error: null } });
    await expect(removeFriend(client, 'ada')).resolves.toBe('NEWCODE123');
    expect(rpcCalls).toEqual([['remove_friend', { other: 'ada' }]]);
  });

  it('fails when the server does, or sends no code', async () => {
    const error = { code: 'XX000', message: 'down' };
    await expect(
      removeFriend(fakeClient([], { rpc: { data: null, error } }).client, 'ada'),
    ).rejects.toBe(error);
    await expect(removeFriend(fakeClient([]).client, 'ada')).rejects.toThrow('no invite code');
  });
});

describe('reportFriend', () => {
  it('tells the server who and why', async () => {
    const { client, rpcCalls } = fakeClient([]);
    await reportFriend(client, 'ada', 'name');
    expect(rpcCalls).toEqual([['report_friend', { other: 'ada', reason: 'name' }]]);
  });

  it('fails when the server does', async () => {
    const error = { code: '42501', message: 'Not one of your friends' };
    const { client } = fakeClient([], { rpc: { data: null, error } });
    const invoke = jest.fn(async () => ({ data: null, error: null }));
    Object.assign(client, { functions: { invoke } });
    await expect(reportFriend(client, 'ada', 'card')).rejects.toBe(error);
    // Nothing was kept, so there is nothing to email.
    expect(invoke).not.toHaveBeenCalled();
  });

  it('asks the server to email the report once it is kept', async () => {
    const { client, rpcCalls } = fakeClient([]);
    const invoke = jest.fn(async () => ({ data: { ok: true }, error: null }));
    Object.assign(client, { functions: { invoke } });
    await reportFriend(client, 'ada', 'name');
    expect(rpcCalls).toHaveLength(1);
    expect(invoke).toHaveBeenCalledWith('report-email', { body: {} });
  });

  it('is still a report when the email cannot be asked for', async () => {
    const { client } = fakeClient([]);
    Object.assign(client, {
      functions: { invoke: jest.fn().mockRejectedValue(new Error('offline')) },
    });
    await expect(reportFriend(client, 'ada', 'name')).resolves.toBeUndefined();
  });
});
