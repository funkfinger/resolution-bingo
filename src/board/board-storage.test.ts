import AsyncStorage from '@react-native-async-storage/async-storage';

import { createBoard, setSquareTitle, toggleSquare } from './board';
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
    expect(await loadBoard()).toEqual(createBoard());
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
    expect(await loadBoard()).toEqual(createBoard());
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
