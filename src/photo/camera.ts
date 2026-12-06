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
};
