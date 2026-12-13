import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import { StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import {
  createBoard,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';

import { BoardGrid, CardPiece, friendSquareHint, squareHint, squareLabel } from './board-grid';

const LONG = 'Cook through five recipes from the book on the shelf';

function sample(): Board {
  let board = createBoard();
  board = setSquareTitle(board, 0, 'Fly a kite');
  board = setSquareTitle(board, 1, LONG);
  board = setSquareTitle(board, 2, 'Go bowling');
  board = toggleSquare(board, 2);
  board = setSquareFree(board, 3, true);
  return board;
}

async function renderGrid(bingoSquares: number[] = []) {
  const onPressSquare = jest.fn();
  await render(
    <BoardGrid
      board={sample()}
      bingoSquares={new Set(bingoSquares)}
      onPressSquare={onPressSquare}
    >
      <Text>over the card</Text>
    </BoardGrid>,
  );
  return { onPressSquare, user: userEvent.setup() };
}

describe('squareLabel and squareHint', () => {
  const board = sample();
  it.each([
    [0, 'Square 1, Fly a kite, to do', 'Tap for details, or to mark it done'],
    [2, 'Square 3, Go bowling, done', 'Tap for details, or to mark it not done'],
    [3, 'Square 4, free', 'Tap for details'],
    [4, 'Square 5, empty', 'Tap to add a goal'],
  ])('describe square %i', (index, label, hint) => {
    expect(squareLabel(index, board.squares[index])).toBe(label);
    expect(squareHint(board.squares[index])).toBe(hint);
  });
});

/** Tells the grid how much room it has, as the screen does once it is laid out. */
async function giveRoom(width: number, height: number) {
  await fireEvent(screen.getByTestId('board-room'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });
}

const flat = (element: { props: { style?: StyleProp<ViewStyle> } }) =>
  StyleSheet.flatten(element.props.style) ?? {};

describe('BoardGrid', () => {
  it('is not shown until it knows how much room it has', async () => {
    await renderGrid();
    expect(screen.getByTestId('board-card')).not.toBeVisible();
    await giveRoom(360, 479);
    expect(screen.getByTestId('board-card')).toBeVisible();
  });

  it('fills the room it is given, so squares can be taller than wide', async () => {
    await renderGrid();
    await giveRoom(360, 479);
    expect(flat(screen.getByTestId('board-card'))).toMatchObject({
      width: 360,
      height: 479,
    });
  });

  it('stops growing in a very tall room', async () => {
    await renderGrid();
    await giveRoom(360, 1200);
    // Squares 68pt wide, so at most 102pt tall.
    expect(flat(screen.getByTestId('board-card')).height).toBeCloseTo(20 + 5 * 102);
  });

  it('sets goals larger, on more lines, when squares are taller', async () => {
    await renderGrid();
    await giveRoom(348, 348);
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 4);
    await giveRoom(398, 554);
    expect(screen.getByText(LONG)).toHaveStyle({ fontSize: 13 });
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 5);
  });

  it('keeps the blot near round on a tall square, with the goal still over its twin', async () => {
    await renderGrid();
    await giveRoom(398, 554);
    const blot = flat(screen.getByTestId('blot-2'));
    expect(blot.top).toBeCloseTo(8.65);
    expect(blot.bottom).toBeCloseTo(8.65);
  });

  it('draws what it is given over the card', async () => {
    await renderGrid();
    expect(screen.getByText('over the card')).toBeOnTheScreen();
  });

  it('draws 25 squares', async () => {
    await renderGrid();
    expect(screen.getAllByRole('button')).toHaveLength(25);
  });

  it('sets a short goal large and a long one small, cut off rather than broken', async () => {
    await renderGrid();
    expect(screen.getByText('Fly a kite')).toHaveStyle({ fontSize: 18 });
    expect(screen.getByText('Fly a kite')).toHaveProp('numberOfLines', 2);
    expect(screen.getByText(LONG)).toHaveStyle({ fontSize: 12 });
    expect(screen.getByText(LONG)).toHaveProp('numberOfLines', 4);
    expect(screen.getByText(LONG)).toHaveProp('ellipsizeMode', 'tail');
  });

  it('daubs a done goal, and only a done goal', async () => {
    await renderGrid();
    expect(screen.getByTestId('blot-2')).toHaveStyle({
      transform: [{ rotate: '12deg' }],
    });
    expect(screen.queryByTestId('blot-0')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('blot-3')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('blot-4')).not.toBeOnTheScreen();
  });

  it('prints a done goal on the square and again on the blot, in different colours', async () => {
    await renderGrid();
    const [onSquare, onBlot] = screen.getAllByText('Go bowling');
    expect(onSquare.props.style).not.toEqual(onBlot.props.style);
    expect(onBlot).toHaveStyle({ fontSize: 18 });
    expect(screen.getAllByText('Fly a kite')).toHaveLength(1);
  });

  it('marks a free square with its label and star, and no blot', async () => {
    await renderGrid();
    expect(screen.getByText('FREE')).toBeOnTheScreen();
    expect(screen.getAllByTestId('nautical-star')).toHaveLength(1);
  });

  it('shows a line with a different background and heavier text', async () => {
    await renderGrid([2, 3]);
    const [inLine] = screen.getAllByText('Go bowling');
    const notInLine = screen.getByText('Fly a kite');
    expect(inLine.props.style).not.toEqual(notInLine.props.style);
    expect(inLine).toHaveStyle({ fontFamily: 'BarlowCondensed_700Bold' });
    expect(notInLine).toHaveStyle({
      fontFamily: 'BarlowCondensed_600SemiBold',
    });
    expect(screen.getByTestId('square-2')).not.toHaveStyle(
      screen.getByTestId('square-0').props.style,
    );
    // The blot stays on a done goal in a line.
    expect(screen.getByTestId('blot-2')).toBeOnTheScreen();
  });

  it('keeps a square the sweep is coming to as it was until the sweep reaches it', async () => {
    jest.useFakeTimers();
    const sweep = {
      id: 1,
      delays: new Map([
        [2, 0],
        [3, 120],
      ]),
    };
    await render(
      <BoardGrid
        board={sample()}
        bingoSquares={new Set([2, 3])}
        onPressSquare={jest.fn()}
        sweep={sweep}
      />,
    );
    const bold = { fontFamily: 'BarlowCondensed_700Bold' };
    const goal = () => screen.getAllByText('Go bowling')[0];
    const free = () => screen.getByText('FREE');
    expect(goal()).not.toHaveStyle(bold);
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    // Reached: mustard, and the blot bounces.
    expect(goal()).toHaveStyle(bold);
    expect(StyleSheet.flatten(screen.getByTestId('blot-2').props.style).transform).toContainEqual({
      scale: 1,
    });
    expect(StyleSheet.flatten(screen.getByTestId('square-3').props.style).backgroundColor).toBe(
      StyleSheet.flatten(screen.getByTestId('square-0').props.style).backgroundColor,
    );
    await act(async () => {
      jest.advanceTimersByTime(120);
    });
    expect(free()).toBeOnTheScreen();
    expect(StyleSheet.flatten(screen.getByTestId('square-3').props.style).backgroundColor).toBe(
      StyleSheet.flatten(screen.getByTestId('square-2').props.style).backgroundColor,
    );
    jest.useRealTimers();
  });

  it('reports taps by square, and a hold is a tap', async () => {
    const { onPressSquare, user } = await renderGrid();
    await user.press(screen.getByLabelText('Square 5, empty'));
    expect(onPressSquare).toHaveBeenLastCalledWith(4);
    await user.longPress(screen.getByLabelText('Square 1, Fly a kite, to do'));
    expect(onPressSquare).toHaveBeenLastCalledWith(0);
    expect(onPressSquare).toHaveBeenCalledTimes(2);
  });
});

