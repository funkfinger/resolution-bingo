import type { SupabaseClient } from '@supabase/supabase-js';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useWideMargin } from '@/layout';
import type { Push } from '@/notifications/push';
import { useNotifications } from '@/notifications/use-notifications';
import { fonts, usePalette } from '@/theme';

export const NOTIFICATIONS_ASK_COPY = {
  title: 'Hear the cheers?',
  about:
    'We can tell you when a friend cheers you on, gets a bingo or joins you. Never a reminder, never a nudge.',
  yes: 'Yes, tell me',
  no: 'Not now',
  failed: "That didn't go through. Give it another go in a moment.",
} as const;

type Props = {
  client: SupabaseClient;
  /** The good news that opens it ("You and Pat are friends now!"); null keeps it shut. */
  news: string | null;
  /** Tests pass a fake phone. */
  push?: Push;
};

/**
 * The news that a code went through, with the question about notifications
 * as part of it: for someone who has never answered, both come up as a
 * dialog over Friends, and the news is said there only. Either answer shuts
 * it for good; Apple's own question comes only after a yes. Someone who has
 * answered before just reads the news in the list.
 *
 * Give it a `key` per piece of news, so the next friend starts afresh.
 */
export function NotificationsDialog({ client, news, push }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const notifications = useNotifications(client, push);
  // The news was said in the dialog, so the list does not repeat it.
  const [said, setSaid] = useState(false);
  const later = () => {
    setSaid(true);
    notifications.notNow();
  };
  const yes = () => {
    setSaid(true);
    notifications.turnOn();
  };
  if (news === null || notifications.state === 'loading') return null;
  if (notifications.state !== 'unasked') {
    if (said) return null;
    return (
      <Text accessibilityLiveRegion="polite" style={[styles.inList, { color: palette.text }]}>
        {news}
      </Text>
    );
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={later}>
      <View
        style={[
          styles.backdrop,
          { backgroundColor: palette.overlay, paddingHorizontal: 24 + wide },
        ]}
      >
        <View
          accessibilityViewIsModal
          accessibilityLabel={NOTIFICATIONS_ASK_COPY.title}
          style={[
            styles.card,
            { backgroundColor: palette.background, borderColor: palette.squareBorder },
          ]}
        >
          <Text style={[styles.news, { color: palette.text }]}>{news}</Text>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            {NOTIFICATIONS_ASK_COPY.title}
          </Text>
          <Text style={[styles.about, { color: palette.text }]}>
            {NOTIFICATIONS_ASK_COPY.about}
          </Text>
          <View style={styles.buttons}>
            <ActionButton
              label={NOTIFICATIONS_ASK_COPY.no}
              kind="outlined"
              onPress={later}
              style={styles.button}
            />
            <ActionButton
              label={NOTIFICATIONS_ASK_COPY.yes}
              kind="filled"
              onPress={yes}
              style={styles.button}
            />
          </View>
          {notifications.failed && (
            <Text accessibilityLiveRegion="polite" style={[styles.about, { color: palette.text }]}>
              {NOTIFICATIONS_ASK_COPY.failed}
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  inList: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 22 },
  backdrop: { flex: 1, justifyContent: 'center' },
  card: { borderWidth: 4, padding: 20, gap: 12 },
  news: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  title: { fontFamily: fonts.bold, fontSize: 28 },
  about: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  button: { flex: 1 },
});
