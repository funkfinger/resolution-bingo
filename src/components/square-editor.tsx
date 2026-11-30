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
  onSave: (title: string) => void;
  onCancel: () => void;
};

/** Modal for typing a square's goal. Mount it only while editing. */
export function SquareEditor({ initialTitle, taken = [], onSave, onCancel }: Props) {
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
            {initialTitle === '' ? 'What sounds fun?' : 'Edit goal'}
          </Text>
          <TextInput
            accessibilityLabel="Goal"
            autoFocus
            value={title}
            onChangeText={setTitle}
            onSubmitEditing={() => onSave(title)}
            placeholder="Try a pottery class"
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
  button: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
