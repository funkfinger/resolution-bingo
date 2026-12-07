import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isCompleted, isFree, type Square } from '@/board/board';
import { CheerPill } from '@/components/cheer-pill';
import { LandingBlot, SittingBlot } from '@/components/landing-blot';
import { NauticalStar } from '@/components/nautical-star';
import type { Size } from '@/components/card-layout';
import {
  BLOT_INSET,
  blotInsetY,
  blotRotation,
  SQUARE_PADDING,
  squareTextFit,
} from '@/components/square-text';
import { fonts, usePalette } from '@/theme';

type Props = {
  square: Square;
  /**
   * How big the square is drawn, in points. Whoever lays out the card decides
   * its shape; it need not be square. The goal's type size and the blot's
   * shape follow from it.
   */
  size: Size;
  /** Where the square is on its card; it decides how the blot is turned. */
  index: number;
  /** Part of a completed line. */
  inBingo?: boolean;
  /** A friend's square: the blot is blue. Nothing else differs. */
  friend?: boolean;
  /** Just the paper and the blot, for cards too small to read. */
  bare?: boolean;
  /** An empty square is left blank, with no plus: there is nothing to add in a picture. */
  still?: boolean;
  /**
   * The goal has just been done: its blot drops onto the square instead of
   * simply being there. `onLanded` says when it has settled.
   */
  landing?: boolean;
  onLanded?: () => void;
  /** How many friends have cheered this square; a small count in its corner. */
  cheers?: number;
  /** Given on the real board; left out, the square is only a picture. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Names the square and its blot for tests: `square-3`, `blot-3`. */
  testIDs?: boolean;
};

/**
 * One square of a card, in whatever state it is in: empty, a goal, done (a
 * dauber blot), free (a star), and mustard behind all of that on a completed
 * line. State never rests on colour alone: done adds the blot's shape, a line
 * adds heavier text, a free square has its own label and star.
 *
 * This is the only drawing of a square. The board uses it, and so does
 * anything that shows a picture of a board.
 */
export function SquareTile({
  square,
  size,
  index,
  inBingo = false,
  friend = false,
  bare = false,
  still = false,
  landing = false,
  onLanded,
  cheers = 0,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  testIDs = false,
}: Props) {
  const palette = usePalette();
  const free = isFree(square);
  const done = isCompleted(square);
  const empty = square.title === '' && !free;
  const fit = squareTextFit(square.title, size);
  const rest = inBingo ? palette.bingo : palette.square;
  // What is printed straight onto the square, outside any blot.
  const ink = inBingo ? palette.bingoText : palette.squareText;
  const turn = blotRotation(index);
  // The goal is fitted to the box, so it keeps its size here; it can be read
  // at any text size in the square's details (tap the square).
  const goalText = {
    allowFontScaling: false,
    numberOfLines: fit.lines,
    ellipsizeMode: 'tail',
  } as const;
  const titleStyle = [
    styles.title,
    {
      fontFamily: inBingo ? fonts.bold : fonts.semiBold,
      fontSize: fit.fontSize,
      lineHeight: fit.lineHeight,
    },
  ];
  // Close to round even on a tall square, and centred on it.
  const blotY = blotInsetY(size);
  const blot = [
    styles.blot,
    {
      top: blotY,
      bottom: blotY,
      backgroundColor: friend ? palette.friendDone : palette.done,
      transform: [{ rotate: `${turn}deg` }],
    },
  ];

  // A blot that is arriving drops in; one that was already there just is.
  const Blot = landing ? LandingBlot : SittingBlot;

  const face = bare ? (
    done && <View style={blot} />
  ) : empty && (friend || still) ? null : empty ? (
    // The plus invites a goal; on a friend's card there is nothing to add.
    <View testID="plus" style={styles.plus}>
      <View style={[styles.plusAcross, { backgroundColor: palette.squareEmptyText }]} />
      <View style={[styles.plusDown, { backgroundColor: palette.squareEmptyText }]} />
    </View>
  ) : free ? (
    <View style={styles.free}>
      <Text allowFontScaling={false} style={[styles.freeLabel, { color: ink }]}>
        FREE
      </Text>
      <NauticalStar color={ink} />
    </View>
  ) : (
    <>
      <Text {...goalText} style={[titleStyle, { color: ink }]}>
        {square.title}
      </Text>
      {done && (
        // The blot is rounder than the text block, so a long goal runs past
        // its edge. The goal is printed twice: in ink on the square, and
        // again in the blot's text colour, clipped to the blot. It reads on
        // both sides of the edge.
        <Blot
          turn={turn}
          onLanded={onLanded}
          testID={testIDs ? `blot-${index}` : undefined}
          style={blot}>
          <View
            style={[
              styles.blotText,
              { top: -blotY, bottom: -blotY, transform: [{ rotate: `${-turn}deg` }] },
            ]}>
            <Text {...goalText} style={[titleStyle, { color: friend ? palette.friendDoneText : palette.doneText }]}>
              {square.title}
            </Text>
          </View>
        </Blot>
      )}
    </>
  );

  const pill = cheers > 0 && (
    <View pointerEvents="none" style={styles.cheers}>
      <CheerPill count={cheers} />
    </View>
  );

  if (onPress === undefined) {
    return (
      <View style={[styles.square, { backgroundColor: rest }]}>
        {face}
        {pill}
      </View>
    );
  }
  return (
    <Pressable
      testID={testIDs ? `square-${index}` : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.square,
        { backgroundColor: pressed ? palette.squarePressed : rest },
        pressed && styles.pressed,
      ]}>
      {face}
      {pill}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  square: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SQUARE_PADDING },
  pressed: { transform: [{ scale: 0.93 }] },
  // Bottom-left, as on the design canvas, and small enough to leave the goal readable.
  cheers: {
    position: 'absolute',
    left: -3,
    bottom: -2,
    transform: [{ scale: 0.7 }],
  },
  blot: {
    position: 'absolute',
    right: BLOT_INSET,
    left: BLOT_INSET,
    borderTopLeftRadius: '46%',
    borderTopRightRadius: '42%',
    borderBottomRightRadius: '47%',
    borderBottomLeftRadius: '41%',
    overflow: 'hidden',
  },
  // The size of the square again, centred on the blot and turned back, so
  // this copy of the goal sits exactly over the one underneath.
  blotText: {
    position: 'absolute',
    right: -BLOT_INSET,
    left: -BLOT_INSET,
    padding: SQUARE_PADDING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center' },
  plus: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  plusAcross: { position: 'absolute', width: 20, height: 2, borderRadius: 1 },
  plusDown: { position: 'absolute', width: 2, height: 20, borderRadius: 1 },
  free: { alignItems: 'center', gap: 1 },
  freeLabel: { fontFamily: fonts.boldItalic, fontSize: 11, letterSpacing: 1.3 },
});
