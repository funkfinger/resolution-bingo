import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BOARD_SIZE, isCompleted, isFree, type Board } from '@/board/board';
import { squareHint, squareLabel } from '@/components/board-grid';
import { usePalette } from '@/theme';

type Props = {
  board: Board;
  /** Indexes of squares that are part of a completed line. */
  bingoSquares: ReadonlySet<number>;
  onPressSquare: (index: number) => void;
  onLongPressSquare: (index: number) => void;
};

/**
 * The board's 25 squares in board order, one per row. Each row is a wide
 * square: a number tile and the goal, coloured like the grid. Deliberately no
 * checkboxes or strike-through; this is a board, not a to-do list.
 */
export function BoardList({ board, bingoSquares, onPressSquare, onLongPressSquare }: Props) {
  const palette = usePalette();

  return (
    <ScrollView
      testID="board-list"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      {board.squares.map((square, index) => {
        const free = isFree(square);
        const completed = isCompleted(square);
        // A free square already counts, so it looks done.
        const done = completed || free;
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
            testID={`row-${index}`}
            accessibilityRole="button"
            accessibilityLabel={squareLabel(index, square)}
            accessibilityHint={squareHint(square)}
            onPress={() => onPressSquare(index)}
            onLongPress={() => onLongPressSquare(index)}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: background, borderColor: palette.squareBorder },
              // A little air between board rows, so the list still reads as a board.
              index > 0 && index % BOARD_SIZE === 0 && styles.newBoardRow,
              pressed && styles.pressed,
            ]}>
            <View style={[styles.number, { borderColor: color }]}>
              <Text style={[styles.numberText, { color }]}>{index + 1}</Text>
            </View>
            <Text style={[styles.title, { color }, empty && styles.emptyTitle]}>
              {empty ? '+ Add a goal' : free ? '★ Free square' : square.title}
            </Text>
            {completed && <Text style={[styles.cue, { color }]}>Done!</Text>}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, alignSelf: 'stretch' },
  content: { gap: 6, paddingBottom: 8 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  newBoardRow: { marginTop: 10 },
  pressed: { opacity: 0.7 },
  number: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontSize: 13, fontWeight: '700' },
  title: { flex: 1, fontSize: 16, fontWeight: '600' },
  emptyTitle: { fontWeight: '400' },
  cue: { fontSize: 13, fontWeight: '800' },
});
