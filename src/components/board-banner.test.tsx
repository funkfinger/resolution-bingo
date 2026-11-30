import { fireEvent, render, screen } from '@testing-library/react-native';

import { BoardBanner, bannerLine } from './board-banner';

describe('bannerLine', () => {
  it('gives the year and the goals done', () => {
    expect(bannerLine({ year: 2027, done: 7, goals: 24, bingos: 0 })).toBe(
      'My year • 2027 • 7 of 24 done',
    );
  });

  it('adds one bingo', () => {
    expect(bannerLine({ year: 2027, done: 7, goals: 24, bingos: 1 })).toMatch(/ • 1 bingo$/);
  });

  it('counts several bingos', () => {
    expect(bannerLine({ year: 2027, done: 12, goals: 25, bingos: 3 })).toMatch(/ • 3 bingos$/);
  });
});

describe('BoardBanner', () => {
  const props = { year: 2027, done: 4, goals: 24, bingos: 1 };

  it('is the heading of the screen', async () => {
    await render(<BoardBanner {...props} />);
    expect(screen.getByRole('header', { name: 'My bingo board' })).toBeOnTheScreen();
  });

  it('shows the line under the banner and reads it without the dots', async () => {
    await render(<BoardBanner {...props} />);
    expect(screen.getByText('My year • 2027 • 4 of 24 done • 1 bingo')).toBeOnTheScreen();
    expect(screen.getByLabelText('My year, 2027, 4 of 24 done, 1 bingo')).toBeOnTheScreen();
  });

  it('scales the letters with the width it is given', async () => {
    await render(<BoardBanner {...props} />);
    const banner = screen.getByRole('header');
    expect(banner).toHaveStyle({ height: 96 });
    await fireEvent(banner, 'layout', { nativeEvent: { layout: { width: 174 } } });
    expect(screen.getByRole('header')).toHaveStyle({ height: 48 });
  });
});
