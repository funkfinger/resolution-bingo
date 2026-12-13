import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet, Text } from 'react-native';

import { BOUNCE_TO, BouncingBlot, DROP_FROM, LandingBlot, SittingBlot } from './landing-blot';
import { BOUNCE_MS } from './sweep';

let reduceMotion: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const blot = () => StyleSheet.flatten(screen.getByTestId('blot').props.style);
const settle = (ms: number) =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(ms);
  });

describe('LandingBlot', () => {
  it('starts out of sight and a little too big, turned like any blot', async () => {
    await render(
      <LandingBlot testID="blot" turn={-3} style={{ backgroundColor: 'red' }}>
        <Text>Fly a kite</Text>
      </LandingBlot>,
    );
    expect(screen.getByText('Fly a kite')).toBeOnTheScreen();
    expect(blot()).toMatchObject({
      backgroundColor: 'red',
      opacity: 0,
      transform: [{ rotate: '-3deg' }, { scale: DROP_FROM }],
    });
  });

  it('says when it has landed', async () => {
    const onLanded = jest.fn();
    await render(<LandingBlot testID="blot" turn={2} style={{}} onLanded={onLanded} />);
    expect(onLanded).not.toHaveBeenCalled();
    await settle(3000);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it('only fades in with reduced motion', async () => {
    reduceMotion.mockResolvedValue(true);
    const onLanded = jest.fn();
    await render(<LandingBlot testID="blot" turn={2} style={{}} onLanded={onLanded} />);
    await settle(0);
    // Its size from the start, before the fade is over.
    expect(blot().transform[1].scale).toBe(1);
    expect(onLanded).not.toHaveBeenCalled();
    await settle(200);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it('still drops if the reduced-motion setting cannot be read', async () => {
    reduceMotion.mockRejectedValue(new Error('nope'));
    const onLanded = jest.fn();
    await render(<LandingBlot testID="blot" turn={2} style={{}} onLanded={onLanded} />);
    await settle(3000);
    expect(onLanded).toHaveBeenCalledTimes(1);
  });

  it('says nothing if it is taken away before it lands', async () => {
    const onLanded = jest.fn();
    const view = await render(
      <LandingBlot testID="blot" turn={2} style={{}} onLanded={onLanded} />,
    );
    await view.unmount();
    await settle(3000);
    expect(onLanded).not.toHaveBeenCalled();
  });
});

describe('SittingBlot', () => {
  it('is simply there', async () => {
    await render(
      <SittingBlot testID="blot" turn={2} style={{ backgroundColor: 'red' }}>
        <Text>Fly a kite</Text>
      </SittingBlot>,
    );
    expect(screen.getByText('Fly a kite')).toBeOnTheScreen();
    expect(blot()).toEqual({ backgroundColor: 'red' });
  });
});

describe('BouncingBlot', () => {
  const bounce = () =>
    render(
      <BouncingBlot testID="blot" turn={4} style={{ backgroundColor: 'red' }}>
        <Text>Fly a kite</Text>
      </BouncingBlot>,
    );
  /** Where the blot's size is asked to go, in order. */
  const sizes = (timing: jest.SpyInstance) =>
    timing.mock.calls.map(([, config]) => [config.toValue, config.duration]);

  it('swells a little as the sweep reaches it, then settles back', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await bounce();
    expect(blot()).toMatchObject({
      backgroundColor: 'red',
      transform: [{ rotate: '4deg' }, { scale: 1 }],
    });
    await settle(BOUNCE_MS);
    expect(sizes(timing)).toEqual([
      [BOUNCE_TO, BOUNCE_MS / 2],
      [1, BOUNCE_MS / 2],
    ]);
    expect(blot().transform[1].scale).toBe(1);
  });

  it('stays still with reduced motion', async () => {
    reduceMotion.mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    await bounce();
    await settle(BOUNCE_MS);
    expect(timing).not.toHaveBeenCalled();
  });

  it('stops if it goes before it has finished', async () => {
    await bounce();
    await screen.unmount();
    await settle(BOUNCE_MS);
  });
});
