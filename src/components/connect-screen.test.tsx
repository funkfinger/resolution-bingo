import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Linking } from 'react-native';

import { signInWithApple } from '@/account/apple-sign-in';
import { useAccount } from '@/account/use-user-id';

import { TERMS_URL } from '@/links';

import { CONNECT_AGREEMENT, CONNECT_GAINS, CONNECT_STEPS, ConnectScreen } from './connect-screen';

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
jest.mock('@/account/apple-sign-in', () => ({ signInWithApple: jest.fn() }));
jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn() }));

const isAvailableAsync = jest.mocked(AppleAuthentication.isAvailableAsync);
const signIn = jest.mocked(signInWithApple);
const account = jest.mocked(useAccount);
const client = {} as SupabaseClient;

beforeEach(() => {
  jest.clearAllMocks();
  isAvailableAsync.mockResolvedValue(true);
  signIn.mockResolvedValue('signed-in');
  account.mockReturnValue(null);
});

describe('ConnectScreen', () => {
  it('says what connecting gets you and how it goes', async () => {
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    await screen.findByLabelText('Sign in with Apple');
    expect(screen.getByRole('header', { name: 'Connect!' })).toBeOnTheScreen();
    for (const gain of CONNECT_GAINS) expect(screen.getByText(`• ${gain}`)).toBeOnTheScreen();
    CONNECT_STEPS.forEach((step, index) => {
      expect(screen.getByText(`${index + 1}. ${step}`)).toBeOnTheScreen();
    });
  });

  it('says what signing in agrees to, with the terms a tap away', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    await screen.findByLabelText('Sign in with Apple');
    expect(screen.getByText(new RegExp(CONNECT_AGREEMENT))).toBeOnTheScreen();
    expect(CONNECT_AGREEMENT).toMatch(/keep it kind/);

    await userEvent.setup().press(screen.getByRole('link', { name: 'terms' }));
    expect(open).toHaveBeenCalledWith(TERMS_URL);
    expect(TERMS_URL).toBe('https://www.funkfinger.com/bingo/terms/');
  });

  it('carries on if the terms cannot be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    await userEvent.setup().press(await screen.findByRole('link', { name: 'terms' }));
    expect(screen.getByLabelText('Sign in with Apple')).toBeOnTheScreen();
  });

  it('has nothing to agree to where there is no way to sign in', async () => {
    await render(<ConnectScreen client={null} onDone={jest.fn()} />);
    await screen.findByText(/isn’t available on this device/);
    expect(screen.queryByRole('link', { name: 'terms' })).not.toBeOnTheScreen();
  });

  it('never pushes: it says nothing changes if you do not connect', async () => {
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    await screen.findByLabelText('Sign in with Apple');
    expect(screen.getByText(/Nothing changes/)).toBeOnTheScreen();
    expect(screen.getByText(/works just fine that way/)).toBeOnTheScreen();
  });

  it('signs in with Apple', async () => {
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    await userEvent.setup().press(await screen.findByLabelText('Sign in with Apple'));
    expect(signIn).toHaveBeenCalledWith(client);
  });

  it('offers another go when signing in fails, without blame', async () => {
    signIn.mockRejectedValueOnce(new Error('bad token'));
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    const user = userEvent.setup();
    await user.press(await screen.findByLabelText('Sign in with Apple'));
    expect(await screen.findByText('That didn’t work. Want to try again?')).toBeOnTheScreen();

    await user.press(screen.getByLabelText('Sign in with Apple'));
    await waitFor(() => expect(screen.queryByText(/didn’t work/)).not.toBeOnTheScreen());
  });

  it('leaves once the person is signed in', async () => {
    const onDone = jest.fn();
    const view = await render(<ConnectScreen client={client} onDone={onDone} />);
    await screen.findByLabelText('Sign in with Apple');
    expect(onDone).not.toHaveBeenCalled();

    account.mockReturnValue('me');
    await view.rerender(<ConnectScreen client={client} onDone={onDone} />);
    expect(onDone).toHaveBeenCalled();
  });

  it.each([
    ['is not available', () => isAvailableAsync.mockResolvedValue(false)],
    ['cannot be checked', () => isAvailableAsync.mockRejectedValue(new Error('nope'))],
  ])('says so kindly when Sign in with Apple %s', async (_case, arrange) => {
    arrange();
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    expect(await screen.findByText(/isn’t available on this device/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Sign in with Apple')).not.toBeOnTheScreen();
  });

  it('has no button in a build with no backend', async () => {
    await render(<ConnectScreen onDone={jest.fn()} />);
    expect(await screen.findByText(/isn’t available on this device/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Sign in with Apple')).not.toBeOnTheScreen();
  });

  it('offers to reset the app, to someone not signed in', async () => {
    await render(<ConnectScreen client={client} onDone={jest.fn()} />);
    await screen.findByLabelText('Sign in with Apple');
    expect(screen.getByRole('button', { name: 'Reset app' })).toBeOnTheScreen();
    expect(screen.getByText(/deletes your board and settings from this phone/)).toBeOnTheScreen();
  });

  it('offers a reset in a build with no backend too', async () => {
    await render(<ConnectScreen client={null} onDone={jest.fn()} />);
    expect(await screen.findByRole('button', { name: 'Reset app' })).toBeOnTheScreen();
  });
});
