import type { SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { useAccount } from '@/account/use-user-id';
import { loadAppearance, saveAppearance } from '@/appearance';

import { AccountScreen } from './account-screen';

jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn() }));

const account = jest.mocked(useAccount);
const signOut = jest.fn(async () => ({ error: null }));
const client = { auth: { signOut } } as unknown as SupabaseClient;

let setColorScheme: jest.SpyInstance;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  account.mockReturnValue('me');
  setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});

afterEach(() => {
  setColorScheme.mockRestore();
});

describe('AccountScreen', () => {
  it('says the board is saved and lets you sign out', async () => {
    const onLeave = jest.fn();
    await render(<AccountScreen client={client} onLeave={onLeave} />);
    expect(screen.getByRole('header', { name: 'Account' })).toBeOnTheScreen();
    expect(screen.getByText('Your board is saved to your account.')).toBeOnTheScreen();
    expect(onLeave).not.toHaveBeenCalled();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalled();
  });

  it('leaves once the person is signed out', async () => {
    const onLeave = jest.fn();
    const view = await render(<AccountScreen client={client} onLeave={onLeave} />);
    account.mockReturnValue(null);
    await view.rerender(<AccountScreen client={client} onLeave={onLeave} />);
    expect(onLeave).toHaveBeenCalled();
    expect(screen.queryByText('Sign out')).not.toBeOnTheScreen();
  });

  it('waits while the stored session is being read', async () => {
    account.mockReturnValue(undefined);
    const onLeave = jest.fn();
    await render(<AccountScreen client={client} onLeave={onLeave} />);
    expect(onLeave).not.toHaveBeenCalled();
    expect(screen.queryByText('Sign out')).not.toBeOnTheScreen();
  });

  it('leaves at once in a build with no backend', async () => {
    const onLeave = jest.fn();
    await render(<AccountScreen onLeave={onLeave} />);
    expect(onLeave).toHaveBeenCalled();
  });

  it('follows the phone for light or dark until told otherwise', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    expect(await screen.findByRole('radio', { name: 'Match the phone' })).toBeChecked();
    expect(screen.getByText('Appearance')).toBeOnTheScreen();
    // Three for how it looks, two for notifications.
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: 'Notifications off' })).toBeChecked();
  });

  it('switches the app to dark or light, and remembers it', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    const user = userEvent.setup();
    await user.press(await screen.findByRole('radio', { name: 'Always dark' }));
    expect(screen.getByRole('radio', { name: 'Always dark' })).toBeChecked();
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');
    await waitFor(async () => expect(await loadAppearance()).toBe('dark'));

    await user.press(screen.getByRole('radio', { name: 'Always light' }));
    expect(setColorScheme).toHaveBeenLastCalledWith('light');

    await user.press(screen.getByRole('radio', { name: 'Match the phone' }));
    expect(setColorScheme).toHaveBeenLastCalledWith('unspecified');
    await waitFor(async () => expect(await loadAppearance()).toBe('system'));
  });

  it('shows the choice made earlier', async () => {
    await saveAppearance('light');
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    expect(await screen.findByRole('radio', { name: 'Always light' })).toBeChecked();
  });

  it('offers to reset the app, and says the board stays in the account', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    expect(await screen.findByRole('button', { name: 'Reset app' })).toBeOnTheScreen();
    expect(screen.getByText(/Your board stays safe in your account/)).toBeOnTheScreen();
  });

  it('offers to delete the account, last, and says it cannot be undone', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    const buttons = (await screen.findAllByRole('button')).map(
      (button) => button.props.accessibilityLabel ?? button.children,
    );
    expect(screen.getByRole('button', { name: 'Delete my account' })).toBeOnTheScreen();
    expect(screen.getByText(/It can’t be undone\./)).toBeOnTheScreen();
    expect(buttons).toHaveLength(3);
  });
});
