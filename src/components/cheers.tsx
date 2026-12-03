import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CHEER_EMOJI, tally, type Cheer, type CheerEmoji } from '@/friends/cheers-remote';
import { fonts, usePalette } from '@/theme';

/** What a screen reader calls each cheer. */
export const CHEER_NAMES: Record<CheerEmoji, string> = {
  '🎉': 'Party popper',
  '👏': 'Clapping',
  '❤️': 'Heart',
  '🔥': 'Fire',
  '💪': 'Strong arm',
};

/** Shown for someone whose name the app doesn't have. */
export const UNNAMED_CHEERER = 'A friend';

type PickerProps = {
  /** Every cheer on this square, mine included. */
  cheers: readonly Cheer[];
  /** The one I left, if any. */
  mine: CheerEmoji | null;
  /** Whose square it is; empty when they have no name yet. */
  name: string;
  /** Called with the cheer to leave, or null to take mine back. */
  onPick: (emoji: CheerEmoji | null) => void;
};

/**
 * The five cheers, to leave one on a friend's goal. Tapping one sends it,
 * tapping another changes it, tapping mine again takes it back. Under each
 * is how many friends chose it.
 */
export function CheerPicker({ cheers, mine, name, onPick }: PickerProps) {
  const palette = usePalette();
  const counts = new Map(tally(cheers).map((entry) => [entry.emoji, entry.count]));
  return (
    <View style={styles.block}>
      <Text style={[styles.label, { color: palette.squareText }]}>Cheer</Text>
      <View style={styles.row}>
        {CHEER_EMOJI.map((emoji) => {
          const chosen = emoji === mine;
          const count = counts.get(emoji) ?? 0;
          return (
            <Pressable
              key={emoji}
              accessibilityRole="button"
              accessibilityLabel={CHEER_NAMES[emoji]}
              accessibilityState={{ selected: chosen }}
              accessibilityHint={chosen ? 'Takes your cheer back' : 'Sends this cheer'}
              onPress={() => onPick(chosen ? null : emoji)}
              style={({ pressed }) => [
                styles.choice,
                {
                  borderColor: chosen ? palette.accent : palette.squareBorder,
                  backgroundColor: chosen ? palette.bingo : palette.square,
                },
                chosen && styles.chosen,
                pressed && styles.pressed,
              ]}
            >
              <Text allowFontScaling={false} style={styles.emoji}>
                {emoji}
              </Text>
              <Text
                allowFontScaling={false}
                testID={`cheer-count-${emoji}`}
                style={[styles.count, { color: chosen ? palette.bingoText : palette.textMuted }]}
              >
                {count > 0 ? count : ' '}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.note, { color: palette.textMuted }]}>
        {mine === null
          ? `Tap one to cheer ${name || 'your friend'} on.`
          : `You sent ${mine}. Tap it again to take it back.`}
      </Text>
    </View>
  );
}

type ListProps = {
  /** The cheers on this square. */
  cheers: readonly Cheer[];
  /** Names by person id. */
  names: ReadonlyMap<string, string>;
};

/** Who cheered one of my squares, and with what. Named friends first, A to Z. */
export function CheerList({ cheers, names }: ListProps) {
  const palette = usePalette();
  const rows = cheers
    .map((cheer) => ({ ...cheer, name: names.get(cheer.from) ?? '' }))
    .sort((a, b) => {
      if ((a.name === '') !== (b.name === '')) return a.name === '' ? 1 : -1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  return (
    <View style={styles.block}>
      <Text style={[styles.label, { color: palette.squareText }]}>
        {rows.length === 1 ? '1 cheer' : `${rows.length} cheers`}
      </Text>
      {rows.map((row) => (
        <Text
          key={row.from}
          accessibilityLabel={`${row.name || UNNAMED_CHEERER}: ${CHEER_NAMES[row.emoji]}`}
          style={[styles.who, { color: palette.text }]}
        >
          {row.emoji} {row.name || UNNAMED_CHEERER}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  row: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    paddingVertical: 4,
  },
  chosen: { borderWidth: 3 },
  pressed: { opacity: 0.6 },
  emoji: { fontSize: 26, lineHeight: 32 },
  count: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 16 },
  note: { fontFamily: fonts.body, fontSize: 15 },
  who: { fontFamily: fonts.semiBold, fontSize: 20, lineHeight: 26 },
});
