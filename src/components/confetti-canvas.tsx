import { Canvas, Group, Rect } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { pieceAt, type Piece } from '@/components/confetti';

export type ConfettiProps = {
  pieces: readonly Piece[];
  /** The three confetti colours, in the order `Piece.colour` counts them. */
  colours: readonly [string, string, string];
  /** The area it falls over, in points. */
  width: number;
  height: number;
  /** How long it runs, in milliseconds. */
  duration: number;
};

/**
 * Confetti drawn by Skia, on a phone. The only file that imports Skia
 * (`docs/features/animation.md`); the web has `confetti-canvas.web.tsx`. Each piece is
 * placed every frame, on the UI thread, by `pieceAt`.
 */
export function ConfettiCanvas({ pieces, colours, width, height, duration }: ConfettiProps) {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.set(withTiming(duration, { duration, easing: Easing.linear }));
  }, [clock, duration]);
  return (
    <Canvas testID="confetti" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, k) => (
        <PieceOf
          key={k}
          piece={piece}
          colour={colours[piece.colour]}
          clock={clock}
          width={width}
          height={height}
        />
      ))}
    </Canvas>
  );
}

type PieceProps = {
  piece: Piece;
  colour: string;
  clock: SharedValue<number>;
  width: number;
  height: number;
};

function PieceOf({ piece, colour, clock, width, height }: PieceProps) {
  const transform = useDerivedValue(() => {
    const pose = pieceAt(piece, clock.get(), width, height);
    return [
      { translateX: pose.x },
      { translateY: pose.y },
      { rotate: pose.angle },
      { scaleY: pose.flutter },
    ];
  });
  const opacity = useDerivedValue(() => pieceAt(piece, clock.get(), width, height).opacity);
  return (
    <Group transform={transform} opacity={opacity}>
      <Rect
        x={-piece.width / 2}
        y={-piece.height / 2}
        width={piece.width}
        height={piece.height}
        color={colour}
      />
    </Group>
  );
}
