import type { SupabaseClient } from '@supabase/supabase-js';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';

import { SectionBox } from '@/components/section-box';
import { Segments } from '@/components/segments';
import type { Push } from '@/notifications/push';
import { useNotifications } from '@/notifications/use-notifications';
import { fonts, usePalette } from '@/theme';

export const NOTIFICATIONS_SETTING_COPY = {
  about: 'When a friend cheers you on, gets a bingo or joins you. Never a reminder.',
  blocked: 'Notifications are turned off for this app in the phone’s Settings.',
  settings: 'Open Settings',
  failed: "That didn't go through. Give it another go in a moment.",
} as const;

const CHOICES = [
  { value: 'off', label: 'Off', accessibilityLabel: 'Notifications off' },
  { value: 'on', label: 'On', accessibilityLabel: 'Notifications on' },
] as const;

type Props = {
  client: SupabaseClient;
  /** Tests pass a fake phone. */
  push?: Push;
};

/** The switch on Account that turns notifications about friends on and off. */
export function NotificationsSetting({ client, push }: Props) {
  const palette = usePalette();
  const notifications = useNotifications(client, push);
  if (notifications.state === 'loading' || notifications.state === 'unavailable') return null;

  return (
    <SectionBox testID="section-notifications">
      <Text style={[styles.label, { color: palette.squareText }]}>Notifications</Text>
      {notifications.state === 'blocked' ? (
        <>
          <Text style={[styles.about, { color: palette.text }]}>
            {NOTIFICATIONS_SETTING_COPY.blocked}
          </Text>
          <Pressable
            accessibilityRole="link"
            hitSlop={12}
            onPress={() => {
              Linking.openSettings().catch(() => {});
            }}
          >
            <Text style={[styles.link, { color: palette.accent }]}>
              {NOTIFICATIONS_SETTING_COPY.settings}
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Segments
            kind="radios"
            fill
            accessibilityLabel="Notifications"
            options={CHOICES}
            value={notifications.state === 'on' ? 'on' : 'off'}
            onChange={(value) =>
              value === 'on' ? notifications.turnOn() : notifications.turnOff()
            }
          />
          <Text style={[styles.about, { color: palette.text }]}>
            {notifications.failed
              ? NOTIFICATIONS_SETTING_COPY.failed
              : NOTIFICATIONS_SETTING_COPY.about}
          </Text>
        </>
      )}
    </SectionBox>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  about: { fontFamily: fonts.body, fontSize: 17, lineHeight: 21 },
  link: { fontFamily: fonts.bold, fontSize: 17 },
});
