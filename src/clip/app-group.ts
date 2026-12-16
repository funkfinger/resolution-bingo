import { Platform } from 'react-native';

/**
 * The App Group the app shares with its widget and the App Clip
 * (`group.com.funkfinger.bingo`). The only file that talks to the storage
 * module `@bacons/apple-targets` puts in the app; everything else takes an
 * `AppGroup`, so tests pass a fake.
 */
export type AppGroup = {
  get(key: string): string | null;
  remove(key: string): void;
};

export const GROUP = 'group.com.funkfinger.bingo';

/** Nothing kept, nothing to remove: away from an iPhone, or a build without the module. */
const none: AppGroup = { get: () => null, remove: () => {} };

function deviceGroup(): AppGroup {
  if (Platform.OS !== 'ios') return none;
  try {
    // Required here, not imported, so nothing away from an iPhone ever loads it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const targets = require('@bacons/apple-targets') as typeof import('@bacons/apple-targets');
    const { ExtensionStorage } = targets;
    const storage = new ExtensionStorage(GROUP);
    return {
      get: (key) => storage.get(key) ?? null,
      remove: (key) => storage.remove(key),
    };
  } catch {
    return none;
  }
}

export const appGroup: AppGroup = deviceGroup();
