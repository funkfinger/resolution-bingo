import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

/** What this copy of the app is: the version, and which code it is running. */
export type Release = {
  /** The app's version, e.g. "1.0.1". null where there is none (a browser in development). */
  version: string | null;
  /** The number of the over-the-air update's code, counted on its branch. null if not known. */
  update: string | null;
  /** The commit that code was made from. null if not known. */
  commit: string | null;
  /** When the update running now was published. null when the build's own code is running. */
  updatedAt: Date | null;
};

/** What CI put into the code when it published it; empty or missing otherwise. */
type Stamped = { update?: string; commit?: string };

/**
 * Reads what this copy of the app is. The only place that asks Expo; the words
 * are made by `describeRelease`, which takes a `Release`, so tests pass their own.
 *
 * The update's number and commit are put into the code when CI publishes it
 * (`.github/workflows/ci.yml`); a store build's own code has neither. They are
 * fixed when the code is bundled, so tests hand in their own.
 */
export function readRelease(
  stamped: Stamped = {
    update: process.env.EXPO_PUBLIC_UPDATE_NUMBER,
    commit: process.env.EXPO_PUBLIC_COMMIT,
  },
): Release {
  return {
    version: Constants.expoConfig?.version ?? null,
    update: stamped.update || null,
    commit: stamped.commit || null,
    updatedAt: Updates.isEmbeddedLaunch ? null : Updates.createdAt,
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "5 Dec 2026", in the phone's own time zone. */
const day = (date: Date) => `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;

/**
 * The lines shown at the foot of Account and Connect!: the version, then which
 * code is running. For telling one phone's copy from another's, not for reading.
 *
 *   Funkfinger Bingo 1.0.1
 *   Update 197 · 5 Dec 2026 · a63b68d
 */
export function describeRelease(name: string, release: Release): string[] {
  const code = [
    release.update === null ? null : `Update ${release.update}`,
    release.updatedAt === null ? null : day(release.updatedAt),
    release.commit === null ? null : release.commit.slice(0, 7),
  ].filter((part) => part !== null);
  return [
    release.version === null ? name : `${name} ${release.version}`,
    // A store build running the code it came with has nothing more to say.
    code.length === 0 ? 'As installed' : code.join(' · '),
  ];
}
