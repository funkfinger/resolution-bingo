import { render, screen } from '@testing-library/react-native';
import { Text, useWindowDimensions } from 'react-native';

import { boardColumn, PHONE_WIDTH, useBoardMargin, useWideMargin, wideMargin } from './layout';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const atWidth = (width: number, height = 1000) =>
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height, scale: 2, fontScale: 1 });

describe('wideMargin', () => {
  it('is nothing on any phone', () => {
    expect(wideMargin(320)).toBe(0);
    expect(wideMargin(390)).toBe(0);
    expect(wideMargin(PHONE_WIDTH)).toBe(0);
  });

  it('leaves a phone-wide column in the middle of an iPad', () => {
    // iPad mini, 11-inch and 13-inch, in portrait.
    for (const width of [744, 834, 1032]) {
      expect(width - 2 * wideMargin(width)).toBe(PHONE_WIDTH);
    }
  });

  it('is a whole number of points, never making the column narrower than a phone', () => {
    expect(wideMargin(745)).toBe(152);
    expect(745 - 2 * wideMargin(745)).toBeGreaterThanOrEqual(PHONE_WIDTH);
  });
});

describe('useWideMargin', () => {
  function Margin() {
    return <Text>{`margin ${useWideMargin()}`}</Text>;
  }

  it('follows the window', async () => {
    atWidth(390);
    const { rerender } = await render(<Margin />);
    expect(screen.getByText('margin 0')).toBeTruthy();

    atWidth(834);
    await rerender(<Margin />);
    expect(screen.getByText('margin 197')).toBeTruthy();
  });
});

describe('boardColumn', () => {
  it('is the whole window on any phone', () => {
    // iPhone SE, iPhone 17, iPhone 17 Pro Max.
    for (const [width, height] of [
      [320, 568],
      [402, 874],
      [440, 956],
    ]) {
      expect(boardColumn(width, height)).toBe(width);
    }
  });

  it('is half as wide as a tall window is high, so the card reaches the bottom', () => {
    expect(boardColumn(820, 1180)).toBe(590);
    expect(boardColumn(1024, 1366)).toBe(683);
  });

  it('is never narrower than a phone column on a short, wide window', () => {
    expect(boardColumn(1180, 820)).toBe(PHONE_WIDTH);
  });
});

describe('useBoardMargin', () => {
  function Margin() {
    return <Text>{`margin ${useBoardMargin()}`}</Text>;
  }

  it('follows the window', async () => {
    atWidth(402, 874);
    const { rerender } = await render(<Margin />);
    expect(screen.getByText('margin 0')).toBeTruthy();

    atWidth(820, 1180);
    await rerender(<Margin />);
    expect(screen.getByText('margin 115')).toBeTruthy();
  });
});
