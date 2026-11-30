import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { BoardView } from '@/board/board-view';
import { usePalette } from '@/theme';

type Props = {
  view: BoardView;
  onChange: (view: BoardView) => void;
};

const OPTIONS: readonly { view: BoardView; label: string; accessibilityLabel: string }[] = [
  { view: 'grid', label: 'Board', accessibilityLabel: 'Show as a board' },
  { view: 'list', label: 'List', accessibilityLabel: 'Show as a list' },
];

/** Two-part switch between the grid and the list of the same board. */
export function ViewSwitch({ view, onChange }: Props) {
  const palette = usePalette();

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.track, { backgroundColor: palette.square, borderColor: palette.squareBorder }]}>
      {OPTIONS.map((option) => {
        const selected = option.view === view;
        return (
          <Pressable
            key={option.view}
            accessibilityRole="tab"
            accessibilityLabel={option.accessibilityLabel}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) onChange(option.view);
            }}
            style={({ pressed }) => [
              styles.option,
              selected && { backgroundColor: palette.done },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.label,
                { color: selected ? palette.doneText : palette.textMuted },
                selected && styles.selectedLabel,
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 22, borderWidth: 1, padding: 3, gap: 3 },
  option: {
    minHeight: 44,
    minWidth: 64,
    borderRadius: 19,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  label: { fontSize: 14, fontWeight: '600' },
  selectedLabel: { fontWeight: '800' },
});
