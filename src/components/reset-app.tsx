import type { SupabaseClient } from '@supabase/supabase-js';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { resetApp } from '@/reset';
import { fonts, usePalette } from '@/theme';

/** What is said on the screen, and again when asking "are you sure?". */
export const RESET_COPY = {
  signedOut: {
    about: 'Want a clean start? Resetting deletes your board and settings from this phone.',
    ask: 'Your board and settings on this phone will be deleted. This can’t be undone.',
  },
  signedIn: {
    about:
      'Want a clean start on this phone? Resetting signs you out and clears the board and settings kept here. Your board stays safe in your account and comes back when you sign in again.',
    ask: 'You’ll be signed out and this phone cleared. Your board stays in your account.',
  },
} as const;

type Props = {
  client: SupabaseClient | null;
  signedIn: boolean;
  /** Called once the app has been reset. */
  onDone: () => void;
};

/**
 * "Reset app": puts the app back to how it was when first opened. It asks
 * first, and says plainly what goes and what stays.
 */
export function ResetApp({ client, signedIn, onDone }: Props) {
  const palette = usePalette();
  const [failed, setFailed] = useState(false);
  const copy = signedIn ? RESET_COPY.signedIn : RESET_COPY.signedOut;

  const reset = () => {
    setFailed(false);
    resetApp(client).then(onDone, () => setFailed(true));
  };

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.label, { color: palette.squareText }]}>
        Start over
      </Text>
      <Text style={[styles.body, { color: palette.text }]}>{copy.about}</Text>
      {failed && (
        <Text accessibilityLiveRegion="polite" style={[styles.body, { color: palette.text }]}>
          That didn’t work. Want to try again?
        </Text>
      )}
      <ActionButton
        label="Reset app"
        kind="outlined"
        onPress={() =>
          Alert.alert('Reset the app?', copy.ask, [
            { text: 'Keep everything', style: 'cancel' },
            { text: 'Reset', style: 'destructive', onPress: reset },
          ])
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
});
