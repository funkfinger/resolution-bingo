import { Accelerometer } from 'expo-sensors';
import { Platform } from 'react-native';

import { deviceMotion } from './motion';

jest.mock('expo-sensors', () => ({
  Accelerometer: { setUpdateInterval: jest.fn(), addListener: jest.fn() },
}));

const sensor = jest.mocked(Accelerometer);
const os = Platform.OS;

afterEach(() => {
  Platform.OS = os;
  jest.clearAllMocks();
});

describe('deviceMotion', () => {
  it('reads the accelerometer often while listened to, and stops when told', () => {
    const remove = jest.fn();
    sensor.addListener.mockReturnValue({ remove } as never);
    const onReading = jest.fn();
    const stop = deviceMotion.listen(onReading);
    expect(sensor.setUpdateInterval).toHaveBeenCalledWith(50);
    expect(sensor.addListener).toHaveBeenCalledWith(onReading);
    stop();
    expect(remove).toHaveBeenCalled();
  });

  it('reads nothing in a browser, which would ask permission', () => {
    Platform.OS = 'web';
    deviceMotion.listen(jest.fn())();
    expect(sensor.addListener).not.toHaveBeenCalled();
  });

  it('reads nothing, quietly, on a phone without an accelerometer', () => {
    sensor.addListener.mockImplementation(() => {
      throw new Error('no sensor');
    });
    expect(() => deviceMotion.listen(jest.fn())()).not.toThrow();
  });
});
