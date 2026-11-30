import AsyncStorage from '@react-native-async-storage/async-storage';

/** The two ways to look at the same board: the bingo grid, or a list of its squares in order. */
export type BoardView = 'grid' | 'list';

export const DEFAULT_BOARD_VIEW: BoardView = 'grid';
export const BOARD_VIEW_STORAGE_KEY = 'board.view.v1';

export function isBoardView(value: unknown): value is BoardView {
  return value === 'grid' || value === 'list';
}

/** Returns the view the person last chose, or the grid if nothing usable is stored. */
export async function loadBoardView(): Promise<BoardView> {
  const raw = await AsyncStorage.getItem(BOARD_VIEW_STORAGE_KEY);
  return isBoardView(raw) ? raw : DEFAULT_BOARD_VIEW;
}

export async function saveBoardView(view: BoardView): Promise<void> {
  await AsyncStorage.setItem(BOARD_VIEW_STORAGE_KEY, view);
}
