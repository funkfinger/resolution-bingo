import type { SupabaseClient } from '@supabase/supabase-js';
import { Pressable, StyleSheet, Text } from 'react-native';

import type { Push } from '@/notifications/push';
import { useNotifications } from '@/notifications/use-notifications';
import { usePalette } from '@/theme';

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
 * For someone who said "Not now": a quiet way back, beside "Your friends".
 * It never asks; it waits to be tapped, and then Apple's own question
 * comes. Gone once notifications are on.
 */
export function NotificationsButton({ client, push }: Props) {
  const palette = usePalette();
  const notifications = useNotifications(client, push);
  if (notifications.state !== 'later') return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Turns on notifications about your friends"
      hitSlop={12}
      onPress={notifications.turnOn}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Text style={[styles.label, { color: palette.accent }]}>
        {notifications.failed ? NOTIFICATIONS_BUTTON_COPY.failed : NOTIFICATIONS_BUTTON_COPY.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
