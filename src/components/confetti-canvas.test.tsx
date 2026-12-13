import { render, screen } from '@testing-library/react-native';

import { bingoConfetti } from './confetti';
import { ConfettiCanvas } from './confetti-canvas';

const colours = ['red', 'gold', 'brown'] as const;
const pieces = () => screen.getAllByTestId('confetti-piece');

describe('ConfettiCanvas, on a phone (Skia)', () => {
  it('draws every piece on one canvas that takes no touches', async () => {
    await render(
      <ConfettiCanvas
        pieces={bingoConfetti()}
        colours={colours}
        width={300}
        height={400}
        duration={2600}
      />,
    );
    expect(screen.getByTestId('confetti')).toHaveProp('pointerEvents', 'none');
    expect(pieces()).toHaveLength(bingoConfetti().length);
  });
});
