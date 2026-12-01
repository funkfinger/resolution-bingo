import { render, screen } from '@testing-library/react-native';
import { Text, useWindowDimensions } from 'react-native';

import { PHONE_WIDTH, useWideMargin, wideMargin } from './layout';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const atWidth = (width: number) =>
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 1000, scale: 2, fontScale: 1 });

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
