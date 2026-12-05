import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { deleteAccount } from '@/account/delete-account';

import { DELETE_ACCOUNT_COPY, DeleteAccount } from './delete-account';

jest.mock('@/account/delete-account', () => ({ deleteAccount: jest.fn() }));

const remove = jest.mocked(deleteAccount);
const client = {} as SupabaseClient;
let alert: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  remove.mockResolvedValue();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  alert.mockRestore();
});

const press = () =>
  userEvent.setup().press(screen.getByRole('button', { name: 'Delete my account' }));

async function renderDelete() {
  const onDone = jest.fn();
  await render(<DeleteAccount client={client} onDone={onDone} />);
  await press();
  const [title, message, buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
  return { onDone, title, message, buttons };
}

describe('DeleteAccount', () => {
  it('says in one short line that everything goes, for good, before anything is pressed', async () => {
    await render(<DeleteAccount client={client} onDone={jest.fn()} />);
    expect(screen.getByRole('header', { name: 'Delete my account' })).toBeOnTheScreen();
    expect(screen.getByText(DELETE_ACCOUNT_COPY.about)).toBeOnTheScreen();
    expect(DELETE_ACCOUNT_COPY.about).toContain('everything');
    expect(DELETE_ACCOUNT_COPY.about).toContain('for good');
    expect(DELETE_ACCOUNT_COPY.about.length).toBeLessThan(60);
    // Apple is told by the server; the screen no longer explains it.
    expect(screen.queryByText(/Sign in with Apple/)).not.toBeOnTheScreen();
  });

  it('asks first, and does nothing until answered', async () => {
    const { onDone, title, message, buttons } = await renderDelete();
    expect(title).toBe('Delete your account?');
    expect(message).toBe(DELETE_ACCOUNT_COPY.ask);
    // The short line on the screen leaves the detail to this question.
    for (const thing of ['board', 'friends', 'cheers', 'can’t be undone']) {
      expect(message).toContain(thing);
    }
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
    expect(remove).toHaveBeenCalledWith(client);
    expect(onDone).toHaveBeenCalledTimes(1);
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
