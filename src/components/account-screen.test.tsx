import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent } from '@testing-library/react-native';

import { useAccount } from '@/account/use-user-id';

import { AccountScreen } from './account-screen';

jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn() }));

const account = jest.mocked(useAccount);
const signOut = jest.fn(async () => ({ error: null }));
const client = { auth: { signOut } } as unknown as SupabaseClient;

beforeEach(() => {
  jest.clearAllMocks();
  account.mockReturnValue('me');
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
});