describe('cheers on a card', () => {
  it('says how many cheers a goal has, and nothing when it has none', () => {
    const board = sample();
    expect(squareLabel(0, board.squares[0], 1)).toBe('Square 1, Fly a kite, to do, 1 cheer');
    expect(squareLabel(2, board.squares[2], 3)).toBe('Square 3, Go bowling, done, 3 cheers');
    expect(squareLabel(0, board.squares[0], 0)).toBe('Square 1, Fly a kite, to do');
    // Free and empty squares are not cheered.
    expect(squareLabel(3, board.squares[3], 2)).toBe('Square 4, free');
  });

  it('puts a count in the corner of the squares that have cheers', async () => {
    await render(
      <BoardGrid
        board={sample()}
        bingoSquares={new Set()}
        cheerCounts={new Map([[2, 3]])}
        onPressSquare={jest.fn()}
      />,
    );
    expect(screen.getAllByTestId('cheer-pill')).toHaveLength(1);
    expect(within(screen.getByTestId('square-2')).getByText('3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Square 3, Go bowling, done, 3 cheers')).toBeOnTheScreen();
  });
});

describe("a friend's card", () => {
  it('says a goal or a free square opens details, and nothing for an empty one', () => {
    const board = sample();
    expect(friendSquareHint(board.squares[0])).toBe('Tap for details');
    expect(friendSquareHint(board.squares[3])).toBe('Tap for details');
    expect(friendSquareHint(board.squares[4])).toBeUndefined();
  });

  const props = () => ({
    board: sample(),
    bingoSquares: new Set<number>(),
    onPressSquare: jest.fn(),
  });

  it('has a plus on an empty square of my own card', async () => {
    await render(<BoardGrid {...props()} />);
    expect(screen.getByTestId('square-4').children).not.toHaveLength(0);
  });

  it('has no plus on an empty square: there is nothing to add', async () => {
    await render(<BoardGrid friend {...props()} />);
    expect(screen.getByTestId('square-4').children).toHaveLength(0);
    expect(screen.getByTestId('square-4').props.accessibilityHint).toBeUndefined();
    expect(screen.getByTestId('square-0').props.accessibilityHint).toBe('Tap for details');
  });
});

