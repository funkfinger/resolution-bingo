import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Keyboard,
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
import { ActionButton } from '@/components/action-button';
import { FriendBoard } from '@/components/friend-board';
import { FriendsTable, UNNAMED_FRIEND } from '@/components/friends-table';
import { NotificationsButton } from '@/components/notifications-button';
import { NotificationsCard } from '@/components/notifications-card';
import { NotificationsDialog } from '@/components/notifications-dialog';
import { SectionBox } from '@/components/section-box';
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
import { fonts, usePalette } from '@/theme';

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

/** What the box for a friend's code says while it is empty. */
export const CODE_PLACEHOLDER = 'Type their code';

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
  // The last tap acted on, and how many there have been: each one reads the list again.
  const [sought, setSought] = useState(destination);
  const [taps, setTaps] = useState(0);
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
        // A list already on the screen stays: a failed refresh only means it is behind.
        if (!cancelled) setLoaded((was) => (was.status === 'ready' ? was : { status: 'failed' }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, userId, attempt]);

  // Back at the front, a friend may have joined since: read the list again.
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') setAttempt((current) => current + 1);
    });
    return () => appState.remove();
  }, []);

  // A tapped notification is news this screen may not have: a friend made a minute ago is not
  // in a list read before that. Read it again, and let the tap choose the card over one open.
  if (destination !== sought) {
    setSought(destination);
    if (destination?.screen === 'friends') {
      setAttempt(attempt + 1);
      setTaps(taps + 1);
      setViewing(null);
    }
  }

  const frame = (body: React.ReactNode) => (
    <SafeAreaView
      edges={['top']}
      testID="friends-page"
      style={[
        styles.screen,
        // Darker than the paper, as on Account, so each section reads as a box of paper on it.
        { backgroundColor: palette.backgroundDeep, paddingHorizontal: 21 + wide },
      ]}
    >
      <Text accessibilityRole="header" style={[styles.title, { color: palette.accent }]}>
        Friends
      </Text>
      {body}
    </SafeAreaView>
  );

  if (client === null || userId === null) {
    return frame(
      <SectionBox>
        <Text style={[styles.body, { color: palette.text }]}>
          Friends are for connected boards. Tap Connect! below to get started.
          {invite !== null && ` ${INVITE_WAITING}`}
        </Text>
      </SectionBox>,
    );
  }

  if (userId === undefined || loaded.status === 'loading') {
    return frame(<ActivityIndicator accessibilityLabel="Loading your friends" />);
  }

  if (loaded.status === 'failed') {
    return frame(
      <SectionBox>
        <Text style={[styles.body, { color: palette.text }]}>{COULD_NOT_REACH}</Text>
        <ActionButton
          label="Try again"
          kind="outlined"
          onPress={() => {
            setLoaded({ status: 'loading' });
            setAttempt(attempt + 1);
          }}
        />
      </SectionBox>,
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
        // A new card for each tap, so one already open is read again.
        key={`${open.id}:${taps}`}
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

  const yourFriends = (
    <Text
      accessibilityRole="header"
      style={[styles.label, styles.shrink, { color: palette.squareText }]}
    >
      Your friends
    </Text>
  );

  return frame(
    <ScrollView
      testID="friends-scroll"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      // The box for a friend's code is at the bottom, where the keyboard comes up: iOS makes
      // room for the keyboard and scrolls the box into view above it.
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      {friends.length === 0 ? (
        <SectionBox testID="section-friends">
          {yourFriends}
          <Text style={[styles.body, { color: palette.text }]}>
            Nobody here yet. Swap codes with someone you&apos;d like cheering you on.
          </Text>
        </SectionBox>
      ) : (
        // The table has the card's rule round it already, so it stands on the page by itself:
        // a box round it would be a frame in a frame.
        <View testID="section-friends" style={styles.onThePage}>
          <View style={styles.labelRow}>
            {yourFriends}
            {/* For someone who said "Not now" to notifications: a quiet way back. */}
            <NotificationsButton client={client} />
          </View>
          <FriendsTable client={client} friends={friends} onOpen={setViewing} />
        </View>
      )}
      {friends.length > 0 && added === null && <NotificationsCard client={client} />}
      <SectionBox testID="section-code">
        <Text style={[styles.label, { color: palette.squareText }]}>Your invite code</Text>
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
        <Text style={[styles.body, { color: palette.text }]}>
          Give this to a friend. When they type it in, you can see each other&apos;s boards.
        </Text>
        <ActionButton
          label="Share my code"
          kind="filled"
          onPress={() => {
            // Closing the share sheet without sending is fine.
            Share.share({ message: shareMessage(code) }).catch(() => {});
          }}
        />
      </SectionBox>

      <SectionBox testID="section-add">
        <Text style={[styles.label, { color: palette.squareText }]}>Got a friend&apos;s code?</Text>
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
          // Words, not an example: a made-up code in the box reads as one already typed.
          placeholder={CODE_PLACEHOLDER}
          placeholderTextColor={palette.textMuted}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
          returnKeyType="done"
          // The goal editor's write-in line: no box, a rule under the letters.
          style={[styles.input, { color: palette.text, borderBottomColor: palette.squareBorder }]}
        />
        <ActionButton
          label={sending ? 'Adding…' : 'Add friend'}
          // "Share my code" is the one filled button always on the page. Outlined, this one
          // fades to a pale rule on paper while there is no code to send.
          kind="outlined"
          disabled={!canSend}
          onPress={() => void send()}
        />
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
      </SectionBox>
    </ScrollView>,
  );
}

const styles = StyleSheet.create({
  // As Account: the same margins, title and boxes.
  screen: { flex: 1, paddingTop: 12, gap: 16 },
  title: { fontFamily: fonts.display, fontSize: 34 },
  scroll: { alignSelf: 'stretch' },
  content: { gap: 12, paddingBottom: 24 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  shrink: { flexShrink: 1 },
  onThePage: { gap: 8 },
  body: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
  // As the code in the invite dialog.
  code: { fontFamily: fonts.display, fontSize: 34, letterSpacing: 2 },
  notice: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 22 },
  input: {
    height: 48,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
    fontFamily: fonts.semiBold,
    fontSize: 22,
    letterSpacing: 2,
  },
});
