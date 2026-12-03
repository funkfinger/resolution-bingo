import { render, screen, userEvent } from '@testing-library/react-native';

import type { Cheer } from '@/friends/cheers-remote';

import { CHEER_NAMES, CheerList, CheerPicker, UNNAMED_CHEERER } from './cheers';

const cheers: Cheer[] = [
  { position: 3, from: 'bob', emoji: '❤️' },
  { position: 3, from: 'me', emoji: '❤️' },
  { position: 3, from: 'cy', emoji: '🎉' },
];

describe('CheerPicker', () => {
  it('offers the five cheers and invites one, by the friend’s name', async () => {
    await render(<CheerPicker cheers={[]} mine={null} name="Ada" onPick={jest.fn()} />);
    for (const name of Object.values(CHEER_NAMES)) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.getByText('Tap one to cheer Ada on.')).toBeOnTheScreen();
  });

  it('stands in for a friend with no name', async () => {
    await render(<CheerPicker cheers={[]} mine={null} name="" onPick={jest.fn()} />);
    expect(screen.getByText('Tap one to cheer your friend on.')).toBeOnTheScreen();
  });

  it('shows how many friends chose each, and which is mine', async () => {
    await render(<CheerPicker cheers={cheers} mine="❤️" name="Ada" onPick={jest.fn()} />);
    expect(screen.getByTestId('cheer-count-❤️')).toHaveTextContent('2');
    expect(screen.getByTestId('cheer-count-🎉')).toHaveTextContent('1');
    expect(screen.getByTestId('cheer-count-🔥')).not.toHaveTextContent(/\d/);
    expect(screen.getByRole('button', { name: 'Heart' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Fire' })).not.toBeSelected();
    expect(screen.getByText('You sent ❤️. Tap it again to take it back.')).toBeOnTheScreen();
  });

  it('sends the one tapped, and takes mine back when it is tapped again', async () => {
    const onPick = jest.fn();
    await render(<CheerPicker cheers={cheers} mine="❤️" name="Ada" onPick={onPick} />);
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Fire' }));
    expect(onPick).toHaveBeenLastCalledWith('🔥');
    await user.press(screen.getByRole('button', { name: 'Heart' }));
    expect(onPick).toHaveBeenLastCalledWith(null);
  });
});

describe('CheerList', () => {
  it('says who cheered and with what, named friends first, A to Z', async () => {
    const names = new Map([
      ['cy', 'Cy'],
      ['bob', 'bob'],
    ]);
    await render(<CheerList cheers={cheers} names={names} />);
    expect(screen.getByText('3 cheers')).toBeOnTheScreen();
    const rows = screen.getAllByText(/^(🎉|❤️) /).map((row) => row.props.children.join(''));
    expect(rows).toEqual(['❤️ bob', '🎉 Cy', `❤️ ${UNNAMED_CHEERER}`]);
    expect(screen.getByLabelText('Cy: Party popper')).toBeOnTheScreen();
  });

  it('counts one cheer as one', async () => {
    await render(<CheerList cheers={cheers.slice(0, 1)} names={new Map()} />);
    expect(screen.getByText('1 cheer')).toBeOnTheScreen();
    expect(screen.getByLabelText(`${UNNAMED_CHEERER}: Heart`)).toBeOnTheScreen();
  });
});
