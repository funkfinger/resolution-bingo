import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  boardYear,
  completedCount,
  findBingos,
  goalCount,
  isFree,
  type Board,
} from '@/board/board';
import { BoardBanner, progressLine } from '@/components/board-banner';
import { BoardGrid } from '@/components/board-grid';
import { SquareDetails } from '@/components/square-details';
import { loadFriendBoard } from '@/friends/friend-board';
import type { Friend } from '@/friends/friends-remote';
import { useBoardMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

/** "Ada's", or "Your friend's" for a friend with no name yet. */
export function possessive(name: string): string {
  if (name === '') return "Your friend's";
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

/** What a friend's board is called until they name it. */
export function friendBoardTitle(name: string, year: number = boardYear()): string {
  return `${possessive(name)} Goals ${year}`;
}

type Props = {
  client: SupabaseClient;
  friend: Friend;
  /** Back to the list of friends. */
  onBack: () => void;
};

type Loaded =
  { status: 'loading' } | { status: 'failed' } | { status: 'ready'; board: Board | null };

/**
 * A friend's card, to look at: their goals, what they've done, their free
 * squares and their bingos. It is their card as they see it, but daubed in blue. Nothing on it can be changed.
 * Tapping a goal shows it in full.
 */
export function FriendBoard({ client, friend, onBack }: Props) {
  const palette = usePalette();
  const wide = useBoardMargin();
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [showing, setShowing] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadFriendBoard(client, friend.id, boardYear()).then(
      (board) => {
        if (!cancelled) setLoaded({ status: 'ready', board });
      },
      () => {
        if (!cancelled) setLoaded({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, friend.id, attempt]);

  const frame = (body: React.ReactNode) => (
    <SafeAreaView
      edges={['top']}
      testID="friend-board"
      style={[
        styles.screen,
        {
          backgroundColor: palette.backgroundDeep,
          paddingHorizontal: SIDE + wide,
        },
      ]}
    >
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to friends"
          hitSlop={12}
          onPress={onBack}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={[styles.back, { color: palette.accent }]}>‹ Friends</Text>
        </Pressable>
        <Text numberOfLines={1} style={[styles.owner, { color: palette.textMuted }]}>
          {possessive(friend.name)} card
        </Text>
      </View>
      {body}
    </SafeAreaView>
  );

  if (loaded.status === 'loading') {
    return frame(
      <View style={styles.middle}>
        <ActivityIndicator accessibilityLabel="Loading their card" />
      </View>,
    );
  }

  if (loaded.status === 'failed') {
    return frame(
      <View style={styles.middle}>
        <Text style={[styles.note, { color: palette.textMuted }]}>
          We couldn&apos;t reach the server just now. Give it another go in a moment.
        </Text>
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => {
            setLoaded({ status: 'loading' });
            setAttempt(attempt + 1);
          }}
        >
          <Text style={[styles.link, { color: palette.accent }]}>Try again</Text>
        </Pressable>
      </View>,
    );
  }

  const { board } = loaded;
  if (board === null) {
    return frame(
      <View style={styles.middle}>
        <Text style={[styles.note, { color: palette.textMuted }]}>
          No card here yet. It will show up once they start one.
        </Text>
      </View>,
    );
  }

  const bingos = findBingos(board);
  const bingoSquares = new Set(bingos.flat());
  const progress = progressLine({
    done: completedCount(board),
    goals: goalCount(board),
    bingos: bingos.length,
  });
  // A goal or a free square has something to read; an empty square has nothing.
  const show = (index: number) => {
    const square = board.squares[index];
    if (square.title !== '' || isFree(square)) setShowing(index);
  };

  return frame(
    <>
      <BoardBanner />
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.title, { color: palette.squareText }]}
      >
        {board.title ?? friendBoardTitle(friend.name)}
      </Text>
      <Text
        accessibilityLabel={progress.replace(' • ', ', ')}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={[styles.progress, { color: palette.squareText }]}
      >
        {progress}
      </Text>

      <BoardGrid
        friend
        board={board}
        bingoSquares={bingoSquares}
        onPressSquare={show}
        onLongPressSquare={show}
      />

      <Text style={[styles.hint, { color: palette.textMuted }]}>
        Tap a goal to read it in full.
      </Text>

      {showing !== null && (
        <SquareDetails
          friend
          square={board.squares[showing]}
          index={showing}
          inBingo={bingoSquares.has(showing)}
          onClose={() => setShowing(null)}
        />
      )}
    </>,
  );
}

// The same margins as your own board, so the two cards are the same size.
const SIDE = 21;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    alignItems: 'center',
  },
  top: {
    alignSelf: 'stretch',
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pressed: { opacity: 0.6 },
  back: { fontFamily: fonts.bold, fontSize: 18 },
  owner: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  middle: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  title: {
    alignSelf: 'stretch',
    fontFamily: fonts.bold,
    fontSize: 30,
    lineHeight: 44,
  },
  progress: {
    alignSelf: 'stretch',
    fontFamily: fonts.bold,
    fontSize: 15,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  note: { fontFamily: fonts.body, fontSize: 17, textAlign: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 17 },
  hint: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
});
