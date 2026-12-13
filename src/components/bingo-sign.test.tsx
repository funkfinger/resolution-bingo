import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { BINGO_PIECES, BLACKOUT_PIECES } from './confetti';
import { BingoSign, LETTER_SIZE, SIGN_MS, SIGN_WIDTH } from './bingo-sign';

const hidden = { includeHiddenElements: true };
const letters = (text: string) => screen.queryAllByText(text, hidden);
const confetti = () => screen.queryAllByTestId('confetti-piece', hidden);

/** The card the sign is over has been measured: the confetti knows where to fall. */
async function measured() {
  const over = screen.getByTestId('bingo-sign', hidden).parent!;
  await fireEvent(over, 'layout', { nativeEvent: { layout: { width: 320, height: 420 } } });
}

let reduceMotion: jest.SpyInstance;
let announce: jest.SpyInstance;

beforeEach(() => {
  reduceMotion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('BingoSign', () => {
  it('shows the sign with confetti falling', async () => {
    await render(<BingoSign text="BINGO!" onDone={jest.fn()} />);
    await waitFor(() => expect(letters('BINGO!')).not.toHaveLength(0));
    // Nowhere to fall until the card is measured.
    expect(confetti()).toHaveLength(0);
    await measured();
    expect(confetti()).toHaveLength(BINGO_PIECES);
  });

  it('throws more for a blackout', async () => {
    await render(<BingoSign text="BLACKOUT!" onDone={jest.fn()} />);
    await waitFor(() => expect(letters('BLACKOUT!')).not.toHaveLength(0));
    await measured();
    expect(confetti()).toHaveLength(BLACKOUT_PIECES);
  });

  it('sets the long word smaller', async () => {
    await render(<BingoSign text="BLACKOUT!" onDone={jest.fn()} />);
    await waitFor(() => expect(letters('BLACKOUT!')).not.toHaveLength(0));
    for (const layer of letters('BLACKOUT!')) {
      expect(StyleSheet.flatten(layer.props.style).fontSize).toBe(LETTER_SIZE['BLACKOUT!']);
    }
  });

  it('leaves stripes showing each side of either word, even a tenth wider on a phone', () => {
    // Alfa Slab One's widths, measured in a browser; a phone draws them about 10% wider.
    const em = { 'BINGO!': 259.2 / 64, 'BLACKOUT!': 256.9 / 40 };
    const inside = SIGN_WIDTH - 2 * 4;
    for (const word of ['BINGO!', 'BLACKOUT!'] as const) {
      const wide = em[word] * LETTER_SIZE[word] * 1.1 + 2 * 2 + 3;
      expect((inside - wide) / 2).toBeGreaterThanOrEqual(20);
    }
  });

  it('says it out loud for a screen reader, which cannot see the sign', async () => {
    await render(<BingoSign text="BINGO!" onDone={jest.fn()} />);
    expect(announce).toHaveBeenCalledWith('Bingo!');
  });

  it('can say blackout instead', async () => {
    await render(<BingoSign text="BLACKOUT!" onDone={jest.fn()} />);
    await waitFor(() => expect(letters('BLACKOUT!')).not.toHaveLength(0));
    expect(announce).toHaveBeenCalledWith('Blackout!');
  });

  it('takes no touches', async () => {
    await render(<BingoSign text="BINGO!" onDone={jest.fn()} />);
    await waitFor(() => expect(letters('BINGO!')).not.toHaveLength(0));
    const sign = screen.getByTestId('bingo-sign', { includeHiddenElements: true });
    expect(sign.parent).toHaveProp('pointerEvents', 'none');
  });

  it.each([['reduced motion is on', () => reduceMotion.mockResolvedValue(true)]])(
    'only fades, with no confetti, when %s',
    async (_case, arrange) => {
      arrange();
      await render(<BingoSign text="BINGO!" onDone={jest.fn()} />);
      await waitFor(() => expect(letters('BINGO!')).not.toHaveLength(0));
      await measured();
      expect(confetti()).toHaveLength(0);
      const sign = screen.getByTestId('bingo-sign', { includeHiddenElements: true });
      expect(sign).toHaveStyle({ transform: [] });
    },
  );

  it('still plays if the reduced-motion setting cannot be read', async () => {
    reduceMotion.mockRejectedValue(new Error('nope'));
    await render(<BingoSign text="BINGO!" onDone={jest.fn()} />);
    await waitFor(() => expect(letters('BINGO!')).not.toHaveLength(0));
    await measured();
    expect(confetti()).toHaveLength(BINGO_PIECES);
  });

  it('tells its parent when it has faded', async () => {
    jest.useFakeTimers();
    const onDone = jest.fn();
    await render(<BingoSign text="BINGO!" onDone={onDone} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(SIGN_MS + 500);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
