import { fireEvent, render, screen } from '@testing-library/react-native';

import { BoardBanner, progressLine } from './board-banner';

describe('progressLine', () => {
  it('gives the goals done out of the goals there are', () => {
    expect(progressLine({ done: 7, goals: 24, bingos: 0 })).toBe('7 of 24 done');
  });

  it('adds one bingo', () => {
    expect(progressLine({ done: 7, goals: 24, bingos: 1 })).toBe('7 of 24 done • 1 bingo');
  });

  it('counts several bingos', () => {
    expect(progressLine({ done: 12, goals: 25, bingos: 3 })).toBe('12 of 25 done • 3 bingos');
  });
});

describe('BoardBanner', () => {
  it('is the heading of the screen', async () => {
    await render(<BoardBanner />);
    expect(screen.getByRole('header', { name: 'My bingo board' })).toBeOnTheScreen();
  });

  it('scales with the width it is given', async () => {
    await render(<BoardBanner />);
    const banner = screen.getByRole('header');
    const full = banner.props.style.find((style: { height?: number }) => style.height).height;
    await fireEvent(banner, 'layout', { nativeEvent: { layout: { width: 174 } } });
    const half = screen
      .getByRole('header')
      .props.style.find((style: { height?: number }) => style.height).height;
    expect(half).toBeLessThan(full);
    expect(half).toBeGreaterThan(full / 2 - 2);
  });
});
