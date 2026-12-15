import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { HOLD_MS, SEAL_COPY, SealButton, TICK_MS } from './seal-button';

async function renderStamp(empties: number) {
  const onSeal = jest.fn();
  const onHolding = jest.fn();
  const onTick = jest.fn();
  await render(
    <SealButton empties={empties} onSeal={onSeal} onHolding={onHolding} onTick={onTick} />,
  );
  return { stamp: screen.getByRole('button', { name: SEAL_COPY.name }), onSeal, onHolding, onTick };
}

let alert: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  alert.mockRestore();
});

/** The question's buttons, by their words. */
function answers(): Record<string, AlertButton> {
  const [, , buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
  return Object.fromEntries(buttons.map((button) => [button.text, button]));
}

describe('SealButton', () => {
  it('seals the card when it is held long enough, with taps felt along the way', async () => {
    const { stamp, onSeal, onHolding, onTick } = await renderStamp(0);
    expect(screen.getByText(SEAL_COPY.hold)).toBeOnTheScreen();
    await fireEvent(stamp, 'pressIn');
    expect(onHolding).toHaveBeenLastCalledWith(true);
    expect(screen.getByText(SEAL_COPY.holding)).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(HOLD_MS - 1));
    expect(onSeal).not.toHaveBeenCalled();
    expect(onTick).toHaveBeenCalledTimes(HOLD_MS / TICK_MS);
    await act(async () => jest.advanceTimersByTime(1));
    expect(onSeal).toHaveBeenCalledTimes(1);
    expect(onHolding).toHaveBeenLastCalledWith(false);
    expect(screen.getByText(SEAL_COPY.hold)).toBeOnTheScreen();
    // Letting go afterwards changes nothing.
    await fireEvent(stamp, 'pressOut');
    expect(onSeal).toHaveBeenCalledTimes(1);
  });

  it('does nothing when let go too early', async () => {
    const { stamp, onSeal, onHolding } = await renderStamp(2);
    await fireEvent(stamp, 'pressIn');
    await act(async () => jest.advanceTimersByTime(HOLD_MS / 2));
    await fireEvent(stamp, 'pressOut');
    expect(onHolding).toHaveBeenLastCalledWith(false);
    await act(async () => jest.advanceTimersByTime(HOLD_MS * 2));
    expect(onSeal).not.toHaveBeenCalled();
    expect(screen.getByText(SEAL_COPY.hold)).toBeOnTheScreen();
  });

  it('seals a full card at once, with no question', async () => {
    const { stamp, onSeal } = await renderStamp(0);
    await fireEvent(stamp, 'pressIn');
    await act(async () => jest.advanceTimersByTime(HOLD_MS));
    expect(alert).not.toHaveBeenCalled();
    expect(onSeal).toHaveBeenCalledTimes(1);
  });

  it('asks first when squares are empty, and seals only on "Seal it"', async () => {
    const { stamp, onSeal } = await renderStamp(2);
    await fireEvent(stamp, 'pressIn');
    await act(async () => jest.advanceTimersByTime(HOLD_MS));
    expect(alert).toHaveBeenCalledWith(
      'Seal it with empty squares?',
      'Your card has 2 empty squares. Seal it now and they will turn into free squares. Do you want to go on?',
      expect.any(Array),
    );
    expect(onSeal).not.toHaveBeenCalled();
    answers()[SEAL_COPY.yes].onPress?.();
    expect(onSeal).toHaveBeenCalledTimes(1);
  });

  it('backs out of sealing on "Keep filling"', async () => {
    const { stamp, onSeal } = await renderStamp(1);
    await fireEvent(stamp, 'pressIn');
    await act(async () => jest.advanceTimersByTime(HOLD_MS));
    const keep = answers()[SEAL_COPY.no];
    expect(keep.style).toBe('cancel');
    keep.onPress?.();
    expect(onSeal).not.toHaveBeenCalled();
    expect(screen.getByText(SEAL_COPY.hold)).toBeOnTheScreen();
  });

  it('asks VoiceOver the same question, saying what happens to empty squares', async () => {
    const { stamp, onSeal } = await renderStamp(2);
    expect(stamp.props.accessibilityHint).toBe(
      'Hold to seal your card. 2 empty squares will become free squares.',
    );
    await fireEvent(stamp, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(onSeal).not.toHaveBeenCalled();
    answers()[SEAL_COPY.yes].onPress?.();
    expect(onSeal).toHaveBeenCalledTimes(1);
  });

  it('words what sealing does for one, several or no empty squares', () => {
    expect(SEAL_COPY.sealing(1)).toBe('Sealing: 1 empty square will become a free square.');
    expect(SEAL_COPY.sealing(3)).toBe('Sealing: 3 empty squares will become free squares.');
    expect(SEAL_COPY.sealing(0)).toBe('Sealing your card…');
    expect(SEAL_COPY.hint(0)).toBe('Hold to seal your card. You can unseal it any time.');
    expect(SEAL_COPY.ask(1)).toBe(
      'Your card has 1 empty square. Seal it now and it will turn into a free square. Do you want to go on?',
    );
  });
});
