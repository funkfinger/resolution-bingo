import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useAccount, useUserId } from './use-user-id';

type Listener = (event: string, session: { user: { id: string } } | null) => void;

function fakeClient() {
  let listener: Listener = () => {};
  const unsubscribe = jest.fn();
  const auth = {
    onAuthStateChange: jest.fn((callback: Listener) => {
      listener = callback;
      return { data: { subscription: { unsubscribe } } };
    }),
    startAutoRefresh: jest.fn(async () => {}),
    stopAutoRefresh: jest.fn(async () => {}),
  };
  return {
    client: { auth } as unknown as SupabaseClient,
    auth,
    unsubscribe,
    emit: (session: { user: { id: string } } | null) => listener('EVENT', session),
  };
}

describe('useAccount', () => {
  it('is undefined until the stored session has been read, then follows it', async () => {
    const fake = fakeClient();
    const { result } = await renderHook(() => useAccount(fake.client));
    expect(result.current).toBeUndefined();

    await act(async () => fake.emit(null));
    expect(result.current).toBeNull();

    await act(async () => fake.emit({ user: { id: 'me' } }));
    expect(result.current).toBe('me');
  });
});

describe('useUserId', () => {
  it('is null with no backend', async () => {
    const { result } = await renderHook(() => useUserId(null));
    expect(result.current).toBeNull();
  });

  it('follows sign-in and sign-out', async () => {
    const fake = fakeClient();
    const { result } = await renderHook(() => useUserId(fake.client));
    expect(result.current).toBeNull();

    await act(async () => fake.emit({ user: { id: 'me' } }));
    expect(result.current).toBe('me');

    await act(async () => fake.emit(null));
    expect(result.current).toBeNull();
  });

  it('refreshes tokens only while the app is in front, and cleans up', async () => {
    let onChange: (state: AppStateStatus) => void = () => {};
    const remove = jest.fn();
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onChange = handler as (state: AppStateStatus) => void;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    const fake = fakeClient();
    const { unmount } = await renderHook(() => useUserId(fake.client));

    onChange('background');
    expect(fake.auth.stopAutoRefresh).toHaveBeenCalledTimes(1);
    onChange('active');
    expect(fake.auth.startAutoRefresh).toHaveBeenCalledTimes(1);

    await unmount();
    expect(fake.unsubscribe).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    spy.mockRestore();
  });
});
