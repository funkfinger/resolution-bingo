import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { loadIntroSeen, saveIntroSeen } from './intro';
import { useIntro } from './use-intro';

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe('useIntro', () => {
  it('is not known at first, then not seen on a new device', async () => {
    const { result } = await renderHook(() => useIntro());
    await waitFor(() => expect(result.current.seen).toBe(false));
  });

  it('is seen on a device that has been through it', async () => {
    await saveIntroSeen();
    const { result } = await renderHook(() => useIntro());
    await waitFor(() => expect(result.current.seen).toBe(true));
  });

  it('remembers finishing', async () => {
    const { result } = await renderHook(() => useIntro());
    await waitFor(() => expect(result.current.seen).toBe(false));
    await act(async () => result.current.finish());
    expect(result.current.seen).toBe(true);
    await waitFor(async () => expect(await loadIntroSeen()).toBe(true));
  });

  it('counts as seen when the device cannot say', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('broken'));
    const { result } = await renderHook(() => useIntro());
    await waitFor(() => expect(result.current.seen).toBe(true));
  });

  it('still finishes when it cannot be saved', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('full'));
    const { result } = await renderHook(() => useIntro());
    await waitFor(() => expect(result.current.seen).toBe(false));
    await act(async () => result.current.finish());
    expect(result.current.seen).toBe(true);
  });
});
