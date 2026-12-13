import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { pickSampleGoal } from '@/board/sample-goals';
import { ActionButton } from '@/components/action-button';
import { NauticalStar } from '@/components/nautical-star';
import { deviceHaptics, type Haptics } from '@/haptics/haptics';
import { useWideMargin } from '@/layout';
import { deviceMotion, type Motion } from '@/shake/motion';
import { useShake } from '@/shake/shake';
import { fonts, usePalette } from '@/theme';

export const MAX_TITLE_LENGTH = 60;

type Props = {
  initialTitle: string;
  /** Goals already on the board, so ideas don't repeat them. */
  taken?: readonly string[];
  /** Whether the square is a free square right now. */
  free?: boolean;
  /** Makes the square free, or an ordinary empty square again. Omit to hide the choice. */
  onSetFree?: (free: boolean) => void;
  onSave: (title: string) => void;
  onCancel: () => void;
  /** Tests pass fakes: what was felt, and a phone to shake. */
  haptics?: Haptics;
  motion?: Motion;
};

/**
 * The dialog for a square. Its header is the choice between a goal and a free
 * square; under it, type the goal or ask for an idea. Nothing changes until
 * Save, so the choice can be flipped back and the goal typed so far is still
 * there. Mount it only while editing.
 */
export function SquareEditor({
  initialTitle,
  taken = [],
  free: initiallyFree = false,
  onSetFree,
  onSave,
  onCancel,
  haptics = deviceHaptics,
  motion = deviceMotion,
}: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const [title, setTitle] = useState(initialTitle);
  const [free, setFree] = useState(initiallyFree);
  const [ideas, setIdeas] = useState<string[]>([]);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // Switching to free takes the box away, which puts the keyboard away.
  // Switching back brings both up again, so the box is ready to type in.
  useEffect(() => {
    if (!free) input.current?.focus();
  }, [free]);

  const suggest = () => {
    const idea = pickSampleGoal([...taken, ...ideas]);
    setIdeas([...ideas, idea]);
    setTitle(idea);
  };

  // Shaking the phone asks for an idea too, with a light tap (`docs/features/shake-for-an-idea.md`).
  // A free square has no goal to fill in, so it isn't listened for then.
  useShake(
    () => {
      suggest();
      haptics.daub();
    },
    !free,
    motion,
  );

  const save = () => {
    if (free) {
      // Already free and still free: nothing to change.
      if (initiallyFree) onCancel();
      else onSetFree?.(true);
    } else if (initiallyFree && title.trim() === '') {
      // A goal's text is what stops a square being free; with none, say so.
      onSetFree?.(false);
    } else {
      onSave(title);
    }
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        {/* Held at the top, so it stays put when the keyboard comes and goes. */}
        <SafeAreaView edges={['top']} style={[styles.top, { paddingHorizontal: 24 + wide }]}>
          <View
            accessibilityViewIsModal
            accessibilityLabel="Edit square"
            style={[
              styles.card,
              { backgroundColor: palette.background, borderColor: palette.squareBorder },
            ]}>
            {/* The header is the choice itself: this square holds a goal, or it is free. */}
            <View
              accessibilityRole={onSetFree === undefined ? undefined : 'radiogroup'}
              accessibilityLabel="Square type"
              style={[styles.header, { backgroundColor: palette.squareBorder }]}>
              {(onSetFree === undefined ? KINDS.slice(0, 1) : KINDS).map((kind) => {
                const selected = kind.free === free;
                const color = selected ? palette.accentText : palette.squareText;
                return (
                  <Pressable
                    key={kind.label}
                    accessibilityRole={onSetFree === undefined ? 'header' : 'radio'}
                    accessibilityLabel={kind.accessibilityLabel}
                    accessibilityHint={onSetFree === undefined ? undefined : kind.hint}
                    accessibilityState={onSetFree === undefined ? undefined : { checked: selected }}
                    disabled={onSetFree === undefined}
                    onPress={() => setFree(kind.free)}
                    style={[
                      styles.kind,
                      { backgroundColor: selected ? palette.accent : palette.background },
                    ]}>
                    {kind.free ? (
                      <NauticalStar color={color} size={26} />
                    ) : (
                      <Svg width={26} height={26} viewBox="0 0 24 24">
                        <Path
                          d="M5 3v18"
                          fill="none"
                          stroke={color}
                          strokeWidth={2}
                          strokeLinecap="round"
                        />
                        <Path
                          d="M5 4h14l-4 4.5 4 4.5H5z"
                          fill={color}
                          stroke={color}
                          strokeWidth={2}
                          strokeLinejoin="round"
                        />
                      </Svg>
                    )}
                    <Text style={[styles.kindText, { color }]}>{kind.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.body}>
              {free ? (
                // A free square has nothing to type, so there is no box: just its star.
                // The goal typed so far is kept, and comes back on choosing Goal.
                <View
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel="Free square, no goal needed"
                  style={styles.freeStar}>
                  <NauticalStar color={palette.squareText} size={56} />
                </View>
              ) : (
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
                    onSubmitEditing={save}
                    placeholder="What sounds fun?"
                    placeholderTextColor={palette.squareEmptyText}
                    maxLength={MAX_TITLE_LENGTH}
                    returnKeyType="done"
                    style={[
                      styles.input,
                      { color: palette.text, borderBottomColor: palette.squareBorder },
                    ]}
                  />
                </View>
              )}
              <View style={styles.actions}>
                <ActionButton
                  label="Cancel"
                  kind="outlined"
                  onPress={onCancel}
                  style={styles.button}
                />
                <ActionButton label="Save" kind="filled" onPress={save} style={styles.button} />
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* Sits on top of the keyboard. A free square has no keyboard and needs no idea. */}
        {!free && (
          <SafeAreaView
            edges={['bottom']}
            style={[
              styles.ideaBar,
              { backgroundColor: palette.background, borderTopColor: palette.squareBorder },
            ]}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Fills in a sample goal you can keep or change. Shaking the phone does it too."
              onPress={suggest}
              style={({ pressed }) => [
                styles.idea,
                {
                  borderColor: palette.squareBorder,
                  backgroundColor: pressed ? palette.squarePressed : palette.background,
                },
              ]}>
              <Svg width={22} height={22} viewBox="0 0 24 24">
                <Path
                  d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1.1 2.2h5c.1-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"
                  fill="none"
                  stroke={palette.squareText}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text style={[styles.ideaText, { color: palette.squareText }]}>
                {ideas.length === 0 ? 'Give me an idea' : 'Another one'}
              </Text>
            </Pressable>
          </SafeAreaView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** The two things a square can be, as the two halves of the dialog's header. */
const KINDS = [
  {
    free: false,
    label: 'GOAL',
    accessibilityLabel: 'Goal square',
    hint: 'This square holds something you want to do',
  },
  {
    free: true,
    label: 'FREE',
    accessibilityLabel: 'Free square',
    hint: 'A free square needs no goal and counts toward bingos',
  },
] as const;

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  top: { flex: 1, paddingTop: 24 },
  card: { borderWidth: 4 },
  // Two tiles on a backing in the rule colour: a 4pt rule between and below.
  header: { flexDirection: 'row', gap: 4, paddingBottom: 4 },
  kind: {
    flex: 1,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  kindText: { fontFamily: fonts.display, fontSize: 24, letterSpacing: 1 },
  body: { paddingTop: 20, paddingHorizontal: 16, paddingBottom: 16, gap: 20 },
  field: { gap: 6 },
  // As tall as the field it stands in for, so the card doesn't jump.
  freeStar: { height: 70, alignItems: 'center', justifyContent: 'center' },
  fieldTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  count: { fontFamily: fonts.semiBold, fontSize: 13, letterSpacing: 0.8 },
  input: {
    height: 48,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
    fontFamily: fonts.semiBold,
    fontSize: 22,
  },
  actions: { flexDirection: 'row', gap: 10 },
  button: { flex: 1 },
  ideaBar: { borderTopWidth: 3, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4 },
  idea: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ideaText: { fontFamily: fonts.bold, fontSize: 17 },
});
