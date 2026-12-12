import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { PHOTO_QUALITY, shrinkTo, type Photo } from './photo';

/**
 * The phone's side of a photo: the camera, the photo library, and making the
 * picture small. The only file that talks to `expo-image-picker` and
 * `expo-image-manipulator`; everything else takes a `Camera`, so tests pass
 * a fake.
 */
export type Taken =
  | { kind: 'photo'; photo: Photo }
  /** The person backed out. Nothing to say about it. */
  | { kind: 'cancelled' }
  /** The app may not use the camera. */
  | { kind: 'denied' };

export type Camera = {
  /** Opens the camera. Asks Apple's question the first time. */
  take: () => Promise<Taken>;
  /** Opens the photo library's own picker, which needs no permission. */
  choose: () => Promise<Taken>;
  /**
   * Keeps a copy on the phone of a picture at an address, such as a photo in the account that
   * was taken on another device. Used when a goal moves and its photo goes with it.
   */
  copy: (uri: string) => Promise<Photo>;
};

/** Still pictures only, and nothing about where or when it was taken. */
const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  exif: false,
  quality: 1,
};

/**
 * Makes the picture small enough to keep and send, as a JPEG. Writing it out
 * again leaves behind what the camera attached to the original.
 */
async function shrink(asset: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const size = shrinkTo(asset.width, asset.height);
  const result = await manipulateAsync(asset.uri, size === null ? [] : [{ resize: size }], {
    compress: PHOTO_QUALITY,
    format: SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}

async function read(result: ImagePicker.ImagePickerResult): Promise<Taken> {
  if (result.canceled || result.assets.length === 0) return { kind: 'cancelled' };
  return { kind: 'photo', photo: await shrink(result.assets[0]) };
}

export const deviceCamera: Camera = {
  async take() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { kind: 'denied' };
    return read(await ImagePicker.launchCameraAsync(OPTIONS));
  },
  async choose() {
    return read(await ImagePicker.launchImageLibraryAsync(OPTIONS));
  },
  async copy(uri) {
    // Written out again as it is: already small, and a JPEG.
    const result = await manipulateAsync(uri, [], {
      compress: PHOTO_QUALITY,
      format: SaveFormat.JPEG,
    });
    return { uri: result.uri, width: result.width, height: result.height };
  },
};

/** How wide a photo is made for the printed card: a square there is 1⅓ inches. */
export const PRINT_WIDTH = 480;

/** Turns a photo into something a printed page can show by itself. */
export type PrintPicture = (uri: string) => Promise<string>;

/**
 * A small copy of a photo as a `data:` address, for the printed card: the
 * print dialog's page cannot open the phone's files, and should not need a
 * connection. Works from a file on the phone or a link to the account's copy.
 */
export const printPicture: PrintPicture = async (uri) => {
  const small = await manipulateAsync(uri, [{ resize: { width: PRINT_WIDTH } }], {
    compress: PHOTO_QUALITY,
    format: SaveFormat.JPEG,
    base64: true,
  });
  if (!small.base64) throw new Error('The photo could not be made ready to print');
  return `data:image/jpeg;base64,${small.base64}`;
};
