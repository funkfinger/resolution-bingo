import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { Camera, Taken } from './camera';
import { PHOTO_COPY, loadPhotos, savePhotos, type Photo } from './photo';
import type { KeptPhoto, PhotoStore } from './photo-store';
import { loadPhotoSync, savePhotoSync } from './photo-sync';
import { usePhotos } from './use-photos';

const kite: Photo = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
const cake: Photo = { uri: 'file:///cake.jpg', width: 1200, height: 1600 };
const link = (index: number): KeptPhoto => ({
  uri: `https://files.test/${index}.jpg`,
  cacheKey: `${index}@1`,
});

function fakeCamera(...taken: (Taken | Error)[]): Camera {
  const answers = [...taken];
  const answer = async () => {
    const next = answers.length > 1 ? answers.shift()! : answers[0];
    if (next instanceof Error) throw next;
    return next;
  };
  return {
    take: jest.fn(answer),
    choose: jest.fn(answer),
    // A copy on the phone of a picture at an address: named after it, so a test can tell.
    copy: jest.fn(async (uri: string) => ({
      uri: `file:///copy-of/${uri}`,
      width: 800,
      height: 600,
    })),
  };
}
const photo = (taken: Photo): Taken => ({ kind: 'photo', photo: taken });

/** An account's photos held in memory. `held` is which squares the account has, and from which file. */
function fakeAccount(initial: Record<number, string> = {}) {
  const held = new Map(Object.entries(initial).map(([index, uri]) => [Number(index), uri]));
  const down = { send: false, remove: false, kept: false, open: false, board: true };
  const store: PhotoStore = {
    kept: jest.fn(async () => {
      if (down.kept) throw new Error('offline');
      return Object.fromEntries([...held.keys()].map((index) => [index, link(index)]));
    }),
    send: jest.fn(async (index: number, sent: Photo) => {
      if (down.send) throw new Error('offline');
      held.set(index, sent.uri);
    }),
    remove: jest.fn(async (index: number) => {
      if (down.remove) throw new Error('offline');
      held.delete(index);
    }),
  };
  const open = jest.fn(async (_userId: string): Promise<PhotoStore | null> => {
    if (down.open) throw new Error('offline');
    return down.board ? store : null;
  });
  return { held, down, store, open };
}

