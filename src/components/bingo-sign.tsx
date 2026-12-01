import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { OutlinedText, Stripes } from '@/components/outlined-text';
import { fonts, usePalette } from '@/theme';

export type Celebration = 'BINGO!' | 'BLACKOUT!';

/** How long the sign is up, and how long one piece of confetti takes to fall. */
export const SIGN_MS = 2600;
const FALL_MS = 1700;
const FALL_DISTANCE = 430;
const CONFETTI = 20;
const SIGN_HEIGHT = 100;

/** Where on the way from 0 to 1 a moment in milliseconds falls. */
const at = (ms: number) => ms / SIGN_MS;

/** Twenty pieces, spread and staggered by their number so every run looks the same. */
const pieces = Array.from({ length: CONFETTI }, (_, k) => ({
  key: k,
  left: `${((k * 37) % 96) + 2}%` as const,
  width: k % 2 ? 6 : 9,
  height: k % 3 ? 9 : 5,
  colour: k % 3,
  start: at((k % 7) * 70),
  end: at((k % 7) * 70 + FALL_MS),
}));

/**
 * The sign itself, standing still: a striped plate with a hard shadow and the
 * banner's letters. `BingoSign` animates it; a picture of a bingo can show it
 * as it is.
 */
export function SignFace({ text }: { text: Celebration }) {
  const palette = usePalette();
  return (
    <>
      <View style={styles.shadow} />
      <View
        style={[
          styles.face,
          { borderColor: palette.squareBorder, backgroundColor: palette.background },
        ]}>
        <Stripes color={palette.squareBorder} height={SIGN_HEIGHT} />
        <OutlinedText
          style={[styles.letters, text === 'BLACKOUT!' && styles.longLetters]}
          fill={palette.background}
          outline={palette.squareBorder}
          shadow={3}>
          {text}
        </OutlinedText>
      </View>
    </>
  );
}

type Props = {
  text: Celebration;
  /** Called when the sign has faded, so the parent can take it away. */
  onDone: () => void;
};

/**
 * The sign that pops over the board when a line is finished: it comes in
 * small, rocks side to side and fades, while confetti falls across the board.
 * It takes no touches and leaves nothing behind. With reduced motion it only
 * fades in and out, and there is no confetti.
 */
export function BingoSign({ text, onDone }: Props) {
  const palette = usePalette();
  const [progress] = useState(() => new Animated.Value(0));
  // null until the reduced-motion setting is known; nothing moves before then.
  const [still, setStill] = useState<boolean | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.announceForAccessibility(text === 'BINGO!' ? 'Bingo!' : 'Blackout!');
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        setStill(reduced);
        Animated.timing(progress, {
          toValue: 1,
          duration: SIGN_MS,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) done.current();
        });
      });
    return () => {
      cancelled = true;
      progress.stopAnimation();
    };
  }, [progress, text]);

  if (still === null) return null;

  const opacity = progress.interpolate({
    inputRange: [0, 0.15, 0.8, 1],
    outputRange: [0, 1, 1, 0],
  });
  const rocking = still
    ? []
    : [
        {
          scale: progress.interpolate({
            inputRange: [0, 0.15, 0.32, 1],
            outputRange: [0.3, 1.12, 1, 1],
          }),
        },
        {
          rotate: progress.interpolate({
            inputRange: [0, 0.15, 0.32, 0.49, 0.66, 0.8, 1],
            outputRange: ['-8deg', '7deg', '-6deg', '6deg', '-5deg', '3deg', '0deg'],
          }),
        },
      ];
  const confettiColours = [palette.done, palette.bingo, palette.text];

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.over}>
      {!still &&
        pieces.map((piece) => (
          <Animated.View
            key={piece.key}
            testID="confetti"
            style={[
              styles.piece,
              {
                left: piece.left,
                width: piece.width,
                height: piece.height,
                backgroundColor: confettiColours[piece.colour],
                opacity: progress.interpolate({
                  inputRange: [
                    piece.start,
                    piece.start + 0.001,
                    piece.start + (piece.end - piece.start) * 0.8,
                    piece.end,
                  ],
                  outputRange: [0, 1, 1, 0],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    // Slow at first, then faster, like something falling.
                    translateY: progress.interpolate({
                      inputRange: [piece.start, (piece.start + piece.end) / 2, piece.end],
                      outputRange: [-30, FALL_DISTANCE * 0.25, FALL_DISTANCE],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    rotate: progress.interpolate({
                      inputRange: [piece.start, piece.end],
                      outputRange: ['0deg', '600deg'],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      <Animated.View testID="bingo-sign" style={[styles.sign, { opacity, transform: rocking }]}>
        <SignFace text={text} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', top: 0 },
  sign: { width: 300, maxWidth: '96%' },
  // A hard shadow: the sign's own shape again, 8pt lower.
  shadow: {
    position: 'absolute',
    top: 8,
    right: 0,
    bottom: -8,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  face: { height: SIGN_HEIGHT, borderWidth: 4, overflow: 'hidden', justifyContent: 'center' },
  letters: { fontFamily: fonts.display, fontSize: 64, lineHeight: 84, textAlign: 'center' },
  // Nine letters have to fit the same sign.
  longLetters: { fontSize: 40, lineHeight: 84 },
});
