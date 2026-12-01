import { StyleSheet, View } from 'react-native';

import { BOARD_SIZE, isCompleted, isFree, type Board, type Square } from '@/board/board';
import { SquareTile } from '@/components/square-tile';
import { usePalette } from '@/theme';

type Props = {
  board: Board;
  /** Indexes of squares that are part of a completed line. */
  bingoSquares: ReadonlySet<number>;
  onPressSquare: (index: number) => void;
  onLongPressSquare: (index: number) => void;
};

export function squareLabel(index: number, square: Square): string {
  const position = `Square ${index + 1}`;
  if (isFree(square)) return `${position}, free`;
  if (square.title === '') return `${position}, empty`;
  return `${position}, ${square.title}, ${isCompleted(square) ? 'done' : 'to do'}`;
}

export function squareHint(square: Square): string {
  if (isFree(square)) return 'Tap to change, hold for details';
  if (square.title === '') return 'Tap to add a goal';
  return 'Tap to mark done, hold for details';
}

/** Cuts a list of squares into rows of `columns`. */
function rowsOf<T>(items: readonly T[], columns: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += columns) {
    rows.push(items.slice(start, start + columns));
  }
  return rows;
}

/** The card: a ruled grid, drawn as square tiles on a backing in the rule colour. */
export function BoardGrid({ board, bingoSquares, onPressSquare, onLongPressSquare }: Props) {
  const palette = usePalette();
  return (
    <View style={[styles.card, styles.whole, { backgroundColor: palette.squareBorder }]}>
      {rowsOf(board.squares, BOARD_SIZE).map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((square, c) => {
            const index = r * BOARD_SIZE + c;
            return (
              <SquareTile
                key={index}
                testIDs
                square={square}
                index={index}
                inBingo={bingoSquares.has(index)}
                accessibilityLabel={squareLabel(index, square)}
                accessibilityHint={squareHint(square)}
                onPress={() => onPressSquare(index)}
                onLongPress={() => onLongPressSquare(index)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

type PieceProps = {
  squares: readonly Square[];
  columns: number;
  /** How wide to draw it, in points. Squares stay square. */
  width: number;
  /** Every square is part of a completed line. */
  bingo?: boolean;
  /** A friend's card: rules and blots in the friend's ink. */
  friend?: boolean;
  /** No goals, plus signs or stars: only paper and blots. */
  bare?: boolean;
};

/**
 * A piece of a card to look at, not to use: the same rules and the same
 * squares as the board, at any number of columns. Pictures of the board (the
 * introduction) are made of these, so they change when the board does.
 */
export function CardPiece({ squares, columns, width, bingo, friend, bare }: PieceProps) {
  const palette = usePalette();
  const rows = rowsOf(squares, columns);
  // Undo the card's padding and gaps to find what one square takes.
  const side = (width - 8 - 3 * (columns - 1)) / columns;
  return (
    <View
      testID="card-piece"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.card,
        {
          width,
          height: 8 + rows.length * side + 3 * (rows.length - 1),
          backgroundColor: friend ? palette.friendInk : palette.squareBorder,
        },
      ]}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((square, c) => (
            <SquareTile
              key={c}
              square={square}
              index={r * columns + c}
              inBingo={bingo}
              friend={friend}
              bare={bare}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // 4pt outer rule, 3pt rules between squares, square corners.
  card: { padding: 4, gap: 3 },
  whole: { width: '100%', aspectRatio: 1 },
  row: { flex: 1, flexDirection: 'row', gap: 3 },
});
