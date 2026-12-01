/**
 * How big a card and its squares are drawn. A card is a ruled grid: a 4pt
 * rule around it and 3pt rules between squares (docs/design/design-spec.md).
 */
export type Size = { width: number; height: number };

export const OUTER_RULE = 4;
export const INNER_RULE = 3;

/**
 * A square is at most this many times as tall as it is wide. The tallest
 * phone (iPhone 17 Pro Max, 440 by 956pt) leaves room for about 1.4, so every
 * phone's card fills its space; past 1.5 (a tall browser window, an iPad
 * column) the squares would turn into strips with the goal lost in the
 * middle, and the card stops growing instead.
 */
export const TALLEST = 1.5;

/**
 * And at least this many times as tall as it is wide: below it a three-line
 * goal no longer fits. Where there isn't the height for that (a wide, short
 * window) the card gets narrower instead, so it never runs off the bottom.
 */
export const SHORTEST = 0.75;

type Space = {
  columns: number;
  rows: number;
  /** The card is this wide, unless there is too little height for it. */
  width: number;
  /** The room there is for the card to grow into. Left out, squares are square. */
  height?: number;
};

/** What the rules take from a run of squares. */
const rules = (count: number) => 2 * OUTER_RULE + INNER_RULE * (count - 1);

/**
 * The card's size and one square's size. With a `height` the card fills it,
 * as far as `TALLEST` and `SHORTEST` allow; without one its squares are square.
 */
export function cardLayout({ columns, rows, width, height }: Space): {
  card: Size;
  square: Size;
} {
  const widest = Math.max(0, (width - rules(columns)) / columns);
  const room = height === undefined ? widest : Math.max(0, (height - rules(rows)) / rows);
  const square = {
    width: Math.min(widest, room / SHORTEST),
    height: Math.min(room, widest * TALLEST),
  };
  return {
    card: {
      width: rules(columns) + columns * square.width,
      height: rules(rows) + rows * square.height,
    },
    square,
  };
}
