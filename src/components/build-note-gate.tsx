import { useContext, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { useWideMargin } from '@/layout';
import { BUILD_NOTE_COPY, type StoreAnswer } from '@/release/build-note';
import { useBuildNote } from '@/release/use-build-note';
import { fonts, usePalette } from '@/theme';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

type Props = {
  /** The app itself. */
  children: ReactNode;
  /** Tests pass the version running, a fake App Store and a clock. */
  running?: string | null;
  ask?: () => Promise<StoreAnswer | null>;
  now?: () => number;
};

/**
 * Tells someone there is a newer build in the App Store
 * (`docs/features/new-build-note.md`).
 *
 * One version behind: a small card low on the screen, over whatever is
 * showing, with a way to the store and a way to put it away for good.
 *
 * Two or more behind: a screen over the app each time it opens, because that
 * version is no longer kept up. "Show my card" leads on to the app, which is
 * underneath all along, until the next open.
 */
export function BuildNoteGate({ children, running, ask, now }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  // Read from the context so the gate also stands where nothing provides one.
  const insets = useContext(SafeAreaInsetsContext) ?? NO_INSETS;
  const { note, dismiss } = useBuildNote({ running, ask, now });
  // "Show my card": past the update screen until the app is opened again.
  const [past, setPast] = useState(false);
  const blocking = note.kind === 'update' && !past;
  // If the store will not open there is nothing useful to say about it.
  const toStore = (url: string) => void Linking.openURL(url).catch(() => {});

  return (
    <>
      <View
        testID="app-under-note"
        style={styles.app}
        pointerEvents={blocking ? 'none' : 'auto'}
        accessibilityElementsHidden={blocking}
        importantForAccessibility={blocking ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>

      {note.kind === 'gentle' && (
        <View
          pointerEvents="box-none"
          style={[styles.low, { paddingHorizontal: 16 + wide, paddingBottom: insets.bottom + 76 }]}>
          <View
            testID="build-note"
            accessibilityLiveRegion="polite"
            style={[
              styles.card,
              {
                backgroundColor: palette.background,
                borderColor: palette.squareBorder,
              },
            ]}>
            <Text style={[styles.body, { color: palette.text }]}>
              {BUILD_NOTE_COPY.gentle.body}
            </Text>
            <View style={styles.buttons}>
              <ActionButton
                label={BUILD_NOTE_COPY.gentle.later}
                kind="outlined"
                onPress={dismiss}
                style={styles.button}
              />
              <ActionButton
                label={BUILD_NOTE_COPY.gentle.go}
                kind="filled"
                onPress={() => toStore(note.url)}
                style={styles.button}
              />
            </View>
          </View>
        </View>
      )}

      {blocking && (
        <View
          testID="build-update"
          accessibilityViewIsModal
          style={[
            StyleSheet.absoluteFill,
            styles.screen,
            {
              backgroundColor: palette.background,
              paddingHorizontal: 24 + wide,
              paddingTop: insets.top + 24,
              paddingBottom: insets.bottom + 24,
            },
          ]}>
          <Text accessibilityRole="header" style={[styles.title, { color: palette.accent }]}>
            {BUILD_NOTE_COPY.update.title}
          </Text>
          <Text style={[styles.body, styles.centered, { color: palette.text }]}>
            {BUILD_NOTE_COPY.update.body}
          </Text>
          <ActionButton
            label={BUILD_NOTE_COPY.update.go}
            kind="filled"
            onPress={() => toStore(note.url)}
            style={styles.wideButton}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setPast(true)}
            hitSlop={12}
            style={styles.quiet}>
            <Text style={[styles.quietLabel, { color: palette.textMuted }]}>
              {BUILD_NOTE_COPY.update.past}
            </Text>
          </Pressable>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  low: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  card: { borderWidth: 4, padding: 16, gap: 12 },
  body: { fontFamily: fonts.body, fontSize: 18, lineHeight: 23 },
  centered: { textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: 12 },
  button: { flex: 1 },
  screen: { alignItems: 'center', justifyContent: 'center', gap: 20 },
  title: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
    textAlign: 'center',
  },
  wideButton: { alignSelf: 'stretch' },
  quiet: { paddingVertical: 8 },
  quietLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
    textDecorationLine: 'underline',
  },
});
