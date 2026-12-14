import { act, fireEvent, render, screen } from '@testing-library/react-native';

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

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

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

  it('seals at once for VoiceOver, saying what happens to empty squares', async () => {
    const { stamp, onSeal } = await renderStamp(2);
    expect(stamp.props.accessibilityHint).toBe(
      'Hold to seal your card. 2 empty squares will become free squares.',
    );
    await fireEvent(stamp, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
    expect(onSeal).toHaveBeenCalledTimes(1);
  });

  it('words what sealing does for one, several or no empty squares', () => {
    expect(SEAL_COPY.sealing(1)).toBe('Sealing: 1 empty square will become a free square.');
    expect(SEAL_COPY.sealing(3)).toBe('Sealing: 3 empty squares will become free squares.');
    expect(SEAL_COPY.sealing(0)).toBe('Sealing your card…');
    expect(SEAL_COPY.hint(0)).toBe('Hold to seal your card. You can unseal it any time.');
  });
});
