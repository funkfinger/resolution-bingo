import { render, screen } from '@testing-library/react-native';

import { APP_NAME } from '@/app-name';
import { BOARD_SIZE, createStarterBoard, setSquareTitle, toggleSquare } from '@/board/board';

import { CardPiece } from './board-grid';
import { CardPicture, PICTURE_SITE } from './card-picture';

const hidden = { includeHiddenElements: true };
const TITLE = 'My Goals 2027';

/** A card with its top row filled in and done: one bingo. */
function withBingo() {
  let board = createStarterBoard();
  for (let column = 0; column < BOARD_SIZE; column += 1) {
    board = toggleSquare(setSquareTitle(board, column, `Goal ${column + 1}`), column);
  }
  return setSquareTitle(board, 5, 'Try pottery');
}

describe('CardPicture', () => {
  it('has the board’s name, the count, every goal and the app’s name', async () => {
    await render(<CardPicture board={withBingo()} title={TITLE} />);
    expect(screen.getByText(TITLE, hidden)).toBeOnTheScreen();
    expect(screen.getByText('5 of 24 done • 1 bingo', hidden)).toBeOnTheScreen();
    expect(screen.getByText('Try pottery', hidden)).toBeOnTheScreen();
    expect(screen.getAllByText('Goal 1', hidden)).toHaveLength(2); // ink, and on the blot
    expect(screen.getByTestId('nautical-star', hidden)).toBeOnTheScreen(); // the free square
    expect(screen.getByText(APP_NAME, hidden)).toBeOnTheScreen();
    expect(screen.getByText(PICTURE_SITE, hidden)).toBeOnTheScreen();
  });

  it('is a picture: nothing to press, and kept from screen readers', async () => {
    await render(<CardPicture board={withBingo()} title={TITLE} />);
    expect(screen.queryAllByRole('button', hidden)).toHaveLength(0);
    expect(screen.queryByText(TITLE)).not.toBeOnTheScreen();
  });

  it('leaves empty squares blank: there is nothing to add in a picture', async () => {
    await render(<CardPicture board={withBingo()} title={TITLE} />);
    expect(screen.queryAllByTestId('plus', hidden)).toHaveLength(0);
  });

  it('is the only card without them: a card piece keeps its plus signs', async () => {
    await render(<CardPiece squares={withBingo().squares} columns={BOARD_SIZE} width={348} />);
    expect(screen.queryAllByTestId('plus', hidden)).toHaveLength(18);
  });

  it('keeps its size whatever the phone’s text size', async () => {
    await render(<CardPicture board={withBingo()} title={TITLE} />);
    for (const words of [TITLE, APP_NAME, PICTURE_SITE]) {
      expect(screen.getByText(words, hidden).props.allowFontScaling).toBe(false);
    }
  });
});
