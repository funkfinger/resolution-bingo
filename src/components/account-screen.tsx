import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useAccount } from '@/account/use-user-id';
import { fonts, usePalette } from '@/theme';

type Props = {
  /** Defaults to the app's client; tests pass their own. */
  client?: SupabaseClient | null;
  /** Called when there is no signed-in person to show, to leave this screen. */
  onLeave: () => void;
};

/** The signed-in person's account: for now, that the board is saved, and signing out. */
export function AccountScreen({ client = supabase, onLeave }: Props) {
  const palette = usePalette();
  const account = useAccount(client);

  const gone = client === null || account === null;
  useEffect(() => {
    if (gone) onLeave();
  }, [gone, onLeave]);

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: palette.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.accent }]}>
        Account
      </Text>
      {client !== null && typeof account === 'string' && (
        <View style={styles.content}>
          <Text style={[styles.body, { color: palette.text }]}>
            Your board is saved to your account.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void client.auth.signOut()}
            style={({ pressed }) => [
              styles.button,
              { borderColor: palette.squareBorder, backgroundColor: palette.square },
              pressed && { backgroundColor: palette.squarePressed },
            ]}>
            <Text style={[styles.buttonText, { color: palette.squareText }]}>Sign out</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 21, paddingTop: 12, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 34 },
  content: { gap: 20 },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
  button: { height: 48, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
  },
});
