import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';

import { APPEARANCE_STORAGE_KEY, DEFAULT_APPEARANCE, applyAppearance } from '@/appearance';
import { BOARD_STORAGE_KEY, SYNC_STORAGE_KEY } from '@/board/board-storage';
import { BOARD_VIEW_STORAGE_KEY } from '@/board/board-view';
import { INTRO_STORAGE_KEY } from '@/intro/intro';
import { NOTIFICATIONS_STORAGE_KEY, forgetThisPhone } from '@/notifications/notifications';
import { PHOTOS_STORAGE_KEY } from '@/photo/photo';
import { PHOTO_SYNC_STORAGE_KEY } from '@/photo/photo-sync';
import { RATING_STORAGE_KEY } from '@/rating/rating';
import { BUILD_NOTE_STORAGE_KEY } from '@/release/build-note';

/**
 * Everything the app keeps on the device. A new stored thing goes on this
 * list, or resetting will leave it behind.
 */
export const DEVICE_KEYS = [
  BOARD_STORAGE_KEY,
  SYNC_STORAGE_KEY,
  BOARD_VIEW_STORAGE_KEY,
  APPEARANCE_STORAGE_KEY,
  INTRO_STORAGE_KEY,
  NOTIFICATIONS_STORAGE_KEY,
  BUILD_NOTE_STORAGE_KEY,
  PHOTOS_STORAGE_KEY,
  PHOTO_SYNC_STORAGE_KEY,
  RATING_STORAGE_KEY,
] as const;

let epoch = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Counts resets. The app is drawn with this as its key, so after a reset
 * every screen starts again from what is (no longer) on the device.
 */
export function useResetEpoch(): number {
  return useSyncExternalStore(
    subscribe,
    () => epoch,
    () => epoch,
  );
}

/**
 * Used when an account is deleted (`src/account/delete-account.ts`); the
 * "Reset app" button that also called it was taken out on 2026-12-04.
 * Puts the app back to how it was when first opened: signs out, and deletes
 * the board and the settings kept on this device. Nothing on the server is
 * touched, so a signed-in person's board is still in their account.
 */
export async function resetApp(client: SupabaseClient | null): Promise<void> {
  if (client !== null) {
    // The account stops sending notifications to this phone. Never throws.
    await forgetThisPhone(client);
    // Local only: this phone forgets the account; other devices stay signed in.
    // If even that fails the device is still cleared below.
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
  }
  await AsyncStorage.multiRemove([...DEVICE_KEYS]);
  applyAppearance(DEFAULT_APPEARANCE);
  epoch += 1;
  listeners.forEach((listener) => listener());
}
