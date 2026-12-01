import Svg, { Path } from 'react-native-svg';

type Props = { color: string; size?: number };

/** The free square's mark: a five-point star with half of each point filled. */
export function NauticalStar({ color, size = 32 }: Props) {
  return (
    <Svg testID="nautical-star" width={size} height={size} viewBox="0 0 32 32">
      <Path
        d="M16.0 1.5L19.29 11.47L29.79 11.52L21.33 17.73L24.52 27.73L16.0 21.6L7.48 27.73L10.67 17.73L2.21 11.52L12.71 11.47Z"
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M16 16L16.0 1.5L19.29 11.47ZM16 16L29.79 11.52L21.33 17.73ZM16 16L24.52 27.73L16.0 21.6ZM16 16L7.48 27.73L10.67 17.73ZM16 16L2.21 11.52L12.71 11.47Z"
        fill={color}
      />
    </Svg>
  );
}
