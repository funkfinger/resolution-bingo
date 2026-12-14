import { useContext, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { BOARD_SIZE, isCompleted, isFree, type Square } from '@/board/board';
import { doneLine } from '@/board/done-date';
import { ActionButton } from '@/components/action-button';
import { CardPiece } from '@/components/board-grid';
import { BLOT_CORNERS, blotRotation } from '@/components/square-text';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

/**
 * What a goal on my sealed card is to become when its details are saved: done or not, and the
 * caption under its photo. Nothing changes until then. Its words are changed only while the card
 * is unsealed, in the goal editor (`docs/features/seal-the-card.md`).
 */
export type DetailsDraft = { done: boolean; caption: string };

type Props = {
  /** A goal or a free square. An empty square has nothing to show. */
  square: Square;
  /** Where the square is on the board, from 0. */
  index: number;
  /** Part of a completed line. */
  inBingo?: boolean;
  /**
   * Saves what was changed: my own square. Left out for a square that is only to be looked at,
   * which has Close in place of Cancel and Save, and nothing to change.
   */
  onSave?: (draft: DetailsDraft) => void;
  /** Cancel, or Close for a square only looked at: nothing changes. */
  onClose: () => void;
  /** A friend's square: the picture is in the friend's ink. */
  friend?: boolean;
  /**
   * In the drawer under a ticked Done: the photo, or ways to add one. Kept the moment it is
   * taken, not part of the draft; its caption is, so the draft's is handed in.
   */
  photo?: (caption: PhotoCaption) => ReactNode;
  /** What else belongs to this square, under the goal: friends' cheers. */
  children?: ReactNode;
};

/** The caption under the photo, as the draft has it, and a way to change it. */
export type PhotoCaption = { caption: string; onCaption: (caption: string) => void };

/** Where a square is on the card, in words: "Row 2, column 3". */
export function squarePlace(index: number): string {
  return `Row ${Math.floor(index / BOARD_SIZE) + 1}, column ${(index % BOARD_SIZE) + 1}`;
}

/** The words a free square shows in place of a goal. */
export const FREE_WORDS = 'No goal needed. It fills its place in a bingo.';

/**
 * Everything about one square: which it is, its goal in full, whether it is done and when. On my
 * own sealed card, done is a checkbox that opens a drawer for the photo, and nothing changes until
 * Save. Drawn as a ruled card over the board, like the goal editor. Mount it only while it is open.
 */
export function SquareDetails({
  square,
  index,
  inBingo = false,
  onSave,
  onClose,
  friend = false,
  photo,
  children,
}: Props) {
  const palette = usePalette();
  // Read from the app's own measurement: a SafeAreaView here, alone in a Modal,
  // came up with no inset and the card sat under the clock.
  const insets = useContext(SafeAreaInsetsContext);
  // Phone-wide in the middle of an iPad, like the goal editor.
  const wide = useWideMargin();
  const mine = onSave !== undefined;
  const goal = !isFree(square) && square.title !== '';
  // Only a goal of mine has anything to change: a free square is only to look at.
  const changeable = mine && goal;

  const [done, setDone] = useState(isCompleted(square));
  const [caption, setCaption] = useState(square.caption ?? '');
  // When it was ticked in this visit, so the picture and the date have one to show.
  const [openedAt] = useState(() => new Date().toISOString());
  const doneAt = square.completedAt ?? openedAt;

  const save = () => onSave?.({ done, caption: caption.trim() });

  // The square as it would be saved, for the picture in the header.
  const pictured: Square = goal
    ? { title: square.title, completedAt: done ? doneAt : null }
    : square;

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        {/* Held at the top, where the editor opens. */}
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
                squares={[pictured]}
                columns={1}
                width={PICTURE}
                bingo={inBingo && done === isCompleted(square)}
                friend={friend}
              />
              <View style={styles.which}>
                <Text
                  accessibilityRole="header"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[styles.number, { color: palette.squareText }]}>
                  Square {index + 1}
                </Text>
                <Text style={[styles.place, { color: palette.textMuted }]}>
                  {squarePlace(index)}
                </Text>
              </View>
            </View>

            {/* What there is to read scrolls when it is taller than the screen (a photo,
                cheers, large text); the actions stay in reach under it. */}
            <ScrollView
              testID="square-details-scroll"
              style={styles.scroll}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
              alwaysBounceVertical={false}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: palette.squareText }]}>
                  {goal ? 'Goal' : isFree(square) ? 'Free square' : 'Empty square'}
                </Text>
                <Text testID="square-details-goal" style={[styles.goal, { color: palette.text }]}>
                  {goal ? square.title : isFree(square) ? FREE_WORDS : ''}
                </Text>
                {/* Looking at someone's goal there is no checkbox to say it. */}
                {!mine && goal && (
                  <Text
                    testID="square-details-status"
                    style={[styles.status, { color: palette.text }]}>
                    {isCompleted(square) ? doneLine(square.completedAt as string) : 'Not done yet'}
                  </Text>
                )}
              </View>

              {/* A friend's photo, to look at. */}
              {!mine && photo?.({ caption: square.caption ?? '', onCaption: () => {} })}

              {children !== undefined && (
                <View testID="square-details-more" style={styles.more}>
                  {children}
                </View>
              )}

              {changeable && (
                <View>
                  <Pressable
                    testID="done-check"
                    accessibilityRole="checkbox"
                    accessibilityLabel="Done"
                    accessibilityState={{ checked: done }}
                    onPress={() => setDone(!done)}
                    style={({ pressed }) => [
                      styles.check,
                      {
                        borderColor: palette.squareBorder,
                        backgroundColor: palette.backgroundDeep,
                      },
                      pressed && styles.pressed,
                    ]}>
                    {/* Ticked, the box is daubed as a done square is on the card. */}
                    <View style={[styles.box, { borderColor: palette.squareBorder }]}>
                      {done && (
                        <View
                          testID="done-blot"
                          style={[
                            styles.blot,
                            BLOT_CORNERS,
                            {
                              backgroundColor: palette.done,
                              transform: [{ rotate: `${blotRotation(index)}deg` }],
                            },
                          ]}
                        />
                      )}
                    </View>
                    <Text style={[styles.checkText, { color: palette.squareText }]}>
                      {done ? doneLine(doneAt) : 'Done'}
                    </Text>
                  </Pressable>
                  {done && photo !== undefined && (
                    <View
                      testID="done-drawer"
                      style={[styles.drawer, { borderColor: palette.squareBorder }]}>
                      {photo({ caption, onCaption: setCaption })}
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            <View testID="square-details-actions" style={styles.actions}>
              {changeable ? (
                <View style={styles.pair}>
                  <ActionButton
                    label="Cancel"
                    kind="outlined"
                    onPress={onClose}
                    style={styles.half}
                  />
                  <ActionButton label="Save" kind="filled" onPress={save} style={styles.half} />
                </View>
              ) : (
                <ActionButton label="Close" kind="outlined" onPress={onClose} />
              )}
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
  goal: { flex: 1, fontFamily: fonts.semiBold, fontSize: 26, lineHeight: 30 },
  pressed: { opacity: 0.7 },
  status: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 1.4, textTransform: 'uppercase' },
  more: { gap: 12 },
  // The Done checkbox: an empty square box that is daubed when ticked, never an X.
  check: {
    height: 56,
    borderWidth: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
  },
  box: { width: 34, height: 34, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  blot: { width: 24, height: 24 },
  checkText: {
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  // Opened by a ticked Done: ruled in cream like everything else, joined to the row above.
  drawer: { borderWidth: 3, borderTopWidth: 0, padding: 12, gap: 10 },
  // A little clear paper above the buttons, so what scrolls doesn't touch them.
  actions: { gap: 10, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 16 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
});
