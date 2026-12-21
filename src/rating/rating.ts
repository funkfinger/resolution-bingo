import AsyncStorage from '@react-native-async-storage/async-storage';

import { type Reviews } from './reviews';

/** When this phone last asked for a rating, as a time in milliseconds. */
export const RATING_STORAGE_KEY = 'rating.v1';

/**
 * How long this phone waits before asking again. Apple shows its prompt at
 * most three times a year whatever is asked of it; this keeps the asking to
 * moments well apart, so those three aren't spent in one good week.
 */
export const RATING_WAIT_DAYS = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whether enough time has gone by since the last ask (or there was none). */
export function timeToAsk(last: number | null, now: number): boolean {
  if (last === null) return true;
  // A time in the future is a changed clock: wait from now, don't wait forever.
  return last > now || now - last >= RATING_WAIT_DAYS * DAY_MS;
}

async function lastAsked(): Promise<number | null> {
  const kept = Number(await AsyncStorage.getItem(RATING_STORAGE_KEY));
  return Number.isFinite(kept) && kept > 0 ? kept : null;
}

/**
 * Asks for a rating if this is a good time: called when a SEALED!, BINGO! or
 * BLACKOUT! sign has finished, the happiest moments the app has. Says whether it asked.
 * Never in the way: anything that goes wrong is no ask.
 */
export async function askForRating(reviews: Reviews, now: number = Date.now()): Promise<boolean> {
  try {
    if (!timeToAsk(await lastAsked(), now)) return false;
    if (!(await reviews.available())) return false;
    // Remembered first: an ask that fails is not tried again at the next bingo.
    await AsyncStorage.setItem(RATING_STORAGE_KEY, String(now));
    await reviews.ask();
    return true;
  } catch {
    return false;
  }
}
