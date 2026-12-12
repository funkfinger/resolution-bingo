import {
  type Board,
  completedCount,
  defaultBoardTitle,
  findBingos,
  goalCount,
  isBlackout,
  isCompleted,
  isFree,
} from '@/board/board';
import { progressLine } from '@/components/board-banner';

/**
 * What the Home and Lock Screen widget is handed: the card, already worked
 * out (`docs/features/widget.md`). The widget's own code is copied into the
 * widget as text and can use nothing but what it is given, so everything it
 * shows is decided here, where it can be tested.
 */

/** One square as the widget draws it. */
export type WidgetCell =
  /** No goal written yet. */
  | 'empty'
  /** A goal still to do. */
  | 'todo'
  /** A goal done. */
  | 'done'
  /** A free square. */
  | 'free'
  /** Done or free, on a finished line: drawn on mustard. */
  | 'bingo';

export type CardWidgetProps = {
  /** The card's name. */
  title: string;
  /** The 25 squares, row by row. */
  cells: WidgetCell[];
  /** Each square's goal, for the large size; '' for empty and free squares. */
  words: string[];
  done: number;
  goals: number;
  bingos: number;
  /** "10 of 24 done • 1 bingo", or the news when there is some. */
  summary: string;
  /** For the Lock Screen's one line: "10/24 · 1 bingo". */
  short: string;
  /** An open goal picked at random, as a suggestion for what to do next; '' when none is left. */
  next: string;
};

/** What the widget shows before the app has handed it a card. */
export const EMPTY_CARD: CardWidgetProps = {
  title: 'My card',
  cells: Array<WidgetCell>(25).fill('empty'),
  words: Array<string>(25).fill(''),
  done: 0,
  goals: 0,
  bingos: 0,
  summary: 'Open the app to fill your card',
  short: 'Fill your card',
  next: '',
};

/**
 * `keep` is the goal suggested last time: it stays while it is still open, so
 * the suggestion doesn't jump about every time the card changes. Otherwise one
 * is picked with `random` (a number from 0 up to 1, like `Math.random`).
 */
export function cardForWidget(
  board: Board,
  keep = '',
  random: () => number = Math.random,
): CardWidgetProps {
  const lines = findBingos(board);
  const onALine = new Set(lines.flat());
  const done = completedCount(board);
  const goals = goalCount(board);
  const bingos = lines.length;
  const blackout = isBlackout(board);

  const cells = board.squares.map((square, i): WidgetCell => {
    if (onALine.has(i)) return 'bingo';
    if (isFree(square)) return 'free';
    if (isCompleted(square)) return 'done';
    return square.title.trim() === '' ? 'empty' : 'todo';
  });

  const written = board.squares.filter((s) => !isFree(s) && s.title.trim() !== '').length;
  const summary = blackout
    ? 'BLACKOUT! Every square done'
    : written === 0
      ? 'Open the app to fill your card'
      : progressLine({ done, goals, bingos });
  const short = blackout
    ? 'BLACKOUT!'
    : `${done}/${goals}${bingos > 0 ? ` · ${bingos === 1 ? '1 bingo' : `${bingos} bingos`}` : ''}`;

  return {
    title: board.title?.trim() || defaultBoardTitle(),
    cells,
    words: board.squares.map((s) => (isFree(s) ? '' : s.title.trim())),
    done,
    goals,
    bingos,
    summary,
    short,
    next: nextGoal(board, keep, random),
  };
}

/** An open goal to suggest: the one kept if it is still open, else one at random. */
function nextGoal(board: Board, keep: string, random: () => number): string {
  const open = board.squares
    .filter((s) => !isFree(s) && !isCompleted(s))
    .map((s) => s.title.trim())
    .filter((title) => title !== '');
  if (open.length === 0) return '';
  if (open.includes(keep)) return keep;
  return open[Math.min(open.length - 1, Math.floor(random() * open.length))];
}
