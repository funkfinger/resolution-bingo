import { useState } from 'react';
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

import { pickSampleGoal } from '@/board/sample-goals';
import { usePalette } from '@/theme';

export const MAX_TITLE_LENGTH = 60;

type Props = {
  initialTitle: string;
  /** Goals already on the board, so ideas don't repeat them. */
  taken?: readonly string[];
  /** Whether the square is a free square right now. */
  free?: boolean;
  /** Makes the square free, or an ordinary empty square again. Omit to hide the option. */
  onSetFree?: (free: boolean) => void;
  onSave: (title: string) => void;
  onCancel: () => void;
};

/** Modal for typing a square's goal. Mount it only while editing. */
export function SquareEditor({
  initialTitle,
  taken = [],
  free = false,
  onSetFree,
  onSave,
  onCancel,
}: Props) {
  const palette = usePalette();
  const [title, setTitle] = useState(initialTitle);
  const [ideas, setIdeas] = useState<string[]>([]);

  const suggest = () => {
    const idea = pickSampleGoal([...taken, ...ideas]);
    setIdeas([...ideas, idea]);
    setTitle(idea);
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.backdrop, { backgroundColor: palette.overlay }]}>
        <View style={[styles.card, { backgroundColor: palette.background }]}>
          <Text style={[styles.heading, { color: palette.text }]}>
            {free ? 'Free square' : initialTitle === '' ? 'What sounds fun?' : 'Edit goal'}
          </Text>
          <TextInput
            accessibilityLabel="Goal"
            autoFocus
            value={title}
            onChangeText={setTitle}
            onSubmitEditing={() => onSave(title)}
            placeholder={free ? 'Add a goal here instead' : 'Try a pottery class'}
            placeholderTextColor={palette.squareEmptyText}
            maxLength={MAX_TITLE_LENGTH}
            returnKeyType="done"
            style={[
              styles.input,
              {
                color: palette.text,
                borderColor: palette.squareBorder,
                backgroundColor: palette.square,
              },
            ]}
          />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Fills in a sample goal you can keep or change"
              onPress={suggest}
              style={styles.idea}>
              <Text style={[styles.buttonText, { color: palette.accent }]}>
                {ideas.length === 0 ? 'Give me an idea' : 'Another one'}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={onCancel} style={styles.button}>
              <Text style={[styles.buttonText, { color: palette.textMuted }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => onSave(title)}
              style={[styles.button, { backgroundColor: palette.accent }]}>
              <Text style={[styles.buttonText, { color: palette.bingoText }]}>Save</Text>
            </Pressable>
          </View>
          {onSetFree !== undefined && (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={
                free
                  ? 'Turns this back into an empty square'
                  : 'A free square needs no goal and counts toward bingos'
              }
              onPress={() => onSetFree(!free)}
              style={styles.free}>
              <Text style={[styles.freeText, { color: palette.textMuted }]}>
                {free ? 'Make it an empty square again' : 'Or make this a free square'}
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 24 },
  card: { borderRadius: 16, padding: 20, gap: 16 },
  heading: { fontSize: 20, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  idea: { paddingVertical: 10, marginRight: 'auto' },
  free: { alignSelf: 'center', paddingVertical: 6 },
  freeText: { fontSize: 14, fontWeight: '500', textDecorationLine: 'underline' },
  button: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
