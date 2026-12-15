import type { SupabaseClient } from '@supabase/supabase-js';

import { openMyBoard, openRemoteBoard, squareFromRow } from './board-remote';

type Row = Record<string, unknown>;
type Tables = { boards: Row[]; squares: Row[] };

/** Just enough of the Supabase query builder for what board-remote uses. */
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
        const row = { id: `${table}-${rows.length + 1}`, ...payload };
        rows.push(row);
        result = [row];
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
      eq: (key: string, value: unknown) => (filters.push([key, value]), builder),
      maybeSingle: async () => run(true),
      single: async () => run(true),
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve(run(false)).then(resolve, reject),
    };
    return builder;
  };
  return { client: { from } as unknown as SupabaseClient, calls };
}

describe('openRemoteBoard', () => {
  it('creates the board on first use', async () => {
    const tables: Tables = { boards: [], squares: [] };
    const board = await openRemoteBoard(fakeClient(tables).client, 'me', 2027);
    expect(tables.boards).toEqual([{ id: 'boards-1', year: 2027 }]);
    expect(board.squares.size).toBe(0);
  });

  it("opens the user's own board for the year, not a friend's or another year's", async () => {
    const tables: Tables = {
      boards: [
        { id: 'friend', owner_id: 'friend', year: 2027 },
        { id: 'old', owner_id: 'me', year: 2026 },
        { id: 'mine', owner_id: 'me', year: 2027 },
      ],
      squares: [
        {
          board_id: 'mine',
          position: 3,
          title: 'Pottery',
          completed_at: '2027-02-03T04:05:06+00:00',
        },
        { board_id: 'mine', position: 4, title: 'Nap', completed_at: null },
        {
          board_id: 'friend',
          position: 0,
          title: 'Not mine',
          completed_at: null,
        },
      ],
    };
    const board = await openRemoteBoard(fakeClient(tables).client, 'me', 2027);
    expect(tables.boards).toHaveLength(3);
    expect([...board.squares]).toEqual([
      [3, { title: 'Pottery', completedAt: '2027-02-03T04:05:06.000Z' }],
      [4, { title: 'Nap', completedAt: null }],
    ]);
  });

  it('loads and saves free squares', async () => {
    const tables: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027 }],
      squares: [{ board_id: 'mine', position: 12, title: '', completed_at: null, is_free: true }],
    };
    const board = await openRemoteBoard(fakeClient(tables).client, 'me', 2027);
    expect([...board.squares]).toEqual([[12, { title: '', completedAt: null, free: true }]]);

    await board.saveSquare(0, { title: '', completedAt: null, free: true });
    expect(tables.squares[1]).toMatchObject({ position: 0, title: '', is_free: true });

    await board.saveSquare(12, { title: 'Fly a kite', completedAt: null });
    expect(tables.squares[0]).toMatchObject({ position: 12, title: 'Fly a kite', is_free: false });
  });

  it('inserts a square the first time it is saved, then updates it', async () => {
    const tables: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027 }],
      squares: [],
    };
    const { client, calls } = fakeClient(tables);
    const board = await openRemoteBoard(client, 'me', 2027);

    await board.saveSquare(7, { title: 'Karaoke', completedAt: null });
    expect(tables.squares).toEqual([
      {
        id: 'squares-1',
        board_id: 'mine',
        position: 7,
        title: 'Karaoke',
        completed_at: null,
        is_free: false,
        free_by_seal: false,
        photo_caption: '',
      },
    ]);

    calls.length = 0;
    await board.saveSquare(7, {
      title: 'Karaoke',
      completedAt: '2027-05-01T00:00:00.000Z',
    });
    expect(tables.squares).toHaveLength(1);
    expect(tables.squares[0].completed_at).toBe('2027-05-01T00:00:00.000Z');
    expect(calls).toEqual(['update squares']);

    await board.saveSquare(7, {
      title: 'Karaoke',
      completedAt: '2027-05-01T00:00:00.000Z',
      caption: 'nailed it',
    });
    expect(tables.squares[0].photo_caption).toBe('nailed it');
  });

  it('saves and reads the mark on a square sealing made free', async () => {
    const tables: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027 }],
      squares: [],
    };
    const { client } = fakeClient(tables);
    const board = await openRemoteBoard(client, 'me', 2027);
    await board.saveSquare(3, { title: '', completedAt: null, free: true, bySeal: true });
    expect(tables.squares[0]).toMatchObject({ is_free: true, free_by_seal: true });
    await board.saveSquare(3, { title: '', completedAt: null });
    expect(tables.squares[0]).toMatchObject({ is_free: false, free_by_seal: false });

    const row = { position: 3, title: '', completed_at: null, is_free: true };
    expect(squareFromRow({ ...row, free_by_seal: true })).toEqual({
      title: '',
      completedAt: null,
      free: true,
      bySeal: true,
    });
    expect(squareFromRow({ ...row, free_by_seal: false })).not.toHaveProperty('bySeal');
    // From a friend's card, or a server from before the mark.
    expect(squareFromRow(row)).not.toHaveProperty('bySeal');
  });

  it('reads a caption with its square, and none from an older server', () => {
    const row = { position: 0, title: 'Bake bread', completed_at: null, is_free: false };
    expect(squareFromRow({ ...row, photo_caption: 'still warm!' }).caption).toBe('still warm!');
    expect(squareFromRow({ ...row, photo_caption: '' })).not.toHaveProperty('caption');
    expect(squareFromRow(row)).not.toHaveProperty('caption');
  });

  it.each(['select boards', 'insert boards', 'select squares'])(
    'fails to open when "%s" fails',
    async (failOn) => {
      const { client } = fakeClient({ boards: [], squares: [] }, failOn);
      await expect(openRemoteBoard(client, 'me', 2027)).rejects.toThrow(`${failOn} failed`);
    },
  );

  it.each(['update squares', 'insert squares'])('fails to save when "%s" fails', async (failOn) => {
    const tables: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027 }],
      squares: [],
    };
    const board = await openRemoteBoard(fakeClient(tables, failOn).client, 'me', 2027);
    await expect(board.saveSquare(0, { title: 'Nap', completedAt: null })).rejects.toThrow(
      `${failOn} failed`,
    );
  });
});

