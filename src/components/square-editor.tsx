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

import { usePalette } from '@/theme';

export const MAX_TITLE_LENGTH = 60;

type Props = {
  initialTitle: string;
  onSave: (title: string) => void;
  onCancel: () => void;
};

/** Modal for typing a square's goal. Mount it only while editing. */
export function SquareEditor({ initialTitle, onSave, onCancel }: Props) {
  const palette = usePalette();
  const [title, setTitle] = useState(initialTitle);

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
              { color: palette.text, borderColor: palette.squareBorder, backgroundColor: palette.square },
            ]}
          />
          <View style={styles.actions}>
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
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  button: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
