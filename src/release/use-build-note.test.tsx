import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { ASK_EVERY_MS, loadKept, saveKept, type StoreAnswer } from './build-note';
import { askStore, useBuildNote } from './use-build-note';

const URL = 'https://apps.apple.com/us/app/funkfinger-bingo/id6841231389';
const NOW = 100 * ASK_EVERY_MS;
const store = (version: string): StoreAnswer => ({ version, url: URL });

const open = (running: string | null, ask: () => Promise<StoreAnswer | null>, now = NOW) =>
  renderHook(() => useBuildNote({ running, ask, now: () => now }));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

describe('useBuildNote', () => {
  it('has nothing to say until Apple answers, then gives the gentle note one step behind', async () => {
    const ask = jest.fn().mockResolvedValue(store('1.1.0'));
    const { result } = await open('1.0.1', ask);
    await waitFor(() => expect(result.current.note.kind).toBe('gentle'));
    expect(ask).toHaveBeenCalledTimes(1);
    expect(await loadKept()).toEqual({
      askedAt: NOW,
      store: store('1.1.0'),
      dismissed: null,
    });
  });

  it('says nothing when the store has the same line', async () => {
    const ask = jest.fn().mockResolvedValue(store('1.0.2'));
    const { result } = await open('1.0.1', ask);
    await waitFor(async () => expect((await loadKept()).askedAt).toBe(NOW));
    expect(result.current.note).toEqual({ kind: 'none' });
  });

  it('gives the update message two steps behind', async () => {
    const { result } = await open('1.0.1', jest.fn().mockResolvedValue(store('1.2.0')));
    await waitFor(() => expect(result.current.note).toEqual({ kind: 'update', url: URL }));
  });

  it('says nothing, and nothing about it, when Apple cannot be reached', async () => {
    const { result } = await open('1.0.1', jest.fn().mockRejectedValue(new Error('offline')));
    await waitFor(async () => expect((await loadKept()).askedAt).toBe(NOW));
    expect(result.current.note).toEqual({ kind: 'none' });
  });

  it('does not ask again within a day, and shows what it learned last time', async () => {
    await saveKept({
      askedAt: NOW - 1000,
      store: store('1.2.0'),
      dismissed: null,
    });
    const ask = jest.fn();
    const { result } = await open('1.0.1', ask);
    await waitFor(() => expect(result.current.note.kind).toBe('update'));
    expect(ask).not.toHaveBeenCalled();
  });

  it('asks again after a day', async () => {
    await saveKept({
      askedAt: NOW - ASK_EVERY_MS,
      store: store('1.1.0'),
      dismissed: null,
    });
    const ask = jest.fn().mockResolvedValue(store('1.2.0'));
    const { result } = await open('1.0.1', ask);
    await waitFor(() => expect(result.current.note.kind).toBe('update'));
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('keeps the last answer when a later ask fails', async () => {
    await saveKept({
      askedAt: NOW - ASK_EVERY_MS,
      store: store('1.2.0'),
      dismissed: null,
    });
    const { result } = await open('1.0.1', jest.fn().mockResolvedValue(null));
    await waitFor(async () => expect((await loadKept()).askedAt).toBe(NOW));
    expect(result.current.note.kind).toBe('update');
  });

  it('puts the gentle note away for good', async () => {
    const first = await open('1.0.1', jest.fn().mockResolvedValue(store('1.1.0')));
    await waitFor(() => expect(first.result.current.note.kind).toBe('gentle'));
    await act(async () => first.result.current.dismiss());
    expect(first.result.current.note).toEqual({ kind: 'none' });
    await waitFor(async () => expect((await loadKept()).dismissed).toBe('1.1'));

    // The next day, with a newer build on the same line in the store.
    const next = await open(
      '1.0.1',
      jest.fn().mockResolvedValue(store('1.1.1')),
      NOW + ASK_EVERY_MS,
    );
    await waitFor(async () => expect((await loadKept()).store?.version).toBe('1.1.1'));
    expect(next.result.current.note).toEqual({ kind: 'none' });
  });

  it('keeps it put away when Apple answers after the tap', async () => {
    await saveKept({
      askedAt: NOW - ASK_EVERY_MS,
      store: store('1.1.0'),
      dismissed: null,
    });
    let answer: (value: StoreAnswer) => void = () => {};
    const ask = () => new Promise<StoreAnswer>((resolve) => (answer = resolve));
    const { result } = await open('1.0.1', ask);
    await waitFor(() => expect(result.current.note.kind).toBe('gentle'));
    await act(async () => result.current.dismiss());
    await act(async () => answer(store('1.1.0')));
    await waitFor(async () => expect((await loadKept()).askedAt).toBe(NOW));
    expect(result.current.note).toEqual({ kind: 'none' });
    expect((await loadKept()).dismissed).toBe('1.1');
  });

  it('does nothing when asked to put away a note that is not showing', async () => {
    const { result } = await open('1.0.1', jest.fn().mockResolvedValue(store('1.2.0')));
    await waitFor(() => expect(result.current.note.kind).toBe('update'));
    await act(async () => result.current.dismiss());
    expect(result.current.note.kind).toBe('update');
    expect((await loadKept()).dismissed).toBeNull();
  });
});

describe('askStore', () => {
  const answerWith = (response: Partial<Response>) =>
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(response as Response);

  it('reads Apple’s answer', async () => {
    const fetched = answerWith({
      ok: true,
      json: async () => ({
        results: [{ version: '1.1.0', trackViewUrl: URL }],
      }),
    });
    expect(await askStore()).toEqual(store('1.1.0'));
    expect(String(fetched.mock.calls[0][0])).toContain('bundleId=com.funkfinger.bingo');
  });

  it('is nothing when Apple says no, says something else, or is not there', async () => {
    answerWith({ ok: false });
    expect(await askStore()).toBeNull();
    answerWith({
      ok: true,
      json: async () => ({ resultCount: 0, results: [] }),
    });
    expect(await askStore()).toBeNull();
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    expect(await askStore()).toBeNull();
  });
});
