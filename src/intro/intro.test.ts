import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  INTRO_STORAGE_KEY,
  SWIPE_MIN,
  introPages,
  loadIntroSeen,
  saveIntroSeen,
  swipeStep,
} from './intro';

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('introPages', () => {
  it('ends by offering to connect when there is something to connect to', () => {
    const pages = introPages(true);
    expect(pages.map((page) => page.picture)).toEqual(['fill', 'seal', 'daub', 'bingo', 'friends']);
    expect(pages[4].headline).toBe('Better with friends');
  });

  it('leaves that screen out otherwise', () => {
    expect(introPages(false).map((page) => page.picture)).toEqual([
      'fill',
      'seal',
      'daub',
      'bingo',
    ]);
  });

  it('tells how sealing works, between filling the card and daubing it', () => {
    const seal = introPages(false)[1];
    expect(seal.headline).toBe('All set? Seal it.');
    expect(seal.body).toMatch(/Hold the stamp/);
    expect(seal.body).toMatch(/Empty squares become free squares/);
    expect(seal.body).toMatch(/Unseal it from the pencil/);
  });

  it('says something on every screen, and never nags', () => {
    for (const page of introPages(true)) {
      expect(page.headline).not.toBe('');
      expect(page.body.length).toBeGreaterThan(40);
      expect(`${page.headline} ${page.body}`).not.toMatch(/must|should|don't forget|streak/i);
    }
  });
});

describe('remembering the introduction', () => {
  it('has not been seen on a new device', async () => {
    expect(await loadIntroSeen()).toBe(false);
  });

  it('has been seen once saved', async () => {
    await saveIntroSeen();
    expect(await loadIntroSeen()).toBe(true);
  });

  it('does not count anything else stored there as seen', async () => {
    await AsyncStorage.setItem(INTRO_STORAGE_KEY, 'true');
    expect(await loadIntroSeen()).toBe(false);
  });
});

describe('swipeStep', () => {
  it('goes on to the left and back to the right', () => {
    expect(swipeStep(-SWIPE_MIN, 0)).toBe('next');
    expect(swipeStep(120, 10)).toBe('back');
  });

  it('ignores a tap, a short drag and a scroll', () => {
    expect(swipeStep(0, 0)).toBeNull();
    expect(swipeStep(-(SWIPE_MIN - 1), 0)).toBeNull();
    expect(swipeStep(-80, 90)).toBeNull();
    expect(swipeStep(60, -60)).toBeNull();
  });
});
