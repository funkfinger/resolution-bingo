import { useContext, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BOARD_SIZE, isCompleted, isFree, type Square } from '@/board/board';
import { doneLine } from '@/board/done-date';
import { pickSampleGoal } from '@/board/sample-goals';
import { ActionButton } from '@/components/action-button';
import { CardPiece } from '@/components/board-grid';
import { BLOT_CORNERS, blotRotation } from '@/components/square-text';
import { IdeaBar } from '@/components/idea-bar';
import { MAX_TITLE_LENGTH } from '@/components/square-editor';
import { deviceHaptics, type Haptics } from '@/haptics/haptics';
import { useWideMargin } from '@/layout';
import { deviceMotion, type Motion } from '@/shake/motion';
import { useShake } from '@/shake/shake';
import { fonts, usePalette } from '@/theme';

/**
 * What the square is to become when the details are saved. Nothing changes until then
 * (`docs/features/square-details.md`, "Edit in place").
 */
export type DetailsDraft =
  | { kind: 'goal'; title: string; done: boolean; caption: string }
  | { kind: 'free' }
  | { kind: 'empty' };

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
  /** Goals already on the board, so ideas don't repeat them. */
  taken?: readonly string[];
  /**
   * In the drawer under a ticked Done: the photo, or ways to add one. Kept the moment it is
   * taken, not part of the draft; its caption is, so the draft's is handed in.
   */
  photo?: (caption: PhotoCaption) => ReactNode;
  /** What else belongs to this square, under the goal: friends' cheers. */
  children?: ReactNode;
  /** Tests pass fakes: what was felt, and a phone to shake. */
  haptics?: Haptics;
  motion?: Motion;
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
 * Everything about one square: which it is, its goal in full, whether it is done and when, and
 * what can be done with it. On my own card the goal is changed in place (the pencil), done is a
 * checkbox that opens a drawer for the photo, and nothing changes until Save. Drawn as a ruled
 * card over the board, like the goal editor. Mount it only while it is open.
 */
