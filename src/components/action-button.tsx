import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, usePalette } from '@/theme';

type Props = {
  label: string;
  /**
   * Filled is the main action; outlined is the quieter one beside it. Both have the rule.
   * Outlined rests on the darker page colour, so it reads as a button on the paper of a box.
   */
  kind: 'filled' | 'outlined';
  onPress: () => void;
  /** Nothing to do yet (a box still empty, a send on its way): faded, and a press does nothing. */
  disabled?: boolean;
  /** Layout only (flex, a taller height): the look is not for callers to change. */
  style?: StyleProp<ViewStyle>;
};

/** The app's button: a square-cornered block, 48pt tall unless told otherwise. */
export function ActionButton({ label, kind, onPress, disabled = false, style }: Props) {
  const palette = usePalette();
  const filled = kind === 'filled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled
          ? // The rule goes round the main action too, as round a chosen segment.
            { borderColor: palette.squareBorder, backgroundColor: palette.accent }
          : {
              borderColor: palette.squareBorder,
              // Pressed, it lightens to paper: `squarePressed` is all but the resting colour.
              backgroundColor: pressed ? palette.background : palette.backgroundDeep,
            },
        filled && pressed && styles.pressed,
        disabled && styles.disabled,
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
  disabled: { opacity: 0.5 },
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
