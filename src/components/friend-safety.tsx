import type { SupabaseClient } from '@supabase/supabase-js';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  removeFriend,
  reportFriend,
  type Friend,
  type ReportReason,
} from '@/friends/friends-remote';
import { fonts, usePalette } from '@/theme';

/** "Ada", or "this friend" for a friend with no name yet. */
const called = (friend: Friend) => (friend.name === '' ? 'this friend' : friend.name);

/** What is said when asking, and after. */
export const FRIEND_SAFETY_COPY = {
  removeAsk:
    'You won’t see each other’s cards any more, and the cheers between you go too. You’ll get a new invite code, so your old one can’t be used to come back.',
  reportAsk: 'What’s not okay? They won’t be told you reported them.',
  reported: 'Thanks for telling us. We’ll look at it within a day.',
  failed: 'That didn’t get through. Give it another go in a moment.',
} as const;

const REASONS: { reason: ReportReason; label: string }[] = [
  { reason: 'card', label: 'Something on their card' },
  { reason: 'photo', label: 'A photo' },
  { reason: 'name', label: 'Their name' },
  { reason: 'other', label: 'Something else' },
];

type Props = {
  client: SupabaseClient;
  friend: Friend;
  /** Called with my new invite code once the friendship is over. */
  onRemoved: (newCode: string) => void;
};

/**
 * The two things anyone needs when a friend's card is not okay: a way to make
 * it stop ("Remove friend") and a way to tell us ("Report"). Both ask first.
 * After a report, removing the friend is offered.
 */
export function FriendSafety({ client, friend, onRemoved }: Props) {
  const palette = usePalette();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const name = called(friend);

  const remove = () => {
    setBusy(true);
    setNote(null);
    removeFriend(client, friend.id).then(onRemoved, () => {
      setBusy(false);
      setNote(FRIEND_SAFETY_COPY.failed);
    });
  };

  const askRemove = () => {
    if (busy) return;
    Alert.alert(`Remove ${name}?`, FRIEND_SAFETY_COPY.removeAsk, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: remove },
    ]);
  };

  const report = (reason: ReportReason) => {
    setBusy(true);
    setNote(null);
    reportFriend(client, friend.id, reason).then(
      () => {
        setBusy(false);
        setNote(FRIEND_SAFETY_COPY.reported);
        Alert.alert('Thanks for telling us', `Want to remove ${name} as a friend too?`, [
          { text: 'Not now', style: 'cancel' },
          { text: 'Remove', style: 'destructive', onPress: remove },
        ]);
      },
      () => {
        setBusy(false);
        setNote(FRIEND_SAFETY_COPY.failed);
      },
    );
  };

  const askReport = () => {
    if (busy) return;
    Alert.alert(`Report ${name}?`, FRIEND_SAFETY_COPY.reportAsk, [
      ...REASONS.map(({ reason, label }) => ({ text: label, onPress: () => report(reason) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const link = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Text style={[styles.link, { color: palette.textMuted }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.block}>
      {note !== null && (
        <Text accessibilityLiveRegion="polite" style={[styles.note, { color: palette.text }]}>
          {note}
        </Text>
      )}
      <View style={styles.row}>
        {link('Remove friend', askRemove)}
        <Text style={[styles.link, { color: palette.textMuted }]}>·</Text>
        {link('Report', askReport)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  link: { fontFamily: fonts.bold, fontSize: 14 },
  note: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
