import type { SupabaseClient } from '@supabase/supabase-js';

import { createBoard, setSquareFree, setSquareTitle } from '@/board/board';

import {
  cheerCounts,
  cheersAt,
  loadCheers,
  loadMyCheers,
  NO_CHEERS,
  removeCheer,
  sendCheer,
  tally,
  withCheer,
  type Cheer,
} from './cheers-remote';

type Row = Record<string, unknown>;
type Tables = { boards: Row[]; cheers: Row[]; profiles: Row[] };

/** Just enough of the Supabase query builder for what cheers-remote uses. */
function fakeClient(tables: Tables, failOn?: string) {
  const calls: string[] = [];
  const from = (table: keyof Tables) => {
    let op = 'select';
    let payload: Row = {};
    const filters: [string, unknown][] = [];
    const run = (single: boolean) => {
      calls.push(`${op} ${table}`);
      if (failOn === `${op} ${table}`)
        return { data: null, error: new Error(`${op} ${table} failed`) };
      const rows = tables[table];
      const matches = (row: Row) => filters.every(([key, value]) => row[key] === value);
      let result: Row[];
      if (op === 'insert') {
        // The database fills in who the cheer is from.
        const row = { from_user: 'me', ...payload };
        rows.push(row);
        result = [row];
      } else if (op === 'delete') {
        result = rows.filter(matches);
        tables[table] = rows.filter((row) => !matches(row));
      } else {
        result = rows.filter(matches);
        if (op === 'update') result.forEach((row) => Object.assign(row, payload));
      }
      return { data: single ? (result[0] ?? null) : result, error: null };
    };
    const builder = {
      select: () => builder,
      insert: (values: Row) => ((op = 'insert'), (payload = values), builder),
      update: (values: Row) => ((op = 'update'), (payload = values), builder),
      delete: () => ((op = 'delete'), builder),
      eq: (key: string, value: unknown) => (filters.push([key, value]), builder),
      maybeSingle: async () => run(true),
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(run(false)).then(resolve, reject),
    };
    return builder;
  };
  return { client: { from } as unknown as SupabaseClient, calls, tables };
}

const tables = (): Tables => ({
  boards: [
    { id: 'mine', owner_id: 'me', year: 2027 },
    { id: 'adas', owner_id: 'ada', year: 2027 },
  ],
  cheers: [
    { board_id: 'mine', position: 3, from_user: 'ada', emoji: '🎉' },
    { board_id: 'mine', position: 3, from_user: 'bob', emoji: '❤️' },
    { board_id: 'mine', position: 7, from_user: 'cy', emoji: '🙃' },
    { board_id: 'adas', position: 0, from_user: 'bob', emoji: '🔥' },
  ],
  profiles: [
    { id: 'me', display_name: 'Me' },
    { id: 'ada', display_name: ' Ada ' },
    { id: 'bob', display_name: '' },
  ],
});

describe('loadCheers', () => {
  it("loads one board's cheers and drops an emoji the app doesn't know", async () => {
    expect(await loadCheers(fakeClient(tables()).client, 'mine')).toEqual([
      { position: 3, from: 'ada', emoji: '🎉' },
      { position: 3, from: 'bob', emoji: '❤️' },
    ]);
  });

  it('throws when the server fails', async () => {
    await expect(loadCheers(fakeClient(tables(), 'select cheers').client, 'mine')).rejects.toThrow(
      'select cheers failed',
    );
  });
});

describe('sendCheer', () => {
  it('leaves a first cheer by inserting it, without saying who it is from', async () => {
    const fake = fakeClient(tables());
    await sendCheer(fake.client, 'adas', 0, 'me', '👏');
    expect(fake.calls).toEqual(['update cheers', 'insert cheers']);
    expect(fake.tables.cheers).toContainEqual({
      board_id: 'adas',
      position: 0,
      from_user: 'me',
      emoji: '👏',
    });
    // Bob's cheer on the same square is untouched.
    expect(fake.tables.cheers).toContainEqual({
      board_id: 'adas',
      position: 0,
      from_user: 'bob',
      emoji: '🔥',
    });
  });

  it('changes my cheer in place when I already left one', async () => {
    const fake = fakeClient(tables());
    await sendCheer(fake.client, 'mine', 3, 'ada', '💪');
    expect(fake.calls).toEqual(['update cheers']);
    expect(fake.tables.cheers.filter((row) => row.from_user === 'ada')).toEqual([
      { board_id: 'mine', position: 3, from_user: 'ada', emoji: '💪' },
    ]);
    expect(fake.tables.cheers).toHaveLength(4);
  });

  it('throws when either step fails', async () => {
    await expect(
      sendCheer(fakeClient(tables(), 'update cheers').client, 'adas', 0, 'me', '👏'),
    ).rejects.toThrow('update cheers failed');
    await expect(
      sendCheer(fakeClient(tables(), 'insert cheers').client, 'adas', 0, 'me', '👏'),
    ).rejects.toThrow('insert cheers failed');
  });
});

