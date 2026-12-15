import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { fonts, usePalette } from '@/theme';

/** How long the stamp is held before the card is sealed. */
export const HOLD_MS = 1000;
/** Light taps felt while it is held, this far apart. */
export const TICK_MS = 250;

const squares = (count: number) => (count === 1 ? '1 empty square' : `${count} empty squares`);
const become = (count: number) =>
  count === 1 ? 'will become a free square' : 'will become free squares';

export const SEAL_COPY = {
  hold: 'Hold to seal',
  holding: 'Keep holding',
  /** What VoiceOver calls the stamp. */
  name: 'Seal my card',
  /** What VoiceOver says about it, and what happens to empty squares. */
  hint: (empties: number) =>
    empties === 0
      ? 'Hold to seal your card. You can unseal it any time.'
      : `Hold to seal your card. ${squares(empties)} ${become(empties)}.`,
  /** The hint under the card while the stamp is held. */
  sealing: (empties: number) =>
    empties === 0 ? 'Sealing your card…' : `Sealing: ${squares(empties)} ${become(empties)}.`,
  /** The question before sealing a card that still has empty squares. */
  askTitle: 'Seal it with empty squares?',
  ask: (empties: number) =>
    empties === 1
      ? 'Your card has 1 empty square. Seal it now and it will turn into a free square. Do you want to go on?'
      : `Your card has ${empties} empty squares. Seal it now and they will turn into free squares. Do you want to go on?`,
  yes: 'Seal it',
  no: 'Keep filling',
} as const;

/**
 * Seals at once when every square is filled. Otherwise asks first, since sealing turns the empty
 * squares into free ones; "Keep filling" leaves the card as it is.
 */
export function confirmSeal(empties: number, onSeal: () => void) {
  if (empties === 0) {
    onSeal();
    return;
  }
  const ask = SEAL_COPY.ask(empties);
  // On the web, Alert shows nothing: the browser's own question stands in (for a quick look only).
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${SEAL_COPY.askTitle}\n\n${ask}`)) onSeal();
    return;
  }
  Alert.alert(SEAL_COPY.askTitle, ask, [
    { text: SEAL_COPY.no, style: 'cancel' },
    { text: SEAL_COPY.yes, onPress: onSeal },
  ]);
}

type Props = {
  /** Squares with nothing in them: sealing makes them free. */
  empties: number;
  onSeal: () => void;
  /** Told when holding starts and stops, so the hint can say what sealing will do. */
  onHolding?: (holding: boolean) => void;
  /** Felt while it is held. */
  onTick?: () => void;
};

const SIZE = 40;
const RING = 17;
const AROUND = 2 * Math.PI * RING;

/**
 * The wax stamp in the toolbar while the card is set up (`docs/features/seal-the-card.md`, "The
 * seal, reworked"). Held for `HOLD_MS`, with a ring filling round it, it seals the card; let go
 * early and nothing happens. VoiceOver's double tap seals at once. Either way, a card with empty
 * squares is asked about first (`confirmSeal`).
 */
export function SealButton({ empties, onSeal, onHolding, onTick }: Props) {
  const palette = usePalette();
  const [holding, setHolding] = useState(false);
  const [filled] = useState(() => new Animated.Value(0));
  // How much of the ring is drawn, 0 to 1, following `filled`.
  const [arc, setArc] = useState(0);
  useEffect(() => {
    const listening = filled.addListener(({ value }) => setArc(value));
    return () => filled.removeListener(listening);
  }, [filled]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const stop = (sealed: boolean) => {
    clear();
    setHolding(false);
    onHolding?.(false);
    filled.stopAnimation();
    if (sealed) filled.setValue(0);
    else Animated.timing(filled, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };

  const start = () => {
    setHolding(true);
    onHolding?.(true);
    onTick?.();
    for (let at = TICK_MS; at < HOLD_MS; at += TICK_MS) {
      timers.current.push(setTimeout(() => onTick?.(), at));
    }
    timers.current.push(
      setTimeout(() => {
        stop(true);
        confirmSeal(empties, onSeal);
      }, HOLD_MS),
    );
    Animated.timing(filled, {
      toValue: 1,
      duration: HOLD_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={SEAL_COPY.name}
      accessibilityHint={SEAL_COPY.hint(empties)}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'activate') confirmSeal(empties, onSeal);
      }}
      onPressIn={start}
      onPressOut={() => {
        if (timers.current.length > 0) stop(false);
      }}
      testID="seal-stamp"
      style={[
        styles.button,
        {
          borderColor: palette.accent,
          backgroundColor: holding ? palette.squarePressed : palette.square,
        },
      ]}>
      <View style={styles.wax}>
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {/* The wax: a blob with an uneven edge, and the B pressed into it. */}
          <Path d={WAX} fill={palette.accent} />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RING}
            fill="none"
            stroke={palette.accentText}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${AROUND} ${AROUND}`}
            strokeDashoffset={AROUND * (1 - arc)}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>
        <Text style={[styles.letter, { color: palette.accentText }]}>B</Text>
      </View>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[styles.label, { color: palette.accent }]}>
        {holding ? SEAL_COPY.holding : SEAL_COPY.hold}
      </Text>
    </Pressable>
  );
}

/** A round blob of wax, not quite a circle, in a 40 × 40 box. */
const WAX =
  'M20 1.5c3 0 4.5 1.6 7 2.4 2.6.8 5 .6 6.7 2.6 1.7 2 1.5 4.5 2.6 7 1 2.4 2.7 4 2.7 6.5s-1.8 4.2-2.7 6.6c-1 2.5-.8 5-2.6 6.9-1.8 2-4.2 1.8-6.7 2.6-2.5.8-4 2.4-7 2.4s-4.5-1.6-7-2.4c-2.5-.8-4.9-.7-6.7-2.6-1.8-1.9-1.6-4.4-2.6-6.9C2.2 24.6.5 23 .5 20.5s1.6-4.1 2.7-6.5c1.1-2.5.9-5 2.6-7 1.7-2 4.1-1.8 6.7-2.6 2.5-.8 4-2.4 7-2.4z';

const styles = StyleSheet.create({
  // As tall as the Board / List switch beside it, with the same 2pt rule.
  button: {
    height: 48,
    borderWidth: 2,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 4,
    paddingRight: 12,
  },
  wax: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  letter: { position: 'absolute', fontFamily: fonts.display, fontSize: 18 },
  label: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: 16,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
});
