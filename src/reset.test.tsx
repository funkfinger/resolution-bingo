import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { loadAppearance, saveAppearance } from '@/appearance';
import { createBoard, createStarterBoard, setSquareTitle } from '@/board/board';
import { loadBoard, loadSyncState, saveBoard, saveSyncState } from '@/board/board-storage';
import { loadBoardView, saveBoardView } from '@/board/board-view';
import { loadIntroSeen, saveIntroSeen } from '@/intro/intro';
import { loadChoice, notNow, turnOn } from '@/notifications/notifications';

import { savePhotos } from './photo/photo';
import { savePhotoSync } from './photo/photo-sync';
import { askForRating } from './rating/rating';
import { saveKept } from './release/build-note';
import { DEVICE_KEYS, resetApp, useResetEpoch } from './reset';

const signOut = jest.fn(async () => ({ error: null }));
const client = { auth: { signOut } } as unknown as SupabaseClient;

let setColorScheme: jest.SpyInstance;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});

afterEach(() => {
  setColorScheme.mockRestore();
});

async function useTheApp() {
  await saveBoard({ ...setSquareTitle(createBoard(), 0, 'Pottery'), title: 'Mine' });
  await saveSyncState({ userId: 'me', pending: [0] });
  await saveBoardView('list');
  await saveAppearance('dark');
  await saveIntroSeen();
  await notNow();
  await saveKept({ askedAt: 1, store: null, dismissed: '1.1' });
  await savePhotos({ 0: { uri: 'file:///pottery.jpg', width: 1600, height: 1200 } });
  await savePhotoSync({ userId: 'someone', unsent: [0], removed: [4] });
  await askForRating({ available: async () => true, ask: async () => {} });
}

describe('resetApp', () => {
  it('puts everything kept on the device back to new', async () => {
    await useTheApp();
    await resetApp(null);

    expect(await loadBoard()).toEqual(createStarterBoard());
    expect(await loadSyncState()).toEqual({ userId: null, pending: [] });
    expect(await loadBoardView()).toBe('grid');
    expect(await loadAppearance()).toBe('system');
    expect(await loadIntroSeen()).toBe(false);
  });

  it('leaves nothing of the app on the device', async () => {
    await useTheApp();
    // Every key the app wrote is one the reset knows about.
    expect([...(await AsyncStorage.getAllKeys())].sort()).toEqual([...DEVICE_KEYS].sort());
    await resetApp(null);
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });

  it('goes back to following the phone for light and dark, at once', async () => {
    await resetApp(null);
    expect(setColorScheme).toHaveBeenCalledWith('unspecified');
  });

  it('signs this phone out, and only this phone', async () => {
    await resetApp(client);
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('has the account stop telling this phone, before signing out', async () => {
    const order: string[] = [];
    const rpc = jest.fn(async (name: string) => {
      order.push(name);
      return { error: null };
    });
    const withServer = {
      rpc,
      auth: {
        signOut: jest.fn(async () => {
          order.push('signOut');
          return { error: null };
        }),
      },
    } as unknown as SupabaseClient;
    await turnOn(withServer, {
      supported: true,
      permission: async () => 'granted',
      ask: async () => 'granted',
      token: async () => 'token-1',
      mark: jest.fn(async (): Promise<string | null> => 'phone-mark'),
    });

    await resetApp(withServer);
    expect(order).toEqual(['save_phone_token', 'remove_push_token', 'signOut']);
    expect(rpc).toHaveBeenLastCalledWith('remove_push_token', { token: 'token-1' });
    expect(await loadChoice()).toBeNull();
  });

  it('still clears the device when signing out fails', async () => {
    await useTheApp();
    signOut.mockRejectedValueOnce(new Error('offline'));
    await resetApp(client);
    expect(await loadBoard()).toEqual(createStarterBoard());
  });

  it('tells the app to start again', async () => {
    const { result } = await renderHook(() => useResetEpoch());
    const before = result.current;
    await act(() => resetApp(null));
    expect(result.current).toBe(before + 1);
  });

  it('stops telling a part of the app that has gone', async () => {
    const { result, unmount } = await renderHook(() => useResetEpoch());
    const before = result.current;
    await unmount();
    await resetApp(null);
    expect(result.current).toBe(before);
  });
});
