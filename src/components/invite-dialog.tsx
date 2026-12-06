import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { formatInviteCode } from '@/friends/friends-remote';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

/** The dialog's words. */
export const INVITE_COPY = {
  title: 'A friend invited you!',
  about: 'Add them and you’ll see each other’s cards, and can cheer each other on.',
  codeLabel: 'Their invite code',
  add: 'Add friend',
  notNow: 'Not now',
  close: 'Close',
} as const;

type Props = {
  /** The code the invite link carried, as the server stores codes. */
  code: string;
  /** The code is on its way to the server. */
  busy: boolean;
  /** What came of it, when it wasn't a new friend: said here, with only "Close" left. */
  said: string | null;
  onAdd: () => void;
  onClose: () => void;
};

/**
 * What an invite link opens, over Friends: the friend's code and one button
 * to add them (`docs/features/links.md`). The link never adds anyone by
 * itself. A new friend closes it and is celebrated on the screen behind;
 * anything else (a code that matches nobody, a friend already) is said here.
 */
export function InviteDialog({ code, busy, said, onAdd, onClose }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.backdrop,
          { backgroundColor: palette.overlay, paddingHorizontal: 24 + wide },
        ]}>
        <View
          accessibilityViewIsModal
          accessibilityLabel={INVITE_COPY.title}
          style={[
            styles.card,
            { backgroundColor: palette.background, borderColor: palette.squareBorder },
          ]}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
            {INVITE_COPY.title}
          </Text>
          <View>
            <Text style={[styles.label, { color: palette.textMuted }]}>
              {INVITE_COPY.codeLabel}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
              accessibilityLabel={`${INVITE_COPY.codeLabel}: ${code.split('').join(' ')}`}
              style={[styles.code, { color: palette.text }]}>
              {formatInviteCode(code)}
            </Text>
          </View>
          {said !== null ? (
            <>
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.about, { color: palette.text }]}>
                {said}
              </Text>
              <ActionButton label={INVITE_COPY.close} kind="filled" onPress={onClose} />
            </>
          ) : busy ? (
            <View style={styles.waiting}>
              <ActivityIndicator accessibilityLabel="Adding your friend" />
            </View>
          ) : (
            <>
              <Text style={[styles.about, { color: palette.text }]}>{INVITE_COPY.about}</Text>
              <View style={styles.buttons}>
                <ActionButton
                  label={INVITE_COPY.notNow}
                  kind="outlined"
                  onPress={onClose}
                  style={styles.button}
                />
                <ActionButton
                  label={INVITE_COPY.add}
                  kind="filled"
                  onPress={onAdd}
                  style={styles.button}
                />
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
  card: { borderWidth: 4, padding: 20, gap: 14 },
  title: { fontFamily: fonts.bold, fontSize: 28 },
  label: { fontFamily: fonts.semiBold, fontSize: 15, textTransform: 'uppercase', letterSpacing: 1 },
  code: { fontFamily: fonts.display, fontSize: 34, letterSpacing: 2 },
  about: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  waiting: { height: 72, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  button: { flex: 1 },
});
