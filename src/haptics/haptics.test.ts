import * as Device from 'expo-haptics';

import { BINGO_TAPS, BLACKOUT_TAPS, ROLL_GAP_MS, deviceHaptics } from './haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
}));

const impact = jest.mocked(Device.impactAsync);
const notification = jest.mocked(Device.notificationAsync);

afterEach(() => jest.useRealTimers());

beforeEach(() => {
  jest.clearAllMocks();
  impact.mockResolvedValue();
  notification.mockResolvedValue();
});

describe('deviceHaptics', () => {
  it('is one light tap for a daub', () => {
    deviceHaptics.daub();
    expect(impact.mock.calls).toEqual([[Device.ImpactFeedbackStyle.Light]]);
  });

  it('rolls a heavy tap for each square of a bingo, lasting about a third of a second', () => {
    jest.useFakeTimers();
    deviceHaptics.bingo();
    jest.advanceTimersByTime(0);
    expect(impact).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime((BINGO_TAPS - 1) * ROLL_GAP_MS);
    expect(impact.mock.calls).toEqual(
      Array.from({ length: BINGO_TAPS }, () => [Device.ImpactFeedbackStyle.Heavy]),
    );
    jest.advanceTimersByTime(1000);
    expect(impact).toHaveBeenCalledTimes(BINGO_TAPS);
    expect(notification).not.toHaveBeenCalled();
  });

  it('rolls longer for a blackout, then gives the success one', () => {
    jest.useFakeTimers();
    deviceHaptics.blackout();
    jest.advanceTimersByTime((BLACKOUT_TAPS - 1) * ROLL_GAP_MS);
    expect(impact).toHaveBeenCalledTimes(BLACKOUT_TAPS);
    expect(notification).not.toHaveBeenCalled();
    jest.advanceTimersByTime(ROLL_GAP_MS);
    expect(notification).toHaveBeenCalledWith(Device.NotificationFeedbackType.Success);
  });

  it('does nothing, quietly, on a phone that cannot do it', async () => {
    impact.mockRejectedValue(new Error('no haptics here'));
    expect(() => deviceHaptics.daub()).not.toThrow();
    impact.mockImplementation(() => {
      throw new Error('not even a promise');
    });
    jest.useFakeTimers();
    expect(() => {
      deviceHaptics.bingo();
      jest.runAllTimers();
    }).not.toThrow();
    // Let the refused promise settle: nothing is left unhandled.
    await Promise.resolve();
  });
});
