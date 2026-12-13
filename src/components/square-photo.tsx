import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CAPTION_MAX } from '@/board/board';
import { ActionButton } from '@/components/action-button';
import { PHOTO_COPY } from '@/photo/photo';
import type { ShownPhoto } from '@/photo/photo-sync';
import { fonts, usePalette } from '@/theme';

type Props = {
  /** The goal's photo, if it has one. */
  photo: ShownPhoto | undefined;
  /** A friend's photo, to look at: no way to add one or take it off. */
  friend?: boolean;
  /** A photo is on its way: being taken, chosen or made small. */
  busy?: boolean;
  /** Something to say about the last try. */
  problem?: string | null;
  onTake?: () => void;
  onChoose?: () => void;
  onRemove?: () => void;
  /** The line under the photo, in the strip of its frame. */
  caption?: string;
  /** Given, the caption can be written; left out, it is only shown (and not at all if empty). */
  onCaption?: (caption: string) => void;
};

/** The tallest a photo is drawn on the details page, in points. */
const TALLEST = 220;

/**
 * The photo on a goal that is done, on its details page: the picture with a
 * way to take it off, or two ways to add one. Nobody has to. On a friend's
 * goal it is the picture alone, and nothing at all when there is none.
 */
export function SquarePhoto({
  photo,
  friend = false,
  busy = false,
  problem = null,
  onTake,
  onChoose,
  onRemove,
  caption = '',
  onCaption,
}: Props) {
  const palette = usePalette();
  // The phone's own copy can be cleared away by iOS; the account's is then shown instead.
  const [failed, setFailed] = useState<string | null>(null);
  // The size of a photo the phone has only now seen (one shown from the account).
  const [seen, setSeen] = useState<{ uri: string; ratio: number } | null>(null);
  const useSpare = photo?.spare !== undefined && failed === photo.uri;
  const source =
    photo === undefined
      ? undefined
      : useSpare && photo.spare
        ? photo.spare
        : { uri: photo.uri, ...(photo.cacheKey ? { cacheKey: photo.cacheKey } : {}) };
  const ratio =
    photo === undefined || source === undefined
      ? 1
      : !useSpare && photo.height > 0
        ? photo.width / photo.height
        : seen?.uri === source.uri
          ? seen.ratio
          : 4 / 3;

  if (friend && photo === undefined) return null;

  return (
    <View testID="square-photo" style={styles.all}>
      {photo !== undefined ? (
        <>
          {/* The photo in its frame, the caption on the frame's strip below, as on a Polaroid. */}
          <View
            testID="square-photo-frame"
            style={[styles.frame, { backgroundColor: palette.squareBorder }]}>
            <Image
              testID="square-photo-picture"
              source={source}
              onError={() => setFailed(photo.uri)}
              onLoad={(loaded) => {
                const { url, width, height } = loaded.source;
                if (height > 0) setSeen({ uri: url, ratio: width / height });
              }}
              accessibilityLabel={PHOTO_COPY.label}
              contentFit="cover"
              style={[styles.picture, { aspectRatio: Math.max(ratio, 0.9) }]}
            />
            {onCaption !== undefined && !friend ? (
              <TextInput
                accessibilityLabel={PHOTO_COPY.captionLabel}
                value={caption}
                onChangeText={onCaption}
                placeholder={PHOTO_COPY.captionHint}
                // The strip's own ink, lighter: the muted text colour is lost on the frame.
                placeholderTextColor={`${palette.background}A6`}
                maxLength={CAPTION_MAX}
                returnKeyType="done"
                style={[styles.caption, { color: palette.background }]}
              />
            ) : (
              caption !== '' && (
                <Text
                  testID="square-photo-caption"
                  style={[styles.caption, { color: palette.background }]}>
                  {caption}
                </Text>
              )
            )}
          </View>
          {!friend && (
            <Pressable
              accessibilityRole="button"
              onPress={onRemove}
              hitSlop={12}
              style={styles.quiet}>
              <Text style={[styles.quietLabel, { color: palette.textMuted }]}>
                {PHOTO_COPY.remove}
              </Text>
            </Pressable>
          )}
        </>
      ) : busy ? (
        <Text accessibilityLiveRegion="polite" style={[styles.note, { color: palette.textMuted }]}>
          {PHOTO_COPY.working}
        </Text>
      ) : (
        <>
          <Text style={[styles.invite, { color: palette.squareText }]}>{PHOTO_COPY.invite}</Text>
          <View style={styles.pair}>
            <ActionButton
              label={PHOTO_COPY.take}
              kind="outlined"
              onPress={() => onTake?.()}
              style={styles.half}
            />
            <ActionButton
              label={PHOTO_COPY.choose}
              kind="outlined"
              onPress={() => onChoose?.()}
              style={styles.half}
            />
          </View>
        </>
      )}
      {problem !== null && (
        <Text accessibilityLiveRegion="polite" style={[styles.note, { color: palette.text }]}>
          {problem}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 10 },
  // An upright photo stops at TALLEST and comes out narrower than the page:
  // it sits in the middle, not at the left.
  picture: { width: '100%', maxHeight: TALLEST, alignSelf: 'center' },
  // The frame is the rule's colour, 4pt round the photo as the rule was.
  frame: { padding: 4 },
  caption: {
    fontFamily: fonts.semiBold,
    fontSize: 19,
    textAlign: 'center',
    paddingTop: 6,
    paddingBottom: 2,
    paddingHorizontal: 6,
  },
  pair: { flexDirection: 'row', gap: 10 },
  // Room either side of the words, and for them to take two lines.
  half: { flex: 1, height: 'auto', minHeight: 60, paddingHorizontal: 12, paddingVertical: 6 },
  quiet: { alignSelf: 'flex-start', paddingVertical: 4 },
  quietLabel: { fontFamily: fonts.semiBold, fontSize: 16, textDecorationLine: 'underline' },
  invite: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.8, textTransform: 'uppercase' },
  note: { fontFamily: fonts.body, fontSize: 16, lineHeight: 21 },
});
