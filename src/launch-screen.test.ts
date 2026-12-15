import appJson from '../app.json';

import { palettes } from './theme';

/** The launch screen, shown by iOS before the app draws anything (`docs/decisions.md`). */
const splash = (appJson.expo.plugins as unknown[]).find(
  (plugin): plugin is [string, unknown] =>
    Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
)![1] as {
  backgroundColor: string;
  image: string;
  dark: { backgroundColor: string; image: string };
};

describe('the launch screen', () => {
  it('is the page colour, light and dark, so it blends into the first screen', () => {
    expect(splash.backgroundColor).toBe(palettes.light.background);
    expect(splash.dark.backgroundColor).toBe(palettes.dark.background);
  });

  it('shows the app icon, not the Expo template', () => {
    expect(splash.image).toBe('./assets/images/splash-icon.png');
    expect(splash.dark.image).toBe(splash.image);
    expect(JSON.stringify(appJson)).not.toContain('#208AEF');
  });
});
