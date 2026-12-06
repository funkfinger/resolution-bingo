import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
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
import { FriendBoard } from '@/components/friend-board';
import { FriendsTable, UNNAMED_FRIEND } from '@/components/friends-table';
import { NotificationsButton } from '@/components/notifications-button';
import { NotificationsCard } from '@/components/notifications-card';
import { NotificationsDialog } from '@/components/notifications-dialog';
import {
  acceptInvite,
  formatInviteCode,
  loadMyFriends,
  normalizeInviteCode,
  type Friend,
  type MyFriends,
} from '@/friends/friends-remote';
import { APP_NAME } from '@/app-name';
import { useWideMargin } from '@/layout';
import { announce } from '@/notifications/notifications';
import { clearDestination, useDestination } from '@/notifications/opened';
import { inviteLink } from '@/friends/invite-link';
import { clearInvite, useInvite } from '@/friends/invited';
import { InviteDialog } from '@/components/invite-dialog';
import { usePalette } from '@/theme';

export { UNNAMED_FRIEND };

const COULD_NOT_REACH = "We couldn't reach the server just now. Give it another go in a moment.";

/**
 * The message a friend gets. The code goes in one piece, with no space, so a double tap picks
 * up all of it for copying. (On screen it stays in two groups, easier to read out.)
 */
export function shareMessage(code: string): string {
  return `Be my friend on ${APP_NAME}! Tap ${inviteLink(code)} or type in my invite code: ${code}`;
}

/** Said to someone not connected yet who came by an invite link. */
export const INVITE_WAITING =
  'Your friend’s invite is safe here. Once you’re connected, come back and it’ll be waiting.';

/** What to say after a friend's code went through. */
export function friendsMessage(friend: Friend | undefined, alreadyFriends: boolean): string {
  const name = friend?.name || 'your friend';
  return alreadyFriends
    ? `You and ${name} are already friends. Nothing more to do!`
    : `You and ${name} are friends now! 🎉`;
}

/** What to say once a friend has been removed. */
export function removedMessage(friend: Friend): string {
  return `${friend.name || 'They'} won’t see your card any more. Your invite code is new.`;
}

type Props = {
  /** null when no backend is configured. Tests pass a fake. */
  client?: SupabaseClient | null;
};

type Loaded = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; mine: MyFriends };

