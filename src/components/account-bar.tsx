import type { SupabaseClient } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';

import { signInWithApple } from '@/account/apple-sign-in';
import { usePalette } from '@/theme';

type Props = {
  /** null when no backend is configured; the bar then shows nothing. */
  client: SupabaseClient | null;
  userId: string | null;
};

/** Sign-in invitation when signed out, sign-out link when signed in. Signing in is optional. */
export function AccountBar({ client, userId }: Props) {
  const palette = usePalette();
  const dark = useColorScheme() === 'dark';
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AppleAuthentication.isAvailableAsync().then(
      (available) => {
        if (!cancelled) setAppleAvailable(available);
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (client === null) return null;

  if (userId !== null) {
    return (
      <View style={styles.bar}>
        <Text style={[styles.note, { color: palette.textMuted }]}>
          Your board is saved to your account.
        </Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => void client.auth.signOut()}>
          <Text style={[styles.link, { color: palette.accent }]}>Sign out</Text>
        </Pressable>
      </View>
    );
  }

  if (!appleAvailable) return null;

  return (
    <View style={styles.bar}>
      <Text style={[styles.note, { color: palette.textMuted }]}>
        {failed
          ? "That didn't work. Want to try again?"
          : 'Sign in to keep your board safe on all your devices.'}
      </Text>
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={
          dark
            ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
            : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
        }
        cornerRadius={10}
        style={styles.apple}
        onPress={() => {
          setFailed(false);
          signInWithApple(client).catch(() => setFailed(true));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: 'stretch', alignItems: 'center', gap: 8 },
  note: { fontSize: 13, textAlign: 'center' },
  link: { fontSize: 15, fontWeight: '600' },
  apple: { width: 220, height: 44 },
});
