import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';

/** How the app picks light or dark: follow the phone, or always one of them. */
export type AppearanceChoice = 'system' | 'light' | 'dark';

export const DEFAULT_APPEARANCE: AppearanceChoice = 'system';
export const APPEARANCE_STORAGE_KEY = 'appearance.v1';

export function isAppearanceChoice(value: unknown): value is AppearanceChoice {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Returns what the person last chose, or "system" if nothing usable is stored. */
export async function loadAppearance(): Promise<AppearanceChoice> {
  const raw = await AsyncStorage.getItem(APPEARANCE_STORAGE_KEY);
  return isAppearanceChoice(raw) ? raw : DEFAULT_APPEARANCE;
}

export async function saveAppearance(choice: AppearanceChoice): Promise<void> {
  await AsyncStorage.setItem(APPEARANCE_STORAGE_KEY, choice);
}

/**
 * Makes the whole app light or dark, or hands the choice back to the phone.
 * Everything that reads the colour scheme follows: `usePalette`, the status
 * bar, the keyboard and Apple's sign-in button.
 */
export function applyAppearance(choice: AppearanceChoice): void {
  // The browser build has no way to set this; there the app follows the browser.
  if (typeof Appearance.setColorScheme !== 'function') return;
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}
