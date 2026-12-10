import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { deviceClipboard, type Clipboard } from '@/clipboard/clipboard';
import { fonts, usePalette } from '@/theme';

export const COPY_COPY = {
  hint: 'Tap to copy',
  copied: 'Copied!',
  failed: 'Couldn’t copy that. Press and hold it instead.',
} as const;

/** How long "Copied!" stays before the hint comes back. */
export const COPIED_FOR_MS = 2000;

type Props = {
  /** What goes on the clipboard: not always what is shown (a code is shown with a space in it). */
  text: string;
  /** What it is, for VoiceOver: "Your invite code: A B 1 2…". */
  accessibilityLabel: string;
  /** The thing to tap, drawn by the caller. */
  children: ReactNode;
  /** Tests pass a fake. */
  clipboard?: Clipboard;
};

/**
 * Something you can tap to copy (an invite code, a share link), with a line
 * under it that says so and then says it's done.
 */
export function TapToCopy({
  text,
  accessibilityLabel,
  children,
  clipboard = deviceClipboard,
}: Props) {
  const palette = usePalette();
  const [said, setSaid] = useState<'hint' | 'copied' | 'failed'>('hint');

  useEffect(() => {
    if (said === 'hint') return;
    const timer = setTimeout(() => setSaid('hint'), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [said]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Copies it"
      onPress={() => {
        void clipboard.copy(text).then((copied) => setSaid(copied ? 'copied' : 'failed'));
      }}
      style={({ pressed }) => [styles.box, pressed && styles.pressed]}>
      {children}
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.note, { color: said === 'hint' ? palette.textMuted : palette.text }]}>
        {COPY_COPY[said]}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: 4 },
  pressed: { opacity: 0.6 },
  note: {
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
});
