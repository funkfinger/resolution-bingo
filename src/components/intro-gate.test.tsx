import { render, screen, userEvent } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { useAccount } from '@/account/use-user-id';

import { IntroGate } from './intro-gate';

jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn() }));
// A backend to connect to; whether anyone is signed in is set per test.
jest.mock('@/account/supabase', () => ({ supabase: {} }));

const account = jest.mocked(useAccount);

async function renderGate(show: boolean) {
  const onDone = jest.fn();
  const onConnect = jest.fn();
  await render(
    <IntroGate show={show} onDone={onDone} onConnect={onConnect}>
      <Text>The app</Text>
    </IntroGate>,
  );
  return { user: userEvent.setup(), onDone, onConnect };
}

const toLastScreen = async (user: ReturnType<typeof userEvent.setup>, presses: number) => {
  for (let i = 0; i < presses; i += 1) {
    await user.press(screen.getByRole('button', { name: 'Next' }));
  }
};

beforeEach(() => {
  account.mockReturnValue(null);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('IntroGate', () => {
  it('shows only the app once the introduction has been seen', async () => {
    await renderGate(false);
    expect(screen.getByText('The app')).toBeOnTheScreen();
    expect(screen.queryByTestId('intro-splash')).not.toBeOnTheScreen();
    expect(screen.getByTestId('app')).toHaveProp('pointerEvents', 'auto');
  });

  it('puts the introduction over the app, which is out of reach meanwhile', async () => {
    await renderGate(true);
    expect(screen.getByTestId('intro-splash')).toBeOnTheScreen();
    expect(screen.queryByText('The app')).not.toBeOnTheScreen();
    const app = screen.getByTestId('app', { includeHiddenElements: true });
    expect(app).toHaveProp('pointerEvents', 'none');
    expect(app).toHaveProp('importantForAccessibility', 'no-hide-descendants');
  });

  it('offers to connect to someone signed out', async () => {
    const { user, onConnect } = await renderGate(true);
    await toLastScreen(user, 4);
    await user.press(screen.getByRole('button', { name: 'Connect!' }));
    expect(onConnect).toHaveBeenCalledTimes(1);
  });

  it('does not offer to connect to someone already signed in', async () => {
    account.mockReturnValue('me');
    const { user, onDone } = await renderGate(true);
    await toLastScreen(user, 3);
    expect(screen.queryByRole('button', { name: 'Connect!' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Start my card' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
