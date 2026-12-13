import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { InkSpecks, SPECKS, SPECKS_MS, specksFor } from './ink-specks';

let reduceMotion: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const specks = () => screen.queryAllByTestId('ink-speck');
const pass = (ms: number) =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(ms);
  });

describe('specksFor', () => {
  it('throws a few small drops all round, always the same way for a square', () => {
    const thrown = specksFor(6);
    expect(thrown).toHaveLength(SPECKS);
    expect(specksFor(6)).toEqual(thrown);
    expect(specksFor(7)).not.toEqual(thrown);
    for (const speck of thrown) {
      expect(speck.size).toBeGreaterThanOrEqual(3);
      expect(speck.size).toBeLessThanOrEqual(5);
      // From the blot's edge to a little past it.
      expect(speck.to).toBeGreaterThan(speck.from);
    }
    // One in each quarter of the way round.
    const quarters = new Set(
      thrown.map((speck) => Math.floor(((speck.angle % (2 * Math.PI)) / (Math.PI / 2)) % 4)),
    );
    expect(quarters.size).toBeGreaterThanOrEqual(3);
  });
});

describe('InkSpecks', () => {
  it('flicks the drops out in the ink colour, then is gone', async () => {
    await render(<InkSpecks index={3} width={64} height={80} color="red" />);
    await pass(0);
    expect(specks()).toHaveLength(SPECKS);
    expect(specks()[0]).toHaveStyle({ backgroundColor: 'red' });
    await pass(SPECKS_MS + 50);
    expect(specks()).toHaveLength(0);
  });

  it('throws nothing with reduced motion', async () => {
    reduceMotion.mockResolvedValue(true);
    await render(<InkSpecks index={3} width={64} height={80} color="red" />);
    await pass(0);
    expect(specks()).toHaveLength(0);
  });

  it('still throws if the reduced-motion setting cannot be read', async () => {
    reduceMotion.mockRejectedValue(new Error('nope'));
    await render(<InkSpecks index={3} width={64} height={80} color="red" />);
    await pass(0);
    expect(specks()).toHaveLength(SPECKS);
  });

  it('stops if the square goes before they land', async () => {
    const view = await render(<InkSpecks index={3} width={64} height={80} color="red" />);
    await pass(0);
    await view.unmount();
    await pass(SPECKS_MS);
  });
});
