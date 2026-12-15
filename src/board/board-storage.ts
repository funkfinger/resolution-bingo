import AsyncStorage from '@react-native-async-storage/async-storage';

import { SQUARE_COUNT, createStarterBoard, isCompleted, type Board, type Square } from './board';
import { INITIAL_SYNC_STATE, type Move, type SyncState } from './board-sync';

/** On-device persistence. The device copy is what the app shows; the server is synced to it. */
export const BOARD_STORAGE_KEY = 'board.v1';
export const SYNC_STORAGE_KEY = 'board.sync.v1';

function isSquare(value: unknown): value is Square {
  if (typeof value !== 'object' || value === null) return false;
  const square = value as Record<string, unknown>;
  return (
    typeof square.title === 'string' &&
    (square.completedAt === null || typeof square.completedAt === 'string') &&
    (square.free === undefined || square.free === true) &&
    (square.bySeal === undefined || square.bySeal === true) &&
    (square.caption === undefined || typeof square.caption === 'string')
  );
}

function isBoard(value: unknown): value is Board {
  if (typeof value !== 'object' || value === null) return false;
  const { squares, title, sealed } = value as Record<string, unknown>;
  return (
    Array.isArray(squares) &&
    squares.length === SQUARE_COUNT &&
    squares.every(isSquare) &&
    (title === undefined || typeof title === 'string') &&
    (sealed === undefined || typeof sealed === 'boolean')
  );
}

/**
 * A board saved before sealing has no `sealed`: one with a goal done was being played, so it is
 * sealed; any other is still being set up (`docs/features/seal-the-card.md`).
 */
function withSeal(saved: Board & { sealed?: boolean }): Board {
  const { sealed, ...board } = saved;
  return (sealed ?? board.squares.some(isCompleted)) ? { ...board, sealed: true } : board;
}

/** Returns the saved board, or a new one (middle square free) if nothing usable is stored. */
export async function loadBoard(): Promise<Board> {
  const raw = await AsyncStorage.getItem(BOARD_STORAGE_KEY);
  if (raw === null) return createStarterBoard();
  try {
    const parsed: unknown = JSON.parse(raw);
    return isBoard(parsed) ? withSeal(parsed) : createStarterBoard();
  } catch {
    return createStarterBoard();
  }
}

/** Saved with `sealed` always written, so an unsealed board is never read as one from before. */
export async function saveBoard(board: Board): Promise<void> {
  await AsyncStorage.setItem(
    BOARD_STORAGE_KEY,
    JSON.stringify({ ...board, sealed: board.sealed === true }),
  );
}

function isSyncState(value: unknown): value is SyncState {
  if (typeof value !== 'object' || value === null) return false;
  const state = value as Record<string, unknown>;
  return (
    (state.userId === null || typeof state.userId === 'string') &&
    Array.isArray(state.pending) &&
    state.pending.every((p) => Number.isInteger(p) && p >= 0 && p < SQUARE_COUNT) &&
    (state.titlePending === undefined || state.titlePending === true) &&
    (state.sealedPending === undefined || state.sealedPending === true) &&
    (state.moves === undefined || (Array.isArray(state.moves) && state.moves.every(isMove)))
  );
}

const isPlace = (p: unknown) =>
  Number.isInteger(p) && (p as number) >= 0 && (p as number) < SQUARE_COUNT;

function isMove(value: unknown): value is Move {
  if (typeof value !== 'object' || value === null) return false;
  const move = value as Record<string, unknown>;
  return isPlace(move.a) && isPlace(move.b) && isSquare(move.atA) && isSquare(move.atB);
}

/** Returns the saved sync state, or "never synced" if nothing usable is stored. */
export async function loadSyncState(): Promise<SyncState> {
  const raw = await AsyncStorage.getItem(SYNC_STORAGE_KEY);
  if (raw === null) return INITIAL_SYNC_STATE;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isSyncState(parsed) ? parsed : INITIAL_SYNC_STATE;
  } catch {
    return INITIAL_SYNC_STATE;
  }
}

export async function saveSyncState(state: SyncState): Promise<void> {
  await AsyncStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(state));
}
