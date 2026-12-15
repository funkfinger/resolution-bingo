import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Square } from '@/board/board';
import { ActionButton } from '@/components/action-button';
import { SignFace } from '@/components/bingo-sign';
import { BannerLetters } from '@/components/board-banner';
import { CardPiece } from '@/components/board-grid';
import { CheerPill } from '@/components/cheer-pill';
import { FunkfingerLogo } from '@/components/funkfinger-logo';
import { Stripes } from '@/components/outlined-text';
import { introPages, swipeStep, type IntroPicture } from '@/intro/intro';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

/** How far a splash letter floats either side of rest, and how long each way takes. */
const FLOAT = 12;
const FLOAT_MS = 1400;
const FLOAT_STAGGER_MS = 180;

/** The Funkfinger logo's height on the splash: the maker's mark over the name, not the title. */
const LOGO_SIZE = 96;

/**
 * The picture's panel gives way to the words: it is `PANEL` tall when there is room and
 * shrinks towards `PANEL_MIN` when the words need more (a short phone, larger text). The
 * tallest picture needs `PICTURE_ROOM`; in a panel shorter than that the picture scales down.
 */
const PANEL = 300;
const PANEL_MIN = 120;
const PICTURE_ROOM = 210;

const goal = (title: string): Square => ({ title, completedAt: null });
const done = (title: string): Square => ({ title, completedAt: '2027-01-01T00:00:00.000Z' });
const EMPTY = goal('');
const FREE: Square = { title: '', completedAt: null, free: true };
// For cards too small to read: only whether a square is daubed matters.
const DAUBED = done('x');

/** What each picture is made of. Every one is real squares on a real card. */
const PICTURES = {
  fill: [
    goal('Try a pottery class'),
    goal('See a comet'),
    EMPTY,
    goal('Karaoke night'),
    FREE,
    goal('Nap'),
  ],
  // The card from "Fill your card", sealed: its empty square is now free.
  seal: [
    goal('Try a pottery class'),
    goal('See a comet'),
    FREE,
    goal('Karaoke night'),
    FREE,
    goal('Nap'),
  ],
  daub: [goal('Kayak a lake'), done('See a comet'), goal('Bake sourdough')],
  bingo: [
    done('Nap'),
    done('See a comet'),
    done('Karaoke night'),
    done('Kayak a lake'),
    done('Bake bread'),
  ],
  mine: [DAUBED, EMPTY, EMPTY, EMPTY, DAUBED, DAUBED, EMPTY, EMPTY, EMPTY],
  theirs: [EMPTY, DAUBED, EMPTY, EMPTY, DAUBED, EMPTY, EMPTY, DAUBED, DAUBED],
} as const;

/**
 * A sideways swipe anywhere on a screen: to the left goes on, to the right goes back. Taps and
 * scrolls pass through untouched (`swipeStep`). The buttons stay; this is a second way.
 */
function useSwipe(onNext: (() => void) | null, onBack: (() => void) | null) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (event: GestureResponderEvent) => {
      start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
    },
    onTouchEnd: (event: GestureResponderEvent) => {
      const from = start.current;
      start.current = null;
      if (from === null) return;
      const step = swipeStep(event.nativeEvent.pageX - from.x, event.nativeEvent.pageY - from.y);
      if (step === 'next') onNext?.();
      if (step === 'back') onBack?.();
    },
  };
}

