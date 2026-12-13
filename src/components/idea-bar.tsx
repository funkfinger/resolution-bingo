import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { fonts, usePalette } from '@/theme';

type Props = {
  /** Fills in a sample goal. */
  onPress: () => void;
  /** An idea has been given already: the button asks for another. */
  another: boolean;
};

/**
 * "Give me an idea", on a bar that sits on top of the keyboard while a goal is typed: in the
 * goal editor, and in a goal's details when its words are being changed.
 */
export function IdeaBar({ onPress, another }: Props) {
  const palette = usePalette();
  return (
    <SafeAreaView
      edges={['bottom']}
      style={[
        styles.bar,
        { backgroundColor: palette.background, borderTopColor: palette.squareBorder },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Fills in a sample goal you can keep or change. Shaking the phone does it too."
        onPress={onPress}
        style={({ pressed }) => [
          styles.idea,
          {
            borderColor: palette.squareBorder,
            backgroundColor: pressed ? palette.squarePressed : palette.background,
          },
        ]}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path
            d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1.1 2.2h5c.1-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"
            fill="none"
            stroke={palette.squareText}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        <Text style={[styles.text, { color: palette.squareText }]}>
          {another ? 'Another one' : 'Give me an idea'}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: 3, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4 },
  idea: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: { fontFamily: fonts.bold, fontSize: 17 },
});
