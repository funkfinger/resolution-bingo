import AsyncStorage from '@react-native-async-storage/async-storage';

import { APP_STORE_URL } from '@/links';

/**
 * Telling someone there is a newer build in the App Store
 * (`docs/features/new-build-note.md`). Most changes reach a phone over the
 * air; one that needs new native code only comes in a new build, and nothing
 * else says so. The rules are here, with no phone and no network in them.
 *
 * "Steps" are counted on the version's second number: 1.0.x to 1.1.x is one.
 */

export const BUILD_NOTE_STORAGE_KEY = 'build-note.v1';

/** Apple's public lookup. It is sent the bundle id and nothing about the person. */
export const STORE_LOOKUP_URL = 'https://itunes.apple.com/lookup?bundleId=com.funkfinger.bingo';

/** Apple is asked at most this often. */
export const ASK_EVERY_MS = 24 * 60 * 60 * 1000;

/** What the App Store has. */
export type StoreAnswer = { version: string; url: string };

/** What is remembered on the phone between opens. */
export type Kept = {
  /** When Apple was last asked, whether or not it answered. */
  askedAt: number | null;
  /** Apple's last answer that could be read. */
  store: StoreAnswer | null;
  /** The store's line ("1.1") whose gentle note was put away. */
  dismissed: string | null;
};

export const NOTHING_KEPT: Kept = {
  askedAt: null,
  store: null,
  dismissed: null,
};

export type BuildNote =
  | { kind: 'none' }
  /** One step behind: a line that can be put away, once per line. */
  | { kind: 'gentle'; line: string; url: string }
  /** Two or more behind: this version is no longer kept up. */
  | { kind: 'update'; url: string };

const parse = (version: string): [number, number] | null => {
  const match = /^(\d+)\.(\d+)(?:\.\d+)?$/.exec(version.trim());
  return match === null ? null : [Number(match[1]), Number(match[2])];
};

/** "1.1.3" is on the line "1.1". null if it is not a version. */
export function lineOf(version: string): string | null {
  const parts = parse(version);
  return parts === null ? null : `${parts[0]}.${parts[1]}`;
}

/**
 * How many steps the store is ahead of the code that is running. 0 when it is
 * level or behind (a build in testing). A new first number counts as two: far
 * enough that the old one is not kept up. null if either is not a version.
 */
export function stepsBehind(store: string, running: string): number | null {
  const theirs = parse(store);
  const mine = parse(running);
  if (theirs === null || mine === null) return null;
  if (theirs[0] > mine[0]) return 2;
  if (theirs[0] < mine[0]) return 0;
  return Math.max(0, theirs[1] - mine[1]);
}

/**
 * Reads Apple's answer. null for anything that is not what was expected: no
 * result, no version, or an address that is not the App Store's.
 */
export function readLookup(answer: unknown): StoreAnswer | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const results = (answer as { results?: unknown }).results;
  if (!Array.isArray(results) || results.length === 0) return null;
  const first = results[0] as { version?: unknown; trackViewUrl?: unknown };
  if (typeof first.version !== 'string' || lineOf(first.version) === null) return null;
  const url =
    typeof first.trackViewUrl === 'string' &&
    first.trackViewUrl.startsWith('https://apps.apple.com/')
      ? first.trackViewUrl
      : APP_STORE_URL;
  return { version: first.version, url };
}

/** Whether it is time to ask Apple again. */
export function shouldAsk(kept: Kept, now: number): boolean {
  // A clock set back would otherwise put the next ask far in the future.
  return kept.askedAt === null || now - kept.askedAt >= ASK_EVERY_MS || now < kept.askedAt;
}

/** What to show, from what the store has, what is running and what was put away. */
export function decide(running: string | null, kept: Kept): BuildNote {
  if (running === null || kept.store === null) return { kind: 'none' };
  const steps = stepsBehind(kept.store.version, running);
  if (steps === null || steps === 0) return { kind: 'none' };
  if (steps >= 2) return { kind: 'update', url: kept.store.url };
  const line = lineOf(kept.store.version);
  if (line === null || kept.dismissed === line) return { kind: 'none' };
  return { kind: 'gentle', line, url: kept.store.url };
}

/** The words. Kind, and about what the new one brings, never what the person did wrong. */
export const BUILD_NOTE_COPY = {
  gentle: {
    body: 'There’s a new Funkfinger Bingo in the App Store, with new things in it.',
    go: 'Take me there',
    later: 'Later',
  },
  update: {
    title: 'Time for the new one',
    body: 'This version of Funkfinger Bingo is no longer kept up, so saving to your account, friends and cheers may have stopped working. The new one is in the App Store, with new things in it, and your card comes along.',
    go: 'Get the new one',
    past: 'Show my card',
  },
} as const;

const isStore = (value: unknown): value is StoreAnswer =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as StoreAnswer).version === 'string' &&
  typeof (value as StoreAnswer).url === 'string';

/** What the phone remembers. Anything unreadable counts as nothing. */
export async function loadKept(): Promise<Kept> {
  try {
    const raw = await AsyncStorage.getItem(BUILD_NOTE_STORAGE_KEY);
    if (raw === null) return NOTHING_KEPT;
    const saved = JSON.parse(raw) as Partial<Kept> | null;
    if (typeof saved !== 'object' || saved === null) return NOTHING_KEPT;
    return {
      askedAt: typeof saved.askedAt === 'number' ? saved.askedAt : null,
      store: isStore(saved.store) ? saved.store : null,
      dismissed: typeof saved.dismissed === 'string' ? saved.dismissed : null,
    };
  } catch {
    return NOTHING_KEPT;
  }
}

export async function saveKept(kept: Kept): Promise<void> {
  await AsyncStorage.setItem(BUILD_NOTE_STORAGE_KEY, JSON.stringify(kept));
}
