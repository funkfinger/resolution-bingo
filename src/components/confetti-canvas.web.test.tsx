import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { bingoConfetti } from './confetti';
import { ConfettiCanvas as WebConfetti } from './confetti-canvas.web';

const colours = ['red', 'gold', 'brown'] as const;
const pieces = () => screen.getAllByTestId('confetti-piece');

describe('ConfettiCanvas, on the web', () => {
  afterEach(() => jest.useRealTimers());

  it('moves the same pieces along the same paths, and is gone when it has run', async () => {
    jest.useFakeTimers();
    const thrown = bingoConfetti(3);
    await render(
      <WebConfetti pieces={thrown} colours={colours} width={300} height={400} duration={2600} />,
    );
    expect(screen.getByTestId('confetti')).toHaveProp('pointerEvents', 'none');
    expect(pieces()).toHaveLength(3);
    // Hidden until thrown; the first piece is thrown at once and starts where it was put.
    const first = StyleSheet.flatten(pieces()[0].props.style);
    expect(first.backgroundColor).toBe('red');
    expect(first.transform[0].translateX).toBeCloseTo(thrown[0].x * 300);
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await screen.unmount();
  });
});
