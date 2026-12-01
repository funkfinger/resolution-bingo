import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

/** Where the copies of the text sit to make a 2pt outline. */
const OUTLINE = [
  [-2, -2],
  [0, -2],
  [2, -2],
  [-2, 0],
  [2, 0],
  [-2, 2],
  [0, 2],
  [2, 2],
] as const;

type Props = {
  children: string;
  /** Font, size and line height. Colour comes from `fill` and `outline`. */
  style: StyleProp<TextStyle>;
  fill: string;
  outline: string;
  /** How far down and right the solid shadow sits; 0 for none. */
  shadow?: number;
};

/**
 * Text with an outline and an offset shadow, as on the banner. React Native
 * text has no stroke, so the outline is the text repeated around itself.
 * Decorative: give the parent the accessibility label.
 */
export function OutlinedText({ children, style, fill, outline, shadow = 0 }: Props) {
  const layers = shadow > 0 ? [...OUTLINE, [shadow, shadow] as const] : OUTLINE;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {layers.map(([left, top]) => (
        <Text key={`${left},${top}`} style={[style, styles.layer, { color: outline, left, top }]}>
          {children}
        </Text>
      ))}
      <Text style={[style, { color: fill }]}>{children}</Text>
    </View>
  );
}

const STRIPE = 2;

/** Horizontal 2pt stripes filling the parent, which needs `overflow: 'hidden'`. */
export function Stripes({ color, height }: { color: string; height: number }) {
  const count = Math.ceil(height / (STRIPE * 2));
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.stripe, { top: i * STRIPE * 2, backgroundColor: color }]} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', width: '100%' },
  stripe: { position: 'absolute', left: 0, right: 0, height: STRIPE },
});