describe('openMyBoard', () => {
  it('refuses when no backend is configured', async () => {
    await expect(openMyBoard('me')).rejects.toThrow('No backend is configured');
  });
});

describe('the board title on the server', () => {
  it('is empty for a new board and read from an existing one', async () => {
    const fresh = await openRemoteBoard(fakeClient({ boards: [], squares: [] }).client, 'me', 2027);
    expect(fresh.title).toBe('');

    const tables: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027, title: 'Mine' }],
      squares: [],
    };
    expect((await openRemoteBoard(fakeClient(tables).client, 'me', 2027)).title).toBe('Mine');
  });

  it('is saved to this board only', async () => {
    const tables: Tables = {
      boards: [
        { id: 'mine', owner_id: 'me', year: 2027, title: '' },
        { id: 'friend', owner_id: 'friend', year: 2027, title: 'Theirs' },
      ],
      squares: [],
    };
    const board = await openRemoteBoard(fakeClient(tables).client, 'me', 2027);
    await board.saveTitle('Mine');
    expect(tables.boards.map((row) => row.title)).toEqual(['Mine', 'Theirs']);
  });

  it('reports a failure to save', async () => {
    const tables: Tables = { boards: [{ id: 'mine', owner_id: 'me', year: 2027 }], squares: [] };
    const board = await openRemoteBoard(fakeClient(tables, 'update boards').client, 'me', 2027);
    await expect(board.saveTitle('Mine')).rejects.toThrow('update boards failed');
  });
});

describe('announceBingo', () => {
  it('asks the notify function about this board, and never throws', async () => {
    const { client } = fakeClient({ boards: [], squares: [] });
    const invoke = jest.fn(async () => ({ data: { told: 1 }, error: null }));
    Object.assign(client, { functions: { invoke } });
    const board = await openRemoteBoard(client, 'me', 2027);

    await board.announceBingo();
    expect(invoke).toHaveBeenCalledWith('notify', {
      body: { kind: 'bingo', board: expect.any(String) },
    });

    invoke.mockRejectedValueOnce(new Error('offline'));
    await expect(board.announceBingo()).resolves.toBeUndefined();
  });
});

