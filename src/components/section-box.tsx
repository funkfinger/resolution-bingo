import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePalette } from '@/theme';

type Props = { children: ReactNode; testID?: string };

/**
 * One section of a settings screen, as a box of paper on the darker page
 * (the screen behind it is `backgroundDeep`, as behind the card). Square, with
 * the rule that is round every button: nothing in the app has soft corners.
 */
export function SectionBox({ children, testID }: Props) {
  const palette = usePalette();
  return (
    <View testID={testID} style={[
        styles.box,
        { backgroundColor: palette.background, borderColor: palette.squareBorder },
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 16, borderWidth: 3 },
});
