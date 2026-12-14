import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import { bingoConfetti, blackoutConfetti } from '@/components/confetti';
import { ConfettiCanvas } from '@/components/confetti-canvas';
import { OutlinedText, Stripes } from '@/components/outlined-text';
import { fonts, usePalette } from '@/theme';

/** A finished line, a full card, or a card just sealed (`docs/features/seal-the-card.md`). */
export type Celebration = 'BINGO!' | 'BLACKOUT!' | 'SEALED!';

/** What VoiceOver says as the sign comes up. */
const SAID: Record<Celebration, string> = {
  'BINGO!': 'Bingo!',
  'BLACKOUT!': 'Blackout!',
  'SEALED!': 'Card sealed!',
};

/** How long the sign is up; the confetti falls while it is. */
export const SIGN_MS = 2600;
const SIGN_HEIGHT = 100;
export const SIGN_WIDTH = 300;
/**
 * The letters' size for each word, so stripes show either side of it. A phone
 * draws Alfa Slab One about a tenth wider than a browser: at 64pt "BINGO!" ran
 * edge to edge on Jay's phone and lost its "!", and "BLACKOUT!" at 40pt nearly
 * met the edges too (2026-12-13). Both words are now about 220pt wide in a browser.
 */
export const LETTER_SIZE: Record<Celebration, number> = {
  'BINGO!': 54,
  'BLACKOUT!': 34,
  'SEALED!': 44,
};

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
          style={[styles.letters, { fontSize: LETTER_SIZE[text] }]}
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
  // The area the confetti falls over: the card, once it has been measured.
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.announceForAccessibility(SAID[text]);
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

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent: { layout } }) =>
        setArea({ width: layout.width, height: layout.height })
      }
      style={styles.over}>
      {!still && area !== null && (
        <ConfettiCanvas
          pieces={text === 'BLACKOUT!' ? blackoutConfetti() : bingoConfetti()}
          colours={[palette.done, palette.bingo, palette.text]}
          width={area.width}
          height={area.height}
          duration={SIGN_MS}
        />
      )}
      <Animated.View testID="bingo-sign" style={[styles.sign, { opacity, transform: rocking }]}>
        <SignFace text={text} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  sign: { width: SIGN_WIDTH, maxWidth: '96%' },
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
  letters: { fontFamily: fonts.display, lineHeight: 84, textAlign: 'center' },
});
