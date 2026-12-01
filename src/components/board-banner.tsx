import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, usePalette } from '@/theme';

const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

/** The card's width and the banner's sizes in the design; everything scales from these. */
const DESIGN_WIDTH = 348;
const LETTER_SIZE = 44;
const PADDING_TOP = 8;
const PADDING_BOTTOM = 10;
const STRIPE = 2;

/** Where the copies of a letter sit to make its outline. */
const OUTLINE = [
  [-2, -2],
  [0, -2],
  [2, -2],
  [-2, 0],
  [2, 0],
  [-2, 2],
  [0, 2],
  [2, 2],
] as const;
const SHADOW = 3;

type Progress = { done: number; goals: number; bingos: number };

/** The line under the banner, e.g. "7 of 24 done • 1 bingo". */
export function progressLine({ done, goals, bingos }: Progress): string {
  const parts = [`${done} of ${goals} done`];
  if (bingos > 0) parts.push(bingos === 1 ? '1 bingo' : `${bingos} bingos`);
  return parts.join(' • ');
}

/** The striped "BINGO" banner, with its letters over the board's columns. */
export function BoardBanner() {
  const palette = usePalette();
  const [width, setWidth] = useState(DESIGN_WIDTH);
  const scale = width / DESIGN_WIDTH;
  const fontSize = LETTER_SIZE * scale;
  const height = Math.round((PADDING_TOP + LETTER_SIZE + PADDING_BOTTOM) * scale);
  const stripes = Array.from({ length: Math.ceil(height / (STRIPE * 2)) }, (_, i) => i);
  // A line as tall as the banner centres the letter and leaves its top unclipped.
  const letter = { fontSize, lineHeight: height };

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="My bingo board"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.banner, { height, backgroundColor: palette.background }]}>
      {stripes.map((i) => (
        <View
          key={i}
          style={[styles.stripe, { top: i * STRIPE * 2, backgroundColor: palette.squareBorder }]}
        />
      ))}
      <View style={styles.letters}>
        {LETTERS.map((character) => (
          <View key={character} style={styles.column}>
            {/* Text has no stroke, so the outline is the letter repeated around itself. */}
            <Text
              style={[
                styles.letter,
                styles.layer,
                letter,
                { color: palette.squareBorder, left: SHADOW, top: SHADOW },
              ]}>
              {character}
            </Text>
            {OUTLINE.map(([left, top]) => (
              <Text
                key={`${left},${top}`}
                style={[
                  styles.letter,
                  styles.layer,
                  letter,
                  { color: palette.squareBorder, left, top },
                ]}>
                {character}
              </Text>
            ))}
            <Text style={[styles.letter, letter, { color: palette.background }]}>{character}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { alignSelf: 'stretch', overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, right: 0, height: STRIPE },
  // Same padding and gap as the card, so each letter sits over a column.
  letters: { flex: 1, flexDirection: 'row', paddingHorizontal: 4, gap: 3 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.display, textAlign: 'center' },
  layer: { position: 'absolute', width: '100%' },
});
