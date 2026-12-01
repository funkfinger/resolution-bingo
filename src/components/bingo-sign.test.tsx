import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { BingoSign, SIGN_MS } from './bingo-sign';

const letters = (text: string) => screen.queryAllByText(text, { includeHiddenElements: true });
const confetti = () => screen.queryAllByTestId('confetti', { includeHiddenElements: true });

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
    expect(confetti()).toHaveLength(20);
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
      expect(confetti()).toHaveLength(0);
      const sign = screen.getByTestId('bingo-sign', { includeHiddenElements: true });
      expect(sign).toHaveStyle({ transform: [] });
    },
  );

  it('still plays if the reduced-motion setting cannot be read', async () => {
    reduceMotion.mockRejectedValue(new Error('nope'));
    await render(<BingoSign text="BINGO!" onDone={jest.fn()} />);
    await waitFor(() => expect(confetti()).toHaveLength(20));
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
