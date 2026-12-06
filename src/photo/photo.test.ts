import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  NO_PHOTOS,
  PHOTOS_STORAGE_KEY,
  PHOTO_COPY,
  PHOTO_LONG_EDGE,
  loadPhotos,
  savePhotos,
  shrinkTo,
  withPhoto,
  withoutPhoto,
  type Photo,
} from './photo';

const kite: Photo = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
const comet: Photo = { uri: 'file:///comet.jpg', width: 900, height: 1600 };

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('shrinkTo', () => {
  it('brings the longer side down to the limit, whichever it is', () => {
    expect(shrinkTo(4032, 3024)).toEqual({ width: PHOTO_LONG_EDGE });
    expect(shrinkTo(3024, 4032)).toEqual({ height: PHOTO_LONG_EDGE });
    expect(shrinkTo(3000, 3000)).toEqual({ width: PHOTO_LONG_EDGE });
  });

  it('leaves a picture that is already small enough', () => {
    expect(shrinkTo(PHOTO_LONG_EDGE, 1200)).toBeNull();
    expect(shrinkTo(800, 600)).toBeNull();
  });

  it('does not guess when the phone did not say how big it is', () => {
    expect(shrinkTo(0, 0)).toBeNull();
  });
});

describe('the photos on a card', () => {
  it('holds one photo for a square, and a new one takes its place', () => {
    const one = withPhoto(NO_PHOTOS, 3, kite);
    expect(one).toEqual({ 3: kite });
    expect(withPhoto(one, 3, comet)).toEqual({ 3: comet });
    expect(NO_PHOTOS).toEqual({});
  });

  it('takes a photo away and leaves the others', () => {
    const two = withPhoto(withPhoto(NO_PHOTOS, 3, kite), 7, comet);
    expect(withoutPhoto(two, 3)).toEqual({ 7: comet });
  });

  it('is the same thing back when there was no photo to take away', () => {
    const one = withPhoto(NO_PHOTOS, 3, kite);
    expect(withoutPhoto(one, 4)).toBe(one);
  });
});

describe('the words', () => {
  it('never nag or blame', () => {
    for (const words of Object.values(PHOTO_COPY)) {
      expect(words).not.toMatch(/must|should|don't forget|you need|required|failed|error/i);
    }
  });
});

describe('what the phone remembers', () => {
  it('starts with none', async () => {
    expect(await loadPhotos()).toEqual({});
  });

  it('gives back what was saved', async () => {
    await savePhotos({ 3: kite, 24: comet });
    expect(await loadPhotos()).toEqual({ 3: kite, 24: comet });
  });

  it('counts anything it cannot read as no photo', async () => {
    await AsyncStorage.setItem(PHOTOS_STORAGE_KEY, 'not json');
    expect(await loadPhotos()).toEqual({});
    await AsyncStorage.setItem(PHOTOS_STORAGE_KEY, 'null');
    expect(await loadPhotos()).toEqual({});
    await AsyncStorage.setItem(
      PHOTOS_STORAGE_KEY,
      JSON.stringify({
        3: kite,
        4: { uri: '', width: 1, height: 1 },
        5: { uri: 'file:///x.jpg', width: 'wide', height: 1 },
        25: kite,
        '-1': kite,
        nine: kite,
        6: 'a photo',
      }),
    );
    expect(await loadPhotos()).toEqual({ 3: kite });
  });
});
