import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { isCompleted, isFree, type Board } from '@/board/board';
import { squareHint, squareLabel } from '@/components/board-grid';
import { CheerPill } from '@/components/cheer-pill';
import { NauticalStar } from '@/components/nautical-star';
import { blotRotation } from '@/components/square-text';
import { fonts, usePalette } from '@/theme';

type Props = {
  board: Board;
  /** Indexes of squares that are part of a completed line. */
  bingoSquares: ReadonlySet<number>;
  /** How many cheers each square has, by index. Squares left out have none. */
  cheerCounts?: ReadonlyMap<number, number>;
  onPressSquare: (index: number) => void;
  onLongPressSquare: (index: number) => void;
};

/** The little card beside each number: 5 cells of 5pt, in a 1pt border. */
const CELL = 5;
const LINES = [1, 2, 3, 4];

type PlaceProps = { index: number; color: string; testID?: string };

/**
 * Where this square sits on the card: a tiny 5 by 5 grid with its one cell
 * filled in. The list loses the card's shape; this gives each row its place
 * back. A picture only: the row's label already says which square it is.
 */
export function PlaceMark({ index, color, testID }: PlaceProps) {
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.place, { borderColor: color }]}>
      {LINES.map((line) => (
        <View
          key={`down-${line}`}
          style={[styles.placeDown, { left: line * CELL, backgroundColor: color }]}
        />
      ))}
      {LINES.map((line) => (
        <View
          key={`across-${line}`}
          style={[styles.placeAcross, { top: line * CELL, backgroundColor: color }]}
        />
      ))}
      <View
        testID={testID === undefined ? undefined : `${testID}-cell`}
        style={[
          styles.placeCell,
          { left: (index % 5) * CELL, top: Math.floor(index / 5) * CELL, backgroundColor: color },
        ]}
      />
    </View>
  );
}

/**
 * The board's 25 squares in board order, one per row, ruled like the card:
 * tiles on a backing in the rule colour. Each row is a number tile, a tiny
 * picture of where the square sits on the card, and the goal. A done goal gets a dauber blot behind its number and the word "Done";
 * a row in a completed line turns mustard with heavier text. Deliberately no
 * checkboxes or strike-through; this is a board, not a to-do list.
 */
export function BoardList({
  board,
  bingoSquares,
  cheerCounts,
  onPressSquare,
  onLongPressSquare,
}: Props) {
  const palette = usePalette();

  return (
    <ScrollView testID="board-list" style={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={[styles.card, { backgroundColor: palette.squareBorder }]}>
        {board.squares.map((square, index) => {
          const free = isFree(square);
          const done = isCompleted(square);
          const inBingo = bingoSquares.has(index);
          const empty = square.title === '' && !free;
          const background = inBingo ? palette.bingo : palette.square;
          // What is printed straight onto a tile, outside any blot.
          const ink = inBingo ? palette.bingoText : palette.squareText;
          const heavy = inBingo || empty;
          return (
            <Pressable
              key={index}
              testID={`row-${index}`}
              accessibilityRole="button"
              accessibilityLabel={squareLabel(index, square, cheerCounts?.get(index))}
              accessibilityHint={squareHint(square)}
              onPress={() => onPressSquare(index)}
              onLongPress={() => onLongPressSquare(index)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View
                testID={`row-number-${index}`}
                style={[styles.number, { backgroundColor: background }]}>
                {done && (
                  <View
                    testID={`row-blot-${index}`}
                    style={[
                      styles.blot,
                      {
                        backgroundColor: palette.done,
                        transform: [{ rotate: `${blotRotation(index)}deg` }],
                      },
                    ]}
                  />
                )}
                <Text style={[styles.numberText, { color: done ? palette.doneText : ink }]}>
                  {index + 1}
                </Text>
              </View>
              <View style={[styles.where, { backgroundColor: background }]}>
                <PlaceMark index={index} color={ink} testID={`row-place-${index}`} />
              </View>
              <View style={[styles.goal, { backgroundColor: background }]}>
                {empty ? (
                  <>
                    <View style={[styles.dashes, { borderColor: palette.squareBorder }]} />
                    <View style={[styles.plus, { backgroundColor: palette.accent }]}>
                      <View style={[styles.plusAcross, { backgroundColor: palette.accentText }]} />
                      <View style={[styles.plusDown, { backgroundColor: palette.accentText }]} />
                    </View>
                    <Text style={[styles.title, styles.heavy, { color: ink }]}>Add a goal</Text>
                  </>
                ) : free ? (
                  <>
                    <NauticalStar color={ink} size={22} />
                    <Text style={[styles.title, styles.free, { color: ink }]}>Free square</Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.title, heavy && styles.heavy, { color: ink }]}>
                      {square.title}
                    </Text>
                    {(cheerCounts?.get(index) ?? 0) > 0 && (
                      <CheerPill count={cheerCounts?.get(index) ?? 0} />
                    )}
                    {done && <Text style={[styles.cue, { color: ink }]}>Done</Text>}
                  </>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, alignSelf: 'stretch' },
  // 4pt outer rule, 3pt rules between tiles, as on the card.
  card: { padding: 4, gap: 3 },
  row: { minHeight: 48, flexDirection: 'row', gap: 3 },
  pressed: { opacity: 0.7 },
  number: { width: 48, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontFamily: fonts.display, fontSize: 20 },
  // Centred on the number however tall a long goal makes the row.
  blot: {
    position: 'absolute',
    top: '50%',
    left: 4,
    width: 40,
    height: 40,
    marginTop: -20,
    borderTopLeftRadius: '46%',
    borderTopRightRadius: '42%',
    borderBottomRightRadius: '47%',
    borderBottomLeftRadius: '41%',
  },
  where: { width: 40, alignItems: 'center', justifyContent: 'center' },
  place: { width: CELL * 5 + 2, height: CELL * 5 + 2, borderWidth: 1 },
  // Faint, so the filled cell is what is seen.
  placeDown: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, opacity: 0.5 },
  placeAcross: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, opacity: 0.5 },
  placeCell: { position: 'absolute', width: CELL, height: CELL },
  goal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  title: { flex: 1, fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 21 },
  heavy: { fontFamily: fonts.bold },
  free: { fontFamily: fonts.boldItalic, letterSpacing: 1.5, textTransform: 'uppercase' },
  cue: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
  dashes: {
    position: 'absolute',
    top: 4,
    right: 4,
    bottom: 4,
    left: 4,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  plus: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  plusAcross: { position: 'absolute', width: 12, height: 2.5, borderRadius: 1.25 },
  plusDown: { position: 'absolute', width: 2.5, height: 12, borderRadius: 1.25 },
});
