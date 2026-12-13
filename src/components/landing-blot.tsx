import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { BOUNCE_MS } from '@/components/sweep';

/** How big the blot starts, and how long it takes to show (`docs/design/design-spec.md`). */
export const DROP_FROM = 1.25;
export const FADE_MS = 180;
/** With reduced motion the blot only fades in. */
export const STILL_FADE_MS = 150;

type Props = {
  /** The blot's own look and place. Its `transform` is `turn`, so the drop can add to it. */
  style: StyleProp<ViewStyle>;
  /** How the blot is turned, in degrees. */
  turn: number;
  /** Called when the blot has landed. */
  onLanded?: () => void;
  testID?: string;
  children?: ReactNode;
};

/**
 * A dauber blot arriving on its square: it drops from a little too big to
 * its size on a spring, fading in as it comes. With reduced motion it only
 * fades in. Mount it when the goal becomes done; a blot that was already
 * there is a plain view.
 */
export function LandingBlot({ style, turn, onLanded, testID, children }: Props) {
  const [shown] = useState(() => new Animated.Value(0));
  const [size] = useState(() => new Animated.Value(DROP_FROM));
  const landed = useRef(onLanded);
  useEffect(() => {
    landed.current = onLanded;
  });

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        if (reduced) size.setValue(1);
        const fade = Animated.timing(shown, {
          toValue: 1,
          duration: reduced ? STILL_FADE_MS : FADE_MS,
          useNativeDriver: true,
        });
        const drop = Animated.spring(size, {
          toValue: 1,
          friction: 6,
          tension: 160,
          useNativeDriver: true,
        });
        (reduced ? fade : Animated.parallel([fade, drop])).start(({ finished }) => {
          if (finished) landed.current?.();
        });
      });
    return () => {
      cancelled = true;
      shown.stopAnimation();
      size.stopAnimation();
    };
  }, [shown, size]);

  return (
    <Animated.View
      testID={testID}
      style={[style, { opacity: shown, transform: [{ rotate: `${turn}deg` }, { scale: size }] }]}>
      {children}
    </Animated.View>
  );
}

/** How far a dauber swells as the mustard sweep reaches it (`docs/design/design-spec.md`). */
export const BOUNCE_TO = 1.08;

/**
 * A blot the mustard sweep has just reached: it swells a little and settles back, once. With
 * reduced motion it stays still.
 */
export function BouncingBlot({ style, turn, testID, children }: Props) {
  const [size] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled || reduced) return;
        Animated.sequence([
          Animated.timing(size, {
            toValue: BOUNCE_TO,
            duration: BOUNCE_MS / 2,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(size, {
            toValue: 1,
            duration: BOUNCE_MS / 2,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start();
      });
    return () => {
      cancelled = true;
      size.stopAnimation();
    };
  }, [size]);
  return (
    <Animated.View
      testID={testID}
      style={[style, { transform: [{ rotate: `${turn}deg` }, { scale: size }] }]}>
      {children}
    </Animated.View>
  );
}

/** A blot that was already on its square: the same props, no movement. */
export function SittingBlot({ style, testID, children }: Props) {
  return (
    <View testID={testID} style={style}>
      {children}
    </View>
  );
}
