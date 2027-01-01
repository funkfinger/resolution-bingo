import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { requireOptionalNativeModule } from 'expo';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * The phone's side of notifications: Apple's permission, this phone's push
 * token, and what a tap on a notification carried. The only file that talks
 * to `expo-notifications`; everything else goes through `Push`, so tests
 * pass a fake.
 */
export type Permission = 'granted' | 'denied' | 'undetermined';

export type Push = {
  /** False in a browser, where there is nothing to turn on. */
  supported: boolean;
  /** Whether this phone may show notifications, without asking. */
  permission: () => Promise<Permission>;
  /** Shows Apple's question (once only: after a no it answers 'denied' without asking). */
  ask: () => Promise<Permission>;
  /** This phone's address for Expo's push service. */
  token: () => Promise<string>;
  /**
   * A code only this phone can work out, so nobody else can move its token to
   * another account. Null if the phone can't say.
   */
  mark: () => Promise<string | null>;
};

/** Where `expo-notifications` keeps the id it made for this phone; the keychain, so it outlives a reinstall. */
type Registration = { getInstallationIdAsync?: () => Promise<string> };

const supported = Platform.OS !== 'web';

function read(result: { granted: boolean; status: string }): Permission {
  if (result.granted) return 'granted';
  return result.status === 'denied' ? 'denied' : 'undetermined';
}

export const devicePush: Push = {
  supported,
  async permission() {
    if (!supported) return 'denied';
    return read(await Notifications.getPermissionsAsync());
  },
  async ask() {
    if (!supported) return 'denied';
    return read(await Notifications.requestPermissionsAsync());
  },
  async token() {
    const projectId: unknown =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (typeof projectId !== 'string') throw new Error('No EAS project id');
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  },
  async mark() {
    if (!supported) return null;
    try {
      const id = await requireOptionalNativeModule<Registration>(
        'NotificationsServerRegistrationModule',
      )?.getInstallationIdAsync?.();
      if (!id) return null;
      // Scrambled, so the id itself never leaves for our server.
      return await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `funkfinger-bingo-phone:${id.toLowerCase()}`,
      );
    } catch {
      return null;
    }
  },
};

/**
 * While the app is open a notification still shows, quietly: a banner, no
 * sound, no badge. Called once, when the app starts.
 */
export function showWhileOpen(): void {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Calls `onTap` with what a tapped notification carried: the one that opened
 * the app, if any, then each one tapped while it runs. Returns how to stop.
 */
export function listenForTaps(onTap: (data: unknown) => void): () => void {
  if (!supported) return () => {};
  const opened = Notifications.getLastNotificationResponse();
  if (opened) {
    // So the same tap is not acted on again the next time the app starts.
    Notifications.clearLastNotificationResponse();
    onTap(opened.notification.request.content.data);
  }
  const listening = Notifications.addNotificationResponseReceivedListener((response) => {
    Notifications.clearLastNotificationResponse();
    onTap(response.notification.request.content.data);
  });
  return () => listening.remove();
}
