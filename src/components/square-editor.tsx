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
import { NauticalStar } from '@/components/nautical-star';
import { OutlinedText, Stripes } from '@/components/outlined-text';
import { fonts, usePalette } from '@/theme';

export const MAX_TITLE_LENGTH = 60;

type Props = {
  initialTitle: string;
  /** Goals already on the board, so ideas don't repeat them. */
  taken?: readonly string[];
  /** Whether the square is a free square right now. */
  free?: boolean;
  /** Makes the square free, or an ordinary empty square again. Omit to hide the switch. */
  onSetFree?: (free: boolean) => void;
  onSave: (title: string) => void;
  onCancel: () => void;
};

/**
 * The dialog for a square: type its goal, ask for an idea, or switch it to a
 * free square. Nothing changes until Save, so the switch can be flipped back
 * and the goal typed so far is still there. Mount it only while editing.
 */
export function SquareEditor({
  initialTitle,
  taken = [],
  free: initiallyFree = false,
  onSetFree,
  onSave,
  onCancel,
}: Props) {
  const palette = usePalette();
  const [title, setTitle] = useState(initialTitle);
  const [free, setFree] = useState(initiallyFree);
  const [ideas, setIdeas] = useState<string[]>([]);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  // Switching to free turns the box off, which puts the keyboard away.
  // Switching back brings it up again, so the box is ready to type in.
  useEffect(() => {
    if (!free) input.current?.focus();
  }, [free]);

  const suggest = () => {
    const idea = pickSampleGoal([...taken, ...ideas]);
    setIdeas([...ideas, idea]);
    setTitle(idea);
  };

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
        <SafeAreaView edges={['top']} style={styles.top}>
          <View
            style={[
              styles.card,
              { backgroundColor: palette.background, borderColor: palette.squareBorder },
            ]}>
            <View style={[styles.header, { backgroundColor: palette.background }]}>
              <Stripes color={palette.squareBorder} height={HEADER_HEIGHT} />
              <View
                accessible
                accessibilityRole="header"
                accessibilityLabel={initialTitle === '' ? 'New goal' : 'Edit goal'}
                style={styles.heading}>
                <OutlinedText
                  style={styles.headingText}
                  fill={palette.background}
                  outline={palette.squareBorder}
                  shadow={3}>
                  {initialTitle === '' ? 'New goal' : 'Edit goal'}
                </OutlinedText>
              </View>
              {onSetFree !== undefined && (
                <Pressable
                  accessibilityRole="switch"
                  accessibilityLabel="Free square"
                  accessibilityHint="A free square needs no goal and counts toward bingos"
                  accessibilityState={{ checked: free }}
                  onPress={() => setFree(!free)}
                  style={[
                    styles.freeSwitch,
                    { backgroundColor: palette.background, borderColor: palette.squareBorder },
                  ]}>
                  <NauticalStar color={palette.squareText} size={20} />
                  <Text style={[styles.freeLabel, { color: palette.squareText }]}>FREE</Text>
                  <View
                    style={[
                      styles.track,
                      {
                        borderColor: palette.squareBorder,
                        backgroundColor: free ? palette.squareBorder : palette.background,
                        justifyContent: free ? 'flex-end' : 'flex-start',
                      },
                    ]}>
                    <View
                      style={[
                        styles.knob,
                        { backgroundColor: free ? palette.background : palette.squareBorder },
                      ]}
                    />
                  </View>
                </Pressable>
              )}
            </View>

            <View style={styles.body}>
              <View style={styles.field}>
                <View style={styles.fieldTop}>
                  <Text
                    style={[
                      styles.label,
                      { color: free ? palette.textMuted : palette.squareText },
                    ]}>
                    Goal
                  </Text>
                  <Text style={[styles.count, { color: palette.textMuted }]}>
                    {free
                      ? title === ''
                        ? 'No goal needed'
                        : 'Kept until you save'
                      : `${title.length} of ${MAX_TITLE_LENGTH}`}
                  </Text>
                </View>
                <TextInput
                  ref={input}
                  accessibilityLabel="Goal"
                  autoFocus
                  editable={!free}
                  value={title}
                  onChangeText={setTitle}
                  onSubmitEditing={save}
                  placeholder={free ? '' : 'What sounds fun?'}
                  placeholderTextColor={palette.squareEmptyText}
                  maxLength={MAX_TITLE_LENGTH}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    { color: palette.text, borderBottomColor: palette.squareBorder },
                    free && styles.off,
                  ]}
                />
              </View>
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={onCancel}
                  style={({ pressed }) => [
                    styles.button,
                    {
                      borderColor: palette.squareBorder,
                      backgroundColor: pressed ? palette.squarePressed : palette.background,
                    },
                  ]}>
                  <Text style={[styles.buttonText, { color: palette.squareText }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={save}
                  style={({ pressed }) => [
                    styles.button,
                    { borderColor: palette.accent, backgroundColor: palette.accent },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.buttonText, { color: palette.accentText }]}>Save</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </SafeAreaView>

        {/* Sits on top of the keyboard, or at the bottom of the screen without one. */}
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.ideaBar,
            { backgroundColor: palette.background, borderTopColor: palette.squareBorder },
          ]}>
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Fills in a sample goal you can keep or change"
            accessibilityState={{ disabled: free }}
            disabled={free}
            onPress={suggest}
            style={({ pressed }) => [
              styles.idea,
              {
                borderColor: palette.squareBorder,
                backgroundColor: pressed ? palette.squarePressed : palette.background,
              },
              free && styles.off,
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
      </KeyboardAvoidingView>
    </Modal>
  );
}

const HEADER_HEIGHT = 60;

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  top: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
  card: { borderWidth: 4 },
  header: {
    height: HEADER_HEIGHT,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 8,
  },
  heading: { flexShrink: 1 },
  headingText: { fontFamily: fonts.display, fontSize: 28, lineHeight: 38 },
  freeSwitch: {
    height: 44,
    paddingHorizontal: 10,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  freeLabel: { fontFamily: fonts.boldItalic, fontSize: 14, letterSpacing: 1.7 },
  track: { width: 44, height: 24, padding: 2, borderWidth: 2, flexDirection: 'row' },
  knob: { width: 16, height: 16 },
  body: { paddingTop: 20, paddingHorizontal: 16, paddingBottom: 16, gap: 20 },
  field: { gap: 6 },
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
  off: { opacity: 0.45 },
  actions: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 48, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
  },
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
