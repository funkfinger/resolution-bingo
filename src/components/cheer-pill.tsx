import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, usePalette } from '@/theme';

/**
 * A count of cheers: a heart and a number in a pill. Provisional, as in the
 * design spec; for now it only appears in the introduction's picture.
 */
export function CheerPill({ count }: { count: number }) {
  const palette = usePalette();
  return (
    <View
      testID="cheer-pill"
      style={[styles.pill, { backgroundColor: palette.background, borderColor: palette.text }]}>
      <Svg width={13} height={13} viewBox="0 0 10 10">
        <Path
          d="M5 9S1 6.4 1 3.6C1 2.2 2 1.2 3.2 1.2c.8 0 1.4.4 1.8 1 .4-.6 1-1 1.8-1C8 1.2 9 2.2 9 3.6 9 6.4 5 9 5 9z"
          fill={palette.done}
        />
      </Svg>
      <Text allowFontScaling={false} style={[styles.count, { color: palette.text }]}>
        {count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 26,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 13,
    borderWidth: 2,
  },
  count: { fontFamily: fonts.bold, fontSize: 16 },
});
