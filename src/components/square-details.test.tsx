import { render, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { type Square } from '@/board/board';

import { SquareDetails, squarePlace } from './square-details';

const todo: Square = { title: 'Fly a kite on a windy beach', completedAt: null };
const free: Square = { title: '', completedAt: null, free: true };
const doneNow = (): Square => ({ title: 'Go bowling', completedAt: new Date().toISOString() });

async function renderDetails(props: Partial<React.ComponentProps<typeof SquareDetails>> = {}) {
  const onToggleDone = jest.fn();
  const onEdit = jest.fn();
  const onClose = jest.fn();
  await render(
    <SquareDetails
      square={todo}
      index={6}
      onToggleDone={onToggleDone}
      onEdit={onEdit}
      onClose={onClose}
      {...props}
    />,
  );
  return { user: userEvent.setup(), onToggleDone, onEdit, onClose };
}

describe('squarePlace', () => {
  it('counts rows and columns from one', () => {
    expect(squarePlace(0)).toBe('Row 1, column 1');
    expect(squarePlace(6)).toBe('Row 2, column 2');
    expect(squarePlace(24)).toBe('Row 5, column 5');
  });
});

describe('SquareDetails', () => {
  it('says which square it is and shows the goal in full', async () => {
    await renderDetails();
    expect(screen.getByLabelText('Square details')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Square 7' })).toBeOnTheScreen();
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

  it('offers to mark a goal done that is not', async () => {
    const { user, onToggleDone } = await renderDetails();
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Not done yet');
    expect(screen.queryByRole('button', { name: 'Not done yet' })).toBeNull();
    await user.press(screen.getByRole('button', { name: 'Mark done' }));
    expect(onToggleDone).toHaveBeenCalledTimes(1);
  });

  it('says when a goal was done and offers to take it back', async () => {
    const { user, onToggleDone } = await renderDetails({ square: doneNow() });
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Done today');
    expect(screen.queryByRole('button', { name: 'Mark done' })).toBeNull();
    await user.press(screen.getByRole('button', { name: 'Not done yet' }));
    expect(onToggleDone).toHaveBeenCalledTimes(1);
  });

  it('edits and closes', async () => {
    const { user, onEdit, onClose, onToggleDone } = await renderDetails();
    await user.press(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onToggleDone).not.toHaveBeenCalled();
  });

  it('is only to look at when it is given nothing to change', async () => {
    await render(<SquareDetails friend square={doneNow()} index={6} onClose={jest.fn()} />);
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent('Go bowling');
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Done today');
    expect(screen.queryByRole('button', { name: 'Not done yet' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  it('explains a free square, which cannot be marked done', async () => {
    await renderDetails({ square: free });
    expect(screen.getByText('Free square')).toBeOnTheScreen();
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent(
      'No goal needed. It fills its place in a bingo.',
    );
    expect(screen.queryByTestId('square-details-status')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark done' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });

  describe('the place for a photo and friends', () => {
    it('is not there until something is put in it', async () => {
      await renderDetails();
      expect(screen.queryByTestId('square-details-more')).toBeNull();
    });

    it('draws what it is given, after the status and before the actions', async () => {
      await renderDetails({ children: <Text>Something more</Text> });
      const more = screen.getByTestId('square-details-more');
      expect(within(more).getByText('Something more')).toBeOnTheScreen();

      const body = more.parent;
      const order = (body?.children ?? []).map((child) =>
        typeof child === 'string' ? child : child.props.testID,
      );
      expect(order.indexOf('square-details-more')).toBeGreaterThan(
        order.indexOf('square-details-status'),
      );
      expect(order.indexOf('square-details-more')).toBe(order.length - 1);
    });
  });

  describe('when there is more than the screen holds', () => {
    it('scrolls the goal, the status and what else there is', async () => {
      await renderDetails({ children: <Text>Something more</Text> });
      const scroll = within(screen.getByTestId('square-details-scroll'));
      expect(scroll.getByTestId('square-details-goal')).toBeOnTheScreen();
      expect(scroll.getByTestId('square-details-status')).toBeOnTheScreen();
      expect(scroll.getByText('Something more')).toBeOnTheScreen();
    });

    it('keeps the actions out of the scrolling part, so they stay in reach', async () => {
      await renderDetails();
      const scroll = within(screen.getByTestId('square-details-scroll'));
      expect(scroll.queryByRole('button')).toBeNull();
      const actions = within(screen.getByTestId('square-details-actions'));
      expect(actions.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
      expect(actions.getByRole('button', { name: 'Edit' })).toBeOnTheScreen();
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
        <SquareDetails
          square={todo}
          index={0}
          onToggleDone={jest.fn()}
          onEdit={jest.fn()}
          onClose={jest.fn()}
        />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(screen.getByTestId('square-details-top')).toHaveStyle({ paddingTop: 83 });
  });
});
