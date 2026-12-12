import { manipulateAsync } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { PRINT_WIDTH, deviceCamera, printPicture } from './camera';
import { PHOTO_QUALITY } from './photo';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  manipulateAsync: jest.fn(),
}));

const permission = jest.mocked(ImagePicker.requestCameraPermissionsAsync);
const camera = jest.mocked(ImagePicker.launchCameraAsync);
const library = jest.mocked(ImagePicker.launchImageLibraryAsync);
const manipulate = jest.mocked(manipulateAsync);

const picked = (width: number, height: number) =>
  ({
    canceled: false,
    assets: [{ uri: 'file:///original.heic', width, height }],
  }) as ImagePicker.ImagePickerResult;
const cancelled = { canceled: true, assets: null } as ImagePicker.ImagePickerResult;

beforeEach(() => {
  jest.clearAllMocks();
  permission.mockResolvedValue({ granted: true } as ImagePicker.CameraPermissionResponse);
  manipulate.mockResolvedValue({ uri: 'file:///small.jpg', width: 1600, height: 1200 });
});

describe('taking a photo', () => {
  it('asks to use the camera, then gives back the picture made small', async () => {
    camera.mockResolvedValue(picked(4032, 3024));

    expect(await deviceCamera.take()).toEqual({
      kind: 'photo',
      photo: { uri: 'file:///small.jpg', width: 1600, height: 1200 },
    });
    expect(permission).toHaveBeenCalledTimes(1);
    expect(manipulate).toHaveBeenCalledWith(
      'file:///original.heic',
      [{ resize: { width: 1600 } }],
      { compress: 0.7, format: 'jpeg' },
    );
  });

  it('asks for still pictures only, with nothing about where they were taken', async () => {
    camera.mockResolvedValue(cancelled);
    await deviceCamera.take();
    expect(camera).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], exif: false }),
    );
  });

  it('does not open the camera when the app may not use it', async () => {
    permission.mockResolvedValue({ granted: false } as ImagePicker.CameraPermissionResponse);
    expect(await deviceCamera.take()).toEqual({ kind: 'denied' });
    expect(camera).not.toHaveBeenCalled();
  });

  it('is nothing when the person backs out', async () => {
    camera.mockResolvedValue(cancelled);
    expect(await deviceCamera.take()).toEqual({ kind: 'cancelled' });
    expect(manipulate).not.toHaveBeenCalled();
  });
});

describe('choosing a photo', () => {
  it('opens the library without asking for anything', async () => {
    library.mockResolvedValue(picked(3024, 4032));

    expect((await deviceCamera.choose()).kind).toBe('photo');
    expect(permission).not.toHaveBeenCalled();
    expect(manipulate).toHaveBeenCalledWith(
      'file:///original.heic',
      [{ resize: { height: 1600 } }],
      { compress: 0.7, format: 'jpeg' },
    );
  });

  it('still writes a small picture out again, so the original’s extras are left behind', async () => {
    library.mockResolvedValue(picked(800, 600));
    await deviceCamera.choose();
    expect(manipulate).toHaveBeenCalledWith('file:///original.heic', [], {
      compress: 0.7,
      format: 'jpeg',
    });
  });

  it('is nothing when the person backs out, or nothing came back', async () => {
    library.mockResolvedValue(cancelled);
    expect(await deviceCamera.choose()).toEqual({ kind: 'cancelled' });
    library.mockResolvedValue({ canceled: false, assets: [] } as ImagePicker.ImagePickerResult);
    expect(await deviceCamera.choose()).toEqual({ kind: 'cancelled' });
  });
});

describe('printPicture', () => {
  it('makes a small JPEG and hands it back as a data: address', async () => {
    manipulate.mockResolvedValue({ uri: 'file:///p.jpg', width: 480, height: 360, base64: 'QUJD' });
    expect(await printPicture('file:///kite.jpg')).toBe('data:image/jpeg;base64,QUJD');
    expect(manipulate).toHaveBeenCalledWith(
      'file:///kite.jpg',
      [{ resize: { width: PRINT_WIDTH } }],
      {
        compress: PHOTO_QUALITY,
        format: 'jpeg',
        base64: true,
      },
    );
  });

  it('throws when the phone hands back no picture', async () => {
    manipulate.mockResolvedValue({ uri: 'file:///p.jpg', width: 480, height: 360 });
    await expect(printPicture('file:///kite.jpg')).rejects.toThrow('could not be made ready');
  });
});

describe('copying a picture to the phone', () => {
  it('writes the picture at an address out again as a JPEG on the phone', async () => {
    expect(await deviceCamera.copy('https://files.test/5.jpg')).toEqual({
      uri: 'file:///small.jpg',
      width: 1600,
      height: 1200,
    });
    expect(manipulate).toHaveBeenCalledWith(
      'https://files.test/5.jpg',
      [],
      expect.objectContaining({ format: 'jpeg' }),
    );
  });
});
