import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { APP_NAME } from '@/app-name';
import { BOARD_SIZE, completedCount, findBingos, goalCount, type Board } from '@/board/board';
import { BoardBanner, progressLine } from '@/components/board-banner';
import { CardPiece } from '@/components/board-grid';
import type { Shown } from '@/share/picture';
import { fonts, usePalette } from '@/theme';

/** Where the picture says the app is from. */
export const PICTURE_SITE = 'funkfinger.com/bingo';

/** The picture's width in points, and the card's within it: the board on a 390pt phone. */
export const PICTURE_WIDTH = 390;
const SIDE = 21;
const CARD_WIDTH = PICTURE_WIDTH - 2 * SIDE;

type Props = {
  board: Board;
  /** The board's name as shown in the header, default included. */
  title: string;
  /** The view a picture is taken of. */
  ref?: Ref<Shown>;
  /** Laid out, so there is something to take a picture of. */
  onLayout?: () => void;
};

/**
 * The card as it is sent in a picture: the banner, the board's name, the
 * count, the whole card with its daubs and finished lines, and the app's name
 * under it. Always the same size, whatever the phone, and made of the board's
 * own pieces, so it changes when the board does. To look at, not to use.
 */
export function CardPicture({ board, title, ref, onLayout }: Props) {
  const palette = usePalette();
  const bingos = findBingos(board);
  const progress = progressLine({
    done: completedCount(board),
    goals: goalCount(board),
    bingos: bingos.length,
  });
  // The picture is a fixed size, so its words are too.
  const fixed = { allowFontScaling: false } as const;
  return (
    <View
      ref={ref}
      testID="card-picture"
      // Without this the view may be folded into its parent, leaving nothing to take a picture of.
      collapsable={false}
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.picture, { backgroundColor: palette.backgroundDeep }]}>
      <BoardBanner />
      <View>
        <Text {...fixed} numberOfLines={1} style={[styles.title, { color: palette.squareText }]}>
          {title}
        </Text>
        <Text {...fixed} numberOfLines={1} style={[styles.progress, { color: palette.squareText }]}>
          {progress}
        </Text>
      </View>
      <CardPiece
        squares={board.squares}
        columns={BOARD_SIZE}
        width={CARD_WIDTH}
        bingoSquares={new Set(bingos.flat())}
        still
      />
      <View style={styles.foot}>
        <Text {...fixed} style={[styles.name, { color: palette.squareText }]}>
          {APP_NAME}
        </Text>
        <Text {...fixed} style={[styles.site, { color: palette.textMuted }]}>
          {PICTURE_SITE}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: PICTURE_WIDTH, padding: SIDE, gap: 10 },
  // As the board's own heading.
  title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 32 },
  progress: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 24,
    marginTop: -2,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { fontFamily: fonts.bold, fontSize: 18, letterSpacing: 1, textTransform: 'uppercase' },
  site: { fontFamily: fonts.semiBold, fontSize: 16 },
});
