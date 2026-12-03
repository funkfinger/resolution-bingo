import type { SupabaseClient } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { signInWithApple } from '@/account/apple-sign-in';
import { supabase } from '@/account/supabase';
import { useAccount } from '@/account/use-user-id';
import { ResetApp } from '@/components/reset-app';
import { useWideMargin } from '@/layout';
import { TERMS_URL } from '@/links';
import { fonts, usePalette } from '@/theme';

export const CONNECT_GAINS = [
  'Your board is kept safe and follows you to every device you sign in on.',
  'You can swap invite codes with friends and see each other’s boards.',
] as const;

export const CONNECT_STEPS = [
  'Tap Sign in with Apple below.',
  'Apple asks whether to share your name, so friends know who you are. That is all we ask for.',
  'Done! The board you have already made comes with you.',
] as const;

/**
 * What a person agrees to by signing in. Friends see each other's names and
 * cards, and Apple asks that people accept words like these first.
 */
export const CONNECT_AGREEMENT =
  'Friends see your name and your card, so keep it kind: nothing hurtful, hateful or explicit. Signing in means you agree to the';

type Props = {
  /** Defaults to the app's client; tests pass their own. */
  client?: SupabaseClient | null;
  /** Called once the person is signed in, to leave this screen. */
  onDone: () => void;
};

/**
 * Says what connecting a board to an account does and how it goes, then
 * offers Sign in with Apple. Connecting is optional and this is the only
 * place that asks, so the board itself never does.
 */
export function ConnectScreen({ client = supabase, onDone }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const dark = useColorScheme() === 'dark';
  const account = useAccount(client);
  const [appleAvailable, setAppleAvailable] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AppleAuthentication.isAvailableAsync().then(
      (available) => {
        if (!cancelled) setAppleAvailable(available);
      },
      () => {
        if (!cancelled) setAppleAvailable(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const signedIn = typeof account === 'string';
  useEffect(() => {
    if (signedIn) onDone();
  }, [signedIn, onDone]);

  const body = [styles.body, { color: palette.text }];

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingHorizontal: 21 + wide }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.accent }]}>
          Connect!
        </Text>
        <Text style={body}>
          Your board lives on this phone, and it works just fine that way. Connect it to an account
          and you get a little more:
        </Text>
        <View style={styles.list}>
          {CONNECT_GAINS.map((gain) => (
            <Text key={gain} style={body}>
              • {gain}
            </Text>
          ))}
        </View>

        <Text accessibilityRole="header" style={[styles.label, { color: palette.squareText }]}>
          How it works
        </Text>
        <View style={styles.list}>
          {CONNECT_STEPS.map((step, index) => (
            <Text key={step} style={body}>
              {index + 1}. {step}
            </Text>
          ))}
        </View>

        {client !== null && appleAvailable === true && (
          <View style={styles.action}>
            {failed && (
              <Text accessibilityLiveRegion="polite" style={body}>
                That didn’t work. Want to try again?
              </Text>
            )}
            <Text style={[styles.note, styles.agreement, { color: palette.textMuted }]}>
              {CONNECT_AGREEMENT}{' '}
              <Text
                accessibilityRole="link"
                onPress={() => {
                  // Nothing to say if it can't be opened: the words above stand without it.
                  Linking.openURL(TERMS_URL).catch(() => {});
                }}
                style={[styles.termsLink, { color: palette.accent }]}
              >
                terms
              </Text>
              .
            </Text>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={
                dark
                  ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                  : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
              }
              cornerRadius={0}
              style={styles.apple}
              onPress={() => {
                setFailed(false);
                signInWithApple(client).catch(() => setFailed(true));
              }}
            />
          </View>
        )}
        {(client === null || appleAvailable === false) && (
          <Text style={[styles.note, { color: palette.textMuted }]}>
            Connecting isn’t available on this device just now. Your board is safe on this phone.
          </Text>
        )}

        <Text style={[styles.note, { color: palette.textMuted }]}>
          Not for you? Nothing changes. Your board keeps working right here.
        </Text>

        {!signedIn && (
          <View style={styles.reset}>
            <ResetApp client={client} signedIn={false} onDone={onDone} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 12, paddingBottom: 24, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 34 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
  list: { gap: 8 },
  action: { gap: 12, alignItems: 'center', paddingTop: 8 },
  apple: { alignSelf: 'stretch', height: 48 },
  agreement: { alignSelf: 'stretch' },
  termsLink: { fontFamily: fonts.bold, textDecorationLine: 'underline' },
  reset: { paddingTop: 16 },
  note: { fontFamily: fonts.body, fontSize: 16, lineHeight: 20, textAlign: 'center' },
});
