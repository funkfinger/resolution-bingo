import type { SupabaseClient } from '@supabase/supabase-js';
import { StyleSheet } from 'react-native';

import { ActionButton } from '@/components/action-button';

import type { Push } from '@/notifications/push';
import { useNotifications } from '@/notifications/use-notifications';

export const NOTIFICATIONS_BUTTON_COPY = {
  label: 'Hear the cheers',
  failed: 'Try that again?',
} as const;

type Props = {
  client: SupabaseClient;
  /** Tests pass a fake phone. */
  push?: Push;
};

/**
 * For someone who said "Not now": a small button beside "Your friends",
 * the app's outlined button so it reads as something to press.
 * It never asks; it waits to be tapped, and then Apple's own question
 * comes. Gone once notifications are on.
 */
export function NotificationsButton({ client, push }: Props) {
  const notifications = useNotifications(client, push);
  if (notifications.state !== 'later') return null;

  return (
    <ActionButton
      kind="outlined"
      label={
        notifications.failed ? NOTIFICATIONS_BUTTON_COPY.failed : NOTIFICATIONS_BUTTON_COPY.label
      }
      onPress={notifications.turnOn}
      style={styles.small}
    />
  );
}

const styles = StyleSheet.create({
  // Shorter than the app's 48pt button: it shares a line with a heading.
  small: { height: 36, paddingHorizontal: 12 },
});
