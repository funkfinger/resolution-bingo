import * as Crypto from 'expo-crypto';
import * as Expo from 'expo';
import * as Notifications from 'expo-notifications';

import { devicePush, listenForTaps, showWhileOpen } from './push';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: 'project-1' } } } },
}));

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(async (_how: string, text: string) => `scrambled(${text})`),
}));

const native = jest.mocked(Expo.requireOptionalNativeModule);
const permissions = jest.mocked(Notifications.getPermissionsAsync);
const request = jest.mocked(Notifications.requestPermissionsAsync);
const last = jest.mocked(Notifications.getLastNotificationResponse);
const listen = jest.mocked(Notifications.addNotificationResponseReceivedListener);

type Answer = Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>;
const answer = (granted: boolean, status: string) => ({ granted, status }) as Answer;
type Response = NonNullable<ReturnType<typeof Notifications.getLastNotificationResponse>>;
const tapped = (data: unknown) =>
  ({ notification: { request: { content: { data } } } }) as unknown as Response;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('devicePush', () => {
  it("reads the phone's answer without asking", async () => {
    permissions.mockResolvedValueOnce(answer(true, 'granted'));
    expect(await devicePush.permission()).toBe('granted');
    permissions.mockResolvedValueOnce(answer(false, 'denied'));
    expect(await devicePush.permission()).toBe('denied');
    permissions.mockResolvedValueOnce(answer(false, 'undetermined'));
    expect(await devicePush.permission()).toBe('undetermined');
    expect(request).not.toHaveBeenCalled();
  });

  it("asks, and reads Apple's answer", async () => {
    request.mockResolvedValueOnce(answer(true, 'granted'));
    expect(await devicePush.ask()).toBe('granted');
  });

  it("gets this phone's token for the app's own project", async () => {
    expect(await devicePush.token()).toBe('ExponentPushToken[test]');
    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'project-1' });
  });
});

describe("the phone's mark", () => {
  it('is the same each time, scrambled from the id kept in the keychain', async () => {
    native.mockReturnValue({ getInstallationIdAsync: async () => 'ABC-1' });
    expect(await devicePush.mark()).toBe('scrambled(funkfinger-bingo-phone:abc-1)');
    expect(await devicePush.mark()).toBe(await devicePush.mark());
    expect(native).toHaveBeenCalledWith('NotificationsServerRegistrationModule');
    expect(Crypto.digestStringAsync).toHaveBeenCalledWith('SHA-256', expect.any(String));
  });

  it.each([
    ['has nowhere to read it', null],
    ['cannot read it', { getInstallationIdAsync: () => Promise.reject(new Error('locked')) }],
    ['has none', { getInstallationIdAsync: async () => '' }],
  ])('is nothing when the phone %s', async (_why, registration) => {
    native.mockReturnValue(registration);
    expect(await devicePush.mark()).toBeNull();
  });
});

describe('showWhileOpen', () => {
  it('shows a banner quietly while the app is open', async () => {
    showWhileOpen();
    const handler = jest.mocked(Notifications.setNotificationHandler).mock.calls[0][0];
    expect(await handler?.handleNotification({} as Notifications.Notification)).toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
  });
});

describe('listenForTaps', () => {
  it('hands over the notification that opened the app, once', () => {
    last.mockReturnValueOnce(tapped({ kind: 'cheer', position: 2 }));
    const onTap = jest.fn();
    listenForTaps(onTap);
    expect(onTap).toHaveBeenCalledWith({ kind: 'cheer', position: 2 });
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalledTimes(1);
  });

  it('hands over each one tapped while the app runs, until told to stop', () => {
    const remove = jest.fn();
    listen.mockReturnValueOnce({ remove } as unknown as ReturnType<typeof listen>);
    const onTap = jest.fn();
    const stop = listenForTaps(onTap);
    expect(onTap).not.toHaveBeenCalled();

    listen.mock.calls[0][0](tapped({ kind: 'friend', friend: 'pat' }));
    expect(onTap).toHaveBeenCalledWith({ kind: 'friend', friend: 'pat' });

    stop();
    expect(remove).toHaveBeenCalled();
  });
});
