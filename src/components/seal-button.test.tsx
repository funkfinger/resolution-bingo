import { render, screen, userEvent } from '@testing-library/react-native';

import { SEAL_COPY, SealButton } from './seal-button';

async function renderButton(sealed: boolean, empties: number) {
  const onSeal = jest.fn();
  const onUnseal = jest.fn();
  await render(
    <SealButton sealed={sealed} empties={empties} onSeal={onSeal} onUnseal={onUnseal} />,
  );
  return { user: userEvent.setup(), onSeal, onUnseal };
}

const button = (name: string) => screen.getByRole('button', { name });

describe('SealButton', () => {
  it('offers to seal a card being set up, and seals one with no empty square at once', async () => {
    const { user, onSeal, onUnseal } = await renderButton(false, 0);
    expect(screen.queryByRole('button', { name: SEAL_COPY.unseal })).toBeNull();
    await user.press(button(SEAL_COPY.seal));
    expect(onSeal).toHaveBeenCalledTimes(1);
    expect(onUnseal).not.toHaveBeenCalled();
    expect(screen.queryByText(SEAL_COPY.title)).toBeNull();
  });

  it('offers to unseal a sealed card, as one step', async () => {
    const { user, onSeal, onUnseal } = await renderButton(true, 0);
    expect(screen.queryByRole('button', { name: SEAL_COPY.seal })).toBeNull();
    await user.press(button(SEAL_COPY.unseal));
    expect(onUnseal).toHaveBeenCalledTimes(1);
    expect(onSeal).not.toHaveBeenCalled();
  });

  it('asks first when squares are empty, saying how many become free', async () => {
    const { user, onSeal } = await renderButton(false, 3);
    await user.press(button(SEAL_COPY.seal));
    expect(onSeal).not.toHaveBeenCalled();
    expect(screen.getByRole('header', { name: SEAL_COPY.title })).toBeOnTheScreen();
    expect(
      screen.getByText('3 squares are still empty. Sealing makes them free squares.'),
    ).toBeOnTheScreen();
    expect(screen.getByText(SEAL_COPY.later)).toBeOnTheScreen();
    await user.press(button(SEAL_COPY.yes));
    expect(onSeal).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(SEAL_COPY.title)).toBeNull();
  });

  it('says one empty square in the singular', () => {
    expect(SEAL_COPY.empties(1)).toBe('One square is still empty. Sealing makes it a free square.');
  });

  it('changes nothing on "Not yet"', async () => {
    const { user, onSeal } = await renderButton(false, 1);
    await user.press(button(SEAL_COPY.seal));
    expect(screen.getByText(SEAL_COPY.empties(1))).toBeOnTheScreen();
    await user.press(button(SEAL_COPY.no));
    expect(onSeal).not.toHaveBeenCalled();
    expect(screen.queryByText(SEAL_COPY.title)).toBeNull();
    expect(button(SEAL_COPY.seal)).toBeOnTheScreen();
  });
});
