import { render, screen, userEvent } from '@testing-library/react-native';

import { useAccount } from '@/account/use-user-id';

import { AppMenu, MenuBar, menuRoutes } from './menu-bar';

jest.mock('@/account/use-user-id', () => ({ useAccount: jest.fn() }));

describe('menuRoutes', () => {
  it('offers nothing when there is no backend', () => {
    expect(menuRoutes(false, undefined)).toEqual([]);
    expect(menuRoutes(false, 'me')).toEqual([]);
  });

  it('offers nothing until it is known whether someone is signed in', () => {
    expect(menuRoutes(true, undefined)).toEqual([]);
  });

  it('offers the board and Connect! when signed out', () => {
    expect(menuRoutes(true, null)).toEqual(['index', 'connect']);
  });

  it('offers the board, friends and account when signed in', () => {
    expect(menuRoutes(true, 'me')).toEqual(['index', 'friends', 'account']);
  });
});

describe('MenuBar', () => {
  it('shows each place and marks the current one', async () => {
    await render(
      <MenuBar routes={['index', 'friends', 'account']} current="friends" onGo={jest.fn()} />,
    );
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'Friends' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Board' })).not.toBeSelected();
    expect(screen.getByText('Account')).toBeOnTheScreen();
  });

  it('offers Connect! by name when signed out', async () => {
    await render(<MenuBar routes={['index', 'connect']} current="index" onGo={jest.fn()} />);
    expect(screen.getByRole('tab', { name: 'Connect!' })).toBeOnTheScreen();
    expect(screen.queryByText('Friends')).not.toBeOnTheScreen();
  });

  it('goes where it is tapped, but not to where it already is', async () => {
    const onGo = jest.fn();
    await render(<MenuBar routes={['index', 'connect']} current="index" onGo={onGo} />);
    const user = userEvent.setup();
    await user.press(screen.getByRole('tab', { name: 'Board' }));
    expect(onGo).not.toHaveBeenCalled();
    await user.press(screen.getByRole('tab', { name: 'Connect!' }));
    expect(onGo).toHaveBeenCalledWith('connect');
  });

  it('says so when the place already showing is tapped again', async () => {
    const onGo = jest.fn();
    const onAgain = jest.fn();
    await render(
      <MenuBar routes={['index', 'friends']} current="friends" onGo={onGo} onAgain={onAgain} />,
    );
    const user = userEvent.setup();
    await user.press(screen.getByRole('tab', { name: 'Friends' }));
    expect(onAgain).toHaveBeenCalledWith('friends');
    expect(onGo).not.toHaveBeenCalled();
  });

  it('shows no menu when there is nowhere else to go', async () => {
    await render(<MenuBar routes={[]} current="index" onGo={jest.fn()} bottomInset={34} />);
    expect(screen.queryByRole('tab')).not.toBeOnTheScreen();
    // It still keeps the screen clear of the home indicator.
    expect(screen.toJSON()).toMatchObject({ props: { style: { height: 34 } } });
  });
});

describe('AppMenu', () => {
  it('has no menu in a build with no backend, whoever is asked about', async () => {
    jest.mocked(useAccount).mockReturnValue(null);
    await render(<AppMenu current="index" onGo={jest.fn()} />);
    expect(screen.queryByRole('tab')).not.toBeOnTheScreen();
  });
});
