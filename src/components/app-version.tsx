import { StyleSheet, Text, View } from 'react-native';

import { APP_NAME } from '@/app-name';
import { describeRelease, readRelease, type Release } from '@/release/release-info';
import { fonts, usePalette } from '@/theme';

import { FunkfingerLogo } from './funkfinger-logo';

type Props = { release?: Release };

/**
 * The Funkfinger logo and which copy of the app this is, small, at the foot of Account and
 * Connect!.
 * There for when someone asks "which version do you have?", not to be read
 * every day, so it is kept off the board.
 */
export function AppVersion({ release = readRelease() }: Props) {
  const palette = usePalette();
  const lines = describeRelease(APP_NAME, release);
  return (
    <View testID="app-version" style={styles.box}>
      <View style={styles.logo}>
        <FunkfingerLogo size={56} color={palette.textMuted} />
      </View>
      {lines.map((line) => (
        <Text key={line} selectable style={[styles.line, { color: palette.textMuted }]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 2, paddingTop: 12 },
  logo: { marginBottom: 8 },
  line: { fontFamily: fonts.body, fontSize: 13, lineHeight: 17 },
});
