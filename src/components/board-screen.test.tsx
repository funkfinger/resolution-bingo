import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import * as Print from 'expo-print';
import { StyleSheet } from 'react-native';

import {
  boardYear,
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';
import { BOARD_STORAGE_KEY, loadBoard, saveBoard } from '@/board/board-storage';
import { boardPrintHtml } from '@/board/board-print';
import { loadBoardView, saveBoardView } from '@/board/board-view';

import { BoardScreen, celebrationFor } from './board-screen';

async function renderWith(board?: Board) {
  if (board) await saveBoard(board);
  await render(<BoardScreen />);
  await screen.findByLabelText('My bingo board');
  return userEvent.setup();
}

function titled(count: number): Board {
  let board = createBoard();
  for (let i = 0; i < count; i++) board = setSquareTitle(board, i, `Goal ${i + 1}`);
  return board;
}

// The real sign animates and then asks to be taken away; here it stays until
// its "done" button is pressed, so the screen's part can be checked exactly.
jest.mock('@/components/bingo-sign', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    BingoSign: ({ text, onDone }: { text: string; onDone: () => void }) =>
      createElement(Text, { onPress: onDone, testID: 'sign' }, text),
  };
});

jest.mock('expo-print', () => ({ printAsync: jest.fn(() => Promise.resolve()) }));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.mocked(Print.printAsync).mockClear();
});

describe('celebrationFor', () => {
  /** A board with the first `done` of its five titled goals done. */
  function row(done: number): Board {
    let board = titled(5);
    for (let i = 0; i < done; i++) board = toggleSquare(board, i);
    return board;
  }

  it('is nothing for an ordinary goal', () => {
    expect(celebrationFor(row(2), 2)).toBeNull();
  });

  it('is a bingo when the tap finishes a line', () => {
    expect(celebrationFor(row(4), 4)).toBe('BINGO!');
  });

  it('is nothing when the tap takes a goal back', () => {
    expect(celebrationFor(row(5), 4)).toBeNull();
  });

  it('is a blackout when the tap finishes the last goal on the board', () => {
    let board = createBoard();
    for (let i = 0; i < 25; i++) {
      board = setSquareTitle(board, i, `Goal ${i + 1}`);
      if (i < 24) board = toggleSquare(board, i);
    }
    expect(celebrationFor(board, 24)).toBe('BLACKOUT!');
  });
});

const sign = (text: string) => screen.queryAllByText(text);

