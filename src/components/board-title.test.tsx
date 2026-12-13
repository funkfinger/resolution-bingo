import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { BOARD_TITLE_MAX } from '@/board/board';

import { BoardTitle } from './board-title';

async function renderTitle(title = '') {
  const onChange = jest.fn();
  await render(<BoardTitle title={title} fallback="My Goals 2027" onChange={onChange} />);
  return { user: userEvent.setup(), onChange };
}

const field = () => screen.getByLabelText('Board title');

describe('BoardTitle', () => {
  it('shows the title on one line with a pencil', async () => {
    await renderTitle();
    expect(screen.getByRole('button', { name: 'My Goals 2027' })).toBeOnTheScreen();
    expect(screen.getByText('My Goals 2027')).toHaveProp('numberOfLines', 1);
    expect(screen.getByTestId('title-pencil')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Board title')).not.toBeOnTheScreen();
  });

  it('opens an unnamed board with an empty field, the default behind it', async () => {
    const { user } = await renderTitle();
    await user.press(screen.getByRole('button', { name: 'My Goals 2027' }));
    expect(field()).toHaveProp('value', '');
    expect(field()).toHaveProp('placeholder', 'My Goals 2027');
    expect(field()).toHaveProp('maxLength', BOARD_TITLE_MAX);
  });

  it('opens a named board starting from its name', async () => {
    const { user } = await renderTitle('Mine');
    expect(screen.getByText('Mine')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Mine' }));
    expect(field()).toHaveProp('value', 'Mine');
  });

  it('has no clear button: it read as close, and threw the name away', async () => {
    const { user } = await renderTitle('Mine');
    await user.press(screen.getByRole('button', { name: 'Mine' }));
    expect(field().props.clearButtonMode ?? 'never').toBe('never');
  });

  it('saves a new title from the keyboard, once', async () => {
    const { user, onChange } = await renderTitle();
    await user.press(screen.getByRole('button', { name: 'My Goals 2027' }));
    await fireEvent.changeText(field(), " Funkfinger's Goals ");
    await fireEvent(field(), 'submitEditing');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith("Funkfinger's Goals");
    expect(screen.queryByLabelText('Board title')).not.toBeOnTheScreen();
  });

  it('saves when the person taps away', async () => {
    const { user, onChange } = await renderTitle();
    await user.press(screen.getByRole('button', { name: 'My Goals 2027' }));
    await fireEvent.changeText(field(), 'Mine');
    await fireEvent(field(), 'blur');
    expect(onChange).toHaveBeenCalledWith('Mine');
  });

  it('says nothing when the title was left as it was', async () => {
    const { user, onChange } = await renderTitle();
    await user.press(screen.getByRole('button', { name: 'My Goals 2027' }));
    await user.type(field(), '', { submitEditing: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('passes on an emptied title, so the board can go back to its default', async () => {
    const { user, onChange } = await renderTitle('Mine');
    await user.press(screen.getByRole('button', { name: 'Mine' }));
    await user.clear(field());
    expect(onChange).toHaveBeenCalledWith('');
  });
});
