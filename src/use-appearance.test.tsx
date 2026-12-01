import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { loadAppearance, saveAppearance } from './appearance';
import { useAppearance } from './use-appearance';

let setColorScheme: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useAppearance', () => {
  it('is unknown at first, then follows the phone by default', async () => {
    const { result } = await renderHook(() => useAppearance());
    await waitFor(() => expect(result.current.choice).toBe('system'));
    expect(setColorScheme).toHaveBeenCalledWith('unspecified');
  });

  it('applies the saved choice when it loads', async () => {
    await saveAppearance('light');
    const { result } = await renderHook(() => useAppearance());
    await waitFor(() => expect(result.current.choice).toBe('light'));
    expect(setColorScheme).toHaveBeenCalledWith('light');
  });

  it('applies and saves a new choice', async () => {
    const { result } = await renderHook(() => useAppearance());
    await waitFor(() => expect(result.current.choice).toBe('system'));

    await act(async () => {
      result.current.setChoice('dark');
    });
    expect(result.current.choice).toBe('dark');
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');
    await waitFor(async () => expect(await loadAppearance()).toBe('dark'));
  });

  it('follows the phone when the saved choice cannot be read', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk'));
    const { result } = await renderHook(() => useAppearance());
    await waitFor(() => expect(result.current.choice).toBe('system'));
  });

  it('keeps a new choice even when it cannot be saved', async () => {
    const { result } = await renderHook(() => useAppearance());
    await waitFor(() => expect(result.current.choice).toBe('system'));
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk'));

    await act(async () => {
      result.current.setChoice('light');
    });
    expect(result.current.choice).toBe('light');
    expect(setColorScheme).toHaveBeenLastCalledWith('light');
  });
});