async function mount(
  camera: Camera,
  userId: string | null = null,
  open?: (userId: string) => Promise<PhotoStore | null>,
) {
  const hook = await renderHook(({ id }: { id: string | null }) => usePhotos(camera, id, open), {
    initialProps: { id: userId },
  });
  // Let the read from the phone, and any meeting with the account, finish.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return hook;
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

/** Brings the app back to the front, as iOS would tell it. */
async function comeBack() {
  const listeners = jest
    .mocked(AppState.addEventListener)
    .mock.calls.filter(([event]) => event === 'change')
    .map(([, listener]) => listener as (state: AppStateStatus) => void);
  await act(async () => {
    listeners.forEach((listener) => listener('active'));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(AppState, 'addEventListener').mockClear();
});

describe('usePhotos, signed out', () => {
  it('starts with none, then shows what the phone has', async () => {
    await savePhotos({ 3: kite });
    const { result } = await mount(fakeCamera(photo(kite)));
    expect(result.current.photos).toEqual({ 3: kite });
  });

  it('keeps a photo taken, on the phone, waiting for an account', async () => {
    const { result } = await mount(fakeCamera(photo(kite)));
    await act(() => result.current.add(3, 'camera'));

    expect(result.current.photos).toEqual({ 3: kite });
    expect(result.current.busy).toBeNull();
    await waitFor(async () => expect(await loadPhotos()).toEqual({ 3: kite }));
    await waitFor(async () => expect((await loadPhotoSync()).unsent).toEqual([3]));
  });

  it('chooses from the library the same way', async () => {
    const camera = fakeCamera(photo(cake));
    const { result } = await mount(camera);
    await act(() => result.current.add(0, 'library'));
    expect(camera.choose).toHaveBeenCalledTimes(1);
    expect(camera.take).not.toHaveBeenCalled();
    expect(result.current.photos).toEqual({ 0: cake });
  });

  it('says nothing when the person backs out', async () => {
    const { result } = await mount(fakeCamera({ kind: 'cancelled' }));
    await act(() => result.current.add(3, 'camera'));
    expect(result.current.photos).toEqual({});
    expect(result.current.problem).toBeNull();
  });

  it('says so when the camera is not allowed, or the photo fails', async () => {
    const denied = await mount(fakeCamera({ kind: 'denied' }));
    await act(() => denied.result.current.add(3, 'camera'));
    expect(denied.result.current.problem).toMatch(/isn’t allowed to use the camera/);

    const broken = await mount(fakeCamera(new Error('no')));
    await act(() => broken.result.current.add(3, 'camera'));
    expect(broken.result.current.problem).toMatch(/didn’t work/);
    expect(broken.result.current.busy).toBeNull();
  });

  it('takes a photo off', async () => {
    await savePhotos({ 3: kite, 4: cake });
    const { result } = await mount(fakeCamera(photo(kite)));
    await act(async () => result.current.remove(3));
    expect(result.current.photos).toEqual({ 4: cake });
    await waitFor(async () => expect(await loadPhotos()).toEqual({ 4: cake }));
  });

  it('never asks about an account', async () => {
    const account = fakeAccount();
    const { result } = await mount(fakeCamera(photo(kite)), null, account.open);
    await act(() => result.current.add(3, 'camera'));
    await settle();
    expect(account.open).not.toHaveBeenCalled();
  });
});

describe('usePhotos, signed in', () => {
  it('sends a photo taken here to the account', async () => {
    const account = fakeAccount();
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    await act(() => result.current.add(3, 'camera'));
    await settle();

    expect(account.open).toHaveBeenCalledWith('ana');
    expect(account.store.send).toHaveBeenCalledWith(3, kite);
    expect(account.held.get(3)).toBe(kite.uri);
    expect(result.current.photos).toEqual({ 3: kite });
    expect(await loadPhotoSync()).toEqual({ userId: 'ana', unsent: [], removed: [] });
  });

  it('shows a photo that is only in the account', async () => {
    const account = fakeAccount({ 5: 'from-another-phone' });
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect(result.current.photos).toEqual({ 5: { ...link(5), width: 0, height: 0 } });
  });

  it("shows the phone's own copy first, with the account's to fall back on", async () => {
    await savePhotos({ 3: kite });
    await savePhotoSync({ userId: 'ana', unsent: [], removed: [] });
    const account = fakeAccount({ 3: kite.uri });
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect(result.current.photos).toEqual({ 3: { ...kite, spare: link(3) } });
    expect(account.store.send).not.toHaveBeenCalled();
  });

  it('sends photos taken before signing in', async () => {
    await savePhotos({ 3: kite, 7: cake });
    const account = fakeAccount();
    await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect([...account.held.keys()].sort()).toEqual([3, 7]);
    expect(await loadPhotoSync()).toEqual({ userId: 'ana', unsent: [], removed: [] });
  });

  it('sends them when someone signs in while the card is open', async () => {
    const account = fakeAccount();
    const hook = await mount(fakeCamera(photo(kite)), null, account.open);
    await act(() => hook.result.current.add(3, 'camera'));
    expect(account.open).not.toHaveBeenCalled();

    await hook.rerender({ id: 'ana' });
    await settle();
    expect(account.held.get(3)).toBe(kite.uri);
  });

  it("forgets someone else's photos, and sends none of them", async () => {
    await savePhotos({ 3: kite });
    await savePhotoSync({ userId: 'ana', unsent: [3], removed: [4] });
    const account = fakeAccount({ 9: 'bens-own' });
    const { result } = await mount(fakeCamera(photo(kite)), 'ben', account.open);

    expect(account.store.send).not.toHaveBeenCalled();
    expect(account.store.remove).not.toHaveBeenCalled();
    expect(result.current.photos).toEqual({ 9: { ...link(9), width: 0, height: 0 } });
    expect(await loadPhotos()).toEqual({});
    expect(await loadPhotoSync()).toEqual({ userId: 'ben', unsent: [], removed: [] });
  });

  it('keeps a photo that could not be sent, and sends it when the app comes back', async () => {
    const account = fakeAccount();
    account.down.send = true;
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    await act(() => result.current.add(3, 'camera'));
    await settle();
    expect(result.current.photos).toEqual({ 3: kite });
    expect(result.current.problem).toBeNull();
    expect((await loadPhotoSync()).unsent).toEqual([3]);

    account.down.send = false;
    await comeBack();
    expect(account.held.get(3)).toBe(kite.uri);
    expect((await loadPhotoSync()).unsent).toEqual([]);
  });

  it('takes a photo out of the account when it is taken off here', async () => {
    await savePhotos({ 3: kite });
    await savePhotoSync({ userId: 'ana', unsent: [], removed: [] });
    const account = fakeAccount({ 3: kite.uri });
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    await act(async () => result.current.remove(3));
    await settle();

    expect(account.held.has(3)).toBe(false);
    expect(result.current.photos).toEqual({});
    expect((await loadPhotoSync()).removed).toEqual([]);
  });

  it('takes off a photo this phone only knows from the account', async () => {
    const account = fakeAccount({ 5: 'from-another-phone' });
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    await act(async () => result.current.remove(5));
    await settle();
    expect(result.current.photos).toEqual({});
    expect(account.held.has(5)).toBe(false);
  });

  it('keeps a removal that did not reach the account, hides the photo, and tries again', async () => {
    const account = fakeAccount({ 5: 'from-another-phone' });
    account.down.remove = true;
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    await act(async () => result.current.remove(5));
    await settle();
    expect(result.current.photos).toEqual({});
    expect((await loadPhotoSync()).removed).toEqual([5]);

    // The account still has it, and the phone still does not show it.
    await comeBack();
    expect(account.held.has(5)).toBe(true);
    expect(result.current.photos).toEqual({});

    account.down.remove = false;
    await comeBack();
    expect(account.held.has(5)).toBe(false);
    expect((await loadPhotoSync()).removed).toEqual([]);
  });

  it("replaces the account's photo with a new one", async () => {
    const account = fakeAccount();
    const { result } = await mount(fakeCamera(photo(kite), photo(cake)), 'ana', account.open);
    await act(() => result.current.add(3, 'camera'));
    await act(async () => result.current.remove(3));
    await act(() => result.current.add(3, 'library'));
    await settle();

    expect(account.held.get(3)).toBe(cake.uri);
    expect(result.current.photos[3]).toMatchObject(cake);
    expect(await loadPhotoSync()).toEqual({ userId: 'ana', unsent: [], removed: [] });
  });

  it("carries on with the phone's photos when the account cannot be reached", async () => {
    await savePhotos({ 3: kite });
    const account = fakeAccount();
    account.down.open = true;
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect(result.current.photos).toEqual({ 3: kite });
    expect(account.store.send).not.toHaveBeenCalled();
    // Still not settled with any account: it will be, the next time.
    expect((await loadPhotoSync()).userId).toBeNull();

    account.down.open = false;
    await comeBack();
    expect(account.held.get(3)).toBe(kite.uri);
  });

  it('waits when the account has no board yet', async () => {
    await savePhotos({ 3: kite });
    const account = fakeAccount();
    account.down.board = false;
    await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect(account.store.send).not.toHaveBeenCalled();

    account.down.board = true;
    await comeBack();
    expect(account.held.get(3)).toBe(kite.uri);
  });

  it("still shows the phone's photos when the account's cannot be listed", async () => {
    await savePhotos({ 3: kite });
    const account = fakeAccount({ 5: 'from-another-phone' });
    account.down.kept = true;
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect(result.current.photos).toEqual({ 3: kite });
  });

  it("stops showing the account's photos after signing out", async () => {
    const account = fakeAccount({ 5: 'from-another-phone' });
    const hook = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    expect(hook.result.current.photos[5]).toBeDefined();

    await hook.rerender({ id: null });
    await settle();
    expect(hook.result.current.photos).toEqual({});

    await act(() => hook.result.current.add(3, 'camera'));
    await settle();
    expect(account.store.send).not.toHaveBeenCalled();
  });
});

describe('moving a square', () => {
  it('takes its photo along, on the phone', async () => {
    await savePhotos({ 3: kite });
    const { result } = await mount(fakeCamera(photo(kite)));
    let moved = false;
    await act(async () => {
      moved = await result.current.move(3, 8);
    });
    expect(moved).toBe(true);
    expect(result.current.photos).toEqual({ 8: kite });
    expect(await loadPhotos()).toEqual({ 8: kite });
  });

  it('moves it in the account too: sent to the new place, taken off the old', async () => {
    await savePhotos({ 3: kite });
    await savePhotoSync({ userId: 'ana', unsent: [], removed: [] });
    const account = fakeAccount({ 3: kite.uri });
    const { result } = await mount(fakeCamera(photo(kite)), 'ana', account.open);
    await act(async () => {
      await result.current.move(3, 8);
    });
    await settle();
    expect([...account.held.entries()]).toEqual([[8, kite.uri]]);
    expect(await loadPhotoSync()).toEqual({ userId: 'ana', unsent: [], removed: [] });
  });

  it('brings a photo taken on another device to the phone first', async () => {
    const account = fakeAccount({ 5: 'from-another-phone' });
    const camera = fakeCamera(photo(kite));
    const { result } = await mount(camera, 'ana', account.open);
    await act(async () => {
      await result.current.move(5, 6);
    });
    await settle();
    expect(camera.copy).toHaveBeenCalledWith(link(5).uri);
    const copied = { uri: `file:///copy-of/${link(5).uri}`, width: 800, height: 600 };
    expect(result.current.photos).toEqual({ 6: copied });
    expect(account.held.get(6)).toBe(copied.uri);
    expect(account.held.has(5)).toBe(false);
  });

  it("says so, and moves nothing, when that photo can't be brought over", async () => {
    const account = fakeAccount({ 5: 'from-another-phone' });
    const camera = fakeCamera(photo(kite));
    jest.mocked(camera.copy).mockRejectedValueOnce(new Error('offline'));
    const { result } = await mount(camera, 'ana', account.open);
    let moved = true;
    await act(async () => {
      moved = await result.current.move(5, 6);
    });
    expect(moved).toBe(false);
    expect(result.current.problem).toBe(PHOTO_COPY.cantMove);
    expect(Object.keys(result.current.photos)).toEqual(['5']);
    expect(account.store.send).not.toHaveBeenCalled();
  });
});
