import type { SupabaseClient } from '@supabase/supabase-js';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { confirmWithApple } from '@/account/apple-sign-in';
import { deleteAccount } from '@/account/delete-account';
import { ActionButton } from '@/components/action-button';
import { fonts, usePalette } from '@/theme';

/** What is said on the screen, and again when asking "are you sure?". */
export const DELETE_ACCOUNT_COPY = {
  about:
    'Finished with your account? Deleting it removes your board, your name, your invite code, your friends list and every cheer you’ve given or been given, from our server and from this phone. It can’t be undone.',
  apple:
    'You’ll be asked to confirm with Apple first, which also takes this app off your Apple Account’s Sign in with Apple list. If it’s still listed afterwards, open the Settings app, tap your name, then Sign in with Apple.',
  ask: 'Your board, your friends and your cheers will be deleted for good, everywhere. This can’t be undone.',
  working: 'Deleting your account…',
  failed: 'That didn’t work. Want to try again?',
} as const;

type Props = {
  client: SupabaseClient;
  /** Called once the account is gone and the app has been reset. */
  onDone: () => void;
  /** How long to let the "are you sure?" question close before Apple's sheet. */
  alertCloseMs?: number;
};

/**
 * iOS is still closing the question when its button's handler runs, and a
 * sheet shown at that moment can be dropped. Long enough for it to be gone.
 */
export const ALERT_CLOSE_MS = 600;

/**
 * "Delete my account": removes the account and everything in it from the
 * server, then clears this phone. It asks first, says plainly what goes, and
 * has the person confirm with Apple so Apple forgets the app too.
 */
export function DeleteAccount({ client, onDone, alertCloseMs = ALERT_CLOSE_MS }: Props) {
  const palette = usePalette();
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');

  const remove = async () => {
    setState('working');
    if (alertCloseMs > 0) await new Promise((resolve) => setTimeout(resolve, alertCloseMs));
    // Apple's sheet comes first: it is the person confirming it is them, and
    // its code is what lets the server tell Apple to forget the app.
    const confirmed = await confirmWithApple();
    if ('cancelled' in confirmed) {
      setState('idle');
      return;
    }
    const why = 'why' in confirmed ? confirmed.why : undefined;
    deleteAccount(client, confirmed.code, why).then(onDone, () => setState('failed'));
  };

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.label, { color: palette.squareText }]}>
        Delete my account
      </Text>
      <Text style={[styles.body, { color: palette.text }]}>{DELETE_ACCOUNT_COPY.about}</Text>
      <Text style={[styles.body, { color: palette.text }]}>{DELETE_ACCOUNT_COPY.apple}</Text>
      {state !== 'idle' && (
        <Text accessibilityLiveRegion="polite" style={[styles.body, { color: palette.text }]}>
          {state === 'working' ? DELETE_ACCOUNT_COPY.working : DELETE_ACCOUNT_COPY.failed}
        </Text>
      )}
      <ActionButton
        label="Delete my account"
        kind="outlined"
        onPress={() => {
          // One at a time: a second tap while the first is on its way does nothing.
          if (state === 'working') return;
          Alert.alert('Delete your account?', DELETE_ACCOUNT_COPY.ask, [
            { text: 'Keep my account', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => void remove() },
          ]);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
});
