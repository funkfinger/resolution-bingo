import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useAccount } from '@/account/use-user-id';
import { ActionButton } from '@/components/action-button';
import { DeleteAccount } from '@/components/delete-account';
import { NotificationsSetting } from '@/components/notifications-setting';
import { ScreenName } from '@/components/screen-name';
import { AppVersion } from '@/components/app-version';
import { GiveBack } from '@/components/give-back';
import { SectionBox } from '@/components/section-box';
import { Segments } from '@/components/segments';
import { useWideMargin } from '@/layout';
import { signOut } from '@/notifications/notifications';
import { fonts, usePalette } from '@/theme';
import { useAppearance } from '@/use-appearance';

const APPEARANCES = [
  { value: 'system', label: 'System', accessibilityLabel: 'Match the phone' },
  { value: 'light', label: 'Light', accessibilityLabel: 'Always light' },
  { value: 'dark', label: 'Dark', accessibilityLabel: 'Always dark' },
] as const;

type Props = {
  /** Defaults to the app's client; tests pass their own. */
  client?: SupabaseClient | null;
  /** Called when there is no signed-in person to show, to leave this screen. */
  onLeave: () => void;
};

/**
 * The signed-in person's account: that the board is saved, their screen name, how the app looks,
 * signing out, starting this phone over, and deleting the account.
 */
export function AccountScreen({ client = supabase, onLeave }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const account = useAccount(client);
  const { choice, setChoice } = useAppearance();

  const gone = client === null || account === null;
  useEffect(() => {
    if (gone) onLeave();
  }, [gone, onLeave]);

  return (
    <SafeAreaView
      edges={['top']}
      testID="account-page"
      style={[
        styles.screen,
        // Darker than the paper, as behind the card, so each section reads as
        // a box of paper lying on it.
        { backgroundColor: palette.backgroundDeep, paddingHorizontal: 21 + wide },
      ]}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.accent }]}>
        Account
      </Text>
      {client !== null && typeof account === 'string' && (
        <ScrollView contentContainerStyle={styles.content}>
          <SectionBox testID="section-saved">
            <Text style={[styles.label, { color: palette.squareText }]}>Signed in</Text>
            <Text style={[styles.body, { color: palette.text }]}>
              Your board is saved to your account.
            </Text>
            <ActionButton label="Sign out" kind="outlined" onPress={() => void signOut(client)} />
          </SectionBox>
          <ScreenName client={client} userId={account} />
          {choice !== null && (
            <SectionBox testID="section-appearance">
              <Text style={[styles.label, { color: palette.squareText }]}>Appearance</Text>
              <Segments
                kind="radios"
                fill
                accessibilityLabel="Appearance"
                options={APPEARANCES}
                value={choice}
                onChange={setChoice}
              />
            </SectionBox>
          )}
          <NotificationsSetting client={client} />
          <DeleteAccount client={client} onDone={onLeave} />
          <GiveBack />
          <AppVersion />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 12, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 34 },
  content: { gap: 12, paddingBottom: 24 },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
});
