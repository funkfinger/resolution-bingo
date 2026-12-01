import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { resetApp } from '@/reset';

import { RESET_COPY, ResetApp } from './reset-app';

jest.mock('@/reset', () => ({ resetApp: jest.fn() }));

const reset = jest.mocked(resetApp);
const client = {} as SupabaseClient;
let alert: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  reset.mockResolvedValue();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  alert.mockRestore();
});

async function renderReset(signedIn: boolean) {
  const onDone = jest.fn();
  await render(<ResetApp client={client} signedIn={signedIn} onDone={onDone} />);
  await userEvent.setup().press(screen.getByRole('button', { name: 'Reset app' }));
  const [title, message, buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
  return { onDone, title, message, buttons };
}

describe('ResetApp', () => {
  it('says what resetting does before anything is pressed', async () => {
    await render(<ResetApp client={client} signedIn={false} onDone={jest.fn()} />);
    expect(screen.getByRole('header', { name: 'Start over' })).toBeOnTheScreen();
    expect(screen.getByText(RESET_COPY.signedOut.about)).toBeOnTheScreen();
  });

  it('asks first, and does nothing until answered', async () => {
    const { onDone, title, message, buttons } = await renderReset(false);
    expect(title).toBe('Reset the app?');
    expect(message).toBe(RESET_COPY.signedOut.ask);
    expect(buttons.map((button) => [button.text, button.style])).toEqual([
      ['Keep everything', 'cancel'],
      ['Reset', 'destructive'],
    ]);
    expect(reset).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('resets on "Reset", then says it is done', async () => {
    const { onDone, buttons } = await renderReset(false);
    await act(async () => buttons[1].onPress?.());
    expect(reset).toHaveBeenCalledWith(client);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('keeping everything is only closing the question', async () => {
    const { buttons } = await renderReset(false);
    expect(buttons[0].onPress).toBeUndefined();
  });

  it('tells a signed-in person their board stays in their account', async () => {
    const { message } = await renderReset(true);
    expect(screen.getByText(RESET_COPY.signedIn.about)).toBeOnTheScreen();
    expect(message).toBe(RESET_COPY.signedIn.ask);
    expect(`${RESET_COPY.signedIn.about} ${message}`).toMatch(/stays (safe )?in your account/);
  });

  it('says so kindly if it could not reset, and can be tried again', async () => {
    reset.mockRejectedValueOnce(new Error('disk'));
    const { onDone, buttons } = await renderReset(false);
    await act(async () => buttons[1].onPress?.());
    expect(screen.getByText('That didn’t work. Want to try again?')).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();

    await act(async () => buttons[1].onPress?.());
    expect(screen.queryByText('That didn’t work. Want to try again?')).not.toBeOnTheScreen();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
