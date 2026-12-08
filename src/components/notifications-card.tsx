import type { SupabaseClient } from '@supabase/supabase-js';
import { StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { SectionBox } from '@/components/section-box';
import type { Push } from '@/notifications/push';
import { useNotifications } from '@/notifications/use-notifications';
import { fonts, usePalette } from '@/theme';

export const NOTIFICATIONS_CARD_COPY = {
  title: 'Hear the cheers?',
  about:
    'We can tell you when a friend cheers you on, gets a bingo or joins you. Never a reminder, never a nudge.',
  yes: 'Yes, tell me',
  no: 'Not now',
  failed: "That didn't go through. Give it another go in a moment.",
} as const;

type Props = {
  client: SupabaseClient;
  /** Tests pass a fake phone. */
  push?: Push;
};

/**
 * Asks, once, whether this phone should hear about friends. Shown on Friends
 * to someone who has a friend and has never been asked; Apple's own question
 * comes only after a yes. After either answer it is gone for good: the
 * switch on Account is where to change it.
 */
export function NotificationsCard({ client, push }: Props) {
  const palette = usePalette();
  const notifications = useNotifications(client, push);
  if (notifications.state !== 'unasked') return null;

  return (
    <SectionBox testID="section-notifications">
      <Text accessibilityRole="header" style={[styles.title, { color: palette.squareText }]}>
        {NOTIFICATIONS_CARD_COPY.title}
      </Text>
      <Text style={[styles.about, { color: palette.text }]}>{NOTIFICATIONS_CARD_COPY.about}</Text>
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
    </SectionBox>
  );
}

const styles = StyleSheet.create({
  // The small caps label of the other sections on Friends.
  title: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  about: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  button: { flex: 1 },
});
