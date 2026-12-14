import { render, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { type Square } from '@/board/board';
import { lightPalette } from '@/theme';

import { FREE_WORDS, SquareDetails, squarePlace, type PhotoCaption } from './square-details';

const todo: Square = { title: 'Fly a kite on a windy beach', completedAt: null };
const free: Square = { title: '', completedAt: null, free: true };
const doneNow = (): Square => ({ title: 'Go bowling', completedAt: new Date().toISOString() });

async function renderDetails(props: Partial<React.ComponentProps<typeof SquareDetails>> = {}) {
  const onSave = jest.fn();
  const onClose = jest.fn();
  await render(
    <SquareDetails
      square={todo}
      index={6}
      onSave={onSave}
      onClose={onClose}
      photo={() => <Text>The photo</Text>}
      {...props}
    />,
  );
  return { user: userEvent.setup(), onSave, onClose };
}

const check = () => screen.getByRole('checkbox', { name: 'Done' });
const button = (name: string) => screen.getByRole('button', { name });

describe('squarePlace', () => {
  it('counts rows and columns from one', () => {
    expect(squarePlace(0)).toBe('Row 1, column 1');
    expect(squarePlace(6)).toBe('Row 2, column 2');
    expect(squarePlace(24)).toBe('Row 5, column 5');
  });
});

describe('SquareDetails', () => {
  it('says which square it is, on one line, and shows the goal in full', async () => {
    await renderDetails();
    expect(screen.getByLabelText('Square details')).toBeOnTheScreen();
    const header = screen.getByRole('header', { name: 'Square 7' });
    expect(header.props.numberOfLines).toBe(1);
    expect(screen.getByText('Row 2, column 2')).toBeOnTheScreen();
    const goal = screen.getByTestId('square-details-goal');
    expect(goal).toHaveTextContent('Fly a kite on a windy beach');
    // Not cut off, and free to grow with the phone's text size.
    expect(goal.props.numberOfLines).toBeUndefined();
    expect(goal.props.allowFontScaling).not.toBe(false);
  });

  it('shows the square as the card draws it', async () => {
    await renderDetails({ square: doneNow() });
    expect(screen.getByTestId('card-piece', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('has a Done box, Cancel and Save, and no line saying it is not done', async () => {
    await renderDetails();
    expect(check().props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.queryByTestId('square-details-status')).toBeNull();
    expect(screen.queryByText('Not done yet')).toBeNull();
    expect(button('Cancel')).toBeOnTheScreen();
    expect(button('Save')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    expect(screen.queryByTestId('done-drawer')).toBeNull();
    expect(screen.queryByTestId('done-blot')).toBeNull();
  });

  it('ticks Done, which opens the drawer with the photo; nothing changes until Save', async () => {
    const { user, onSave } = await renderDetails();
    await user.press(check());
    expect(check().props.accessibilityState).toMatchObject({ checked: true });
    expect(within(check()).getByText('Done today')).toBeOnTheScreen();
    // Daubed as on the card: a tomato blot on the green paper, not a tomato row.
    expect(within(check()).getByTestId('done-blot')).toHaveStyle({
      backgroundColor: lightPalette.done,
    });
    expect(check()).toHaveStyle({ backgroundColor: lightPalette.backgroundDeep });
    expect(within(screen.getByTestId('done-drawer')).getByText('The photo')).toBeOnTheScreen();
    expect(onSave).not.toHaveBeenCalled();
    await user.press(button('Save'));
    expect(onSave).toHaveBeenCalledWith({ done: true, caption: '' });
  });

  it('opens a done goal ticked, with the drawer out, and unticking folds it away', async () => {
    const { user, onSave } = await renderDetails({ square: doneNow() });
    expect(check().props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('done-drawer')).toBeOnTheScreen();
    await user.press(check());
    expect(screen.queryByTestId('done-drawer')).toBeNull();
    await user.press(button('Save'));
    expect(onSave).toHaveBeenCalledWith({ done: false, caption: '' });
  });

  it('carries the caption written under the photo into Save, trimmed', async () => {
    const photo = ({ caption, onCaption }: PhotoCaption) => (
      <TextInput accessibilityLabel="Caption" value={caption} onChangeText={onCaption} />
    );
    const { user, onSave } = await renderDetails({
      square: { ...doneNow(), caption: 'old words' },
      photo,
    });
    expect(screen.getByLabelText('Caption')).toHaveProp('value', 'old words');
    await user.clear(screen.getByLabelText('Caption'));
    await user.type(screen.getByLabelText('Caption'), ' strike! ');
    await user.press(button('Save'));
    expect(onSave).toHaveBeenCalledWith({ done: true, caption: 'strike!' });
  });

  it('cancels without saving anything', async () => {
    const { user, onSave, onClose } = await renderDetails();
    await user.press(check());
    await user.press(button('Cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('has no way to change the goal: that is the editor, while the card is unsealed', async () => {
    await renderDetails();
    expect(screen.queryByRole('button', { name: 'Edit goal' })).toBeNull();
    expect(screen.queryByLabelText('Goal')).toBeNull();
  });

  it('shows a free square with Close only, and no Done box', async () => {
    const { user, onClose, onSave } = await renderDetails({ square: free });
    expect(screen.getByText('Free square')).toBeOnTheScreen();
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent(FREE_WORDS);
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await user.press(button('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('is only to look at when it is given nothing to change', async () => {
    await render(<SquareDetails friend square={doneNow()} index={6} onClose={jest.fn()} />);
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent('Go bowling');
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Done today');
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit goal' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  it("says a friend's goal is not done yet, with no box to say it", async () => {
    await render(<SquareDetails friend square={todo} index={6} onClose={jest.fn()} />);
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Not done yet');
  });

  describe('the place for friends', () => {
    it('is not there until something is put in it', async () => {
      await renderDetails();
      expect(screen.queryByTestId('square-details-more')).toBeNull();
    });

    it('draws what it is given, under the goal and before the Done box', async () => {
      await renderDetails({ children: <Text>Something more</Text> });
      const more = screen.getByTestId('square-details-more');
      expect(within(more).getByText('Something more')).toBeOnTheScreen();
      const body = more.parent;
      const order = (body?.children ?? []).map((child) =>
        typeof child === 'string' ? child : child.props.testID,
      );
      expect(order.indexOf('square-details-more')).toBeGreaterThan(0);
    });
  });

  describe('when there is more than the screen holds', () => {
    it('scrolls the goal, the Done box and what else there is', async () => {
      await renderDetails({ children: <Text>Something more</Text> });
      const scroll = within(screen.getByTestId('square-details-scroll'));
      expect(scroll.getByTestId('square-details-goal')).toBeOnTheScreen();
      expect(scroll.getByRole('checkbox', { name: 'Done' })).toBeOnTheScreen();
      expect(scroll.getByText('Something more')).toBeOnTheScreen();
    });

    it('keeps Cancel and Save out of the scrolling part, so they stay in reach', async () => {
      await renderDetails();
      const scroll = within(screen.getByTestId('square-details-scroll'));
      expect(scroll.queryByRole('button', { name: 'Save' })).toBeNull();
      const actions = within(screen.getByTestId('square-details-actions'));
      expect(actions.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();
      expect(actions.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    });

    it('stops above the bottom of the screen', async () => {
      await render(
        <SafeAreaInsetsContext.Provider value={{ top: 59, right: 0, bottom: 34, left: 0 }}>
          <SquareDetails square={todo} index={0} onClose={jest.fn()} />
        </SafeAreaInsetsContext.Provider>,
      );
      const top = StyleSheet.flatten(screen.getByTestId('square-details-top').props.style);
      expect(top.paddingBottom).toBe(34 + 16);
    });
  });

  it('starts below the status bar', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 59, right: 0, bottom: 34, left: 0 }}>
        <SquareDetails square={todo} index={0} onSave={jest.fn()} onClose={jest.fn()} />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(screen.getByTestId('square-details-top')).toHaveStyle({ paddingTop: 83 });
  });
});
