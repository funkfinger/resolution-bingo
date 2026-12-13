import * as Device from 'expo-haptics';

/**
 * What the phone lets you feel when something on the card happens
 * (`docs/design/design-spec.md`, "Celebrations"). The only file that talks to
 * `expo-haptics`; everything else takes a `Haptics`, so tests pass a fake.
 */
export type Haptics = {
  /** A dauber lands on a goal: light. */
  daub: () => void;
  /** A line is finished: a roll of heavy taps, one for each square in it. */
  bingo: () => void;
  /** The whole card is done: a longer roll, then the phone's own "success". */
  blackout: () => void;
};

/**
 * The phone only plays short taps, so a longer feel is a run of them. Jay
 * (2026-12-13): one medium tap for a bingo was too light, and should last longer.
 */
export const ROLL_GAP_MS = 80;
export const BINGO_TAPS = 5;
export const BLACKOUT_TAPS = 10;

/**
 * Never in the way: a phone that can't do it, or has it turned off, or a
 * browser, simply does nothing.
 */
function quietly(feel: () => Promise<void>): void {
  try {
    feel().catch(() => {});
  } catch {
    // Nothing to feel here.
  }
}

const heavy = () => quietly(() => Device.impactAsync(Device.ImpactFeedbackStyle.Heavy));

/** `taps` heavy taps, `ROLL_GAP_MS` apart; `then` after the last. */
function roll(taps: number, then?: () => void): void {
  for (let i = 0; i < taps; i++) setTimeout(heavy, i * ROLL_GAP_MS);
  if (then) setTimeout(then, taps * ROLL_GAP_MS);
}

export const deviceHaptics: Haptics = {
  daub: () => quietly(() => Device.impactAsync(Device.ImpactFeedbackStyle.Light)),
  bingo: () => roll(BINGO_TAPS),
  blackout: () =>
    roll(BLACKOUT_TAPS, () =>
      quietly(() => Device.notificationAsync(Device.NotificationFeedbackType.Success)),
    ),
};
