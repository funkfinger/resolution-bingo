import { useContext, type ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { BOARD_SIZE, isCompleted, isFree, type Square } from '@/board/board';
import { doneLine } from '@/board/done-date';
import { ActionButton } from '@/components/action-button';
import { CardPiece } from '@/components/board-grid';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

type Props = {
  /** A goal or a free square. An empty square has nothing to show. */
  square: Square;
  /** Where the square is on the board, from 0. */
  index: number;
  /** Part of a completed line. */
  inBingo?: boolean;
  /**
   * Marks the goal done, or not done if it was. Not offered for a free square.
   * Left out, with `onEdit`, for a square that is only to be looked at.
   */
  onToggleDone?: () => void;
  onEdit?: () => void;
  onClose: () => void;
  /** A friend's square: the picture is in the friend's ink. */
  friend?: boolean;
  /**
   * What else belongs to this square, drawn between its status and the
   * actions. This is where a photo and friends' likes and comments go when
   * they are built (see docs/features/square-details.md). Nothing is drawn
   * without it.
   */
  children?: ReactNode;
};

/** Where a square is on the card, in words: "Row 2, column 3". */
export function squarePlace(index: number): string {
  return `Row ${Math.floor(index / BOARD_SIZE) + 1}, column ${(index % BOARD_SIZE) + 1}`;
}

/**
 * Everything about one square: which it is, its goal in full, whether it is
 * done and when, and what can be done with it. Drawn as a ruled card over the
 * board, like the goal editor. Mount it only while it is open.
 */
export function SquareDetails({
  square,
  index,
  inBingo = false,
  onToggleDone,
  onEdit,
  onClose,
  friend = false,
  children,
}: Props) {
  const palette = usePalette();
  // Read from the app's own measurement: a SafeAreaView here, alone in a Modal,
  // came up with no inset and the card sat under the clock.
  const insets = useContext(SafeAreaInsetsContext);
  // Phone-wide in the middle of an iPad, like the goal editor it opens.
  const wide = useWideMargin();
  const free = isFree(square);
  const done = isCompleted(square);

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        {/* Held at the top, where the editor opens, so Edit doesn't jump. */}
        <View
          testID="square-details-top"
          style={[
            styles.top,
            {
              paddingTop: (insets?.top ?? 0) + TOP_GAP,
              paddingBottom: (insets?.bottom ?? 0) + BOTTOM_GAP,
              paddingHorizontal: SIDE_GAP + wide,
            },
          ]}>
          <View
            accessibilityViewIsModal
            accessibilityLabel="Square details"
            style={[
              styles.card,
              { backgroundColor: palette.background, borderColor: palette.squareBorder },
            ]}>
            <View style={[styles.header, { borderBottomColor: palette.squareBorder }]}>
              {/* The square as it is on the card, drawn by the card's own parts. */}
              <CardPiece
                squares={[square]}
                columns={1}
                width={PICTURE}
                bingo={inBingo}
                friend={friend}
              />
              <View style={styles.which}>
                <Text
                  accessibilityRole="header"
                  style={[styles.number, { color: palette.squareText }]}>
                  Square {index + 1}
                </Text>
                <Text style={[styles.place, { color: palette.textMuted }]}>
                  {squarePlace(index)}
                </Text>
              </View>
            </View>

            {/* What there is to read scrolls when it is taller than the screen
                (a photo, cheers, large text); the actions stay in reach under it. */}
            <ScrollView
              testID="square-details-scroll"
              style={styles.scroll}
              contentContainerStyle={styles.body}
              alwaysBounceVertical={false}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.squareText }]}>
                  {free ? 'Free square' : 'Goal'}
                </Text>
                <Text testID="square-details-goal" style={[styles.goal, { color: palette.text }]}>
                  {free ? 'No goal needed. It fills its place in a bingo.' : square.title}
                </Text>
              </View>

              {!free && (
                <Text
                  testID="square-details-status"
                  style={[styles.status, { color: palette.text }]}>
                  {done ? doneLine(square.completedAt as string) : 'Not done yet'}
                </Text>
              )}

              {children !== undefined && (
                <View testID="square-details-more" style={styles.more}>
                  {children}
                </View>
              )}
            </ScrollView>

            <View testID="square-details-actions" style={styles.actions}>
              {!free && onToggleDone !== undefined && (
                <ActionButton
                  label={done ? 'Not done yet' : 'Mark done'}
                  kind={done ? 'outlined' : 'filled'}
                  onPress={onToggleDone}
                />
              )}
              <View style={styles.pair}>
                {onEdit !== undefined && (
                  <ActionButton label="Edit" kind="outlined" onPress={onEdit} style={styles.half} />
                )}
                <ActionButton label="Close" kind="outlined" onPress={onClose} style={styles.half} />
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** The space between the status bar and the card, as in the editor. */
const TOP_GAP = 24;
/** The space either side of the card on a phone. */
const SIDE_GAP = 24;
/** The least space left under the card when it is as tall as the screen allows. */
const BOTTOM_GAP = 16;

/** How wide the picture of the square is, in points. */
const PICTURE = 76;

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  top: { flex: 1 },
  // No taller than the screen: the middle scrolls instead.
  card: { borderWidth: 4, flexShrink: 1 },
  // The picture and which square it is, over a 4pt rule as in the editor.
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderBottomWidth: 4,
  },
  which: { flex: 1, gap: 2 },
  number: { fontFamily: fonts.display, fontSize: 26, letterSpacing: 1, textTransform: 'uppercase' },
  place: { fontFamily: fonts.semiBold, fontSize: 15, letterSpacing: 0.8 },
  // As tall as what is in it, and no taller than the card has room for.
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingTop: 18, paddingHorizontal: 16, paddingBottom: 6, gap: 18 },
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  goal: { fontFamily: fonts.semiBold, fontSize: 26, lineHeight: 30 },
  status: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 1.4, textTransform: 'uppercase' },
  more: { gap: 12 },
  // A little clear paper above the buttons, so what scrolls doesn't touch them.
  actions: { gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 16 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
