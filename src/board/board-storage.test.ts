import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  createBoard,
  createStarterBoard,
  isSealed,
  sealBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  unsealBoard,
} from './board';
import {
  BOARD_STORAGE_KEY,
  SYNC_STORAGE_KEY,
  loadBoard,
  loadSyncState,
  saveBoard,
  saveSyncState,
} from './board-storage';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('board storage', () => {
  it('returns a fresh board when nothing is saved', async () => {
    expect(await loadBoard()).toEqual(createStarterBoard());
  });

  it('round-trips a board', async () => {
    let board = setSquareTitle(createBoard(), 12, 'See a comet');
    board = toggleSquare(board, 12, new Date('2027-02-03T04:05:06.000Z'));
    await saveBoard(board);
    expect(await loadBoard()).toEqual(board);
  });

  it.each([
    ['invalid JSON', '{nope'],
    ['a non-object', '42'],
    ['the wrong number of squares', JSON.stringify({ squares: [] })],
    [
      'malformed squares',
      JSON.stringify({
        squares: Array.from({ length: 25 }, () => ({ title: 7 })),
      }),
    ],
  ])('falls back to a fresh board for %s', async (_name, raw) => {
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, raw);
    expect(await loadBoard()).toEqual(createStarterBoard());
  });
});

describe('sync state storage', () => {
  it('starts as never synced', async () => {
    expect(await loadSyncState()).toEqual({ userId: null, pending: [] });
  });

  it('round-trips', async () => {
    await saveSyncState({ userId: 'user-1', pending: [0, 24] });
    expect(await loadSyncState()).toEqual({
      userId: 'user-1',
      pending: [0, 24],
    });
  });

  it.each([
    ['invalid JSON', '{nope'],
    ['a non-object', 'null'],
    ['a bad user id', JSON.stringify({ userId: 7, pending: [] })],
    ['a missing pending list', JSON.stringify({ userId: null })],
    ['a position off the board', JSON.stringify({ userId: null, pending: [25] })],
  ])('falls back to never synced for %s', async (_name, raw) => {
    await AsyncStorage.setItem(SYNC_STORAGE_KEY, raw);
    expect(await loadSyncState()).toEqual({ userId: null, pending: [] });
  });
});

describe('free squares in storage', () => {
  it('round-trip', async () => {
    const board = setSquareFree(createBoard(), 12, true);
    await saveBoard(board);
    expect(await loadBoard()).toEqual(board);
  });

  it('load a board saved before free squares existed', async () => {
    const old = {
      squares: createBoard().squares.map(({ title, completedAt }) => ({ title, completedAt })),
    };
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(old));
    expect(await loadBoard()).toEqual(createBoard());
  });

  it('reject a board whose free flag is not understood', async () => {
    const board = createBoard();
    const broken = { squares: board.squares.map((s, i) => (i === 0 ? { ...s, free: 'yes' } : s)) };
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(broken));
    expect(await loadBoard()).toEqual(createStarterBoard());
  });
});

describe('squares sealing made free, in storage', () => {
  it('keep their mark, so unsealing after a restart still gives them back', async () => {
    const set = setSquareTitle(createStarterBoard(), 0, 'Bake bread');
    await saveBoard(sealBoard(set));
    expect(unsealBoard(await loadBoard()).squares).toEqual(set.squares);
  });

  it('reject a board whose mark is not understood', async () => {
    const broken = {
      squares: createStarterBoard().squares.map((s, i) => (i === 0 ? { ...s, bySeal: 'yes' } : s)),
    };
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(broken));
    expect(await loadBoard()).toEqual(createStarterBoard());
  });
});

describe('captions in storage', () => {
  const captioned = () => {
    const board = createBoard();
    return {
      ...board,
      squares: board.squares.map((s, i) =>
        i === 0 ? { title: 'Bake bread', completedAt: null, caption: 'still warm!' } : s,
      ),
    };
  };

  it('round-trip', async () => {
    await saveBoard(captioned());
    expect(await loadBoard()).toEqual(captioned());
  });

  it('reject a board whose caption is not text', async () => {
    const broken = {
      squares: captioned().squares.map((s, i) => (i === 0 ? { ...s, caption: 7 } : s)),
    };
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(broken));
    expect(await loadBoard()).toEqual(createStarterBoard());
  });
});

describe('the board title in storage', () => {
  it('round-trips', async () => {
    await saveBoard({ ...createBoard(), title: 'Mine' });
    expect((await loadBoard()).title).toBe('Mine');
  });

  it('rejects a board whose title is not text', async () => {
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify({ ...createBoard(), title: 7 }));
    expect(await loadBoard()).toEqual(createStarterBoard());
  });

  it('remembers an unsent rename, and rejects a flag it does not understand', async () => {
    await saveSyncState({ userId: 'me', pending: [], titlePending: true });
    expect((await loadSyncState()).titlePending).toBe(true);

    await AsyncStorage.setItem(
      SYNC_STORAGE_KEY,
      JSON.stringify({ userId: 'me', pending: [], titlePending: 'yes' }),
    );
    expect(await loadSyncState()).toEqual({ userId: null, pending: [] });
  });
});

describe('the seal', () => {
  it('is kept, sealed or not', async () => {
    const sealed = sealBoard(createStarterBoard());
    await saveBoard(sealed);
    expect(await loadBoard()).toEqual(sealed);
    await saveBoard(unsealBoard(sealed));
    expect(await loadBoard()).toEqual(unsealBoard(sealed));
  });

  it('is worked out for a board saved before sealing: sealed if a goal is done', async () => {
    const played = toggleSquare(setSquareTitle(createBoard(), 0, 'Kayak a lake'), 0);
    await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(played));
    expect(isSealed(await loadBoard())).toBe(true);
    await AsyncStorage.setItem(
      BOARD_STORAGE_KEY,
      JSON.stringify(setSquareTitle(createBoard(), 0, 'Kayak a lake')),
    );
    expect(isSealed(await loadBoard())).toBe(false);
  });

  it('is never read as from before once saved unsealed, even with a goal done', async () => {
    const played = toggleSquare(setSquareTitle(createBoard(), 0, 'Kayak a lake'), 0);
    await saveBoard(played);
    expect(isSealed(await loadBoard())).toBe(false);
  });
});
