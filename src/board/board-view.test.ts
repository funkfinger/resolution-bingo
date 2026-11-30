import AsyncStorage from '@react-native-async-storage/async-storage';

import { BOARD_VIEW_STORAGE_KEY, isBoardView, loadBoardView, saveBoardView } from './board-view';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('isBoardView', () => {
  it('accepts the two views and nothing else', () => {
    expect(isBoardView('grid')).toBe(true);
    expect(isBoardView('list')).toBe(true);
    expect(isBoardView('table')).toBe(false);
    expect(isBoardView(null)).toBe(false);
  });
});

describe('loadBoardView', () => {
  it('is the grid when nothing is saved', async () => {
    expect(await loadBoardView()).toBe('grid');
  });

  it('returns the saved view', async () => {
    await saveBoardView('list');
    expect(await loadBoardView()).toBe('list');
  });

  it('falls back to the grid when what is saved is not a view', async () => {
    await AsyncStorage.setItem(BOARD_VIEW_STORAGE_KEY, 'sideways');
    expect(await loadBoardView()).toBe('grid');
  });
});