describe('CardPiece', () => {
  const hidden = { includeHiddenElements: true };
  const squares = [
    { title: 'Nap', completedAt: null },
    { title: 'See a comet', completedAt: '2027-01-01T00:00:00.000Z' },
    { title: '', completedAt: null },
    { title: '', completedAt: null, free: true as const },
  ];
  const look = (element: { props: { style?: StyleProp<ViewStyle & TextStyle> } }) =>
    StyleSheet.flatten(element.props.style) ?? {};

  it('draws the same squares as the board, with nothing to press', async () => {
    await render(<CardPiece squares={squares} columns={2} width={200} />);
    expect(screen.getByText('Nap', hidden)).toBeOnTheScreen();
    expect(screen.getAllByText('See a comet', hidden)).toHaveLength(2); // ink, and on the blot
    expect(screen.getByTestId('nautical-star', hidden)).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', hidden)).toHaveLength(0);
  });

  it('is kept from screen readers: it is a picture', async () => {
    await render(<CardPiece squares={squares} columns={2} width={200} />);
    expect(screen.queryByText('Nap')).not.toBeOnTheScreen();
  });

  it('marks only the squares on a finished line, when told which', async () => {
    await render(
      <CardPiece squares={squares} columns={2} width={200} bingoSquares={new Set([1])} />,
    );
    // Mustard behind a square on a line, and its words heavier.
    expect(look(screen.getByText('Nap', hidden))).toMatchObject({
      fontFamily: 'BarlowCondensed_600SemiBold',
    });
    expect(look(screen.getAllByText('See a comet', hidden)[0])).toMatchObject({
      fontFamily: 'BarlowCondensed_700Bold',
    });
  });

  it('keeps its squares square at any number of columns', async () => {
    await render(<CardPiece squares={squares} columns={4} width={200} />);
    // One row of four: 8pt of rule outside, three 3pt rules between.
    const side = (200 - 8 - 9) / 4;
    expect(look(screen.getByTestId('card-piece', hidden))).toMatchObject({
      width: 200,
      height: 8 + side,
      backgroundColor: '#B3261E',
    });
  });

  it("keeps a friend's card's rules and daubs it in blue", async () => {
    await render(<CardPiece squares={squares} columns={2} width={200} friend />);
    expect(look(screen.getByTestId('card-piece', hidden)).backgroundColor).toBe('#B3261E');
  });

  it('can leave the words out for a card too small to read', async () => {
    await render(<CardPiece squares={squares} columns={2} width={100} bare />);
    expect(screen.queryByText('Nap', hidden)).not.toBeOnTheScreen();
    expect(screen.queryByTestId('nautical-star', hidden)).not.toBeOnTheScreen();
  });

  it('turns every square mustard for a finished line', async () => {
    await render(<CardPiece squares={squares.slice(0, 2)} columns={2} width={200} bingo />);
    expect(look(screen.getByText('Nap', hidden)).color).toBe('#2A1A14');
  });
});

