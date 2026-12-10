import * as Device from 'expo-clipboard';

import { deviceClipboard } from './clipboard';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

const setStringAsync = jest.mocked(Device.setStringAsync);

describe('deviceClipboard', () => {
  it('copies the text and says it did', async () => {
    setStringAsync.mockResolvedValue(true);
    await expect(deviceClipboard.copy('AB12CD34EF')).resolves.toBe(true);
    expect(setStringAsync).toHaveBeenCalledWith('AB12CD34EF');
  });

  it('says so when a browser refuses', async () => {
    setStringAsync.mockResolvedValue(false);
    await expect(deviceClipboard.copy('x')).resolves.toBe(false);
  });

  it('never throws, on a copy of the app without the native piece', async () => {
    setStringAsync.mockRejectedValue(new Error('no native module'));
    await expect(deviceClipboard.copy('x')).resolves.toBe(false);
  });
});