describe('removeCheer', () => {
  it('takes back my cheer on that square and nobody else’s', async () => {
    const fake = fakeClient(tables());
    await removeCheer(fake.client, 'mine', 3, 'ada');
    expect(fake.tables.cheers.map((row) => row.from_user)).toEqual(['bob', 'cy', 'bob']);
  });

  it('is fine when there was none, and throws when the server fails', async () => {
    await expect(
      removeCheer(fakeClient(tables()).client, 'adas', 9, 'me'),
    ).resolves.toBeUndefined();
    await expect(
      removeCheer(fakeClient(tables(), 'delete cheers').client, 'mine', 3, 'ada'),
    ).rejects.toThrow('delete cheers failed');
  });
});

describe('loadMyCheers', () => {
  it("loads my board's cheers with the names the app has", async () => {
    const mine = await loadMyCheers(fakeClient(tables()).client, 'me', 2027);
    expect(mine.cheers).toHaveLength(2);
    expect(mine.names.get('ada')).toBe('Ada');
    // No name yet: left out, so the screen can stand in for it.
    expect(mine.names.has('bob')).toBe(false);
  });

  it('is empty without a board, and asks for no names when there are no cheers', async () => {
    const none = fakeClient(tables());
    expect(await loadMyCheers(none.client, 'me', 2028)).toBe(NO_CHEERS);
    expect(none.calls).toEqual(['select boards']);

    const quiet = fakeClient({ ...tables(), cheers: [] });
    expect(await loadMyCheers(quiet.client, 'me', 2027)).toBe(NO_CHEERS);
    expect(quiet.calls).toEqual(['select boards', 'select cheers']);
  });

  it('throws when any step fails', async () => {
    for (const step of ['select boards', 'select cheers', 'select profiles']) {
      await expect(loadMyCheers(fakeClient(tables(), step).client, 'me', 2027)).rejects.toThrow(
        `${step} failed`,
      );
    }
  });
});

describe('the pure helpers', () => {
  const cheers: Cheer[] = [
    { position: 3, from: 'ada', emoji: '❤️' },
    { position: 3, from: 'bob', emoji: '🎉' },
    { position: 3, from: 'cy', emoji: '❤️' },
    { position: 5, from: 'ada', emoji: '🔥' },
  ];

  it('cheersAt picks one square', () => {
    expect(cheersAt(cheers, 5)).toEqual([{ position: 5, from: 'ada', emoji: '🔥' }]);
    expect(cheersAt(cheers, 9)).toEqual([]);
  });

  it('tally counts each emoji, in the order they are offered', () => {
    expect(tally(cheersAt(cheers, 3))).toEqual([
      { emoji: '🎉', count: 1 },
      { emoji: '❤️', count: 2 },
    ]);
    expect(tally([])).toEqual([]);
  });

  it('withCheer sets, changes and takes back one person’s cheer on one square', () => {
    expect(withCheer(cheers, 5, 'me', '👏')).toHaveLength(5);
    const changed = withCheer(cheers, 3, 'ada', '💪');
    expect(changed).toHaveLength(4);
    expect(cheersAt(changed, 3).find((cheer) => cheer.from === 'ada')?.emoji).toBe('💪');
    // Ada's cheer on another square is not touched.
    expect(cheersAt(changed, 5)).toHaveLength(1);
    expect(withCheer(cheers, 3, 'ada', null)).toHaveLength(3);
    expect(withCheer(cheers, 9, 'ada', null)).toHaveLength(4);
  });

  it('cheerCounts counts only squares that still have a goal', () => {
    let board = setSquareTitle(createBoard(), 3, 'Pottery');
    board = setSquareFree(board, 5, true);
    const counts = cheerCounts([...cheers, { position: 99, from: 'x', emoji: '🎉' }], board);
    expect([...counts]).toEqual([[3, 3]]);
    // A goal that was cleared keeps its cheers on the server but shows none.
    expect(cheerCounts(cheers, createBoard()).size).toBe(0);
  });
});
