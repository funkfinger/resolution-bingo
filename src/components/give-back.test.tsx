import { render, screen, userEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { DONATE_URL } from '@/links';

import { GIVE_BACK_LINK, GiveBack } from './give-back';

describe('GiveBack', () => {
  afterEach(() => jest.restoreAllMocks());

  it('invites, without asking twice', async () => {
    await render(<GiveBack />);
    expect(screen.getByText(/Having fun\? Pass it on\./)).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: GIVE_BACK_LINK })).toBeOnTheScreen();
  });

  it("opens Peer Solutions' PayPal page outside the app", async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const user = userEvent.setup();
    await render(<GiveBack />);
    await user.press(screen.getByRole('link', { name: GIVE_BACK_LINK }));
    expect(open).toHaveBeenCalledWith(DONATE_URL);
  });

  it('goes to the charity’s own button, without the copied timestamp', () => {
    expect(DONATE_URL).toBe(
      'https://www.paypal.com/donate/?cmd=_s-xclick&hosted_button_id=9NL4XNBLDBLLY',
    );
  });

  it('says nothing if the page cannot be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    const user = userEvent.setup();
    await render(<GiveBack />);
    await user.press(screen.getByRole('link', { name: GIVE_BACK_LINK }));
    expect(screen.getByTestId('give-back')).toBeOnTheScreen();
  });
});
