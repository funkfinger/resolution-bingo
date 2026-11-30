import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';

import { signInWithApple } from '@/account/apple-sign-in';

import { AccountBar } from './account-bar';

jest.mock('expo-apple-authentication', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    isAvailableAsync: jest.fn(),
    AppleAuthenticationButtonType: { SIGN_IN: 0 },
    AppleAuthenticationButtonStyle: { WHITE: 0, BLACK: 2 },
    AppleAuthenticationButton: ({ onPress }: { onPress: () => void }) =>
      createElement(Pressable, {
        accessibilityRole: 'button',
        accessibilityLabel: 'Sign in with Apple',
        onPress,
      }),
  };
});
jest.mock('expo-router', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Link: (props: object) => createElement(Text, props) };
});
jest.mock('@/account/apple-sign-in', () => ({ signInWithApple: jest.fn() }));

const isAvailableAsync = jest.mocked(AppleAuthentication.isAvailableAsync);
const signIn = jest.mocked(signInWithApple);

const signOut = jest.fn(async () => ({ error: null }));
const client = { auth: { signOut } } as unknown as SupabaseClient;

beforeEach(() => {
  jest.clearAllMocks();
  isAvailableAsync.mockResolvedValue(true);
  signIn.mockResolvedValue('signed-in');
});

describe('AccountBar', () => {
  it('shows nothing when there is no backend', async () => {
    await render(<AccountBar client={null} userId={null} />);
    await waitFor(() => expect(isAvailableAsync).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('shows nothing when Sign in with Apple is not available', async () => {
    isAvailableAsync.mockResolvedValue(false);
    await render(<AccountBar client={client} userId={null} />);
    await waitFor(() => expect(isAvailableAsync).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('shows nothing when the availability check fails', async () => {
    isAvailableAsync.mockRejectedValue(new Error('nope'));
    await render(<AccountBar client={client} userId={null} />);
    await waitFor(() => expect(isAvailableAsync).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });

  it('invites signing in, and signs in with Apple', async () => {
    await render(<AccountBar client={client} userId={null} />);
    const button = await screen.findByLabelText('Sign in with Apple');
    expect(screen.getByText(/keep your board safe/)).toBeOnTheScreen();

    await userEvent.setup().press(button);
    expect(signIn).toHaveBeenCalledWith(client);
  });

  it('offers another go when signing in fails, without blame', async () => {
    signIn.mockRejectedValueOnce(new Error('bad token'));
    await render(<AccountBar client={client} userId={null} />);
    const user = userEvent.setup();
    await user.press(await screen.findByLabelText('Sign in with Apple'));
    expect(await screen.findByText("That didn't work. Want to try again?")).toBeOnTheScreen();

    await user.press(screen.getByLabelText('Sign in with Apple'));
    expect(await screen.findByText(/keep your board safe/)).toBeOnTheScreen();
  });

  it('says the board is saved and lets you sign out when signed in', async () => {
    await render(<AccountBar client={client} userId="me" />);
    expect(screen.getByText('Your board is saved to your account.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Sign in with Apple')).not.toBeOnTheScreen();

    await userEvent.setup().press(screen.getByText('Sign out'));
    expect(signOut).toHaveBeenCalled();
  });

  it('links to Friends only when signed in', async () => {
    const view = await render(<AccountBar client={client} userId="me" />);
    expect(screen.getByRole('link', { name: 'Friends' })).toHaveProp('href', '/friends');

    await view.rerender(<AccountBar client={client} userId={null} />);
    await screen.findByLabelText('Sign in with Apple');
    expect(screen.queryByText('Friends')).not.toBeOnTheScreen();

    await view.rerender(<AccountBar client={null} userId="me" />);
    expect(screen.queryByText('Friends')).not.toBeOnTheScreen();
  });
});
