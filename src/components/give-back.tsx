import { Linking, StyleSheet, Text } from 'react-native';

import { DONATE_URL } from '@/links';
import { fonts, usePalette } from '@/theme';

export const GIVE_BACK_LEAD = 'Having fun? Pass it on.';
export const GIVE_BACK_LINK = 'Give to Peer Solutions';

/**
 * A quiet line at the foot of Account and Connect! pointing to a charity's donation page.
 * It opens in Safari: the app never takes the money (`docs/features/donate.md`).
 */
export function GiveBack() {
  const palette = usePalette();
  return (
    <Text testID="give-back" style={[styles.line, { color: palette.textMuted }]}>
      {GIVE_BACK_LEAD}{' '}
      <Text
        accessibilityRole="link"
        accessibilityHint="Opens Peer Solutions' donation page in Safari"
        onPress={() => {
          // Nothing to say if it can't be opened: it is only an invitation.
          Linking.openURL(DONATE_URL).catch(() => {});
        }}
        style={[styles.link, { color: palette.accent }]}>
        {GIVE_BACK_LINK}
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  line: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingTop: 12,
  },
  link: { fontFamily: fonts.bold, textDecorationLine: 'underline' },
});
