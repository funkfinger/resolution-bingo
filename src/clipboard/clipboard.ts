import * as Device from 'expo-clipboard';

/**
 * Putting a piece of text where Paste will find it. The only file that talks
 * to `expo-clipboard`; everything else takes a `Clipboard`, so tests pass a
 * fake. The app only ever writes: it never reads what the person has copied.
 */
export type Clipboard = {
  /** Resolves true when the text was copied, false when it couldn't be. Never throws. */
  copy: (text: string) => Promise<boolean>;
};

export const deviceClipboard: Clipboard = {
  copy: async (text) => {
    try {
      return await Device.setStringAsync(text);
    } catch {
      // A copy of the app built before the package was added, or a browser that says no.
      return false;
    }
  },
};
