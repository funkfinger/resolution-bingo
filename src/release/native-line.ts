/**
 * The rules that keep the version number honest about the native side of the
 * app (`docs/decisions.md`, 2026-12-05). Used by `scripts/native-line.mjs`,
 * which CI runs; no imports, so plain Node can load this file as it is.
 *
 * The runtime fingerprint is a hash of everything native. Over-the-air updates
 * only reach builds with the same one. `native-fingerprint.txt` records it.
 */

export const FINGERPRINT_FILE = 'native-fingerprint.txt';

/** The branch a change is going into, as it stands. */
export type Base = {
  branch: string;
  recorded: string;
  version: string;
  /**
   * Whether a store build of the base's version exists (a `v<version>-build<n>`
   * tag, `docs/release.md`). Until one does, no phone runs that native side.
   */
  built: boolean;
};

export type Facts = {
  /** The fingerprint of the code as it is. */
  actual: string;
  /** What the fingerprint file says. */
  recorded: string;
  /** `expo.version` in `app.json`. */
  version: string;
  /** null when there is nothing to compare with (a push, a first run). */
  base: Base | null;
};

/** The first two numbers of a version: "1.0.3" gives [1, 0]. */
export function line(version: string): [number, number] {
  const match = /^(\d+)\.(\d+)\.\d+$/.exec(version);
  if (!match) throw new Error(`Not a version like 1.0.0: ${version}`);
  return [Number(match[1]), Number(match[2])];
}

function isAhead(version: string, base: string): boolean {
  const [major, minor] = line(version);
  const [baseMajor, baseMinor] = line(base);
  return major > baseMajor || (major === baseMajor && minor > baseMinor);
}

/**
 * What is wrong, in words, or an empty list.
 *
 * - The file always says what the code really is.
 * - On main, when it changes, the version's second number goes up with it.
 * - On a `release/x.y` branch it never changes, or the branch would publish
 *   updates no phone on that line can receive.
 * - A version with no build yet may take more native changes under the same
 *   number: no phone has its native side, so nothing is cut off (2026-12-10).
 *
 * The second number may also go up with no native change (a database change
 * older code cannot live with); that is not this check's business.
 */
export function problems({ actual, recorded, version, base }: Facts): string[] {
  if (actual !== recorded) {
    return [
      `The native side changed: the fingerprint is ${actual}, but ${FINGERPRINT_FILE} says ${recorded}. ` +
        'If that is meant, run "node scripts/native-line.mjs --write" and raise the second number of expo.version in app.json.',
    ];
  }
  if (base === null || base.recorded === recorded) return [];
  if (base.branch.startsWith('release/')) {
    return [
      `${base.branch} keeps one native side for good, and this changes it. ` +
        'A native change belongs on main, in the next version.',
    ];
  }
  if (!base.built && version === base.version) return [];
  if (!isAhead(version, base.version)) {
    return [
      `The native side changed but the version is still ${version} (${base.branch} has ${base.version}). ` +
        `Raise the second number of expo.version in app.json in this same pull request (${base.version} has been built).`,
    ];
  }
  return [];
}
