import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { BOARD_TITLE_MAX } from '@/board/board';

import { BoardTitle, SealedStamp, TITLE_COPY } from './board-title';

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

  describe('on a sealed card', () => {
    async function renderSealed() {
      const onChange = jest.fn();
      const onUnseal = jest.fn();
      await render(
        <BoardTitle
          title="Mine"
          fallback="My Goals 2027"
          onChange={onChange}
          sealed
          onUnseal={onUnseal}
        />,
      );
      return { user: userEvent.setup(), onChange, onUnseal };
    }
    const title = () => screen.getByRole('button', { name: 'Mine, sealed' });

    it('draws no stamp of its own: the stamp sits on the count line, clear of the name', async () => {
      await renderSealed();
      expect(
        screen.queryByTestId('sealed-stamp', { includeHiddenElements: true }),
      ).not.toBeOnTheScreen();
      expect(title()).toHaveTextContent('Mine');
    });

    it('asks first: unseal to edit, rename, or not now', async () => {
      const { user, onUnseal } = await renderSealed();
      await user.press(title());
      expect(screen.getByRole('header', { name: TITLE_COPY.choose })).toBeOnTheScreen();
      expect(screen.getByText(TITLE_COPY.about)).toBeOnTheScreen();
      expect(screen.queryByLabelText('Board title')).not.toBeOnTheScreen();
      await user.press(screen.getByRole('button', { name: TITLE_COPY.unseal }));
      expect(onUnseal).toHaveBeenCalledTimes(1);
      expect(screen.queryByText(TITLE_COPY.choose)).not.toBeOnTheScreen();
    });

    it('renames from there, without unsealing', async () => {
      const { user, onUnseal } = await renderSealed();
      await user.press(title());
      await user.press(screen.getByRole('button', { name: TITLE_COPY.rename }));
      expect(field()).toHaveProp('value', 'Mine');
      expect(onUnseal).not.toHaveBeenCalled();
    });

    it('closes on Not now, changing nothing', async () => {
      const { user, onUnseal, onChange } = await renderSealed();
      await user.press(title());
      await user.press(screen.getByRole('button', { name: TITLE_COPY.notNow }));
      expect(screen.queryByText(TITLE_COPY.choose)).not.toBeOnTheScreen();
      expect(onUnseal).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});

describe('SealedStamp', () => {
  it('says SEALED as a small tilted stamp, hidden from VoiceOver, which hears it with the name', async () => {
    await render(<SealedStamp />);
    // Hidden from VoiceOver, so looked for among hidden elements too.
    const stamp = screen.getByTestId('sealed-stamp', { includeHiddenElements: true });
    expect(stamp).toHaveTextContent('SEALED');
    expect(stamp).toHaveStyle({ transform: [{ rotate: '-7deg' }] });
    expect(stamp.props.accessibilityElementsHidden).toBe(true);
    expect(stamp.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});
