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
 * Decorative: give the parent the accessibility label. It is always fitted to
 * a box (the banner, the sign), so it keeps its size when the device's text
 * size is turned up; scaled, its tops and bottoms were cut off.
 */
export function OutlinedText({ children, style, fill, outline, shadow = 0 }: Props) {
  const layers = shadow > 0 ? [...OUTLINE, [shadow, shadow] as const] : OUTLINE;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {layers.map(([left, top]) => (
        <Text
          key={`${left},${top}`}
          allowFontScaling={false}
          style={[style, styles.layer, { color: outline, left, top }]}>
          {children}
        </Text>
      ))}
      <Text allowFontScaling={false} style={[style, { color: fill }]}>
        {children}
      </Text>
    </View>
  );
}

type StripesProps = {
  color: string;
  height: number;
  /** How thick each stripe and each gap is; 2pt unless a big area needs heavier. */
  size?: number;
};

/** Horizontal stripes filling the parent, which needs `overflow: 'hidden'`. */
export function Stripes({ color, height, size = 2 }: StripesProps) {
  const count = Math.ceil(height / (size * 2));
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[styles.stripe, { top: i * size * 2, height: size, backgroundColor: color }]}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', width: '100%' },
  stripe: { position: 'absolute', left: 0, right: 0 },
});
