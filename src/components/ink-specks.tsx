import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

/**
 * How long the specks fly and fade, and how many a daub throws (`docs/design/design-spec.md`,
 * "Square done"). Bolder than the spec's first numbers: at 300 ms and 3 to 5 points they were
 * hard to see on a phone (Jay, 2026-12-12).
 */
export const SPECKS_MS = 420;
export const SPECKS = 6;

/**
 * The specks a daub throws, for the square at `index`: which way each flies (radians), how
 * big it is (points), and how far it goes as a share of the square's shorter side. Set by
 * the square's place, so a square always splashes the same way and tests are repeatable.
 */
export function specksFor(index: number) {
  return Array.from({ length: SPECKS }, (_, k) => {
    const wobble = ((index * 7 + k * 3) % 5) / 5;
    return {
      angle: index * 1.3 + (k * Math.PI * 2) / SPECKS + wobble * 0.6,
      size: 5 + ((index + k) % 3),
      from: 0.38,
      to: 0.72 + wobble * 0.12,
    };
  });
}

type Props = {
  /** The square the daub landed on: its place on the card, and its size in points. */
  index: number;
  width: number;
  height: number;
  color: string;
};

/**
 * A few drops of ink flicked out from a dauber as it lands, flying a little way and
 * fading. Drawn over the square and past its edge; whoever draws the card keeps the square on
 * top while they fly. With reduced motion there are none.
 */
export function InkSpecks({ index, width, height, color }: Props) {
  const [flight] = useState(() => new Animated.Value(0));
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (cancelled || still) return;
        setMoving(true);
        Animated.timing(flight, {
          toValue: 1,
          duration: SPECKS_MS,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && !cancelled) setMoving(false);
        });
      });
    return () => {
      cancelled = true;
      flight.stopAnimation();
    };
  }, [flight]);

  if (!moving) return null;
  const reach = Math.min(width, height);
  return (
    <View pointerEvents="none" style={styles.centre}>
      {specksFor(index).map((speck, k) => {
        const along = (share: number) => ({
          x: Math.cos(speck.angle) * share * reach,
          y: Math.sin(speck.angle) * share * reach,
        });
        const from = along(speck.from);
        const to = along(speck.to);
        return (
          <Animated.View
            key={k}
            testID="ink-speck"
            style={[
              styles.speck,
              {
                width: speck.size,
                height: speck.size,
                borderRadius: speck.size / 2,
                marginLeft: -speck.size / 2,
                marginTop: -speck.size / 2,
                backgroundColor: color,
                opacity: flight.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                transform: [
                  {
                    translateX: flight.interpolate({
                      inputRange: [0, 1],
                      outputRange: [from.x, to.x],
                    }),
                  },
                  {
                    translateY: flight.interpolate({
                      inputRange: [0, 1],
                      outputRange: [from.y, to.y],
                    }),
                  },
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
  // A point at the square's centre that the specks fly out from.
  centre: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  speck: { position: 'absolute', left: 0, top: 0 },
});
