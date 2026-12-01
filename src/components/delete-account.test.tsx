import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { confirmWithApple } from '@/account/apple-sign-in';
import { deleteAccount } from '@/account/delete-account';

import { ALERT_CLOSE_MS, DELETE_ACCOUNT_COPY, DeleteAccount } from './delete-account';

jest.mock('@/account/delete-account', () => ({ deleteAccount: jest.fn() }));
jest.mock('@/account/apple-sign-in', () => ({ confirmWithApple: jest.fn() }));

const remove = jest.mocked(deleteAccount);
const confirm = jest.mocked(confirmWithApple);
const client = {} as SupabaseClient;
let alert: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  remove.mockResolvedValue();
  confirm.mockResolvedValue({ code: 'apple-code' });
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  alert.mockRestore();
});

const press = () =>
  userEvent.setup().press(screen.getByRole('button', { name: 'Delete my account' }));

async function renderDelete() {
  const onDone = jest.fn();
  await render(<DeleteAccount client={client} onDone={onDone} alertCloseMs={0} />);
  await press();
  const [title, message, buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
  return { onDone, title, message, buttons };
}

describe('DeleteAccount', () => {
  it('says what goes, and that it is for good, before anything is pressed', async () => {
    await render(<DeleteAccount client={client} onDone={jest.fn()} />);
    expect(screen.getByRole('header', { name: 'Delete my account' })).toBeOnTheScreen();
    expect(screen.getByText(DELETE_ACCOUNT_COPY.about)).toBeOnTheScreen();
    for (const thing of ['board', 'name', 'invite code', 'friends', 'cheer']) {
      expect(DELETE_ACCOUNT_COPY.about).toContain(thing);
    }
    expect(DELETE_ACCOUNT_COPY.about).toContain('can’t be undone');
    expect(screen.getByText(DELETE_ACCOUNT_COPY.apple)).toBeOnTheScreen();
  });

  it('asks first, and does nothing until answered', async () => {
    const { onDone, title, message, buttons } = await renderDelete();
    expect(title).toBe('Delete your account?');
    expect(message).toBe(DELETE_ACCOUNT_COPY.ask);
    expect(message).toContain('can’t be undone');
    expect(buttons.map((button) => [button.text, button.style])).toEqual([
      ['Keep my account', 'cancel'],
      ['Delete', 'destructive'],
    ]);
    expect(remove).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('keeping the account is only closing the question', async () => {
    const { buttons } = await renderDelete();
    expect(buttons[0].onPress).toBeUndefined();
  });

  it('deletes on "Delete", then says it is done', async () => {
    const { onDone, buttons } = await renderDelete();
    await act(async () => buttons[1].onPress?.());
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(client, 'apple-code', undefined);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('says it will ask Apple, and how to tidy up by hand if that fails', async () => {
    await render(<DeleteAccount client={client} onDone={jest.fn()} />);
    expect(DELETE_ACCOUNT_COPY.apple).toContain('confirm with Apple');
    expect(DELETE_ACCOUNT_COPY.apple).toContain('Settings');
  });

  it('deletes nothing if the person closes Apple’s sheet', async () => {
    confirm.mockResolvedValueOnce({ cancelled: true });
    const { onDone, buttons } = await renderDelete();
    await act(async () => buttons[1].onPress?.());
    expect(remove).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.queryByText(DELETE_ACCOUNT_COPY.working)).not.toBeOnTheScreen();
    expect(screen.queryByText(DELETE_ACCOUNT_COPY.failed)).not.toBeOnTheScreen();

    // And it can be started again.
    await press();
    expect(alert).toHaveBeenCalledTimes(2);
  });

  it('still deletes when Apple gives no code', async () => {
    confirm.mockResolvedValueOnce({ code: null, why: 'ERR_REQUEST_UNKNOWN' });
    const { onDone, buttons } = await renderDelete();
    await act(async () => buttons[1].onPress?.());
    expect(remove).toHaveBeenCalledWith(client, null, 'ERR_REQUEST_UNKNOWN');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('lets the question close before showing Apple’s sheet', async () => {
    jest.useFakeTimers();
    try {
      const onDone = jest.fn();
      await render(<DeleteAccount client={client} onDone={onDone} />);
      await userEvent
        .setup({ advanceTimers: jest.advanceTimersByTime })
        .press(screen.getByRole('button', { name: 'Delete my account' }));
      const buttons = (alert.mock.calls[0] as [string, string, AlertButton[]])[2];
      await act(async () => buttons[1].onPress?.());
      expect(confirm).not.toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTimeAsync(ALERT_CLOSE_MS));
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(onDone).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('says it is working, and ignores another tap meanwhile', async () => {
    let finish = () => {};
    remove.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
    const { onDone, buttons } = await renderDelete();
    await act(async () => buttons[1].onPress?.());
    expect(screen.getByText(DELETE_ACCOUNT_COPY.working)).toBeOnTheScreen();

    await press();
    expect(alert).toHaveBeenCalledTimes(1);

    await act(async () => finish());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('says so kindly if it could not delete, and can be tried again', async () => {
    remove.mockRejectedValueOnce(new Error('offline'));
    const { onDone, buttons } = await renderDelete();
    await act(async () => buttons[1].onPress?.());
    expect(screen.getByText(DELETE_ACCOUNT_COPY.failed)).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();

    await press();
    expect(alert).toHaveBeenCalledTimes(2);
    await act(async () => buttons[1].onPress?.());
    expect(screen.queryByText(DELETE_ACCOUNT_COPY.failed)).not.toBeOnTheScreen();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
