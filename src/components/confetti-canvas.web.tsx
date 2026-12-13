import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { pieceAt } from '@/components/confetti';
import type { ConfettiProps } from '@/components/confetti-canvas';

/** How many moments of each piece's flight are sampled for the web's animation. */
const SAMPLES = 24;

/**
 * The confetti on the web, where Skia would need CanvasKit loaded first
 * (`docs/features/animation.md`). The same pieces on the same paths, sampled from `pieceAt`
 * and moved with React Native's `Animated`.
 */
export function ConfettiCanvas({ pieces, colours, width, height, duration }: ConfettiProps) {
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(clock, {
      toValue: duration,
      duration,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    run.start();
    return () => run.stop();
  }, [clock, duration]);
  return (
    <View testID="confetti" pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((piece, k) => {
        // Moments through the piece's life, and one just before it starts, when it is hidden.
        const flight = Array.from(
          { length: SAMPLES + 1 },
          (_, s) => piece.start + (piece.life * s) / SAMPLES,
        );
        const moments = piece.start > 0 ? [piece.start - 1, ...flight] : flight;
        const poses = moments.map((ms) => pieceAt(piece, ms, width, height));
        const track = (values: number[]) =>
          clock.interpolate({ inputRange: moments, outputRange: values, extrapolate: 'clamp' });
        return (
          <Animated.View
            key={k}
            testID="confetti-piece"
            style={[
              styles.piece,
              {
                width: piece.width,
                height: piece.height,
                marginLeft: -piece.width / 2,
                marginTop: -piece.height / 2,
                backgroundColor: colours[piece.colour],
                opacity: track(poses.map((pose) => pose.opacity)),
                transform: [
                  { translateX: track(poses.map((pose) => pose.x)) },
                  { translateY: track(poses.map((pose) => pose.y)) },
                  {
                    rotate: track(poses.map((pose) => pose.angle)).interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0rad', '1rad'],
                      extrapolate: 'extend',
                    }),
                  },
                  { scaleY: track(poses.map((pose) => pose.flutter)) },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', left: 0, top: 0 },
});
