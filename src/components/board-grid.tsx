import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BOARD_SIZE, isCompleted, isFree, type Board, type Square } from '@/board/board';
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
  if (isFree(square)) return 'Tap to change';
  if (square.title === '') return 'Tap to add a goal';
  return 'Tap to mark done, hold to edit';
}

export function BoardGrid({ board, bingoSquares, onPressSquare, onLongPressSquare }: Props) {
  const palette = usePalette();
  const rows = Array.from({ length: BOARD_SIZE }, (_, r) => r);
  const columns = rows;

  return (
    <View style={styles.grid}>
      {rows.map((r) => (
        <View key={r} style={styles.row}>
          {columns.map((c) => {
            const index = r * BOARD_SIZE + c;
            const square = board.squares[index];
            const free = isFree(square);
            // A free square already counts, so it looks done.
            const done = isCompleted(square) || free;
            const inBingo = bingoSquares.has(index);
            const empty = square.title === '' && !free;
            const background = inBingo ? palette.bingo : done ? palette.done : palette.square;
            const color = inBingo
              ? palette.bingoText
              : done
                ? palette.doneText
                : empty
                  ? palette.squareEmptyText
                  : palette.text;
            return (
              <Pressable
                key={index}
                testID={`square-${index}`}
                accessibilityRole="button"
                accessibilityLabel={squareLabel(index, square)}
                accessibilityHint={squareHint(square)}
                onPress={() => onPressSquare(index)}
                onLongPress={() => onLongPressSquare(index)}
                style={({ pressed }) => [
                  styles.square,
                  { backgroundColor: background, borderColor: palette.squareBorder },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[styles.title, { color }, empty && styles.plus]}
                  numberOfLines={4}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}>
                  {empty ? '+' : free ? '★\nFree' : square.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { width: '100%', aspectRatio: 1, gap: 6 },
  row: { flex: 1, flexDirection: 'row', gap: 6 },
  square: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  pressed: { opacity: 0.7 },
  title: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  plus: { fontSize: 22, fontWeight: '400' },
});
