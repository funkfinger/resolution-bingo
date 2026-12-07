import * as Device from 'expo-haptics';

/**
 * What the phone lets you feel when something on the card happens
 * (`docs/design/design-spec.md`, "Celebrations"). The only file that talks to
 * `expo-haptics`; everything else takes a `Haptics`, so tests pass a fake.
 */
export type Haptics = {
  /** A dauber lands on a goal: light. */
  daub: () => void;
  /** A line is finished: medium. */
  bingo: () => void;
  /** The whole card is done: the phone's own "success". */
  blackout: () => void;
};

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

export const deviceHaptics: Haptics = {
  daub: () => quietly(() => Device.impactAsync(Device.ImpactFeedbackStyle.Light)),
  bingo: () => quietly(() => Device.impactAsync(Device.ImpactFeedbackStyle.Medium)),
  blackout: () => quietly(() => Device.notificationAsync(Device.NotificationFeedbackType.Success)),
};
