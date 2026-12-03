import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

import {
  APPEARANCE_STORAGE_KEY,
  applyAppearance,
  isAppearanceChoice,
  loadAppearance,
  saveAppearance,
} from './appearance';

beforeEach(async () => {
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('isAppearanceChoice', () => {
  it.each(['system', 'light', 'dark'])('accepts %s', (value) => {
    expect(isAppearanceChoice(value)).toBe(true);
  });

  it.each([null, undefined, '', 'auto', 'Dark', 1])('rejects %p', (value) => {
    expect(isAppearanceChoice(value)).toBe(false);
  });
});

describe('loadAppearance', () => {
  it('follows the phone when nothing is stored', async () => {
    expect(await loadAppearance()).toBe('system');
  });

  it('returns what was saved', async () => {
    await saveAppearance('dark');
    expect(await loadAppearance()).toBe('dark');
    await saveAppearance('light');
    expect(await loadAppearance()).toBe('light');
  });

  it('follows the phone when what is stored makes no sense', async () => {
    await AsyncStorage.setItem(APPEARANCE_STORAGE_KEY, 'sepia');
    expect(await loadAppearance()).toBe('system');
  });
});

describe('applyAppearance', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['system', 'unspecified'],
  ] as const)('turns %s into the scheme %s', (choice, scheme) => {
    const set = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    applyAppearance(choice);
    expect(set).toHaveBeenCalledWith(scheme);
  });

  it('does nothing where the scheme cannot be set, as in a browser', () => {
    const real = Appearance.setColorScheme;
    // @ts-expect-error the browser build leaves this out
    Appearance.setColorScheme = undefined;
    try {
      expect(() => applyAppearance('dark')).not.toThrow();
    } finally {
      Appearance.setColorScheme = real;
    }
  });
});
