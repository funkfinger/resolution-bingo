import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BOARD_SIZE, isCompleted, isFree, type Board, type Square } from '@/board/board';
import { cardLayout, INNER_RULE, OUTER_RULE, type Size } from '@/components/card-layout';
import { SquareTile } from '@/components/square-tile';
import { usePalette } from '@/theme';

type Props = {
  board: Board;
  /** Indexes of squares that are part of a completed line. */
  bingoSquares: ReadonlySet<number>;
  onPressSquare: (index: number) => void;
  /** A friend's card: daubed in blue, to look at and not to change. */
  friend?: boolean;
  /** How many cheers each square has, by index. Squares left out have none. */
  cheerCounts?: ReadonlyMap<number, number>;
  /** The square whose goal has just been done: its blot drops in. */
  landing?: number | null;
  /** That blot has settled. */
  onLanded?: () => void;
  /**
   * A mustard sweep under way: which squares it reaches, and how many milliseconds from now.
   * `id` is new for each sweep.
   */
  sweep?: { id: number; delays: ReadonlyMap<number, number> } | null;
  /** Drawn over the card and no bigger than it: the BINGO! sign. */
  children?: ReactNode;
};

export function squareLabel(index: number, square: Square, cheers = 0): string {
  const position = `Square ${index + 1}`;
  if (isFree(square)) return `${position}, free`;
  if (square.title === '') return `${position}, empty`;
  const label = `${position}, ${square.title}, ${isCompleted(square) ? 'done' : 'to do'}`;
  if (cheers === 0) return label;
  return `${label}, ${cheers === 1 ? '1 cheer' : `${cheers} cheers`}`;
}

export function squareHint(square: Square): string {
  if (isFree(square)) return 'Tap for details';
  if (square.title === '') return 'Tap to add a goal';
  return isCompleted(square)
    ? 'Tap for details, or to mark it not done'
    : 'Tap for details, or to mark it done';
}

/** On a friend's card nothing changes; a goal or a free square opens its details. */
export function friendSquareHint(square: Square): string | undefined {
  return square.title === '' && !isFree(square) ? undefined : 'Tap for details';
}

/** Cuts a list of squares into rows of `columns`. */
function rowsOf<T>(items: readonly T[], columns: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += columns) {
    rows.push(items.slice(start, start + columns));
  }
  return rows;
}

/**
 * The card: a ruled grid, drawn as tiles on a backing in the rule colour. It
 * takes all the room its parent has and grows the card into it, so squares
 * may be taller than wide (`cardLayout` says how far). The room is only known
 * once it has been laid out; until then the card is there but not shown.
 */
export function BoardGrid({
  board,
  bingoSquares,
  onPressSquare,
  friend = false,
  cheerCounts,
  landing = null,
  onLanded,
  sweep = null,
  children,
}: Props) {
  const palette = usePalette();
  const [room, setRoom] = useState<Size | null>(null);
  const { card, square } = cardLayout({
    columns: BOARD_SIZE,
    rows: BOARD_SIZE,
    // Before it is measured: the card on a 390pt phone, squares square.
    ...(room ?? { width: 348 }),
  });
  return (
    <View
      testID="board-room"
      style={styles.room}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== room?.width || layout.height !== room?.height) {
          setRoom({ width: layout.width, height: layout.height });
        }
      }}>
      <View style={[styles.over, room === null && styles.unmeasured]}>
        <View
          testID="board-card"
          style={[styles.card, card, { backgroundColor: palette.squareBorder }]}>
          {rowsOf(board.squares, BOARD_SIZE).map((row, r) => (
            // The row a daub is landing in stays over the rows below, so its ink can fly over them.
            <View
              key={r}
              style={[
                styles.row,
                landing !== null && Math.floor(landing / BOARD_SIZE) === r && styles.onTop,
              ]}>
              {row.map((item, c) => {
                const index = r * BOARD_SIZE + c;
                const sweepDelay = sweep?.delays.get(index);
                return (
                  <SquareTile
                    // A square the sweep is coming to is drawn afresh, so its wait starts now.
                    key={sweepDelay === undefined ? index : `${index}-sweep-${sweep?.id}`}
                    sweepDelay={sweepDelay}
                    testIDs
                    square={item}
                    size={square}
                    index={index}
                    inBingo={bingoSquares.has(index)}
                    friend={friend}
                    landing={landing === index}
                    onLanded={landing === index ? onLanded : undefined}
                    cheers={cheerCounts?.get(index)}
                    accessibilityLabel={squareLabel(index, item, cheerCounts?.get(index))}
                    accessibilityHint={friend ? friendSquareHint(item) : squareHint(item)}
                    onPress={() => onPressSquare(index)}
                  />
                );
              })}
            </View>
          ))}
        </View>
        {children}
      </View>
    </View>
  );
}

type PieceProps = {
  squares: readonly Square[];
  columns: number;
  /** How wide to draw it, in points. Its squares are square. */
  width: number;
  /** Every square is part of a completed line. */
  bingo?: boolean;
  /** Or only these, by index: a whole card with its finished lines. */
  bingoSquares?: ReadonlySet<number>;
  /** A friend's card: the blots are blue. */
  friend?: boolean;
  /** No goals, plus signs or stars: only paper and blots. */
  bare?: boolean;
  /** Empty squares are left blank: a picture to send, with nothing to add. */
  still?: boolean;
};

/**
 * A piece of a card to look at, not to use: the same rules and the same
 * squares as the board, at any number of columns. Pictures of the board (the
 * introduction) are made of these, so they change when the board does.
 */
export function CardPiece({
  squares,
  columns,
  width,
  bingo,
  bingoSquares,
  friend,
  bare,
  still,
}: PieceProps) {
  const palette = usePalette();
  const rows = rowsOf(squares, columns);
  const { card, square } = cardLayout({ columns, rows: rows.length, width });
  return (
    <View
      testID="card-piece"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.card,
        {
          ...card,
          backgroundColor: palette.squareBorder,
        },
      ]}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((item, c) => (
            <SquareTile
              key={c}
              square={item}
              size={square}
              index={r * columns + c}
              inBingo={bingo || bingoSquares?.has(r * columns + c)}
              friend={friend}
              bare={bare}
              still={still}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  onTop: { zIndex: 1 },
  room: { flex: 1, alignSelf: 'stretch' },
  // The card and whatever is drawn over it, centred when narrower than the room.
  over: { alignSelf: 'center' },
  unmeasured: { opacity: 0 },
  // The rules: an outer one around the card and thinner ones between squares.
  card: { padding: OUTER_RULE, gap: INNER_RULE },
  row: { flex: 1, flexDirection: 'row', gap: INNER_RULE },
});
