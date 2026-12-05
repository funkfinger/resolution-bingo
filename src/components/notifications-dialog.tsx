import type { SupabaseClient } from '@supabase/supabase-js';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { NOTIFICATIONS_CARD_COPY } from '@/components/notifications-card';
import { useWideMargin } from '@/layout';
import type { Push } from '@/notifications/push';
import { useNotifications } from '@/notifications/use-notifications';
import { fonts, usePalette } from '@/theme';

type Props = {
  client: SupabaseClient;
  /** The good news that opens it ("You and Pat are friends now!"); null keeps it shut. */
  news: string | null;
  /** Tests pass a fake phone. */
  push?: Push;
};

/**
 * The question about notifications, asked as part of adding a friend: it
 * comes up over Friends with the news that the code went through. Only for
 * someone who has never answered; either answer shuts it for good, and the
 * switch on Account is where to change it. Apple's own question comes only
 * after a yes.
 */
export function NotificationsDialog({ client, news, push }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const notifications = useNotifications(client, push);
  if (news === null || notifications.state !== 'unasked') return null;

  return (
    <Modal transparent animationType="fade" onRequestClose={notifications.notNow}>
      <View
        style={[
          styles.backdrop,
          { backgroundColor: palette.overlay, paddingHorizontal: 24 + wide },
        ]}
      >
        <View
          accessibilityViewIsModal
          accessibilityLabel={NOTIFICATIONS_CARD_COPY.title}
          style={[
            styles.card,
            { backgroundColor: palette.background, borderColor: palette.squareBorder },
          ]}
        >
          <Text style={[styles.news, { color: palette.text }]}>{news}</Text>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            {NOTIFICATIONS_CARD_COPY.title}
          </Text>
          <Text style={[styles.about, { color: palette.text }]}>
            {NOTIFICATIONS_CARD_COPY.about}
          </Text>
          <View style={styles.buttons}>
            <ActionButton
              label={NOTIFICATIONS_CARD_COPY.no}
              kind="outlined"
              onPress={notifications.notNow}
              style={styles.button}
            />
            <ActionButton
              label={NOTIFICATIONS_CARD_COPY.yes}
              kind="filled"
              onPress={notifications.turnOn}
              style={styles.button}
            />
          </View>
          {notifications.failed && (
            <Text accessibilityLiveRegion="polite" style={[styles.about, { color: palette.text }]}>
              {NOTIFICATIONS_CARD_COPY.failed}
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
  card: { borderWidth: 4, padding: 20, gap: 12 },
  news: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  title: { fontFamily: fonts.bold, fontSize: 28 },
  about: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  button: { flex: 1 },
});