export function SquareDetails({
  square,
  index,
  inBingo = false,
  onSave,
  onClose,
  friend = false,
  taken = [],
  photo,
  children,
  haptics = deviceHaptics,
  motion = deviceMotion,
}: Props) {
  const palette = usePalette();
  // Read from the app's own measurement: a SafeAreaView here, alone in a Modal,
  // came up with no inset and the card sat under the clock.
  const insets = useContext(SafeAreaInsetsContext);
  // Phone-wide in the middle of an iPad, like the goal editor.
  const wide = useWideMargin();
  const mine = onSave !== undefined;
  const wasFree = isFree(square);

  const [kind, setKind] = useState<DetailsDraft['kind']>(wasFree ? 'free' : 'goal');
  const [title, setTitle] = useState(square.title);
  const [done, setDone] = useState(isCompleted(square));
  const [caption, setCaption] = useState(square.caption ?? '');
  const [editing, setEditing] = useState(false);
  const [ideas, setIdeas] = useState<string[]>([]);
  // When it was ticked in this visit, so the picture and the date have one to show.
  const [openedAt] = useState(() => new Date().toISOString());
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // The words the goal would be saved with: rubbed out entirely, it keeps its old ones.
  const words = title.trim() === '' ? (wasFree ? '' : square.title) : title.trim();
  const isGoal = kind === 'goal' && words !== '';
  const ticked = isGoal && done;
  const doneAt = square.completedAt ?? openedAt;

  const suggest = () => {
    const idea = pickSampleGoal([...taken, ...ideas]);
    setIdeas([...ideas, idea]);
    setTitle(idea);
  };
  // Shaking the phone asks for an idea too, while the goal is being typed.
  useShake(
    () => {
      suggest();
      haptics.daub();
    },
    editing,
    motion,
  );

  const startEditing = () => {
    if (kind === 'free') {
      // A free square becomes a goal once it has words.
      setKind('goal');
      setTitle('');
    }
    setEditing(true);
  };
  const toKind = (next: 'free' | 'empty') => {
    setKind(next);
    setEditing(false);
  };
  const backToGoal = () => {
    setKind('goal');
    setTitle(square.title);
  };
  const tick = () => {
    // A done goal's words are not changed: ticking closes the field (Jay, 2026-12-13).
    if (!done) {
      setEditing(false);
      setTitle(words);
    }
    setDone(!done);
  };
  const save = () => {
    if (onSave === undefined) return;
    if (kind === 'goal' && words === '') onSave({ kind: 'free' });
    else if (kind === 'goal') onSave({ kind: 'goal', title: words, done, caption: caption.trim() });
    else onSave({ kind });
  };

  // The square as it would be saved, for the picture in the header.
  const pictured: Square =
    kind === 'free' || (kind === 'goal' && words === '')
      ? { title: '', completedAt: null, free: true }
      : kind === 'empty'
        ? { title: '', completedAt: null }
        : { title: words, completedAt: done ? doneAt : null };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        {/* Held at the top, where the editor opens. */}
        <View
          testID="square-details-top"
          style={[
            styles.top,
            {
              paddingTop: (insets?.top ?? 0) + TOP_GAP,
              paddingBottom: editing ? BOTTOM_GAP : (insets?.bottom ?? 0) + BOTTOM_GAP,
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
                bingo={inBingo && kind === 'goal' && done === isCompleted(square)}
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
              {editing ? (
                <View style={styles.field}>
                  <View style={styles.fieldTop}>
                    <Text style={[styles.label, { color: palette.squareText }]}>Goal</Text>
                    <Text style={[styles.count, { color: palette.textMuted }]}>
                      {`${title.length} of ${MAX_TITLE_LENGTH}`}
                    </Text>
                  </View>
                  <TextInput
                    ref={input}
                    accessibilityLabel="Goal"
                    autoFocus
                    value={title}
                    onChangeText={setTitle}
                    onSubmitEditing={() => setEditing(false)}
                    placeholder="What sounds fun?"
                    placeholderTextColor={palette.squareEmptyText}
                    maxLength={MAX_TITLE_LENGTH}
                    returnKeyType="done"
                    style={[
                      styles.input,
                      { color: palette.text, borderColor: palette.squareBorder },
                    ]}
                  />
                  <View style={styles.links}>
                    {wasFree ? (
                      <Quiet label="Keep it free" onPress={() => toKind('free')} />
                    ) : (
                      <>
                        <Quiet label="Make it a free square" onPress={() => toKind('free')} />
                        <Quiet label="Delete goal" onPress={() => toKind('empty')} warn />
                      </>
                    )}
                  </View>
                </View>
              ) : (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: palette.squareText }]}>
                    {kind === 'goal' ? 'Goal' : kind === 'free' ? 'Free square' : 'Empty square'}
                  </Text>
                  <View style={styles.goalRow}>
                    <Text
                      testID="square-details-goal"
                      style={[styles.goal, { color: palette.text }]}>
                      {kind === 'goal'
                        ? words
                        : kind === 'free'
                          ? FREE_WORDS
                          : 'This square will be empty when you save.'}
                    </Text>
                    {mine && kind !== 'empty' && !ticked && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={kind === 'free' ? 'Write a goal here' : 'Edit goal'}
                        hitSlop={10}
                        onPress={startEditing}
                        style={({ pressed }) => [styles.pencil, pressed && styles.pressed]}>
                        <Pencil color={palette.squareText} />
                      </Pressable>
                    )}
                  </View>
                  {mine && !wasFree && kind === 'free' && (
                    <Quiet label="Make it a goal again" onPress={backToGoal} />
                  )}
                  {mine && kind === 'empty' && <Quiet label="Keep the goal" onPress={backToGoal} />}
                  {/* Looking at someone's goal there is no checkbox to say it. */}
                  {!mine && !wasFree && (
                    <Text
                      testID="square-details-status"
                      style={[styles.status, { color: palette.text }]}>
                      {isCompleted(square)
                        ? doneLine(square.completedAt as string)
                        : 'Not done yet'}
                    </Text>
                  )}
                </View>
              )}

              {/* A friend's photo, to look at. */}
              {!mine && photo?.({ caption: square.caption ?? '', onCaption: () => {} })}

              {children !== undefined && (
                <View testID="square-details-more" style={styles.more}>
                  {children}
                </View>
              )}

              {mine && isGoal && (
                <View>
                  <Pressable
                    testID="done-check"
                    accessibilityRole="checkbox"
                    accessibilityLabel="Done"
                    accessibilityState={{ checked: ticked }}
                    onPress={tick}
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
                      {ticked && (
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
                      {ticked ? doneLine(doneAt) : 'Done'}
                    </Text>
                  </Pressable>
                  {ticked && photo !== undefined && (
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
              {mine ? (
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
        {editing && <IdeaBar onPress={suggest} another={ideas.length > 0} />}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** A quiet underlined choice, under the goal. */
function Quiet({
  label,
  onPress,
  warn = false,
}: {
  label: string;
  onPress: () => void;
  warn?: boolean;
}) {
  const palette = usePalette();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.quiet}>
      <Text style={[styles.quietText, { color: warn ? palette.accent : palette.textMuted }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Pencil({ color }: { color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19 4 20zM14 6.500l3.500 3.500"
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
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
  fieldTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  count: { fontFamily: fonts.semiBold, fontSize: 13, letterSpacing: 0.8 },
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  goal: { flex: 1, fontFamily: fonts.semiBold, fontSize: 26, lineHeight: 30 },
  pencil: { paddingTop: 3 },
  pressed: { opacity: 0.7 },
  input: {
    height: 48,
    paddingHorizontal: 8,
    borderWidth: 3,
    fontFamily: fonts.semiBold,
    fontSize: 22,
  },
  links: { flexDirection: 'row', gap: 20, paddingTop: 4 },
  quiet: { alignSelf: 'flex-start', paddingVertical: 2 },
  quietText: { fontFamily: fonts.semiBold, fontSize: 16, textDecorationLine: 'underline' },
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
