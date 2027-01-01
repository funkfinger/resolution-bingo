import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';

import type { Push } from './push';

/**
 * Whether this phone tells its owner about friends' cheers, bingos and new
 * friends, and the calls that make it so. Nothing here ever reminds anyone
 * to do a goal.
 */
export const NOTIFICATIONS_STORAGE_KEY = 'notifications.v1';

/** What the person said: yes, no, or "not now" to the card on Friends. Null: never asked. */
export type Choice = 'on' | 'off' | 'later';
type Saved = { choice: Choice; token?: string };

async function loadSaved(): Promise<Saved | null> {
  try {
    const raw = await AsyncStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    const saved = raw === null ? null : (JSON.parse(raw) as Partial<Saved> | null);
    if (saved?.choice !== 'on' && saved?.choice !== 'off' && saved?.choice !== 'later') return null;
    return typeof saved.token === 'string'
      ? { choice: saved.choice, token: saved.token }
      : { choice: saved.choice };
  } catch {
    return null;
  }
}

const save = (saved: Saved) =>
  AsyncStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(saved));

export async function loadChoice(): Promise<Choice | null> {
  return (await loadSaved())?.choice ?? null;
}

/** Remembers "not now", so the card on Friends is not shown again. */
export async function notNow(): Promise<void> {
  await save({ choice: 'later' });
}

/**
 * Hands this phone's push token to the signed-in person's account, with the
 * phone's mark so that only this phone can move it to another. Throws if the
 * token can't be had or the server can't be reached.
 */
async function register(client: SupabaseClient, push: Push): Promise<void> {
  const token = await push.token();
  const phone = await push.mark();
  const { error } =
    phone === null
      ? await client.rpc('save_push_token', { token })
      : await client.rpc('save_phone_token', { token, phone });
  if (error) throw error;
  await save({ choice: 'on', token });
}

/**
 * Turns notifications on: Apple's question (the first time), then the token
 * goes to the server. 'blocked' when the phone says no; 'failed' when the
 * token could not be handed over, in which case nothing has changed.
 */
export async function turnOn(
  client: SupabaseClient,
  push: Push,
): Promise<'on' | 'blocked' | 'failed'> {
  try {
    const allowed = (await push.permission()) === 'granted' || (await push.ask()) === 'granted';
    if (!allowed) return 'blocked';
    await register(client, push);
    return 'on';
  } catch {
    return 'failed';
  }
}

/** Takes this phone's token back from the server, if it gave one. Never throws. */
async function takeBack(client: SupabaseClient): Promise<void> {
  const token = (await loadSaved())?.token;
  if (token === undefined) return;
  try {
    await client.rpc('remove_push_token', { token });
  } catch {
    // The server forgets a dead token on its own the next time it tries it.
  }
}

/** Turns notifications off: the server forgets this phone, and the phone remembers the no. */
export async function turnOff(client: SupabaseClient): Promise<void> {
  await takeBack(client);
  await save({ choice: 'off' });
}

/**
 * Before signing out or resetting: the account stops telling this phone.
 * The choice is kept, so signing in again turns them back on (`keepFresh`).
 */
export async function forgetThisPhone(client: SupabaseClient): Promise<void> {
  const saved = await loadSaved();
  if (saved?.token === undefined) return;
  await takeBack(client);
  await save({ choice: saved.choice });
}

/** Signs out, taking this phone's token back first. */
export async function signOut(client: SupabaseClient): Promise<void> {
  await forgetThisPhone(client);
  await client.auth.signOut();
}

/**
 * When the app opens signed in with notifications on: hands the token over
 * again, since a token can change and the phone may have a new owner.
 * Quietly does nothing if it can't.
 */
export async function keepFresh(client: SupabaseClient, push: Push): Promise<void> {
  try {
    if ((await loadChoice()) !== 'on') return;
    if ((await push.permission()) !== 'granted') return;
    await register(client, push);
  } catch {
    // Tried again the next time the app opens.
  }
}

/** Something worth telling friends about, as the `notify` function wants it. */
export type Happened =
  | { kind: 'cheer'; board: string; square: number }
  | { kind: 'friend'; other: string }
  /** `photo`: the goal has a photo, so the words can say so. */
  | { kind: 'goal'; board: string; square: number; photo?: boolean }
  | { kind: 'bingo'; board: string };

/**
 * Asks the server to tell whoever should hear. The server decides whether it
 * is true and whether it has been said before. Best effort: never throws,
 * and the thing itself has already happened.
 */
export async function announce(client: SupabaseClient, happened: Happened): Promise<void> {
  try {
    await client.functions.invoke('notify', { body: happened });
  } catch {
    // Nobody is told; nothing retries.
  }
}

/** Where a tapped notification leads. */
export type Destination =
  { screen: 'board'; square: number } | { screen: 'friends'; friend?: string };

/** Reads what a notification carried (`wordsFor` in the `notify` function). Null if it means nothing. */
export function destinationFor(data: unknown): Destination | null {
  const carried = (data ?? {}) as Record<string, unknown>;
  if (carried.kind === 'cheer') {
    const square = carried.position;
    if (typeof square !== 'number' || !Number.isInteger(square) || square < 0 || square > 24) {
      return null;
    }
    return { screen: 'board', square };
  }
  if (carried.kind === 'bingo' || carried.kind === 'goal' || carried.kind === 'friend') {
    return typeof carried.friend === 'string' && carried.friend !== ''
      ? { screen: 'friends', friend: carried.friend }
      : { screen: 'friends' };
  }
  return null;
}
