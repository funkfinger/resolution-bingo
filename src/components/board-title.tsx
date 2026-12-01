import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BOARD_TITLE_MAX } from '@/board/board';
import { fonts, usePalette } from '@/theme';

type Props = {
  /** The name the person gave the board; empty if they haven't. */
  title: string;
  /** What the board is called until then. */
  fallback: string;
  /** Called with what the person typed, trimmed; may be empty. */
  onChange: (title: string) => void;
};

/**
 * The board's name under the banner. Tap the line to rename it in place. A
 * board that has no name yet starts with an empty field, the default showing
 * faintly behind it, so there is nothing to delete first.
 */
export function BoardTitle({ title, fallback, onChange }: Props) {
  const shown = title === '' ? fallback : title;
  const palette = usePalette();
  const [draft, setDraft] = useState<string | null>(null);

  // Return on the keyboard also blurs the field, so this can be asked twice.
  const finish = () => {
    if (draft === null) return;
    setDraft(null);
    const next = draft.trim();
    if (next !== title) onChange(next);
  };

  if (draft !== null) {
    return (
      <View style={[styles.line, styles.editing, { borderBottomColor: palette.squareBorder }]}>
        <TextInput
          accessibilityLabel="Board title"
          autoFocus
          placeholder={fallback}
          placeholderTextColor={palette.squareEmptyText}
          clearButtonMode="while-editing"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={finish}
          onBlur={finish}
          maxLength={BOARD_TITLE_MAX}
          returnKeyType="done"
          autoCapitalize="words"
          selectionColor={palette.accent}
          style={[styles.title, styles.input, { color: palette.text }]}
        />
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shown}
      accessibilityHint="Renames your board"
      onPress={() => setDraft(title)}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.title, styles.text, { color: palette.squareText }]}>
        {shown}
      </Text>
      <Svg width={18} height={18} viewBox="0 0 24 24" testID="title-pencil">
        <Path
          d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19 4 20zM14 6.500l3.500 3.500"
          fill="none"
          stroke={palette.squareText}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { alignSelf: 'stretch', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  editing: { borderBottomWidth: 3 },
  pressed: { opacity: 0.6 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 30 },
  text: { lineHeight: 32 },
  input: { paddingVertical: 0 },
});