describe('BoardScreen', () => {
  it('prints the board under its own name from the header, in both views', async () => {
    const board = titled(3);
    const user = await renderWith(board);
    await user.press(screen.getByRole('button', { name: 'Print your board' }));
    await user.press(screen.getByLabelText('Show as a list'));
    await user.press(screen.getByRole('button', { name: 'Print your board' }));
    const html = boardPrintHtml(board, `My Goals ${boardYear()}`, { daubed: false });
    expect(jest.mocked(Print.printAsync).mock.calls).toEqual([[{ html }], [{ html }]]);
  });

  it('shows an empty card with a free middle square on first launch', async () => {
    await renderWith();
    // 25 squares, the board’s title, the print button and the share button.
    expect(screen.getAllByRole('button')).toHaveLength(28);
    expect(screen.getByText(/0 of 24 done/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 1, empty')).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 13, free')).toBeOnTheScreen();
  });

  it('adds a goal to an empty square and saves it', async () => {
    const user = await renderWith();
    await user.longPress(screen.getByLabelText('Square 1, empty'));
    await user.type(screen.getByLabelText('Goal'), 'Try pottery');
    await user.press(screen.getByText('Save'));

    expect(screen.getByLabelText('Square 1, Try pottery, to do')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();
    expect((await loadBoard()).squares[0].title).toBe('Try pottery');
  });

  it('leaves the square empty when adding is cancelled', async () => {
    const user = await renderWith();
    await user.longPress(screen.getByLabelText('Square 2, empty'));
    await user.type(screen.getByLabelText('Goal'), 'Never mind');
    await user.press(screen.getByText('Cancel'));

    expect(screen.getByLabelText('Square 2, empty')).toBeOnTheScreen();
    expect(await AsyncStorage.getItem(BOARD_STORAGE_KEY)).toBeNull();
  });

  it('marks a goal done and back again', async () => {
    const user = await renderWith(titled(1));
    await user.longPress(screen.getByLabelText('Square 1, Goal 1, to do'));
    expect(screen.getByLabelText('Square 1, Goal 1, done')).toBeOnTheScreen();
    expect(screen.getByText(/1 of 25 done/)).toBeOnTheScreen();
    expect((await loadBoard()).squares[0].completedAt).not.toBeNull();

    await user.longPress(screen.getByLabelText('Square 1, Goal 1, done'));
    expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
    expect(screen.getByText(/0 of 25 done/)).toBeOnTheScreen();
  });

  it('shows a goal\'s details on long press, not the editor', async () => {
    const user = await renderWith(toggleSquare(titled(2), 1));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    expect(screen.getByLabelText('Square details')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Square 1' })).toBeOnTheScreen();
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent('Goal 1');
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Not done yet');
    expect(screen.queryByLabelText('Goal')).toBeNull();
    // Looking changes nothing.
    expect((await loadBoard()).squares[0].completedAt).toBeNull();

    await user.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByLabelText('Square details')).toBeNull();

    await user.press(screen.getByLabelText('Square 2, Goal 2, done'));
    expect(screen.getByTestId('square-details-status')).toHaveTextContent('Done today');
  });

  it('edits a goal from its details', async () => {
    const user = await renderWith(titled(1));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    await user.press(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.queryByLabelText('Square details')).toBeNull();
    const input = screen.getByLabelText('Goal');
    expect(input.props.value).toBe('Goal 1');
    await user.clear(input);
    await user.type(input, 'See a comet');
    await user.press(screen.getByText('Save'));

    expect(screen.getByLabelText('Square 1, See a comet, to do')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Square details')).toBeNull();
    expect((await loadBoard()).squares[0].title).toBe('See a comet');
  });

  it('goes back to the board when an edit from the details is cancelled', async () => {
    const user = await renderWith(titled(1));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    await user.press(screen.getByRole('button', { name: 'Edit' }));
    await user.press(screen.getByText('Cancel'));
    expect(screen.queryByLabelText('Goal')).toBeNull();
    expect(screen.queryByLabelText('Square details')).toBeNull();
    expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
  });

  it('marks a goal done and back from its details', async () => {
    const user = await renderWith(titled(1));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    await user.press(screen.getByRole('button', { name: 'Mark done' }));
    expect(screen.queryByLabelText('Square details')).toBeNull();
    expect(screen.getByLabelText('Square 1, Goal 1, done')).toBeOnTheScreen();
    expect((await loadBoard()).squares[0].completedAt).not.toBeNull();

    await user.press(screen.getByLabelText('Square 1, Goal 1, done'));
    await user.press(screen.getByRole('button', { name: 'Not done yet' }));
    expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
    expect((await loadBoard()).squares[0].completedAt).toBeNull();
  });

  it('celebrates a line finished from the details', async () => {
    let board = titled(5);
    for (let i = 0; i < 4; i++) board = toggleSquare(board, i);
    const user = await renderWith(board);
    await user.press(screen.getByLabelText('Square 5, Goal 5, to do'));
    await user.press(screen.getByRole('button', { name: 'Mark done' }));
    expect(sign('BINGO!')).toHaveLength(1);
  });

  it('opens the editor when an empty square is held: there is nothing to show', async () => {
    const user = await renderWith();
    await user.press(screen.getByLabelText('Square 2, empty'));
    expect(screen.queryByLabelText('Square details')).toBeNull();
    await user.type(screen.getByLabelText('Goal'), 'Try pottery');
    await user.press(screen.getByText('Save'));
    expect(screen.getByLabelText('Square 2, Try pottery, to do')).toBeOnTheScreen();
  });

  it('shows what a free square is when it is held, with Edit and no Mark done', async () => {
    const user = await renderWith(setSquareFree(createBoard(), 6, true));
    await user.press(screen.getByLabelText('Square 7, free'));
    expect(screen.getByLabelText('Square details')).toBeOnTheScreen();
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent(/No goal needed/);
    expect(screen.queryByRole('button', { name: 'Mark done' })).toBeNull();

    await user.press(screen.getByRole('button', { name: 'Edit' }));
    await user.press(screen.getByRole('radio', { name: 'Goal square' }));
    await user.press(screen.getByText('Save'));
    expect(screen.getByLabelText('Square 7, empty')).toBeOnTheScreen();
  });

  it('puts nothing in the details\' place for a photo and friends yet', async () => {
    const user = await renderWith(titled(1));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    expect(screen.queryByTestId('square-details-more')).toBeNull();
  });

  it('never marks a goal done on a tap: a tap shows its details, a hold daubs it', async () => {
    const user = await renderWith(titled(2));
    await user.press(screen.getByLabelText('Square 1, Goal 1, to do'));
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent('Goal 1');
    await user.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
    await user.longPress(screen.getByLabelText('Square 1, Goal 1, to do'));
    expect(screen.getByLabelText('Square 1, Goal 1, done')).toBeOnTheScreen();
    expect(screen.queryByTestId('square-details-goal')).not.toBeOnTheScreen();
    // And a hold takes the daub back.
    await user.longPress(screen.getByLabelText('Square 1, Goal 1, done'));
    expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
  });

  it('shows a free square its details on a tap or a hold: there is nothing to daub', async () => {
    const user = await renderWith(setSquareFree(createBoard(), 6, true));
    await user.longPress(screen.getByLabelText('Square 7, free'));
    expect(screen.getByTestId('square-details-goal')).toHaveTextContent(/No goal needed/);
  });

  it('says under the board what a tap and a hold do', async () => {
    await renderWith();
    expect(screen.getByText('Tap a goal for details. Hold to daub it done.')).toBeOnTheScreen();
  });

  it('celebrates when the fifth square in a row is completed', async () => {
    let board = titled(5);
    for (let i = 0; i < 4; i++) board = toggleSquare(board, i);
    const user = await renderWith(board);
    expect(sign('BINGO!')).toHaveLength(0);

    await user.longPress(screen.getByLabelText('Square 5, Goal 5, to do'));
    expect(sign('BINGO!')).toHaveLength(1);
    expect(screen.getByText(/5 of 25 done • 1 bingo/)).toBeOnTheScreen();
    // Nothing is left under the board; the sign and the count say it.
    expect(screen.queryByText("That's a bingo!")).not.toBeOnTheScreen();
  });

  it('takes the sign away when it has finished', async () => {
    let board = titled(5);
    for (let i = 0; i < 4; i++) board = toggleSquare(board, i);
    const user = await renderWith(board);
    await user.longPress(screen.getByLabelText('Square 5, Goal 5, to do'));
    await user.press(screen.getByTestId('sign'));
    expect(sign('BINGO!')).toHaveLength(0);
    expect(screen.getByText(/1 bingo/)).toBeOnTheScreen();
  });

  it('shows the sign again for a second line', async () => {
    let board = titled(10);
    for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) board = toggleSquare(board, i);
    const user = await renderWith(board);
    await user.longPress(screen.getByLabelText('Square 5, Goal 5, to do'));
    await user.press(screen.getByTestId('sign'));
    await user.longPress(screen.getByLabelText('Square 10, Goal 10, to do'));
    expect(sign('BINGO!')).toHaveLength(1);
    expect(screen.getByText(/2 bingos/)).toBeOnTheScreen();
  });

  it('shows no sign for a goal that finishes nothing, or one taken back', async () => {
    let board = titled(5);
    for (let i = 0; i < 4; i++) board = toggleSquare(board, i);
    const user = await renderWith(board);
    await user.longPress(screen.getByLabelText('Square 4, Goal 4, done'));
    await user.longPress(screen.getByLabelText('Square 4, Goal 4, to do'));
    expect(screen.queryByTestId('sign')).not.toBeOnTheScreen();
  });

  it('restores a saved board on launch', async () => {
    await renderWith(toggleSquare(titled(3), 2));
    expect(screen.getByLabelText('Square 3, Goal 3, done')).toBeOnTheScreen();
    expect(screen.getByText(/1 of 25 done/)).toBeOnTheScreen();
  });

  it('makes a square free, which counts for a bingo but not as a goal', async () => {
    let board = createBoard();
    for (const i of [0, 1, 2, 3]) board = toggleSquare(setSquareTitle(board, i, `Goal ${i}`), i);
    const user = await renderWith(board);
    expect(screen.getByText(/4 of 25 done/)).toBeOnTheScreen();

    await user.longPress(screen.getByLabelText('Square 5, empty'));
    await user.press(screen.getByRole('radio', { name: 'Free square' }));
    await user.press(screen.getByText('Save'));

    expect(screen.getByLabelText('Square 5, free')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();
    expect(screen.getByText(/4 of 24 done • 1 bingo/)).toBeOnTheScreen();
    // A line finished by a free square counts, but only a goal done gets the sign.
    expect(sign('BINGO!')).toHaveLength(0);
    expect((await loadBoard()).squares[4].free).toBe(true);
  });

  it('opens a free square to change it, without marking it done', async () => {
    const user = await renderWith(setSquareFree(createBoard(), 6, true));
    await user.press(screen.getByLabelText('Square 7, free'));
    await user.press(screen.getByRole('button', { name: 'Edit' }));
    await user.press(screen.getByRole('radio', { name: 'Goal square' }));
    await user.press(screen.getByText('Save'));
    expect(screen.getByLabelText('Square 7, empty')).toBeOnTheScreen();
  });

  it('turns a free square into a goal', async () => {
    const user = await renderWith(setSquareFree(createBoard(), 6, true));
    await user.press(screen.getByLabelText('Square 7, free'));
    await user.press(screen.getByRole('button', { name: 'Edit' }));
    await user.press(screen.getByRole('radio', { name: 'Goal square' }));
    await user.type(screen.getByLabelText('Goal'), 'Fly a kite');
    await user.press(screen.getByText('Save'));
    expect(screen.getByLabelText('Square 7, Fly a kite, to do')).toBeOnTheScreen();
  });

  describe('as a list', () => {
    it('starts as the grid and switches to the list and back', async () => {
      const user = await renderWith(titled(1));
      expect(screen.getByTestId('square-0')).toBeOnTheScreen();
      expect(screen.queryByTestId('board-list')).not.toBeOnTheScreen();

      await user.press(screen.getByLabelText('Show as a list'));
      expect(screen.getByTestId('board-list')).toBeOnTheScreen();
      expect(screen.queryByTestId('square-0')).not.toBeOnTheScreen();
      // 25 rows, the board’s title, the print button and the share button.
      expect(screen.getAllByRole('button')).toHaveLength(28);
      expect(screen.getByRole('tab', { name: 'Show as a list' })).toBeSelected();

      await user.press(screen.getByLabelText('Show as a board'));
      expect(screen.getByTestId('square-0')).toBeOnTheScreen();
      expect(screen.queryByTestId('board-list')).not.toBeOnTheScreen();
    });

    it('remembers the list between launches', async () => {
      const user = await renderWith();
      await user.press(screen.getByLabelText('Show as a list'));
      expect(await loadBoardView()).toBe('list');

      await screen.unmount();
      await renderWith();
      expect(screen.getByTestId('board-list')).toBeOnTheScreen();
    });

    it('adds a goal from the list, and the grid has it too', async () => {
      await saveBoardView('list');
      const user = await renderWith();
      await user.longPress(screen.getByTestId('row-0'));
      await user.type(screen.getByLabelText('Goal'), 'Try pottery');
      await user.press(screen.getByText('Save'));

      expect(screen.getByTestId('row-0')).toHaveProp(
        'accessibilityLabel',
        'Square 1, Try pottery, to do',
      );
      expect((await loadBoard()).squares[0].title).toBe('Try pottery');

      await user.press(screen.getByLabelText('Show as a board'));
      expect(screen.getByTestId('square-0')).toHaveProp(
        'accessibilityLabel',
        'Square 1, Try pottery, to do',
      );
    });

    it('shows in the list what was done on the grid', async () => {
      const user = await renderWith(titled(2));
      await user.longPress(screen.getByTestId('square-1'));
      await user.press(screen.getByLabelText('Show as a list'));
      expect(screen.getByTestId('row-1')).toHaveProp(
        'accessibilityLabel',
        'Square 2, Goal 2, done',
      );
      expect(screen.getByTestId('row-0')).toHaveProp(
        'accessibilityLabel',
        'Square 1, Goal 1, to do',
      );
    });

    it('marks a goal done and back from the list', async () => {
      await saveBoardView('list');
      const user = await renderWith(titled(1));
      await user.longPress(screen.getByTestId('row-0'));
      expect(screen.getByLabelText('Square 1, Goal 1, done')).toBeOnTheScreen();
      expect(screen.getByText(/1 of 25 done/)).toBeOnTheScreen();
      expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();

      await user.longPress(screen.getByTestId('row-0'));
      expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
    });

    it('shows details on long press in the list, and edits from them', async () => {
      await saveBoardView('list');
      const user = await renderWith(titled(1));
      await user.press(screen.getByTestId('row-0'));
      expect(screen.getByLabelText('Square details')).toBeOnTheScreen();
      expect(screen.getByTestId('square-details-goal')).toHaveTextContent('Goal 1');
      await user.press(screen.getByRole('button', { name: 'Edit' }));
      const input = screen.getByLabelText('Goal');
      expect(input.props.value).toBe('Goal 1');
      await user.clear(input);
      await user.type(input, 'See a comet');
      await user.press(screen.getByText('Save'));
      expect(screen.getByLabelText('Square 1, See a comet, to do')).toBeOnTheScreen();
    });

    it('marks a goal done and back from its details in the list', async () => {
      await saveBoardView('list');
      const user = await renderWith(titled(1));
      await user.press(screen.getByTestId('row-0'));
      await user.press(screen.getByRole('button', { name: 'Mark done' }));
      expect(screen.queryByLabelText('Square details')).toBeNull();
      expect(screen.getByLabelText('Square 1, Goal 1, done')).toBeOnTheScreen();

      await user.press(screen.getByTestId('row-0'));
      await user.press(screen.getByRole('button', { name: 'Not done yet' }));
      expect(screen.getByLabelText('Square 1, Goal 1, to do')).toBeOnTheScreen();
    });

    it('opens the editor for an empty row that is held, and details for a free one', async () => {
      await saveBoardView('list');
      const user = await renderWith(setSquareFree(createBoard(), 6, true));
      await user.press(screen.getByTestId('row-6'));
      expect(screen.getByLabelText('Square details')).toBeOnTheScreen();
      await user.press(screen.getByRole('button', { name: 'Close' }));

      await user.press(screen.getByTestId('row-0'));
      expect(screen.queryByLabelText('Square details')).toBeNull();
      expect(screen.getByLabelText('Goal')).toBeOnTheScreen();
    });

    it('opens a free square from the list to change it', async () => {
      await saveBoardView('list');
      const user = await renderWith(setSquareFree(createBoard(), 6, true));
      await user.press(screen.getByTestId('row-6'));
      await user.press(screen.getByRole('button', { name: 'Edit' }));
      await user.press(screen.getByRole('radio', { name: 'Goal square' }));
      await user.press(screen.getByText('Save'));
      expect(screen.getByLabelText('Square 7, empty')).toBeOnTheScreen();
    });

    it('celebrates a bingo finished from the list', async () => {
      await saveBoardView('list');
      let board = titled(5);
      for (let i = 0; i < 4; i++) board = toggleSquare(board, i);
      const user = await renderWith(board);
      await user.longPress(screen.getByTestId('row-4'));
      expect(sign('BINGO!')).toHaveLength(1);
    });
  });
});

describe('BoardScreen header', () => {
  const year = boardYear();

  it('calls a new board "My Goals" and the year', async () => {
    await renderWith();
    expect(screen.getByRole('button', { name: `My Goals ${year}` })).toBeOnTheScreen();
  });

  it('renames the board and remembers the name', async () => {
    const user = await renderWith();
    await user.press(screen.getByRole('button', { name: `My Goals ${year}` }));
    await fireEvent.changeText(screen.getByLabelText('Board title'), "Funkfinger's Goals");
    await fireEvent(screen.getByLabelText('Board title'), 'submitEditing');
    expect(screen.getByRole('button', { name: "Funkfinger's Goals" })).toBeOnTheScreen();
    expect((await loadBoard()).title).toBe("Funkfinger's Goals");
  });

  it('shows a saved name on launch', async () => {
    await renderWith({ ...createBoard(), title: 'Mine' });
    expect(screen.getByRole('button', { name: 'Mine' })).toBeOnTheScreen();
  });

  it('keeps the count on one line of its own under the name, shrinking it if need be', async () => {
    await renderWith();
    const count = screen.getByText(/0 of 24 done/);
    expect(count).toHaveProp('numberOfLines', 1);
    expect(count).toHaveProp('adjustsFontSizeToFit', true);
    expect(count).toHaveStyle({ fontSize: 20 });
    // Nothing shares its line any more.
    expect(within(screen.getByTestId('board-controls')).queryByText(/done/)).not.toBeOnTheScreen();
  });

  it('puts the Board / List switch and the print button under the card and its hint', async () => {
    await renderWith();
    const controls = screen.getByTestId('board-controls');
    expect(within(controls).getByLabelText('Show as a list')).toBeOnTheScreen();
    expect(within(controls).getByRole('button', { name: /print/i })).toBeOnTheScreen();
    // In reading order: the card, the hint, then the controls.
    const order = screen
      .getAllByTestId(/^(board-card|board-controls)$/)
      .map((element) => element.props.testID);
    expect(order).toEqual(['board-card', 'board-controls']);
    const footer = controls.parent;
    expect(within(footer!).getByText(/Tap a goal for details/)).toBeOnTheScreen();
  });

  it('puts the board and the list on the same darker background', async () => {
    const user = await renderWith();
    const background = () =>
      StyleSheet.flatten(screen.getByTestId('board-screen').props.style).backgroundColor;
    expect(background()).toBe('#E4D5B5');
    await user.press(screen.getByRole('tab', { name: 'Show as a list' }));
    expect(background()).toBe('#E4D5B5');
  });
});
