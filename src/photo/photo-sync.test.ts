import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Photo } from './photo';
import {
  INITIAL_PHOTO_SYNC,
  PHOTO_SYNC_STORAGE_KEY,
  loadPhotoSync,
  noteAdded,
  noteGone,
  noteRemoved,
  noteSent,
  planPhotoSync,
  savePhotoSync,
  shownPhotos,
  type PhotoSync,
} from './photo-sync';

const kite: Photo = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
const cake: Photo = { uri: 'file:///cake.jpg', width: 1200, height: 1600 };
const link = (name: string) => ({ uri: `https://files.test/${name}`, cacheKey: `${name}@1` });

const settled = (
  userId: string | null,
  unsent: number[] = [],
  removed: number[] = [],
): PhotoSync => ({
  userId,
  unsent,
  removed,
});

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('noting what happened on this phone', () => {
  it('a photo added waits to be sent, and is no longer waiting to come off', () => {
    expect(noteAdded(settled('ana', [1], [3, 4]), 3)).toEqual(settled('ana', [1, 3], [4]));
  });

  it('a photo added twice waits once', () => {
    expect(noteAdded(settled('ana', [3]), 3)).toEqual(settled('ana', [3]));
  });

  it('a photo taken off waits to come off, and is no longer waiting to be sent', () => {
    expect(noteRemoved(settled('ana', [3, 4], [1]), 3)).toEqual(settled('ana', [4], [1, 3]));
    expect(noteRemoved(settled('ana', [], [3]), 3)).toEqual(settled('ana', [], [3]));
  });

  it('a photo sent stops waiting', () => {
    expect(noteSent(settled('ana', [3, 4]), 3)).toEqual(settled('ana', [4]));
  });

  it('a photo gone from the account stops waiting', () => {
    expect(noteGone(settled('ana', [], [3, 4]), 4)).toEqual(settled('ana', [], [3]));
  });
});

describe('planPhotoSync', () => {
  it('changes nothing for the same account as last time', () => {
    const photos = { 3: kite };
    const state = settled('ana', [3], [5]);
    const plan = planPhotoSync(photos, state, 'ana');
    expect(plan.photos).toBe(photos);
    expect(plan.state).toBe(state);
  });

  it('sends every photo taken before the first sign-in, and takes nothing off', () => {
    const photos = { 3: kite, 7: cake };
    const plan = planPhotoSync(photos, settled(null, [7], [9]), 'ana');
    expect(plan.photos).toBe(photos);
    expect(plan.state).toEqual(settled('ana', [3, 7], []));
  });

  it("forgets someone else's photos when a different account signs in", () => {
    const plan = planPhotoSync({ 3: kite }, settled('ana', [3], [5]), 'ben');
    expect(plan.photos).toEqual({});
    expect(plan.state).toEqual(settled('ben'));
  });
});

describe('shownPhotos', () => {
  it("shows the phone's photos as they are when the account has none", () => {
    expect(shownPhotos({ 3: kite }, {}, settled('ana', [3]))).toEqual({ 3: kite });
  });

  it('shows a photo that is only in the account, size not yet known', () => {
    expect(shownPhotos({}, { 5: link('five') }, settled('ana'))).toEqual({
      5: { ...link('five'), width: 0, height: 0 },
    });
  });

  it("shows the phone's photo first, with the account's to fall back on", () => {
    expect(shownPhotos({ 3: kite }, { 3: link('three') }, settled('ana'))).toEqual({
      3: { ...kite, spare: link('three') },
    });
  });

  it("gives a photo not yet sent no spare: the account's is the old one", () => {
    expect(shownPhotos({ 3: cake }, { 3: link('three') }, settled('ana', [3]))).toEqual({
      3: cake,
    });
  });

  it('hides a photo taken off here that the account still has', () => {
    expect(shownPhotos({}, { 3: link('three'), 4: link('four') }, settled('ana', [], [3]))).toEqual(
      { 4: { ...link('four'), width: 0, height: 0 } },
    );
  });
});

describe('what the phone remembers', () => {
  it('starts as never settled', async () => {
    expect(await loadPhotoSync()).toEqual(INITIAL_PHOTO_SYNC);
  });

  it('reads back what was saved', async () => {
    await savePhotoSync(settled('ana', [3, 4], [5]));
    expect(await loadPhotoSync()).toEqual(settled('ana', [3, 4], [5]));
  });

  it.each([
    ['not JSON', '{nope'],
    ['not an object', '7'],
    ['nothing', 'null'],
  ])('counts %s as never settled', async (_what, raw) => {
    await AsyncStorage.setItem(PHOTO_SYNC_STORAGE_KEY, raw);
    expect(await loadPhotoSync()).toEqual(INITIAL_PHOTO_SYNC);
  });

  it('keeps only real squares, once each', async () => {
    await AsyncStorage.setItem(
      PHOTO_SYNC_STORAGE_KEY,
      JSON.stringify({ userId: 7, unsent: [3, 3, 25, -1, 'x', 1.5], removed: 'all' }),
    );
    expect(await loadPhotoSync()).toEqual(settled(null, [3], []));
  });
});
