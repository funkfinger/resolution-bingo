import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, usePalette } from '@/theme';

const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

/** The card's width and banner sizes in the design; everything scales from these. */
const DESIGN_WIDTH = 348;
const LETTER_SIZE = 76;
const BANNER_HEIGHT = 96;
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
const SHADOW = 4;

type LineProps = { year: number; done: number; goals: number; bingos: number };

/** The line under the banner, e.g. "My year • 2027 • 7 of 24 done • 1 bingo". */
export function bannerLine({ year, done, goals, bingos }: LineProps): string {
  const parts = ['My year', String(year), `${done} of ${goals} done`];
  if (bingos > 0) parts.push(bingos === 1 ? '1 bingo' : `${bingos} bingos`);
  return parts.join(' • ');
}

/** The striped "BINGO" banner over the card, with its letters over the board's columns. */
export function BoardBanner(props: LineProps) {
  const palette = usePalette();
  const [width, setWidth] = useState(DESIGN_WIDTH);
  const scale = width / DESIGN_WIDTH;
  const height = Math.round(BANNER_HEIGHT * scale);
  const fontSize = LETTER_SIZE * scale;
  const line = bannerLine(props);
  const stripes = Array.from({ length: Math.ceil(height / (STRIPE * 2)) }, (_, i) => i);
  const letter = { fontSize, lineHeight: height };

  return (
    <View style={styles.wrap}>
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
              <Text style={[styles.letter, letter, { color: palette.background }]}>
                {character}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <Text
        accessibilityLabel={line.replaceAll(' • ', ', ')}
        style={[styles.line, { color: palette.squareText }]}>
        {line}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', gap: 6 },
  banner: { overflow: 'hidden' },
  stripe: { position: 'absolute', left: 0, right: 0, height: STRIPE },
  // Same padding and gap as the card, so each letter sits over a column.
  letters: { flex: 1, flexDirection: 'row', paddingHorizontal: 4, gap: 3 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.display, textAlign: 'center' },
  layer: { position: 'absolute', width: '100%' },
  line: {
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
});