describe('announceGoal', () => {
  it('asks the notify function about that square of this board, and never throws', async () => {
    const { client } = fakeClient({ boards: [], squares: [] });
    const invoke = jest.fn(async () => ({ data: { told: 1 }, error: null }));
    Object.assign(client, { functions: { invoke } });
    const board = await openRemoteBoard(client, 'me', 2027);

    await board.announceGoal(7);
    expect(invoke).toHaveBeenCalledWith('notify', {
      body: { kind: 'goal', board: expect.any(String), square: 7, photo: false },
    });
    await board.announceGoal(7, true);
    expect(invoke).toHaveBeenLastCalledWith('notify', {
      body: { kind: 'goal', board: expect.any(String), square: 7, photo: true },
    });

    invoke.mockRejectedValueOnce(new Error('offline'));
    await expect(board.announceGoal(7)).resolves.toBeUndefined();
  });
});

describe('swapSquares', () => {
  it('asks the server to swap the two places, saying what each holds afterwards', async () => {
    const { client } = fakeClient({ boards: [], squares: [] });
    const rpc = jest.fn(async () => ({ data: true, error: null }));
    Object.assign(client, { rpc });
    const board = await openRemoteBoard(client, 'me', 2027);

    await board.swapSquares({
      a: 3,
      b: 12,
      atA: { title: '', completedAt: null, free: true },
      atB: { title: 'Bake bread', completedAt: '2027-02-03T04:05:06.789Z' },
    });
    expect(rpc).toHaveBeenCalledWith('swap_squares', {
      board: expect.any(String),
      a: 3,
      b: 12,
      a_title: '',
      a_completed_at: null,
      a_free: true,
      b_title: 'Bake bread',
      b_completed_at: '2027-02-03T04:05:06.789Z',
      b_free: false,
    });
  });

  it('reports a failure, so the move waits for next time', async () => {
    const { client } = fakeClient({ boards: [], squares: [] });
    Object.assign(client, { rpc: async () => ({ data: null, error: new Error('offline') }) });
    const board = await openRemoteBoard(client, 'me', 2027);
    const empty = { title: '', completedAt: null };
    await expect(board.swapSquares({ a: 0, b: 1, atA: empty, atB: empty })).rejects.toThrow(
      'offline',
    );
  });
});

describe('the seal', () => {
  it('is read from the board, and a new board starts unsealed', async () => {
    const tables: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027, sealed: true }],
      squares: [],
    };
    expect((await openRemoteBoard(fakeClient(tables).client, 'me', 2027)).sealed).toBe(true);
    const fresh: Tables = { boards: [], squares: [] };
    expect((await openRemoteBoard(fakeClient(fresh).client, 'me', 2027)).sealed).toBe(false);
    const unsealed: Tables = {
      boards: [{ id: 'mine', owner_id: 'me', year: 2027, sealed: false }],
      squares: [],
    };
    expect((await openRemoteBoard(fakeClient(unsealed).client, 'me', 2027)).sealed).toBe(false);
  });

  it('is saved to this board only, sealed and unsealed', async () => {
    const tables: Tables = {
      boards: [
        { id: 'mine', owner_id: 'me', year: 2027, sealed: false },
        { id: 'friend', owner_id: 'friend', year: 2027, sealed: false },
      ],
      squares: [],
    };
    const board = await openRemoteBoard(fakeClient(tables).client, 'me', 2027);
    await board.saveSealed(true);
    expect(tables.boards[0].sealed).toBe(true);
    expect(tables.boards[1].sealed).toBe(false);
    await board.saveSealed(false);
    expect(tables.boards[0].sealed).toBe(false);
  });

  it('reports a failure to save', async () => {
    const tables: Tables = { boards: [{ id: 'mine', owner_id: 'me', year: 2027 }], squares: [] };
    const board = await openRemoteBoard(fakeClient(tables, 'update boards').client, 'me', 2027);
    await expect(board.saveSealed(true)).rejects.toThrow('update boards failed');
  });
});
