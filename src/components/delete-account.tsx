import type { SupabaseClient } from '@supabase/supabase-js';
import { useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { deleteAccount } from '@/account/delete-account';
import { ActionButton } from '@/components/action-button';
import { SectionBox } from '@/components/section-box';
import { fonts, usePalette } from '@/theme';

/** What is said on the screen, and again when asking "are you sure?". */
export const DELETE_ACCOUNT_COPY = {
  // One line on the screen; what goes, and that it can't be undone, is said when asking.
  about: 'Deletes your account and everything in it, for good.',
  ask: 'Your board, your friends and your cheers will be deleted for good, everywhere. This can’t be undone.',
  working: 'Deleting your account…',
  failed: 'That didn’t work. Want to try again?',
} as const;

type Props = {
  client: SupabaseClient;
  /** Called once the account is gone and the app has been reset. */
  onDone: () => void;
};

/**
 * "Delete my account": removes the account and everything in it from the
 * server, then clears this phone. One line says so; the question it asks
 * first says plainly what goes.
 * Apple is told by the server; nothing more is asked of the person.
 */
export function DeleteAccount({ client, onDone }: Props) {
  const palette = usePalette();
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');

  const remove = () => {
    setState('working');
    deleteAccount(client).then(onDone, () => setState('failed'));
  };

  return (
    <SectionBox testID="section-delete">
      <Text accessibilityRole="header" style={[styles.label, { color: palette.squareText }]}>
        Delete my account
      </Text>
      <Text style={[styles.body, { color: palette.text }]}>{DELETE_ACCOUNT_COPY.about}</Text>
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
            { text: 'Delete', style: 'destructive', onPress: remove },
          ]);
        }}
      />
    </SectionBox>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
});
