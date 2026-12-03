import type { SupabaseClient } from '@supabase/supabase-js';

import {
  acceptInvite,
  formatInviteCode,
  loadMyFriends,
  normalizeInviteCode,
  removeFriend,
  reportFriend,
} from './friends-remote';

type Profile = { id: string; display_name: string; friend_code: string };
type RpcAnswer = {
  data: unknown;
  error: { code: string; message: string } | null;
};

/**
 * Just enough of the Supabase client for what friends-remote uses. `profiles`
 * holds what row-level security would let the caller see: themselves and
 * their friends.
 */
function fakeClient(profiles: Profile[], options: { failOn?: string; rpc?: RpcAnswer } = {}) {
  const rpcCalls: [string, unknown][] = [];
  const from = () => {
    const filters: ((row: Profile) => boolean)[] = [];
    let op = 'select friends';
    const run = (single: boolean) => {
      if (options.failOn === op) return { data: null, error: new Error(`${op} failed`) };
      const result = profiles.filter((row) => filters.every((matches) => matches(row)));
      return { data: single ? (result[0] ?? null) : result, error: null };
    };
    const builder = {
      select: () => builder,
      eq: (key: keyof Profile, value: unknown) => (
        (op = 'select me'),
        filters.push((row) => row[key] === value),
        builder
      ),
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
    return options.rpc ?? { data: null, error: null };
  };
  return { client: { from, rpc } as unknown as SupabaseClient, rpcCalls };
}

const me: Profile = { id: 'me', display_name: 'Me', friend_code: 'AB12CD34EF' };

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
      { id: 'z', display_name: 'zoe', friend_code: 'Z' },
      { id: 'n', display_name: '  ', friend_code: 'N' },
      me,
      { id: 'a', display_name: 'Ada Lovelace', friend_code: 'A' },
      { id: 'n2', display_name: '', friend_code: 'N2' },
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
    const { client } = fakeClient([]);
    await expect(loadMyFriends(client, 'me')).rejects.toThrow('No profile for this account');
  });

  it.each(['select me', 'select friends'])('fails when "%s" fails', async (failOn) => {
    const { client } = fakeClient([me], { failOn });
    await expect(loadMyFriends(client, 'me')).rejects.toThrow(`${failOn} failed`);
  });
});

describe('acceptInvite', () => {
  it('sends the tidied code and returns the new friend', async () => {
    const { client, rpcCalls } = fakeClient([me], {
      rpc: { data: 'friend-id', error: null },
    });
    expect(await acceptInvite(client, ' zz99y-x88ww ')).toEqual({
      kind: 'friends',
      friendId: 'friend-id',
    });
    expect(rpcCalls).toEqual([['accept_invite', { code: 'ZZ99YX88WW' }]]);
  });

  it('says so when nobody has the code', async () => {
    const { client } = fakeClient([me], {
      rpc: {
        data: null,
        error: { code: 'P0002', message: 'No one has that invite code' },
      },
    });
    expect(await acceptInvite(client, 'NOPE')).toEqual({
      kind: 'unknown-code',
    });
  });

  it('says so when the code is my own', async () => {
    const { client } = fakeClient([me], {
      rpc: {
        data: null,
        error: { code: '22023', message: 'That is your own invite code' },
      },
    });
    expect(await acceptInvite(client, 'AB12CD34EF')).toEqual({
      kind: 'own-code',
    });
  });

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
    await expect(reportFriend(client, 'ada', 'card')).rejects.toBe(error);
  });
});
