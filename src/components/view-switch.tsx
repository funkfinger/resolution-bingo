import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { BoardView } from '@/board/board-view';
import { fonts, usePalette } from '@/theme';

type Props = {
  view: BoardView;
  onChange: (view: BoardView) => void;
};

const OPTIONS: readonly { view: BoardView; label: string; accessibilityLabel: string }[] = [
  { view: 'grid', label: 'Board', accessibilityLabel: 'Show as a board' },
  { view: 'list', label: 'List', accessibilityLabel: 'Show as a list' },
];

/**
 * Two-part switch between the grid and the list of the same board: two
 * square tiles on a backing in the rule colour, like the card.
 */
export function ViewSwitch({ view, onChange }: Props) {
  const palette = usePalette();

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.track, { backgroundColor: palette.squareBorder }]}>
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
              { backgroundColor: selected ? palette.accent : palette.square },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[styles.label, { color: selected ? palette.accentText : palette.squareText }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 2, gap: 2 },
  option: {
    minHeight: 44,
    minWidth: 60,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  label: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 1.5, textTransform: 'uppercase' },
});
