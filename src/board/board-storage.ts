import AsyncStorage from '@react-native-async-storage/async-storage';

import { SQUARE_COUNT, createBoard, type Board, type Square } from './board';

/** On-device persistence. Will be replaced or backed by the server once accounts exist. */
export const BOARD_STORAGE_KEY = 'board.v1';

function isSquare(value: unknown): value is Square {
  if (typeof value !== 'object' || value === null) return false;
  const square = value as Record<string, unknown>;
  return (
    typeof square.title === 'string' &&
    (square.completedAt === null || typeof square.completedAt === 'string')
  );
}

function isBoard(value: unknown): value is Board {
  if (typeof value !== 'object' || value === null) return false;
  const squares = (value as Record<string, unknown>).squares;
  return Array.isArray(squares) && squares.length === SQUARE_COUNT && squares.every(isSquare);
}

/** Returns the saved board, or a fresh one if nothing usable is stored. */
export async function loadBoard(): Promise<Board> {
  const raw = await AsyncStorage.getItem(BOARD_STORAGE_KEY);
  if (raw === null) return createBoard();
  try {
    const parsed: unknown = JSON.parse(raw);
    return isBoard(parsed) ? parsed : createBoard();
  } catch {
    return createBoard();
  }
}

export async function saveBoard(board: Board): Promise<void> {
  await AsyncStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
}
