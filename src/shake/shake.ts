import { useEffect, useRef } from 'react';

import { deviceMotion, type Motion, type Reading } from '@/shake/motion';

/** A jolt: a push at least this much harder than a still phone feels (1 g), in g. */
export const JOLT_G = 1.2;
/** A shake is this many jolts within `WITHIN_MS`. */
export const JOLTS = 3;
export const WITHIN_MS = 800;
/** After a shake, the phone is left alone this long, so one shake gives one idea. */
export const REST_MS = 1000;

/**
 * Tells a shake from the bumps of being carried: several hard jolts close together. Feed it
 * readings with the time they came; it says yes once per shake.
 */
export function shakeDetector() {
  let jolts: number[] = [];
  let quietUntil = -Infinity;
  return (reading: Reading, now: number): boolean => {
    if (now < quietUntil) return false;
    const force = Math.sqrt(reading.x ** 2 + reading.y ** 2 + reading.z ** 2);
    if (force - 1 < JOLT_G) return false;
    jolts = [...jolts.filter((at) => now - at < WITHIN_MS), now];
    if (jolts.length < JOLTS) return false;
    jolts = [];
    quietUntil = now + REST_MS;
    return true;
  };
}

/**
 * Calls `onShake` when the phone is shaken, while `listening`. The phone is read only then.
 * Tests pass a fake `Motion`.
 */
export function useShake(onShake: () => void, listening = true, motion: Motion = deviceMotion) {
  const latest = useRef(onShake);
  useEffect(() => {
    latest.current = onShake;
  });
  useEffect(() => {
    if (!listening) return;
    const shaken = shakeDetector();
    return motion.listen((reading) => {
      if (shaken(reading, Date.now())) latest.current();
    });
  }, [listening, motion]);
}