describe('BoardGrid, moving squares', () => {
  async function renderMovable(friend = false) {
    const onMoveSquare = jest.fn();
    const onLift = jest.fn();
    const onPressSquare = jest.fn();
    await render(
      <BoardGrid
        board={sample()}
        bingoSquares={new Set()}
        onPressSquare={onPressSquare}
        onMoveSquare={onMoveSquare}
        onLift={onLift}
        friend={friend}
      />,
    );
    // 375 wide: the card is 375 - 2×4 outer rule, five squares of 70.2 with 3 between.
    await giveRoom(375, 375);
    return { onMoveSquare, onLift, onPressSquare };
  }

  /** A finger on the screen, as the responder system reports it to the card. */
  function finger() {
    const touch = {
      touchActive: true,
      startPageX: 0,
      startPageY: 0,
      startTimeStamp: 0,
      currentPageX: 0,
      currentPageY: 0,
      currentTimeStamp: 0,
      previousPageX: 0,
      previousPageY: 0,
      previousTimeStamp: 0,
    };
    const history = {
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: 0,
      touchBank: [touch],
    };
    const event = () => ({ touchHistory: history, nativeEvent: { touches: [{}] } });
    const card = () => screen.getByTestId('board-card');
    let granted = false;
    /** The card's own handler, called as the responder system would. */
    const send = (name: string) =>
      act(async () => {
        card().props[name](event());
      });
    return {
      down: async () => {
        await send('onStartShouldSetResponderCapture');
      },
      /** Moves the finger to `dx`, `dy` from where it went down; says whether the card took it. */
      to: async (dx: number, dy: number) => {
        history.mostRecentTimeStamp += 16;
        Object.assign(touch, {
          previousPageX: touch.currentPageX,
          previousPageY: touch.currentPageY,
          previousTimeStamp: touch.currentTimeStamp,
          currentPageX: dx,
          currentPageY: dy,
          currentTimeStamp: history.mostRecentTimeStamp,
        });
        // Once the card has the finger, the responder system sends it moves without asking.
        const taken = granted ? false : card().props.onMoveShouldSetResponderCapture(event());
        if (taken) {
          granted = true;
          await send('onResponderGrant');
        }
        await send('onResponderMove');
        return taken as boolean;
      },
      up: async () => {
        touch.touchActive = false;
        history.numberActiveTouches = 0;
        await send('onResponderRelease');
      },
    };
  }

  it('picks up a held square, with a tap, and drops it on the square it is let go over', async () => {
    const { onMoveSquare, onLift, onPressSquare } = await renderMovable();
    const hand = finger();
    await hand.down();
    await fireEvent(screen.getByTestId('square-0'), 'longPress');
    expect(onLift).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('lifted-0')).toBeOnTheScreen();
    // Two squares right and one down.
    expect(await hand.to(2 * 73 - 5, 70)).toBe(true);
    // The square is told the finger has gone (on the web, before the card has it): it stays up.
    await fireEvent(screen.getByTestId('square-0'), 'pressOut');
    expect(screen.getByTestId('lifted-0')).toBeOnTheScreen();
    // The card takes the finger on its first move and follows it from the next.
    expect(await hand.to(2 * 73, 73)).toBe(false);
    expect(flat(screen.getByTestId('square-7'))).toMatchObject({ outlineWidth: 3 });
    await hand.up();
    expect(onMoveSquare).toHaveBeenCalledWith(0, 7);
    expect(onPressSquare).not.toHaveBeenCalled();
    expect(screen.queryByTestId('lifted-0')).toBeNull();
  });

  it('puts a square back when it is let go where it started', async () => {
    const { onMoveSquare } = await renderMovable();
    const hand = finger();
    await hand.down();
    await fireEvent(screen.getByTestId('square-6'), 'longPress');
    await hand.to(20, -10);
    await hand.up();
    expect(onMoveSquare).not.toHaveBeenCalled();
    expect(screen.queryByTestId('lifted-6')).toBeNull();
  });

  it('puts a square back when it is held and let go without moving', async () => {
    const { onMoveSquare } = await renderMovable();
    await fireEvent(screen.getByTestId('square-2'), 'longPress');
    expect(screen.getByTestId('lifted-2')).toBeOnTheScreen();
    await fireEvent(screen.getByTestId('square-2'), 'pressOut');
    expect(screen.queryByTestId('lifted-2')).toBeNull();
    expect(onMoveSquare).not.toHaveBeenCalled();
  });

  it('leaves a finger to the squares until one is held', async () => {
    await renderMovable();
    const hand = finger();
    await hand.down();
    expect(await hand.to(100, 0)).toBe(false);
  });

  it('moves a square one place at a time with VoiceOver', async () => {
    const { onMoveSquare } = await renderMovable();
    const act = (index: number, actionName: string) =>
      fireEvent(screen.getByTestId(`square-${index}`), 'accessibilityAction', {
        nativeEvent: { actionName },
      });
    expect(screen.getByTestId('square-0').props.accessibilityActions).toHaveLength(4);
    await act(0, 'moveRight');
    await act(0, 'moveUp');
    await act(12, 'moveDown');
    expect(onMoveSquare.mock.calls).toEqual([
      [0, 1],
      [12, 17],
    ]);
  });

  it("can't rearrange a friend's card", async () => {
    const { onLift } = await renderMovable(true);
    expect(screen.getByTestId('square-0').props.accessibilityActions).toBeUndefined();
    expect(screen.getByTestId('board-card').props.onMoveShouldSetResponderCapture).toBeUndefined();
    await fireEvent(screen.getByTestId('square-0'), 'longPress');
    expect(onLift).not.toHaveBeenCalled();
  });
});
