import AsyncStorage from '@react-native-async-storage/async-storage';

import { APP_STORE_URL } from '@/links';

import {
  ASK_EVERY_MS,
  BUILD_NOTE_COPY,
  BUILD_NOTE_STORAGE_KEY,
  NOTHING_KEPT,
  decide,
  lineOf,
  loadKept,
  readLookup,
  saveKept,
  shouldAsk,
  stepsBehind,
  type Kept,
} from './build-note';

const STORE_URL = 'https://apps.apple.com/us/app/funkfinger-bingo/id6841231389';
const store = (version: string) => ({ version, url: STORE_URL });
const kept = (version: string, dismissed: string | null = null): Kept => ({
  askedAt: 1,
  store: store(version),
  dismissed,
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('lineOf', () => {
  it('is the first two numbers', () => {
    expect(lineOf('1.1.3')).toBe('1.1');
    expect(lineOf('1.0')).toBe('1.0');
    expect(lineOf(' 2.10.0 ')).toBe('2.10');
  });

  it('is nothing for what is not a version', () => {
    expect(lineOf('')).toBeNull();
    expect(lineOf('1')).toBeNull();
    expect(lineOf('1.1-beta')).toBeNull();
    expect(lineOf('one.two')).toBeNull();
  });
});

describe('stepsBehind', () => {
  it('counts on the second number', () => {
    expect(stepsBehind('1.1.0', '1.0.3')).toBe(1);
    expect(stepsBehind('1.2.0', '1.0.3')).toBe(2);
    expect(stepsBehind('1.5.0', '1.0.0')).toBe(5);
  });

  it('is nothing when only the third number differs: that arrives over the air', () => {
    expect(stepsBehind('1.0.2', '1.0.1')).toBe(0);
    expect(stepsBehind('1.0', '1.0.1')).toBe(0);
  });

  it('is nothing when the phone is ahead of the store, as a build in testing is', () => {
    expect(stepsBehind('1.0.0', '1.1.0')).toBe(0);
    expect(stepsBehind('1.9.0', '2.0.0')).toBe(0);
  });

  it('counts a new first number as far behind', () => {
    expect(stepsBehind('2.0.0', '1.9.0')).toBe(2);
  });

  it('does not guess when either is not a version', () => {
    expect(stepsBehind('soon', '1.0.0')).toBeNull();
    expect(stepsBehind('1.1.0', '')).toBeNull();
  });
});

describe('readLookup', () => {
  it('takes the version and the store address from Apple’s answer', () => {
    expect(
      readLookup({
        resultCount: 1,
        results: [{ version: '1.1.0', trackViewUrl: STORE_URL }],
      }),
    ).toEqual({ version: '1.1.0', url: STORE_URL });
  });

  it('uses the app’s own store address when Apple’s is missing or somewhere else', () => {
    expect(readLookup({ results: [{ version: '1.1.0' }] })?.url).toBe(APP_STORE_URL);
    expect(
      readLookup({
        results: [{ version: '1.1.0', trackViewUrl: 'https://example.com/app' }],
      })?.url,
    ).toBe(APP_STORE_URL);
  });

  it('is nothing for an answer it cannot read', () => {
    expect(readLookup(null)).toBeNull();
    expect(readLookup('<html>')).toBeNull();
    expect(readLookup({ resultCount: 0, results: [] })).toBeNull();
    expect(readLookup({ results: [{ trackViewUrl: STORE_URL }] })).toBeNull();
    expect(readLookup({ results: [{ version: 'soon', trackViewUrl: STORE_URL }] })).toBeNull();
    expect(readLookup({ results: 'none' })).toBeNull();
  });
});

describe('shouldAsk', () => {
  const now = 10 * ASK_EVERY_MS;

  it('asks when it never has', () => {
    expect(shouldAsk(NOTHING_KEPT, now)).toBe(true);
  });

  it('asks at most once a day', () => {
    expect(shouldAsk({ ...NOTHING_KEPT, askedAt: now - 1000 }, now)).toBe(false);
    expect(shouldAsk({ ...NOTHING_KEPT, askedAt: now - ASK_EVERY_MS + 1 }, now)).toBe(false);
    expect(shouldAsk({ ...NOTHING_KEPT, askedAt: now - ASK_EVERY_MS }, now)).toBe(true);
  });

  it('asks again if the clock has gone backwards', () => {
    expect(shouldAsk({ ...NOTHING_KEPT, askedAt: now + ASK_EVERY_MS }, now)).toBe(true);
  });
});

describe('decide', () => {
  it('says nothing when the store has what the phone has, or only a newer third number', () => {
    expect(decide('1.0.1', kept('1.0.1'))).toEqual({ kind: 'none' });
    expect(decide('1.0.1', kept('1.0.2'))).toEqual({ kind: 'none' });
  });

  it('gives the gentle note one step behind', () => {
    expect(decide('1.0.3', kept('1.1.0'))).toEqual({
      kind: 'gentle',
      line: '1.1',
      url: STORE_URL,
    });
  });

  it('keeps the gentle note away once it was put away, for that whole line', () => {
    expect(decide('1.0.3', kept('1.1.0', '1.1'))).toEqual({ kind: 'none' });
    expect(decide('1.0.3', kept('1.1.4', '1.1'))).toEqual({ kind: 'none' });
  });

  it('gives the update message two or more steps behind, whatever was put away', () => {
    expect(decide('1.0.3', kept('1.2.0'))).toEqual({
      kind: 'update',
      url: STORE_URL,
    });
    expect(decide('1.0.3', kept('1.2.0', '1.1'))).toEqual({
      kind: 'update',
      url: STORE_URL,
    });
    expect(decide('1.0.3', kept('1.2.0', '1.2'))).toEqual({
      kind: 'update',
      url: STORE_URL,
    });
  });

  it('says nothing without both versions', () => {
    expect(decide(null, kept('1.2.0'))).toEqual({ kind: 'none' });
    expect(decide('1.0.3', NOTHING_KEPT)).toEqual({ kind: 'none' });
    expect(decide('dev', kept('1.2.0'))).toEqual({ kind: 'none' });
  });
});

describe('the words', () => {
  it('never nag or blame', () => {
    const all = [
      ...Object.values(BUILD_NOTE_COPY.gentle),
      ...Object.values(BUILD_NOTE_COPY.update),
    ];
    for (const words of all) {
      expect(words).not.toMatch(/must|should|don't forget|you need|out of date|old/i);
    }
  });
});

describe('what the phone remembers', () => {
  it('starts with nothing', async () => {
    expect(await loadKept()).toEqual(NOTHING_KEPT);
  });

  it('gives back what was saved', async () => {
    const saved: Kept = {
      askedAt: 123,
      store: store('1.1.0'),
      dismissed: '1.1',
    };
    await saveKept(saved);
    expect(await loadKept()).toEqual(saved);
  });

  it('counts anything it cannot read as nothing', async () => {
    await AsyncStorage.setItem(BUILD_NOTE_STORAGE_KEY, 'not json');
    expect(await loadKept()).toEqual(NOTHING_KEPT);
    await AsyncStorage.setItem(BUILD_NOTE_STORAGE_KEY, 'null');
    expect(await loadKept()).toEqual(NOTHING_KEPT);
    await AsyncStorage.setItem(
      BUILD_NOTE_STORAGE_KEY,
      JSON.stringify({
        askedAt: 'yesterday',
        store: { version: 1 },
        dismissed: 7,
      }),
    );
    expect(await loadKept()).toEqual(NOTHING_KEPT);
  });
});