/** My invite code, a box for a friend's code, and my friends. Signed-in people only. */
export function FriendsScreen({ client = supabase }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const userId = useAccount(client);
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [typed, setTyped] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // The news of a friend added just now. To someone never asked about notifications it is said
  // in a dialog with that question, part of adding the friend; to anyone else, in the list.
  const [added, setAdded] = useState<string | null>(null);
  // The friend whose card is open, in place of this screen.
  const [viewing, setViewing] = useState<Friend | null>(null);
  // A tapped notification about a friend opens their card.
  const destination = useDestination();
  // A code an invite link carried, waiting to be shown, and the one already taken from it.
  const invite = useInvite();
  const [taken, setTaken] = useState<string | null>(null);
  // The code in the invite dialog (null keeps it shut), and what came of adding it.
  const [invited, setInvited] = useState<string | null>(null);
  const [inviteSaid, setInviteSaid] = useState<string | null>(null);
  useEffect(() => {
    if (taken !== null && invite === taken) clearInvite();
  }, [taken, invite]);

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

  const frame = (body: React.ReactNode) => (
    <SafeAreaView
      edges={['top']}
      style={[styles.screen, { backgroundColor: palette.background, paddingHorizontal: 16 + wide }]}
    >
      <View style={styles.header}>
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
        Friends are for connected boards. Tap Connect! below to get started.
        {invite !== null && ` ${INVITE_WAITING}`}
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

  // An invite link's code opens its own dialog, once. Adding the friend is still theirs to tap.
  if (invite !== null && invite !== taken) {
    setTaken(invite);
    setInvited(invite);
    setInviteSaid(null);
    setNotice(null);
    setAdded(null);
    setViewing(null);
  } else if (invite === null && taken !== null) {
    // Forgotten, so the same link tapped again opens the dialog again.
    setTaken(null);
  }

  const named =
    destination?.screen === 'friends'
      ? loaded.mine.friends.find((friend) => friend.id === destination.friend)
      : undefined;
  const open = viewing ?? named ?? null;
  const close = () => {
    setViewing(null);
    if (destination?.screen === 'friends') clearDestination();
  };

  if (open !== null) {
    return (
      <FriendBoard
        client={client}
        userId={userId}
        friend={open}
        onBack={close}
        onRemoved={(newCode) => {
          const gone = open;
          close();
          setLoaded({
            status: 'ready',
            mine: {
              code: newCode,
              friends: loaded.mine.friends.filter((friend) => friend.id !== gone.id),
            },
          });
          setNotice(removedMessage(gone));
        }}
      />
    );
  }

  const { code, friends } = loaded.mine;
  const canSend = normalizeInviteCode(typed) !== '' && !sending;

  // `linked` is a code from an invite link: what comes of it is said in its dialog, not the list.
  const send = async (linked?: string) => {
    const say = linked === undefined ? setNotice : setInviteSaid;
    setSending(true);
    say(null);
    try {
      const result = await acceptInvite(client, linked ?? typed);
      if (result.kind === 'unknown-code') {
        say("That code doesn't match anyone yet. Worth checking it with your friend?");
      } else if (result.kind === 'own-code') {
        say(
          linked === undefined
            ? "That's your own code! Send it to a friend, and type theirs in here."
            : "That's your own code! It's a friend who needs to tap this link.",
        );
      } else if (result.kind === 'too-many') {
        say("That's a lot of codes! Take a breather and try again in an hour.");
      } else {
        const alreadyFriends = friends.some((friend) => friend.id === result.friendId);
        // They hear they have a new friend. The server says it once per pair.
        if (!alreadyFriends) void announce(client, { kind: 'friend', other: result.friendId });
        // The friendship is made; a failed refresh only means the list is behind.
        const mine = await loadMyFriends(client, userId).catch(() => loaded.mine);
        setLoaded({ status: 'ready', mine });
        if (linked === undefined) setTyped('');
        const news = friendsMessage(
          mine.friends.find((friend) => friend.id === result.friendId),
          alreadyFriends,
        );
        if (alreadyFriends) {
          say(news);
        } else {
          // The invite dialog shuts first: the celebration may be a dialog of its own.
          setInvited(null);
          Keyboard.dismiss();
          setAdded(news);
        }
      }
    } catch {
      say(COULD_NOT_REACH);
    } finally {
      setSending(false);
    }
  };

  return frame(
    <ScrollView
      testID="friends-scroll"
      style={styles.scroll}
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      // The box for a friend's code is at the bottom, where the keyboard comes up: iOS makes
      // room for the keyboard and scrolls the box into view above it.
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      <View style={styles.section}>
        <View style={styles.subheadingRow}>
          <Text accessibilityRole="header" style={[styles.subheading, { color: palette.text }]}>
            Your friends
          </Text>
          {/* For someone who said "Not now" to notifications: a quiet way back. */}
          {friends.length > 0 && <NotificationsButton client={client} />}
        </View>
        {friends.length === 0 ? (
          <Text style={[styles.note, { color: palette.textMuted }]}>
            Nobody here yet. Swap codes with someone you&apos;d like cheering you on.
          </Text>
        ) : (
          <FriendsTable client={client} friends={friends} onOpen={setViewing} />
        )}
      </View>
      {friends.length > 0 && added === null && <NotificationsCard client={client} />}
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
          // One line whatever the device's text size: a code broken in two reads as two codes.
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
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
            setAdded(null);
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
        <NotificationsDialog key={added} client={client} news={added} />
        {invited !== null && (
          <InviteDialog
            code={invited}
            busy={sending}
            said={inviteSaid}
            onAdd={() => void send(invited)}
            onClose={() => {
              setInvited(null);
              setInviteSaid(null);
            }}
          />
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
  subheadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
    gap: 12,
  },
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
});
