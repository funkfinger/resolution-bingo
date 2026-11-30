import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BOARD_SIZE, isCompleted, type Board } from '@/board/board';
import { usePalette } from '@/theme';

type Props = {
  board: Board;
  /** Indexes of squares that are part of a completed line. */
  bingoSquares: ReadonlySet<number>;
  onPressSquare: (index: number) => void;
  onLongPressSquare: (index: number) => void;
};

export function squareLabel(index: number, title: string, done: boolean): string {
  const position = `Square ${index + 1}`;
  if (title === '') return `${position}, empty`;
  return `${position}, ${title}, ${done ? 'done' : 'to do'}`;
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
            const done = isCompleted(square);
            const inBingo = bingoSquares.has(index);
            const empty = square.title === '';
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
                accessibilityLabel={squareLabel(index, square.title, done)}
                accessibilityHint={
                  empty ? 'Tap to add a goal' : 'Tap to mark done, hold to edit'
                }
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
                  {empty ? '+' : square.title}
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
