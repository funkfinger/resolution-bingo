import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { BOARD_VIEW_STORAGE_KEY, loadBoardView, saveBoardView } from './board-view';
import { useBoardView } from './use-board-view';

beforeEach(async () => {
  await AsyncStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useBoardView', () => {
  it('starts with the grid when nothing is saved', async () => {
    const hook = await renderHook(() => useBoardView());
    await waitFor(() => expect(hook.result.current.view).toBe('grid'));
  });

  it('starts with the saved view', async () => {
    await saveBoardView('list');
    const hook = await renderHook(() => useBoardView());
    await waitFor(() => expect(hook.result.current.view).toBe('list'));
  });

  it('changes the view and remembers it', async () => {
    const hook = await renderHook(() => useBoardView());
    await waitFor(() => expect(hook.result.current.view).toBe('grid'));

    await act(async () => hook.result.current.setView('list'));
    expect(hook.result.current.view).toBe('list');
    await waitFor(async () => expect(await loadBoardView()).toBe('list'));
  });

  it('keeps a choice made before the saved one has loaded', async () => {
    await saveBoardView('grid');
    let finish: (value: string | null) => void = () => {};
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const hook = await renderHook(() => useBoardView());
    expect(hook.result.current.view).toBeNull();

    await act(async () => hook.result.current.setView('list'));
    await act(async () => finish('grid'));
    expect(hook.result.current.view).toBe('list');
  });

  it('ignores a saved view that arrives after the screen has gone', async () => {
    let finish: (value: string | null) => void = () => {};
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const hook = await renderHook(() => useBoardView());
    await hook.unmount();
    await act(async () => finish('list'));
    expect(hook.result.current.view).toBeNull();
  });

  it('shows the grid when the saved view cannot be read', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk'));
    const hook = await renderHook(() => useBoardView());
    await waitFor(() => expect(hook.result.current.view).toBe('grid'));
  });

  it('still changes the view when it cannot be saved', async () => {
    const hook = await renderHook(() => useBoardView());
    await waitFor(() => expect(hook.result.current.view).toBe('grid'));
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk'));

    await act(async () => hook.result.current.setView('list'));
    expect(hook.result.current.view).toBe('list');
    expect(await AsyncStorage.getItem(BOARD_VIEW_STORAGE_KEY)).toBeNull();
  });
});
