import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { OutlinedText, Stripes } from '@/components/outlined-text';
import { fonts, usePalette } from '@/theme';

const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

/** The card's width and the banner's sizes in the design; everything scales from these. */
const DESIGN_WIDTH = 348;
const LETTER_SIZE = 44;
const PADDING_TOP = 8;
const PADDING_BOTTOM = 10;

const SHADOW = 3;

type Progress = { done: number; goals: number; bingos: number };

/** The line under the banner, e.g. "7 of 24 done • 1 bingo". */
export function progressLine({ done, goals, bingos }: Progress): string {
  const parts = [`${done} of ${goals} done`];
  if (bingos > 0) parts.push(bingos === 1 ? '1 bingo' : `${bingos} bingos`);
  return parts.join(' • ');
}

/**
 * The line under the name while the card is set up: how many squares are filled in, and how many
 * are still empty (`docs/features/seal-the-card.md`).
 */
export function setupLine({ goals, empties }: { goals: number; empties: number }): string {
  const filled = `${goals - empties} of ${goals} filled`;
  return empties === 0 ? filled : `${filled} • ${empties} empty`;
}

type LettersProps = {
  /** Letter size in points. */
  size: number;
  /** The height of each letter's line; as tall as its box, so tops are not clipped. */
  lineHeight: number;
  /** The solid shadow's offset. */
  shadow?: number;
  /** Wraps each letter, e.g. to move it. Gets the letter's place, 0 to 4. */
  wrap?: (letter: ReactNode, place: number) => ReactNode;
};

/**
 * The five outlined letters, one over each of the board's columns. The banner
 * is these on stripes; anything else that spells BINGO uses them too.
 */
export function BannerLetters({ size, lineHeight, shadow = SHADOW, wrap }: LettersProps) {
  const palette = usePalette();
  return (
    <View style={styles.letters}>
      {LETTERS.map((character, place) => {
        const letter = (
          <OutlinedText
            style={[styles.letter, { fontSize: size, lineHeight }]}
            fill={palette.background}
            outline={palette.squareBorder}
            shadow={shadow}>
            {character}
          </OutlinedText>
        );
        return (
          <View key={character} style={styles.column}>
            {wrap ? wrap(letter, place) : letter}
          </View>
        );
      })}
    </View>
  );
}

/** The striped "BINGO" banner, with its letters over the board's columns. */
export function BoardBanner() {
  const palette = usePalette();
  const [width, setWidth] = useState(DESIGN_WIDTH);
  const scale = width / DESIGN_WIDTH;
  const fontSize = LETTER_SIZE * scale;
  const height = Math.round((PADDING_TOP + LETTER_SIZE + PADDING_BOTTOM) * scale);

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="My bingo board"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.banner, { height, backgroundColor: palette.background }]}>
      <Stripes color={palette.squareBorder} height={height} />
      {/* A line as tall as the banner centres the letters and leaves their tops unclipped. */}
      <BannerLetters size={fontSize} lineHeight={height} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { alignSelf: 'stretch', overflow: 'hidden' },
  // Same padding and gap as the card, so each letter sits over a column.
  letters: { flex: 1, flexDirection: 'row', paddingHorizontal: 4, gap: 3 },
  column: { flex: 1, justifyContent: 'center' },
  letter: { fontFamily: fonts.display, textAlign: 'center' },
});
