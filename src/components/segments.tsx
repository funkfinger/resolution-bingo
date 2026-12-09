import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, usePalette } from '@/theme';

type Option<T extends string> = { value: T; label: string; accessibilityLabel: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Tabs switch what is shown; radios pick a setting. */
  kind: 'tabs' | 'radios';
  accessibilityLabel?: string;
  /** Spread across the full width, each part the same size. */
  fill?: boolean;
};

/**
 * A row of square tiles on a backing in the rule colour, like the card, with
 * the chosen one filled and the others on the darker page colour, as an outlined
 * button is. Pressing the chosen one does nothing.
 */
export function Segments<T extends string>({
  options,
  value,
  onChange,
  kind,
  accessibilityLabel,
  fill = false,
}: Props<T>) {
  const palette = usePalette();
  const tabs = kind === 'tabs';

  return (
    <View
      accessibilityRole={tabs ? 'tablist' : 'radiogroup'}
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: palette.squareBorder }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole={tabs ? 'tab' : 'radio'}
            accessibilityLabel={option.accessibilityLabel}
            accessibilityState={tabs ? { selected } : { checked: selected }}
            onPress={() => {
              if (!selected) onChange(option.value);
            }}
            style={({ pressed }) => [
              styles.option,
              fill && styles.fill,
              { backgroundColor: selected ? palette.accent : palette.backgroundDeep },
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
  fill: { flex: 1 },
  pressed: { opacity: 0.7 },
  label: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 1.5, textTransform: 'uppercase' },
});
