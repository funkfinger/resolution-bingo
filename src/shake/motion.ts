import { Accelerometer } from 'expo-sensors';
import { Platform } from 'react-native';

/** One reading of how the phone is being pushed, in g along each axis; at rest it reads 1 g. */
export type Reading = { x: number; y: number; z: number };

/**
 * The phone's motion (`docs/features/shake-for-an-idea.md`). The only file that talks to
 * `expo-sensors`; everything else takes a `Motion`, so tests pass a fake.
 */
export type Motion = {
  /** Calls `onReading` with each reading until the returned function is called. */
  listen: (onReading: (reading: Reading) => void) => () => void;
};

/** How often the phone is read while something is listening, in milliseconds. */
const EVERY_MS = 50;

/**
 * Never in the way: no accelerometer, or a browser (which would ask permission), means no
 * readings, and nothing else changes.
 */
export const deviceMotion: Motion = {
  listen: (onReading) => {
    if (Platform.OS === 'web') return () => {};
    try {
      Accelerometer.setUpdateInterval(EVERY_MS);
      const subscription = Accelerometer.addListener(onReading);
      return () => subscription.remove();
    } catch {
      return () => {};
    }
  },
};
