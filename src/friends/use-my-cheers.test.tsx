import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { boardYear } from '@/board/board';

import { loadMyCheers, type MyCheers } from './cheers-remote';
import { useMyCheers } from './use-my-cheers';

jest.mock('./cheers-remote', () => ({
  ...jest.requireActual<typeof import('./cheers-remote')>('./cheers-remote'),
  loadMyCheers: jest.fn(),
}));

const load = jest.mocked(loadMyCheers);
const client = {} as SupabaseClient;
const one: MyCheers = {
  cheers: [{ position: 3, from: 'ada', emoji: '🎉' }],
  names: new Map([['ada', 'Ada']]),
};

let appState: ((state: AppStateStatus) => void) | undefined;
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  load.mockResolvedValue(one);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appState = listener as (state: AppStateStatus) => void;
    return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(() => jest.restoreAllMocks());

describe('useMyCheers', () => {
  it("loads this year's cheers for the signed-in person", async () => {
    const { result } = await renderHook(() => useMyCheers(client, 'me'));
    await waitFor(() => expect(result.current.cheers).toHaveLength(1));
    expect(load).toHaveBeenCalledWith(client, 'me', boardYear());
    expect(result.current.names.get('ada')).toBe('Ada');
  });

  it('asks for nothing and shows nothing when signed out or without a backend', async () => {
    const signedOut = await renderHook(() => useMyCheers(client, null));
    const noBackend = await renderHook(() => useMyCheers(null, 'me'));
    expect(signedOut.result.current.cheers).toEqual([]);
    expect(noBackend.result.current.cheers).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });

  it('forgets the cheers when the person signs out', async () => {
    const { result, rerender } = await renderHook(
      ({ userId }: { userId: string | null }) => useMyCheers(client, userId),
      { initialProps: { userId: 'me' as string | null } },
    );
    await waitFor(() => expect(result.current.cheers).toHaveLength(1));
    await rerender({ userId: null });
    expect(result.current.cheers).toEqual([]);
  });

  it('keeps what it had when the server cannot be reached', async () => {
    const { result } = await renderHook(() => useMyCheers(client, 'me'));
    await waitFor(() => expect(result.current.cheers).toHaveLength(1));
    load.mockRejectedValue(new Error('offline'));
    await act(async () => result.current.refresh());
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(result.current.cheers).toHaveLength(1);
  });

  it('reads again when asked and when the app comes back to the front, not when it leaves', async () => {
    const { result, unmount } = await renderHook(() => useMyCheers(client, 'me'));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await act(async () => result.current.refresh());
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    await act(async () => appState?.('background'));
    expect(load).toHaveBeenCalledTimes(2);
    await act(async () => appState?.('active'));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(3));
    await unmount();
    expect(remove).toHaveBeenCalled();
  });
});
