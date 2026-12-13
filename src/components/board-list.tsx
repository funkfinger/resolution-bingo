import { Component, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type LayoutRectangle,
} from 'react-native';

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
  /** Swaps two squares. Left out, the rows can't be moved. */
  onMoveSquare?: (from: number, to: number) => void;
};

type Span = Pick<LayoutRectangle, 'y' | 'height'>;

/**
 * Where a row being dragged lands: the row under its middle, moved `dy` from where it started.
 * Past the first or last row it lands on that row.
 */
export function dropPlace(rows: readonly (Span | undefined)[], from: number, dy: number): number {
  const start = rows[from];
  if (start === undefined) return from;
  const middle = start.y + start.height / 2 + dy;
  // Above every row lands on the first.
  let best = rows.findIndex((row) => row !== undefined);
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    if (row === undefined) continue;
    if (middle >= row.y) best = index;
    if (middle < row.y + row.height) break;
  }
  return best;
}

/** The little card beside each number: 5 cells of 5pt, in a 1pt border. */
const CELL = 5;
const LINES = [1, 2, 3, 4];
const GRIP_LINES = [0, 1, 2];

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

type GripProps = {
  index: number;
  /** What the row holds, for VoiceOver. */
  name: string;
  color: string;
  background: string;
  onLift: (index: number) => void;
  onDrag: (index: number, dy: number) => void;
  /** `dy` is null when the drag was taken away and should come to nothing. */
  onDrop: (index: number, dy: number | null) => void;
  onStep: (index: number, event: AccessibilityActionEvent) => void;
};

/**
 * The handle at the start of a row, on the left: hold and drag it to move the square. A class, so its one
 * gesture handler lives as long as the row does.
 */
class Grip extends Component<GripProps> {
  // Made once: a drag keeps going while the list redraws, reading the newest props each time.
  private responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // Once a row is picked up, the list doesn't scroll it away.
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => this.props.onLift(this.props.index),
    onPanResponderMove: (_event, gesture) => this.props.onDrag(this.props.index, gesture.dy),
    onPanResponderRelease: (_event, gesture) => this.props.onDrop(this.props.index, gesture.dy),
    onPanResponderTerminate: () => this.props.onDrop(this.props.index, null),
  });

  render() {
    const { index, name, color, background, onStep } = this.props;
    return (
      <View
        testID={`row-grip-${index}`}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`Move ${name}, square ${index + 1}`}
        accessibilityHint="Drag up or down to swap it with another square."
        accessibilityActions={[
          { name: 'moveUp', label: 'Move up' },
          { name: 'moveDown', label: 'Move down' },
        ]}
        onAccessibilityAction={(event) => onStep(index, event)}
        style={[styles.grip, { backgroundColor: background }]}
        {...this.responder.panHandlers}>
        {GRIP_LINES.map((line) => (
          <View key={line} style={[styles.gripLine, { backgroundColor: color }]} />
        ))}
      </View>
    );
  }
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
  onMoveSquare,
}: Props) {
  const palette = usePalette();
  // Where each row is in the card, for working out where a dragged one lands.
  const [rows, setRows] = useState<readonly (Span | undefined)[]>([]);
  // The row being dragged, how far it has gone, and the row it would land on.
  const [dragging, setDragging] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [shift] = useState(() => new Animated.Value(0));

  const lift = (index: number) => {
    shift.setValue(0);
    setDragging(index);
    setTarget(index);
  };
  const drag = (index: number, dy: number) => {
    shift.setValue(dy);
    setTarget(dropPlace(rows, index, dy));
  };
  const drop = (index: number, dy: number | null) => {
    const to = dy === null ? index : dropPlace(rows, index, dy);
    setDragging(null);
    setTarget(null);
    shift.setValue(0);
    if (to !== index) onMoveSquare?.(index, to);
  };

  /** The same move without dragging, for VoiceOver: one place up or down the list. */
  const step = (index: number, event: AccessibilityActionEvent) => {
    const to = event.nativeEvent.actionName === 'moveUp' ? index - 1 : index + 1;
    if (to >= 0 && to < board.squares.length) onMoveSquare?.(index, to);
  };

  return (
    <ScrollView
      testID="board-list"
      style={styles.scroll}
      scrollEnabled={dragging === null}
      showsVerticalScrollIndicator={false}>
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
          const lifted = dragging === index;
          const landing = target === index && dragging !== null && !lifted;
          const name = empty ? 'empty square' : free ? 'free square' : square.title;
          const cheers = cheerCounts?.get(index) ?? 0;
          return (
            <Animated.View
              key={index}
              onLayout={(event) => {
                const { y, height } = event.nativeEvent.layout;
                setRows((before) => {
                  if (before[index]?.y === y && before[index]?.height === height) return before;
                  const next = [...before];
                  next[index] = { y, height };
                  return next;
                });
              }}
              style={[
                styles.rowBox,
                lifted && styles.lifted,
                lifted && { transform: [{ translateY: shift }] },
                landing && { outlineColor: palette.accent, outlineWidth: 3, outlineStyle: 'solid' },
              ]}>
              {/* The grip comes first, on the left (Jay, 2026-12-12). */}
              {onMoveSquare !== undefined && (
                <Grip
                  index={index}
                  name={name}
                  color={ink}
                  background={background}
                  onLift={lift}
                  onDrag={drag}
                  onDrop={drop}
                  onStep={step}
                />
              )}
              <Pressable
                testID={`row-${index}`}
                accessibilityRole="button"
                accessibilityLabel={squareLabel(index, square, cheerCounts?.get(index))}
                accessibilityHint={squareHint(square)}
                onPress={() => onPressSquare(index)}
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
                        <View
                          style={[styles.plusAcross, { backgroundColor: palette.accentText }]}
                        />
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
                    // "Done" and the cheers sit under the goal, so the goal keeps the row's
                    // width (Jay, 2026-12-12).
                    <View testID={`row-words-${index}`} style={styles.words}>
                      <Text
                        style={[
                          styles.title,
                          styles.stacked,
                          heavy && styles.heavy,
                          { color: ink },
                        ]}>
                        {square.title}
                      </Text>
                      {(done || cheers > 0) && (
                        <View testID={`row-under-${index}`} style={styles.under}>
                          {done && <Text style={[styles.cue, { color: ink }]}>Done</Text>}
                          {cheers > 0 && <CheerPill count={cheers} />}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              </Pressable>
            </Animated.View>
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
  rowBox: { flexDirection: 'row', gap: 3 },
  row: { flex: 1, minHeight: 48, flexDirection: 'row', gap: 3 },
  // Picked up: over the other rows, and a little see-through so the one it would land on shows.
  lifted: { zIndex: 1, opacity: 0.85 },
  grip: { width: 40, alignItems: 'center', justifyContent: 'center', gap: 4 },
  gripLine: { width: 18, height: 2.5, borderRadius: 1.25 },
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
  placeDown: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    opacity: 0.5,
  },
  placeAcross: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.5,
  },
  placeCell: { position: 'absolute', width: CELL, height: CELL },
  goal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  // The goal, with its cheers under it.
  words: { flex: 1, gap: 4 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // In the column the goal is as tall as its lines, not stretched.
  stacked: { flex: 0 },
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
