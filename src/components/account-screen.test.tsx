import type { SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { useAccount } from '@/account/use-user-id';
import { loadAppearance, saveAppearance } from '@/appearance';
import { lightPalette } from '@/theme';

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

  it('ends with the link to give to Peer Solutions', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    expect(screen.getByTestId('give-back')).toBeOnTheScreen();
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

  it('lays each section out as a box of paper on the darker page', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    const saved = screen.getByTestId('section-saved');
    expect(saved).toHaveStyle({ backgroundColor: lightPalette.background });
    expect(saved).toContainElement(screen.getByRole('button', { name: 'Sign out' }));
    // A label first, as every other box has.
    expect(saved).toContainElement(screen.getByText('Signed in'));
    for (const id of ['section-appearance', 'section-delete']) {
      expect(await screen.findByTestId(id)).toHaveStyle({
        backgroundColor: lightPalette.background,
      });
    }
    expect(screen.getByTestId('section-delete')).toContainElement(
      screen.getByRole('button', { name: 'Delete my account' }),
    );
    expect(screen.getByTestId('account-page')).toHaveStyle({
      backgroundColor: lightPalette.backgroundDeep,
    });
  });

  it('has no "Reset app"', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    await screen.findByRole('button', { name: 'Sign out' });
    expect(screen.queryByRole('button', { name: 'Reset app' })).not.toBeOnTheScreen();
  });

  it('offers to delete the account, last, and says it is for good', async () => {
    await render(<AccountScreen client={client} onLeave={jest.fn()} />);
    const buttons = (await screen.findAllByRole('button')).map(
      (button) => button.props.accessibilityLabel ?? button.children,
    );
    expect(screen.getByRole('button', { name: 'Delete my account' })).toBeOnTheScreen();
    expect(screen.getByText(/everything in it, for good\./)).toBeOnTheScreen();
    // Sign out, Save (the screen name), Delete my account.
    expect(buttons).toHaveLength(3);
  });

  it('has the screen name friends see, after "Signed in"', async () => {
    const maybeSingle = jest.fn(async () => ({ data: { display_name: 'Ada' }, error: null }));
    const named = {
      auth: { signOut },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
    } as unknown as SupabaseClient;
    await render(<AccountScreen client={named} onLeave={jest.fn()} />);
    expect(await screen.findByLabelText('Screen name')).toHaveDisplayValue('Ada');
    const sections = screen.getAllByTestId(/^section-/).map((section) => section.props.testID);
    expect(sections.slice(0, 2)).toEqual(['section-saved', 'section-screen-name']);
  });
});
