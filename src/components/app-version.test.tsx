import { render, screen } from '@testing-library/react-native';

import { AppVersion } from './app-version';

describe('AppVersion', () => {
  it('shows the version and which code is running', async () => {
    await render(
      <AppVersion
        release={{
          version: '1.0.1',
          update: '197',
          commit: 'a63b68d0c1f4',
          updatedAt: new Date(2026, 11, 5),
        }}
      />,
    );
    expect(screen.getByText('Funkfinger Bingo 1.0.1')).toBeOnTheScreen();
    expect(screen.getByText('Update 197 · 5 Dec 2026 · a63b68d')).toBeOnTheScreen();
  });

  it('signs it with the Funkfinger logo', async () => {
    await render(<AppVersion />);
    expect(screen.getByTestId('funkfinger-logo')).toBeOnTheScreen();
  });

  it('reads this copy of the app when it is not told', async () => {
    await render(<AppVersion />);
    expect(screen.getByTestId('app-version')).toBeOnTheScreen();
    expect(screen.getByText(/^Funkfinger Bingo/)).toBeOnTheScreen();
  });
});
