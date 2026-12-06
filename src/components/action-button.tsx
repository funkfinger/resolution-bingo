import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, usePalette } from '@/theme';

type Props = {
  label: string;
  /** Filled is the main action; outlined is the quieter one beside it. */
  kind: 'filled' | 'outlined';
  onPress: () => void;
  /** Layout only (flex, a taller height): the look is not for callers to change. */
  style?: StyleProp<ViewStyle>;
};

/** The app's button: a square-cornered block, 48pt tall unless told otherwise. */
export function ActionButton({ label, kind, onPress, style }: Props) {
  const palette = usePalette();
  const filled = kind === 'filled';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled
          ? { borderColor: palette.accent, backgroundColor: palette.accent }
          : {
              borderColor: palette.squareBorder,
              backgroundColor: pressed ? palette.squarePressed : palette.background,
            },
        filled && pressed && styles.pressed,
        style,
      ]}>
      <Text style={[styles.label, { color: filled ? palette.accentText : palette.squareText }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { height: 48, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  // Centred in itself too: a label that wraps to two lines is as wide as the
  // button, so centring the box alone leaves its lines at the left.
  label: {
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
});
