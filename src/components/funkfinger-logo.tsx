import Svg, { Path } from 'react-native-svg';

import { LOGO_PATHS } from './funkfinger-logo-paths';

type Props = {
  /** Height in points; the width follows. */
  size: number;
  color: string;
};

// The drawing's own box, trimmed to the ink (the file's is 800 x 800 with a margin).
const BOX = { x: 70, y: 70, width: 660, height: 700 };

/**
 * The Funkfinger logo, a serif "funk finger" beside a raised hand: the maker's mark. Drawn in
 * one colour from the palette so it follows light and dark.
 */
export function FunkfingerLogo({ size, color }: Props) {
  return (
    <Svg
      testID="funkfinger-logo"
      accessibilityRole="image"
      accessibilityLabel="Funkfinger"
      width={(size * BOX.width) / BOX.height}
      height={size}
      viewBox={`${BOX.x} ${BOX.y} ${BOX.width} ${BOX.height}`}>
      {LOGO_PATHS.map((d) => (
        <Path key={d} d={d} fill={color} />
      ))}
    </Svg>
  );
}
