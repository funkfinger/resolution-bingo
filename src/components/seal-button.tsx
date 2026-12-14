import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

export const SEAL_COPY = {
  seal: 'Seal my card',
  unseal: 'Unseal to edit',
  title: 'Seal your card?',
  empties: (count: number) =>
    count === 1
      ? 'One square is still empty. Sealing makes it a free square.'
      : `${count} squares are still empty. Sealing makes them free squares.`,
  later: 'You can unseal it any time to change things.',
  yes: 'Seal it',
  no: 'Not yet',
} as const;

type Props = {
  sealed: boolean;
  /** Squares with nothing in them: sealing makes them free, so the person is told first. */
  empties: number;
  onSeal: () => void;
  onUnseal: () => void;
};

/**
 * Under the card: "Seal my card" while it is being set up, "Unseal to edit" once it is being
 * played (`docs/features/seal-the-card.md`). Sealing a card with empty squares asks first.
 */
export function SealButton({ sealed, empties, onSeal, onUnseal }: Props) {
  const palette = usePalette();
  const wide = useWideMargin();
  const [asking, setAsking] = useState(false);

  if (sealed) {
    return <ActionButton label={SEAL_COPY.unseal} kind="outlined" onPress={onUnseal} />;
  }
  const seal = () => {
    setAsking(false);
    onSeal();
  };
  return (
    <>
      <ActionButton
        label={SEAL_COPY.seal}
        kind="filled"
        onPress={() => (empties > 0 ? setAsking(true) : onSeal())}
      />
      {asking && (
        <Modal transparent animationType="fade" onRequestClose={() => setAsking(false)}>
          <View
            style={[
              styles.backdrop,
              { backgroundColor: palette.overlay, paddingHorizontal: 24 + wide },
            ]}>
            <View
              accessibilityViewIsModal
              accessibilityLabel={SEAL_COPY.title}
              style={[
                styles.card,
                { backgroundColor: palette.background, borderColor: palette.squareBorder },
              ]}>
              <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
                {SEAL_COPY.title}
              </Text>
              <Text style={[styles.about, { color: palette.text }]}>
                {SEAL_COPY.empties(empties)}
              </Text>
              <Text style={[styles.about, { color: palette.text }]}>{SEAL_COPY.later}</Text>
              <View style={styles.buttons}>
                <ActionButton
                  label={SEAL_COPY.no}
                  kind="outlined"
                  onPress={() => setAsking(false)}
                  style={styles.button}
                />
                <ActionButton
                  label={SEAL_COPY.yes}
                  kind="filled"
                  onPress={seal}
                  style={styles.button}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
  card: { borderWidth: 4, padding: 20, gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 28 },
  about: { fontFamily: fonts.body, fontSize: 18, lineHeight: 22 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  button: { flex: 1 },
});
