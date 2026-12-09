import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent } from '@testing-library/react-native';

import { SCREEN_NAME_COPY, ScreenName } from './screen-name';

function fakeClient({ name = 'Ada', loadFails = false, saveFails = false } = {}) {
  const maybeSingle = jest.fn(async () => ({
    data: { display_name: name },
    error: loadFails ? new Error('offline') : null,
  }));
  const updateEq = jest.fn(async () => ({ error: saveFails ? new Error('offline') : null }));
  const update = jest.fn(() => ({ eq: updateEq }));
  const from = jest.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }), update }));
  return { client: { from } as unknown as SupabaseClient, update, updateEq };
}

const box = () => screen.findByLabelText(SCREEN_NAME_COPY.label);
const saveButton = () => screen.getByRole('button', { name: SCREEN_NAME_COPY.save });

describe('ScreenName', () => {
  it('shows the name the account holds, with nothing to save yet', async () => {
    const { client } = fakeClient();
    await render(<ScreenName client={client} userId="me" />);
    expect(await box()).toHaveDisplayValue('Ada');
    expect(screen.getByText(SCREEN_NAME_COPY.about)).toBeOnTheScreen();
    expect(saveButton()).toBeDisabled();
  });

  it('keeps a new name and says so', async () => {
    const { client, update, updateEq } = fakeClient();
    await render(<ScreenName client={client} userId="me" />);
    const user = userEvent.setup();
    await user.clear(await box());
    await user.type(screen.getByLabelText(SCREEN_NAME_COPY.label), '  Countess  Ada ');
    await user.press(saveButton());

    expect(update).toHaveBeenCalledWith({ display_name: 'Countess Ada' });
    expect(updateEq).toHaveBeenCalledWith('id', 'me');
    expect(await screen.findByText(SCREEN_NAME_COPY.saved)).toBeOnTheScreen();
    expect(screen.getByLabelText(SCREEN_NAME_COPY.label)).toHaveDisplayValue('Countess Ada');
    expect(saveButton()).toBeDisabled();
  });

  it('starts empty when Apple shared no name, and takes a first one', async () => {
    const { client, update } = fakeClient({ name: '' });
    await render(<ScreenName client={client} userId="me" />);
    const user = userEvent.setup();
    expect(await box()).toHaveDisplayValue('');
    expect(saveButton()).toBeDisabled();
    await user.type(screen.getByLabelText(SCREEN_NAME_COPY.label), 'Grace');
    await user.press(saveButton());
    expect(update).toHaveBeenCalledWith({ display_name: 'Grace' });
  });

  it('will not save a name of nothing but spaces', async () => {
    const { client, update } = fakeClient();
    await render(<ScreenName client={client} userId="me" />);
    const user = userEvent.setup();
    await user.clear(await box());
    await user.type(screen.getByLabelText(SCREEN_NAME_COPY.label), '   ');
    expect(saveButton()).toBeDisabled();
    await user.press(saveButton());
    expect(update).not.toHaveBeenCalled();
  });

  it('says so when the name was not kept, and lets you try again', async () => {
    const { client } = fakeClient({ saveFails: true });
    await render(<ScreenName client={client} userId="me" />);
    const user = userEvent.setup();
    await user.type(await box(), 'h');
    await user.press(saveButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(SCREEN_NAME_COPY.failed);
    expect(saveButton()).toBeEnabled();
    expect(screen.queryByText(SCREEN_NAME_COPY.saved)).not.toBeOnTheScreen();
  });

  it('gives an empty box to type in when the name could not be read', async () => {
    const { client, update } = fakeClient({ loadFails: true });
    await render(<ScreenName client={client} userId="me" />);
    const user = userEvent.setup();
    expect(await box()).toHaveDisplayValue('');
    await user.type(screen.getByLabelText(SCREEN_NAME_COPY.label), 'Grace');
    await user.press(saveButton());
    expect(update).toHaveBeenCalledWith({ display_name: 'Grace' });
  });
});
