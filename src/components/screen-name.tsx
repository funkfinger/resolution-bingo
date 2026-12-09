import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { MAX_DISPLAY_NAME_LENGTH } from '@/account/apple-sign-in';
import { loadDisplayName, saveDisplayName, tidyName } from '@/account/display-name';
import { ActionButton } from '@/components/action-button';
import { SectionBox } from '@/components/section-box';
import { fonts, usePalette } from '@/theme';

export const SCREEN_NAME_COPY = {
  label: 'Screen name',
  about: 'The name your friends see.',
  placeholder: 'Type a name',
  save: 'Save',
  saving: 'Saving…',
  saved: 'Saved. That’s you!',
  failed: "That didn't go through. Give it another go in a moment.",
} as const;

type Props = { client: SupabaseClient; userId: string };

/**
 * The box on Account where the name friends see is read and changed. It starts
 * as the name Apple shared, which is often nothing.
 */
export function ScreenName({ client, userId }: Props) {
  const palette = usePalette();
  /** What the account holds; null until it has been read. */
  const [kept, setKept] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  useEffect(() => {
    let cancelled = false;
    loadDisplayName(client, userId).then(
      (name) => {
        if (cancelled) return;
        setKept(name);
        setTyped(name);
      },
      () => {
        // Not read: an empty box can still be typed in and saved.
        if (!cancelled) setKept('');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, userId]);

  if (kept === null) return null;

  const name = tidyName(typed);
  const canSave = status !== 'saving' && name !== '' && name !== kept;

  async function save() {
    setStatus('saving');
    try {
      const saved = await saveDisplayName(client, userId, typed);
      setKept(saved);
      setTyped(saved);
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <SectionBox testID="section-screen-name">
      <Text style={[styles.label, { color: palette.squareText }]}>{SCREEN_NAME_COPY.label}</Text>
      <Text style={[styles.about, { color: palette.text }]}>{SCREEN_NAME_COPY.about}</Text>
      <TextInput
        accessibilityLabel={SCREEN_NAME_COPY.label}
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setStatus('idle');
        }}
        onSubmitEditing={() => {
          if (canSave) void save();
        }}
        placeholder={SCREEN_NAME_COPY.placeholder}
        placeholderTextColor={palette.textMuted}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={MAX_DISPLAY_NAME_LENGTH}
        returnKeyType="done"
        // The goal editor's write-in line: no box, a rule under the letters.
        style={[styles.input, { color: palette.text, borderBottomColor: palette.squareBorder }]}
      />
      <ActionButton
        label={status === 'saving' ? SCREEN_NAME_COPY.saving : SCREEN_NAME_COPY.save}
        kind="outlined"
        disabled={!canSave}
        onPress={() => void save()}
      />
      {status === 'saved' && (
        <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: palette.text }]}>
          {SCREEN_NAME_COPY.saved}
        </Text>
      )}
      {status === 'failed' && (
        <Text accessibilityRole="alert" style={[styles.notice, { color: palette.text }]}>
          {SCREEN_NAME_COPY.failed}
        </Text>
      )}
    </SectionBox>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  about: { fontFamily: fonts.body, fontSize: 19, lineHeight: 24 },
  notice: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 22 },
  input: {
    height: 48,
    paddingHorizontal: 2,
    borderBottomWidth: 3,
    fontFamily: fonts.semiBold,
    fontSize: 22,
  },
});
