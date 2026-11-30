import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BOARD_SIZE, isCompleted, isFree, type Board, type Square } from '@/board/board';
import { NauticalStar } from '@/components/nautical-star';
import { blotRotation, squareTextFit } from '@/components/square-text';
import { fonts, usePalette } from '@/theme';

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

/**
 * The card: a ruled grid, drawn as square tiles on a backing in the rule
 * colour. A done goal gets a dauber blot; a completed line turns mustard
 * behind its blots. State never rests on colour alone: done adds the blot's
 * shape, a line adds heavier text, a free square has its own label and star.
 */
export function BoardGrid({ board, bingoSquares, onPressSquare, onLongPressSquare }: Props) {
  const palette = usePalette();
  const rows = Array.from({ length: BOARD_SIZE }, (_, r) => r);
  const columns = rows;

  return (
    <View style={[styles.card, { backgroundColor: palette.squareBorder }]}>
      {rows.map((r) => (
        <View key={r} style={styles.row}>
          {columns.map((c) => {
            const index = r * BOARD_SIZE + c;
            const square = board.squares[index];
            const free = isFree(square);
            const done = isCompleted(square);
            const inBingo = bingoSquares.has(index);
            const empty = square.title === '' && !free;
            const fit = squareTextFit(square.title);
            const rest = inBingo ? palette.bingo : palette.square;
            // What is printed straight onto the square, outside any blot.
            const ink = inBingo ? palette.bingoText : palette.squareText;
            const turn = blotRotation(index);
            // The box is fixed, so the goal keeps its size here; it can be
            // read at any text size in the editor (hold the square).
            const goalText = {
              allowFontScaling: false,
              numberOfLines: fit.lines,
              ellipsizeMode: 'tail',
            } as const;
            const titleStyle = [
              styles.title,
              {
                fontFamily: inBingo ? fonts.bold : fonts.semiBold,
                fontSize: fit.fontSize,
                lineHeight: fit.lineHeight,
              },
            ];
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
                  { backgroundColor: pressed ? palette.squarePressed : rest },
                  pressed && styles.pressed,
                ]}>
                {empty ? (
                  <View style={styles.plus}>
                    <View
                      style={[styles.plusAcross, { backgroundColor: palette.squareEmptyText }]}
                    />
                    <View style={[styles.plusDown, { backgroundColor: palette.squareEmptyText }]} />
                  </View>
                ) : free ? (
                  <View style={styles.free}>
                    <Text allowFontScaling={false} style={[styles.freeLabel, { color: ink }]}>
                      FREE
                    </Text>
                    <NauticalStar color={ink} />
                  </View>
                ) : (
                  <>
                    <Text {...goalText} style={[titleStyle, { color: ink }]}>
                      {square.title}
                    </Text>
                    {done && (
                      // The blot is rounder than the text block, so a long goal
                      // runs past its edge. The goal is printed twice: in ink
                      // on the square, and again in the blot's text colour,
                      // clipped to the blot. It reads on both sides of the edge.
                      <View
                        testID={`blot-${index}`}
                        style={[
                          styles.blot,
                          { backgroundColor: palette.done, transform: [{ rotate: `${turn}deg` }] },
                        ]}>
                        <View style={[styles.blotText, { transform: [{ rotate: `${-turn}deg` }] }]}>
                          <Text {...goalText} style={[titleStyle, { color: palette.doneText }]}>
                            {square.title}
                          </Text>
                        </View>
                      </View>
                    )}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // 4pt outer rule, 3pt rules between squares, square corners.
  card: { width: '100%', aspectRatio: 1, padding: 4, gap: 3 },
  row: { flex: 1, flexDirection: 'row', gap: 3 },
  square: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 4 },
  pressed: { transform: [{ scale: 0.93 }] },
  blot: {
    position: 'absolute',
    top: 2,
    right: 2,
    bottom: 2,
    left: 2,
    borderTopLeftRadius: '46%',
    borderTopRightRadius: '42%',
    borderBottomRightRadius: '47%',
    borderBottomLeftRadius: '41%',
    overflow: 'hidden',
  },
  // The size of the square again, centred on the blot and turned back, so
  // this copy of the goal sits exactly over the one underneath.
  blotText: {
    position: 'absolute',
    top: -2,
    right: -2,
    bottom: -2,
    left: -2,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center' },
  plus: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  plusAcross: { position: 'absolute', width: 20, height: 2, borderRadius: 1 },
  plusDown: { position: 'absolute', width: 2, height: 20, borderRadius: 1 },
  free: { alignItems: 'center', gap: 1 },
  freeLabel: { fontFamily: fonts.boldItalic, fontSize: 11, letterSpacing: 1.3 },
});
