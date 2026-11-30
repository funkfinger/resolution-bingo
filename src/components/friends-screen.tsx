import type { SupabaseClient } from '@supabase/supabase-js';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useAccount } from '@/account/use-user-id';
import {
  acceptInvite,
  formatInviteCode,
  loadMyFriends,
  normalizeInviteCode,
  type Friend,
  type MyFriends,
} from '@/friends/friends-remote';
import { usePalette } from '@/theme';

/** Shown in place of a name for a friend whose profile has none yet. */
export const UNNAMED_FRIEND = 'A friend (no name yet)';

const COULD_NOT_REACH = "We couldn't reach the server just now. Give it another go in a moment.";

export function shareMessage(code: string): string {
  return `Be my friend on Resolution Bingo! My invite code is ${formatInviteCode(code)}`;
}

/** What to say after a friend's code went through. */
export function friendsMessage(friend: Friend | undefined, alreadyFriends: boolean): string {
  const name = friend?.name || 'your friend';
  return alreadyFriends
    ? `You and ${name} are already friends. Nothing more to do!`
    : `You and ${name} are friends now! 🎉`;
}

type Props = {
  /** null when no backend is configured. Tests pass a fake. */
  client?: SupabaseClient | null;
};

type Loaded = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; mine: MyFriends };

/** My invite code, a box for a friend's code, and my friends. Signed-in people only. */
export function FriendsScreen({ client = supabase }: Props) {
  const palette = usePalette();
  const userId = useAccount(client);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [typed, setTyped] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (client === null || !userId) return;
    let cancelled = false;
    loadMyFriends(client, userId).then(
      (mine) => {
        if (!cancelled) setLoaded({ status: 'ready', mine });
      },
      () => {
        if (!cancelled) setLoaded({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, userId, attempt]);

  const back = (
    <Link
      dismissTo
      href="/"
      accessibilityRole="link"
      style={[styles.link, { color: palette.accent }]}
    >
      ‹ My board
    </Link>
  );
  const frame = (body: React.ReactNode) => (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.header}>
        {back}
        <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>
          Friends
        </Text>
      </View>
      {body}
    </SafeAreaView>
  );

  if (client === null || userId === null) {
    return frame(
      <Text style={[styles.note, { color: palette.textMuted }]}>
        Friends are for signed-in boards. Sign in from your board and come back to swap invite
        codes.
      </Text>,
    );
  }

  if (userId === undefined || loaded.status === 'loading') {
    return frame(<ActivityIndicator accessibilityLabel="Loading your friends" />);
  }

  if (loaded.status === 'failed') {
    return frame(
      <>
        <Text style={[styles.note, { color: palette.textMuted }]}>{COULD_NOT_REACH}</Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => {
            setLoaded({ status: 'loading' });
            setAttempt(attempt + 1);
          }}
        >
          <Text style={[styles.link, { color: palette.accent }]}>Try again</Text>
        </Pressable>
      </>,
    );
  }

  const { code, friends } = loaded.mine;
  const canSend = normalizeInviteCode(typed) !== '' && !sending;

  const send = async () => {
    setSending(true);
    setNotice(null);
    try {
      const result = await acceptInvite(client, typed);
      if (result.kind === 'unknown-code') {
        setNotice("That code doesn't match anyone yet. Worth checking it with your friend?");
      } else if (result.kind === 'own-code') {
        setNotice("That's your own code! Send it to a friend, and type theirs in here.");
      } else {
        const alreadyFriends = friends.some((friend) => friend.id === result.friendId);
        // The friendship is made; a failed refresh only means the list is behind.
        const mine = await loadMyFriends(client, userId).catch(() => loaded.mine);
        setLoaded({ status: 'ready', mine });
        setTyped('');
        setNotice(
          friendsMessage(
            mine.friends.find((friend) => friend.id === result.friendId),
            alreadyFriends,
          ),
        );
      }
    } catch {
      setNotice(COULD_NOT_REACH);
    } finally {
      setSending(false);
    }
  };

  return frame(
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: palette.square,
            borderColor: palette.squareBorder,
          },
        ]}
      >
        <Text style={[styles.label, { color: palette.textMuted }]}>Your invite code</Text>
        <Text
          selectable
          accessibilityLabel={`Your invite code: ${code.split('').join(' ')}`}
          style={[styles.code, { color: palette.text }]}
        >
          {formatInviteCode(code)}
        </Text>
        <Text style={[styles.note, { color: palette.textMuted }]}>
          Give this to a friend. When they type it in, you can see each other&apos;s boards.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            // Closing the share sheet without sending is fine.
            Share.share({ message: shareMessage(code) }).catch(() => {});
          }}
          style={[styles.button, { backgroundColor: palette.accent }]}
        >
          <Text style={[styles.buttonText, { color: palette.accentText }]}>Share my code</Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: palette.textMuted }]}>Got a friend&apos;s code?</Text>
        <TextInput
          accessibilityLabel="Friend's invite code"
          value={typed}
          onChangeText={(text) => {
            setTyped(text);
            setNotice(null);
          }}
          onSubmitEditing={() => {
            if (canSend) void send();
          }}
          placeholder="AB12C D34EF"
          placeholderTextColor={palette.squareEmptyText}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
          returnKeyType="done"
          style={[
            styles.input,
            {
              color: palette.text,
              backgroundColor: palette.square,
              borderColor: palette.squareBorder,
            },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={() => void send()}
          style={[styles.button, { backgroundColor: palette.accent, opacity: canSend ? 1 : 0.5 }]}
        >
          <Text style={[styles.buttonText, { color: palette.accentText }]}>
            {sending ? 'Adding…' : 'Add friend'}
          </Text>
        </Pressable>
        {notice !== null && (
          <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: palette.text }]}>
            {notice}
          </Text>
        )}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={[styles.subheading, { color: palette.text }]}>
          Your friends
        </Text>
        {friends.length === 0 ? (
          <Text style={[styles.note, { color: palette.textMuted }]}>
            Nobody here yet. Swap codes with someone you&apos;d like cheering you on.
          </Text>
        ) : (
          friends.map((friend) => (
            <Text
              key={friend.id}
              style={[
                styles.friend,
                {
                  color: friend.name === '' ? palette.textMuted : palette.text,
                },
                { borderColor: palette.squareBorder },
              ]}
            >
              {friend.name || UNNAMED_FRIEND}
            </Text>
          ))
        )}
      </View>
    </ScrollView>,
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 16, alignItems: 'center' },
  header: { alignSelf: 'stretch', gap: 8 },
  heading: { fontSize: 28, fontWeight: '800' },
  subheading: { fontSize: 20, fontWeight: '700' },
  scroll: { alignSelf: 'stretch' },
  body: { gap: 24, paddingBottom: 24 },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    alignItems: 'center',
  },
  section: { gap: 12 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  code: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 3,
    fontVariant: ['tabular-nums'],
  },
  note: { fontSize: 15, textAlign: 'center' },
  notice: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  link: { fontSize: 15, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 2,
    textAlign: 'center',
  },
  button: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '700' },
  friend: {
    fontSize: 17,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
