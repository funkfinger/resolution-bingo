import { JOLTS, REST_MS, WITHIN_MS, shakeDetector } from './shake';

const still = { x: 0, y: 0, z: -1 };
const jolt = { x: 2.6, y: 0.4, z: -1 };

describe('shakeDetector', () => {
  it('says nothing for a phone lying still or being carried', () => {
    const shaken = shakeDetector();
    expect(shaken(still, 0)).toBe(false);
    expect(shaken({ x: 0.6, y: 0.3, z: -1.2 }, 50)).toBe(false);
    // One bump, then another well after: not a shake.
    expect(shaken(jolt, 100)).toBe(false);
    expect(shaken(jolt, 100 + WITHIN_MS + 1)).toBe(false);
  });

  it('says yes for a few hard jolts close together', () => {
    const shaken = shakeDetector();
    const answers = Array.from({ length: JOLTS }, (_, k) => shaken(jolt, k * 100));
    expect(answers).toEqual([...Array(JOLTS - 1).fill(false), true]);
  });

  it('gives one yes for one shake, and listens again after a rest', () => {
    const shaken = shakeDetector();
    for (let k = 0; k < JOLTS; k++) shaken(jolt, k * 100);
    const shaking = Array.from({ length: 6 }, (_, k) => shaken(jolt, 300 + k * 100));
    expect(shaking).not.toContain(true);
    const later = 200 + REST_MS + 50;
    expect(Array.from({ length: JOLTS }, (_, k) => shaken(jolt, later + k * 100))).toContain(true);
  });
});