/** One splash letter, drifting up and down for as long as it is on screen. */
function Floating({
  place,
  still,
  children,
}: {
  place: number;
  still: boolean;
  children: ReactNode;
}) {
  const [drift] = useState(() => new Animated.Value(0.5));

  useEffect(() => {
    if (still) return;
    const half = (toValue: number) =>
      Animated.timing(drift, {
        toValue,
        duration: FLOAT_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    // Each letter starts a little after the one before, so the word moves as a wave.
    const wave = Animated.sequence([
      Animated.delay(place * FLOAT_STAGGER_MS),
      Animated.loop(Animated.sequence([half(1), half(0)])),
    ]);
    wave.start();
    return () => wave.stop();
  }, [drift, place, still]);

  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [-FLOAT, FLOAT] });
  return (
    <Animated.View testID="floating-letter" style={{ transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

function Splash({ onNext }: { onNext: () => void }) {
  const palette = usePalette();
  const { width, height } = useWindowDimensions();
  const wide = useWideMargin();
  // Still until the reduced-motion setting is known, and for good if it is on.
  const [still, setStill] = useState(true);
  const swipe = useSwipe(onNext, null);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (!cancelled) setStill(reduced);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // As big as five letters fit across without touching, up to the artboard's 92pt.
  const size = Math.min(92, (width - wide * 2 - 32) / 5);
  const lineHeight = Math.round(size * 1.3);

  return (
    <View
      testID="intro-splash"
      {...swipe}
      style={[styles.splash, { backgroundColor: palette.background }]}>
      {/* Heavier than the banner's 2pt: fine stripes over a whole screen shimmer. */}
      <Stripes color={palette.squareBorder} height={height} size={3} />
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.splashContent, { paddingHorizontal: 16 + wide }]}>
        <View style={styles.splashMiddle}>
          <View
            style={[
              styles.logoPlate,
              { borderColor: palette.squareBorder, backgroundColor: palette.background },
            ]}>
            <FunkfingerLogo size={LOGO_SIZE} color={palette.squareText} />
          </View>
          <View
            style={[
              styles.plate,
              { borderColor: palette.squareBorder, backgroundColor: palette.background },
            ]}>
            <Text style={[styles.plateText, { color: palette.squareText }]}>
              Funkfinger’s Resolution
            </Text>
          </View>
          <View
            accessible
            accessibilityRole="header"
            accessibilityLabel="Bingo"
            style={[styles.splashLetters, { height: lineHeight + FLOAT * 2 }]}>
            <BannerLetters
              size={size}
              lineHeight={lineHeight}
              shadow={6}
              wrap={(letter, place) => (
                <Floating place={place} still={still}>
                  {letter}
                </Floating>
              )}
            />
          </View>
        </View>
        {/* A paper border and a thin rule, so the button reads against the stripes. */}
        <View
          style={[
            styles.splashNext,
            { borderColor: palette.squareBorder, backgroundColor: palette.background },
          ]}>
          <ActionButton label="Next" kind="filled" onPress={onNext} />
        </View>
      </SafeAreaView>
    </View>
  );
}

function Picture({ picture }: { picture: IntroPicture }) {
  switch (picture) {
    case 'fill':
      return <CardPiece squares={PICTURES.fill} columns={3} width={288} />;
    case 'seal':
      return (
        <View style={styles.centred}>
          <CardPiece squares={PICTURES.seal} columns={3} width={288} />
          {/* The board's own sign, as it shows when a card is sealed. */}
          <View style={styles.sign}>
            <SignFace text="SEALED!" />
          </View>
        </View>
      );
    case 'daub':
      return <CardPiece squares={PICTURES.daub} columns={3} width={288} />;
    case 'bingo':
      return (
        <View style={styles.centred}>
          <CardPiece squares={PICTURES.bingo} columns={5} width={320} bingo />
          {/* The board's own sign, shrunk and tilted over the line. */}
          <View style={styles.sign}>
            <SignFace text="BINGO!" />
          </View>
        </View>
      );
    case 'friends':
      return (
        <View style={styles.cards}>
          <View style={styles.mine}>
            <CardPiece squares={PICTURES.mine} columns={3} width={150} bare />
          </View>
          <View style={styles.theirs}>
            <CardPiece squares={PICTURES.theirs} columns={3} width={150} bare friend />
            <View style={styles.cheer}>
              <CheerPill count={3} />
            </View>
          </View>
        </View>
      );
  }
}

type Props = {
  /** Whether the last screen should offer to connect an account. */
  offerConnect: boolean;
  /** Skip, "Not now", or the end: on to the board. */
  onDone: () => void;
  /** "Connect!" on the last screen. */
  onConnect: () => void;
};

/**
 * What someone sees the first time they open the app: a splash, then a few
 * screens on what a bingo card of goals is. Every picture is built from the
 * board's own components, so it looks like the board whatever the board
 * comes to look like. Skipping is always one tap, and saying no to
 * connecting is as easy as saying yes.
 */
export function IntroScreens({ offerConnect, onDone, onConnect }: Props) {
  const palette = usePalette();
  const { height } = useWindowDimensions();
  const wide = useWideMargin();
  // 0 is the splash; the pages follow.
  const [step, setStep] = useState(0);
  // How tall the panel came out, once it has been laid out.
  const [panelShown, setPanelShown] = useState<number | null>(null);
  const pages = introPages(offerConnect);
  // The pages can get shorter while one is showing (signing in elsewhere).
  const number = Math.min(step, pages.length);
  const last = number === pages.length;
  // The last screen is a choice, so a swipe only goes back from it.
  const swipe = useSwipe(last ? null : () => setStep(number + 1), () => setStep(number - 1));

  if (step === 0) return <Splash onNext={() => setStep(1)} />;

  const page = pages[number - 1];
  const panelHeight = Math.min(PANEL, Math.round(height * 0.36));
  const pictureScale = Math.min(1, (panelShown ?? panelHeight) / PICTURE_ROOM);

  return (
    <SafeAreaView
      testID="intro-screen"
      {...swipe}
      edges={['top', 'bottom']}
      style={[
        styles.screen,
        { backgroundColor: palette.background, paddingHorizontal: 21 + wide },
      ]}>
      <View style={styles.top}>
        {!last && (
          <Pressable accessibilityRole="button" onPress={onDone} hitSlop={8} style={styles.skip}>
            <Text style={[styles.skipText, { color: palette.textMuted }]}>Skip</Text>
          </Pressable>
        )}
      </View>

      <View
        testID={`intro-picture-${page.picture}`}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setPanelShown(event.nativeEvent.layout.height)}
        style={[styles.panel, { height: panelHeight, backgroundColor: palette.background }]}>
        <Stripes color={palette.squareBorder} height={panelHeight} />
        <View testID="intro-picture-scale" style={{ transform: [{ scale: pictureScale }] }}>
          <Picture picture={page.picture} />
        </View>
      </View>

      {/* As tall as the words are; it scrolls only when even the smallest panel leaves too little. */}
      <ScrollView
        testID="intro-words"
        style={styles.words}
        contentContainerStyle={styles.wordsContent}>
        <Text accessibilityRole="header" style={[styles.headline, { color: palette.accent }]}>
          {page.headline}
        </Text>
        <Text style={[styles.body, { color: palette.text }]}>{page.body}</Text>
      </ScrollView>

      <View accessible accessibilityLabel={`Step ${number} of ${pages.length}`} style={styles.dots}>
        {pages.map((each, index) => (
          <View
            key={each.picture}
            style={[
              styles.dot,
              { borderColor: palette.accent },
              index === number - 1 && { backgroundColor: palette.accent },
            ]}
          />
        ))}
      </View>

      {!last ? (
        <ActionButton
          label="Next"
          kind="filled"
          onPress={() => setStep(number + 1)}
          style={styles.tall}
        />
      ) : offerConnect ? (
        <View style={styles.choice}>
          <ActionButton label="Not now" kind="outlined" onPress={onDone} style={styles.half} />
          <ActionButton label="Connect!" kind="filled" onPress={onConnect} style={styles.half} />
        </View>
      ) : (
        <ActionButton label="Start my card" kind="filled" onPress={onDone} style={styles.tall} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, overflow: 'hidden' },
  splashContent: { flex: 1, paddingBottom: 24 },
  splashMiddle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 34 },
  plate: { borderWidth: 4, paddingHorizontal: 18, paddingVertical: 9 },
  logoPlate: { borderWidth: 4, padding: 14 },
  plateText: {
    fontFamily: fonts.bold,
    fontSize: 24,
    letterSpacing: 3.8,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  splashLetters: { alignSelf: 'stretch' },
  splashNext: { marginHorizontal: 5, borderWidth: 2, padding: 4 },

  screen: { flex: 1, paddingTop: 4, paddingBottom: 16, gap: 20 },
  top: { height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skip: { height: 44, paddingHorizontal: 4, justifyContent: 'center' },
  skipText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  // Shrinks long before the words do (see `words`), down to PANEL_MIN.
  panel: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1000,
    minHeight: PANEL_MIN,
  },
  centred: { alignItems: 'center', justifyContent: 'center' },
  // The sign is 300pt wide on the board; here it is the same sign, smaller.
  sign: { position: 'absolute', width: 300, transform: [{ rotate: '-6deg' }, { scale: 0.73 }] },
  cards: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  mine: { transform: [{ rotate: '-5deg' }] },
  theirs: { transform: [{ rotate: '4deg' }] },
  cheer: { position: 'absolute', top: -12, right: -10 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  wordsContent: { gap: 12, paddingTop: 8 },
  headline: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38 },
  body: { fontFamily: fonts.body, fontSize: 21, lineHeight: 27 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 12, height: 12, borderWidth: 2 },
  tall: { height: 52 },
  choice: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, height: 52 },
});
