import type { SupabaseClient } from '@supabase/supabase-js';

import { isFree } from '@/board/board';

import { loadFriendBoard } from './friend-board';

type Row = Record<string, unknown>;
type Tables = { boards: Row[]; squares: Row[] };

/** Just enough of the Supabase query builder for what friend-board uses. */
function fakeClient(tables: Tables, failOn?: keyof Tables) {
  const calls: string[] = [];
  const from = (table: keyof Tables) => {
    const filters: [string, unknown][] = [];
    const run = (single: boolean) => {
      calls.push(table);
      if (failOn === table) return { data: null, error: new Error(`${table} failed`) };
      const result = tables[table].filter((row) =>
        filters.every(([key, value]) => row[key] === value),
      );
      return { data: single ? (result[0] ?? null) : result, error: null };
    };
    const builder = {
      select: () => builder,
      eq: (key: string, value: unknown) => (filters.push([key, value]), builder),
      maybeSingle: async () => run(true),
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(run(false)).then(resolve, reject),
    };
    return builder;
  };
  return { client: { from } as unknown as SupabaseClient, calls };
}

const tables = (): Tables => ({
  boards: [
    { id: 'mine', owner_id: 'me', year: 2027, title: 'Mine' },
    { id: 'old', owner_id: 'ada', year: 2026, title: 'Last year' },
    {
      id: 'adas',
      owner_id: 'ada',
      year: 2027,
      title: ' Year of Yes ',
      sealed: true,
    },
    { id: 'bobs', owner_id: 'bob', year: 2027, title: null },
  ],
  squares: [
    {
      board_id: 'mine',
      position: 0,
      title: 'Not hers',
      completed_at: null,
      is_free: false,
    },
    {
      board_id: 'adas',
      position: 3,
      title: 'Pottery',
      completed_at: null,
      is_free: false,
    },
    {
      board_id: 'adas',
      position: 4,
      title: 'Nap',
      completed_at: '2027-02-03T04:05:06+00:00',
      is_free: false,
    },
    {
      board_id: 'adas',
      position: 12,
      title: '',
      completed_at: null,
      is_free: true,
    },
    {
      board_id: 'adas',
      position: 99,
      title: 'Off the card',
      completed_at: null,
      is_free: false,
    },
  ],
});

describe('loadFriendBoard', () => {
  it("loads the friend's board for the year: goals, done times, free squares and its name", async () => {
    const found = await loadFriendBoard(fakeClient(tables()).client, 'ada', 2027);
    expect(found?.id).toBe('adas');
    const board = found!.board;
    expect(board.title).toBe('Year of Yes');
    expect(board.sealed).toBe(true);
    expect(board.squares).toHaveLength(25);
    expect(board.squares[3]).toEqual({ title: 'Pottery', completedAt: null });
    expect(board.squares[4]).toEqual({ title: 'Nap', completedAt: '2027-02-03T04:05:06.000Z' });
    expect(isFree(board.squares[12])).toBe(true);
    // Untouched squares have no row and stay empty; nothing leaks in from another board.
    expect(board.squares[0]).toEqual({ title: '', completedAt: null });
  });

  it('leaves the title out when the friend has not named the board', async () => {
    const found = await loadFriendBoard(fakeClient(tables()).client, 'bob', 2027);
    expect(found?.id).toBe('bobs');
    expect(found?.board).not.toHaveProperty('title');
    // Not sealed: still being set up.
    expect(found?.board).not.toHaveProperty('sealed');
  });

  it('says there is none when the friend has no board this year, without asking for squares', async () => {
    const { client, calls } = fakeClient(tables());
    expect(await loadFriendBoard(client, 'cy', 2027)).toBeNull();
    expect(await loadFriendBoard(client, 'ada', 2028)).toBeNull();
    expect(calls).toEqual(['boards', 'boards']);
  });

  it('throws when the server fails, on either question', async () => {
    await expect(
      loadFriendBoard(fakeClient(tables(), 'boards').client, 'ada', 2027),
    ).rejects.toThrow('boards failed');
    await expect(
      loadFriendBoard(fakeClient(tables(), 'squares').client, 'ada', 2027),
    ).rejects.toThrow('squares failed');
  });
});
