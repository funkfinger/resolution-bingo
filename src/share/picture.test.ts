import * as Sharing from 'expo-sharing';
import { createRef } from 'react';
import { captureRef } from 'react-native-view-shot';

import { devicePicture, type Shown } from './picture';

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));

const capture = jest.mocked(captureRef);
const share = jest.mocked(Sharing.shareAsync);

describe('devicePicture', () => {
  it('takes a PNG file of the view', async () => {
    capture.mockResolvedValue('file:///tmp/card.png');
    const view = createRef<Shown>();
    await expect(devicePicture.take(view)).resolves.toBe('file:///tmp/card.png');
    expect(capture).toHaveBeenCalledWith(view, { format: 'png', result: 'tmpfile' });
  });

  it('hands the file to the share sheet as a picture', async () => {
    share.mockResolvedValue();
    await devicePicture.send('file:///tmp/card.png');
    expect(share).toHaveBeenCalledWith('file:///tmp/card.png', {
      mimeType: 'image/png',
      UTI: 'public.png',
    });
  });
});
