import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BOARD_TITLE_MAX } from '@/board/board';
import { ActionButton } from '@/components/action-button';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

export const TITLE_COPY = {
  stamp: 'Sealed',
  choose: 'Your card',
  about:
    'Unseal it to change goals and move squares. Squares that were empty when you sealed it are empty again. Your daubs, photos and captions are kept, and come back when you seal it again.',
  rename: 'Rename',
  unseal: 'Unseal to edit',
  notNow: 'Not now',
} as const;

type Props = {
  /** The name the person gave the board; empty if they haven't. */
  title: string;
  /** What the board is called until then. */
  fallback: string;
  /** Called with what the person typed, trimmed; may be empty. */
  onChange: (title: string) => void;
  /** On a sealed card the pencil offers to unseal it (its stamp is `SealedStamp`, by the count). */
  sealed?: boolean;
  onUnseal?: () => void;
};

/**
 * The board's name under the banner. Tap the line to rename it in place. A
 * board that has no name yet starts with an empty field, the default showing
 * faintly behind it, so there is nothing to delete first.
 *
 * On a sealed card the tap first asks: rename, or unseal to edit
 * (`docs/features/seal-the-card.md`). Its SEALED stamp is `SealedStamp`, on
 * the count's line, so a long name keeps the whole width.
 */
export function BoardTitle({ title, fallback, onChange, sealed = false, onUnseal }: Props) {
  const shown = title === '' ? fallback : title;
  const palette = usePalette();
  const wide = useWideMargin();
  const [draft, setDraft] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  // Return on the keyboard also blurs the field, so this can be asked twice.
  const finish = () => {
    if (draft === null) return;
    setDraft(null);
    const next = draft.trim();
    if (next !== title) onChange(next);
  };

  if (draft !== null) {
    return (
      <View style={[styles.line, styles.editing, { borderBottomColor: palette.squareBorder }]}>
        <TextInput
          accessibilityLabel="Board title"
          autoFocus
          placeholder={fallback}
          placeholderTextColor={palette.squareEmptyText}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={finish}
          onBlur={finish}
          maxLength={BOARD_TITLE_MAX}
          returnKeyType="done"
          autoCapitalize="words"
          selectionColor={palette.accent}
          style={[styles.title, styles.input, { color: palette.text }]}
        />
      </View>
    );
  }

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sealed ? `${shown}, sealed` : shown}
        accessibilityHint={sealed ? 'Renames or unseals your board' : 'Renames your board'}
        onPress={() => (sealed ? setChoosing(true) : setDraft(title))}
        style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.title, styles.text, { color: palette.squareText }]}>
          {shown}
        </Text>
        <Svg width={18} height={18} viewBox="0 0 24 24" testID="title-pencil">
          <Path
            d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19 4 20zM14 6.500l3.500 3.500"
            fill="none"
            stroke={palette.squareText}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>
      {choosing && (
        <Modal transparent animationType="fade" onRequestClose={() => setChoosing(false)}>
          <View
            style={[
              styles.backdrop,
              { backgroundColor: palette.overlay, paddingHorizontal: 24 + wide },
            ]}>
            <View
              accessibilityViewIsModal
              style={[
                styles.card,
                { backgroundColor: palette.background, borderColor: palette.squareBorder },
              ]}>
              <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>
                {TITLE_COPY.choose}
              </Text>
              <Text style={[styles.about, { color: palette.text }]}>{TITLE_COPY.about}</Text>
              <ActionButton
                label={TITLE_COPY.unseal}
                kind="filled"
                onPress={() => {
                  setChoosing(false);
                  onUnseal?.();
                }}
              />
              <ActionButton
                label={TITLE_COPY.rename}
                kind="outlined"
                onPress={() => {
                  setChoosing(false);
                  setDraft(title);
                }}
              />
              <ActionButton
                label={TITLE_COPY.notNow}
                kind="outlined"
                onPress={() => setChoosing(false)}
              />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

/**
 * SEALED, as a small rubber stamp at the end of the count's line under the
 * name. VoiceOver hears "sealed" with the name instead, so the stamp is hidden from it.
 */
export function SealedStamp() {
  const palette = usePalette();
  return (
    <View
      testID="sealed-stamp"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.stamp, { borderColor: palette.accent }]}>
      <View style={[styles.stampInner, { borderColor: palette.accent }]}>
        <Text style={[styles.stampText, { color: palette.accent }]}>
          {TITLE_COPY.stamp.toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { alignSelf: 'stretch', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  editing: { borderBottomWidth: 3 },
  pressed: { opacity: 0.6 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 30 },
  text: { lineHeight: 32 },
  input: { paddingVertical: 0 },
  // A small rubber stamp, tilted as if pressed on by hand.
  stamp: { borderWidth: 2.5, borderRadius: 6, padding: 2, transform: [{ rotate: '-7deg' }] },
  stampInner: { borderWidth: 1.5, borderRadius: 4, paddingHorizontal: 6, paddingTop: 1 },
  stampText: { fontFamily: fonts.display, fontSize: 14, letterSpacing: 1.5, lineHeight: 18 },
  backdrop: { flex: 1, justifyContent: 'center' },
  card: { borderWidth: 4, padding: 20, gap: 12 },
  heading: { fontFamily: fonts.bold, fontSize: 28 },
  about: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
});
