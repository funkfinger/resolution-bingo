import * as Device from 'expo-haptics';

import { deviceHaptics } from './haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
}));

const impact = jest.mocked(Device.impactAsync);
const notification = jest.mocked(Device.notificationAsync);

beforeEach(() => {
  jest.clearAllMocks();
  impact.mockResolvedValue();
  notification.mockResolvedValue();
});

describe('deviceHaptics', () => {
  it('is light for a daub, medium for a bingo and a success for a blackout', () => {
    deviceHaptics.daub();
    expect(impact).toHaveBeenLastCalledWith(Device.ImpactFeedbackStyle.Light);
    deviceHaptics.bingo();
    expect(impact).toHaveBeenLastCalledWith(Device.ImpactFeedbackStyle.Medium);
    deviceHaptics.blackout();
    expect(notification).toHaveBeenCalledWith(Device.NotificationFeedbackType.Success);
  });

  it('does nothing, quietly, on a phone that cannot do it', async () => {
    impact.mockRejectedValue(new Error('no haptics here'));
    expect(() => deviceHaptics.daub()).not.toThrow();
    impact.mockImplementation(() => {
      throw new Error('not even a promise');
    });
    expect(() => deviceHaptics.bingo()).not.toThrow();
    // Let the refused promise settle: nothing is left unhandled.
    await Promise.resolve();
  });
});
