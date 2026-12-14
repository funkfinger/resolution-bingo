import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  boardYear,
  completedCount,
  findBingos,
  goalCount,
  isCompleted,
  isFree,
  isSealed,
  seenBoard,
  type Board,
} from '@/board/board';
import { BoardBanner, progressLine } from '@/components/board-banner';
import { BoardGrid } from '@/components/board-grid';
import { CheerPicker } from '@/components/cheers';
import { FriendSafety } from '@/components/friend-safety';
import { SquareDetails } from '@/components/square-details';
import { SquarePhoto } from '@/components/square-photo';
import {
  cheerCounts,
  cheersAt,
  loadCheers,
  removeCheer,
  sendCheer,
  withCheer,
  type Cheer,
  type CheerEmoji,
} from '@/friends/cheers-remote';
import { loadFriendBoard } from '@/friends/friend-board';
import type { Friend } from '@/friends/friends-remote';
import { useBoardMargin } from '@/layout';
import { announce } from '@/notifications/notifications';
import { NONE_KEPT, photoStore, type KeptPhotos } from '@/photo/photo-store';
import { fonts, usePalette } from '@/theme';

/** "Ada's", or "Your friend's" for a friend with no name yet. */
export function possessive(name: string): string {
  if (name === '') return "Your friend's";
  return /s$/i.test(name) ? `${name}'` : `${name}'s`;
}

/** Under a friend's card while they are still setting it up. */
export const FRIEND_NOT_SEALED = 'Not sealed yet: they are still setting up their card.';

/** What a friend's board is called until they name it. */
export function friendBoardTitle(name: string, year: number = boardYear()): string {
  return `${possessive(name)} Goals ${year}`;
}

type Props = {
  client: SupabaseClient;
  /** Tests pass a fake. */
  loadPhotos?: typeof loadFriendPhotos;
  /** Me: the cheers I leave are mine to change or take back. */
  userId: string;
  friend: Friend;
  /** Back to the list of friends. */
  onBack: () => void;
  /** The friendship is over; called with my new invite code. */
  onRemoved: (newCode: string) => void;
};

type Loaded =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'none' }
  | { status: 'ready'; id: string; board: Board };

/** The photos on a friend's card, as the server lets a friend see them. */
const loadFriendPhotos = async (client: SupabaseClient, friendId: string, boardId: string) =>
  photoStore(client, friendId, boardId).kept();

/**
 * A friend's card, to look at: their goals, what they've done, their free
 * squares and their bingos. It is their card as they see it, but daubed in
 * blue. Nothing on it can be changed. Tapping a goal shows it in full, with
 * its photo if it is done and has one, and the five cheers to leave one on it. Under it, always: remove this friend,
 * or report them.
 */
export function FriendBoard({
  client,
  userId,
  friend,
  onBack,
  onRemoved,
  loadPhotos = loadFriendPhotos,
}: Props) {
  const palette = usePalette();
  const wide = useBoardMargin();
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [showing, setShowing] = useState<number | null>(null);
  const [cheers, setCheers] = useState<Cheer[]>([]);
  const [cheerFailed, setCheerFailed] = useState(false);
  const [photos, setPhotos] = useState<KeptPhotos>(NONE_KEPT);

  useEffect(() => {
    let cancelled = false;
    loadFriendBoard(client, friend.id, boardYear()).then(
      (found) => {
        if (cancelled) return;
        setLoaded(found === null ? { status: 'none' } : { status: 'ready', ...found });
        if (found === null) return;
        // The card is worth showing without its cheers, so they follow it.
        loadCheers(client, found.id).then(
          (loadedCheers) => {
            if (!cancelled) setCheers(loadedCheers);
          },
          () => {},
        );
        // So are its photos. Links to them work for an hour, so they are asked for each time.
        loadPhotos(client, friend.id, found.id).then(
          (kept) => {
            if (!cancelled) setPhotos(kept);
          },
          () => {},
        );
      },
      () => {
        if (!cancelled) setLoaded({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [client, friend.id, attempt, loadPhotos]);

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
      {/* Always in reach, card or no card. */}
      <FriendSafety client={client} friend={friend} onRemoved={onRemoved} />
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

  if (loaded.status === 'none') {
    return frame(
      <View style={styles.middle}>
        <Text style={[styles.note, { color: palette.textMuted }]}>
          No card here yet. It will show up once they start one.
        </Text>
      </View>,
    );
  }

  const { id } = loaded;
  // As they see it: nothing daubed while their card is being set up (`seal-the-card.md`).
  const board = seenBoard(loaded.board);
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
    if (square.title !== '' || isFree(square)) {
      setCheerFailed(false);
      setShowing(index);
    }
  };
  /** Shows my cheer at once, then tells the server; if that fails, puts it back as it was. */
  const cheer = (position: number, emoji: CheerEmoji | null) => {
    const before = cheers;
    setCheerFailed(false);
    setCheers(withCheer(cheers, position, userId, emoji));
    const sent =
      emoji === null
        ? removeCheer(client, id, position, userId)
        : sendCheer(client, id, position, userId, emoji);
    sent.then(
      () => {
        // Their phone hears about it. The server says each cheer once, so a changed emoji is quiet.
        if (emoji !== null) void announce(client, { kind: 'cheer', board: id, square: position });
      },
      () => {
        setCheers(before);
        setCheerFailed(true);
      },
    );
  };

  return frame(
    <>
      <BoardBanner />
      <View style={styles.heading}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.title, { color: palette.squareText }]}>
          {board.title ?? friendBoardTitle(friend.name)}
        </Text>
        <Text
          accessibilityLabel={progress.replace(' • ', ', ')}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.progress, { color: palette.squareText }]}>
          {progress}
        </Text>
      </View>

      <BoardGrid
        friend
        board={board}
        bingoSquares={bingoSquares}
        cheerCounts={cheerCounts(cheers, board)}
        onPressSquare={show}
      />

      <Text style={[styles.hint, { color: palette.textMuted }]}>
        {isSealed(board) ? 'Tap a goal to read it and cheer.' : FRIEND_NOT_SEALED}
      </Text>

      {showing !== null && (
        <SquareDetails
          friend
          square={board.squares[showing]}
          index={showing}
          inBingo={bingoSquares.has(showing)}
          onClose={() => setShowing(null)}
        >
          {/* A goal can be cheered, done or not. A free square has nothing to cheer. */}
          {isFree(board.squares[showing]) ? undefined : (
            <>
              {/* A photo shows a goal done. One left on a goal since marked not done stays hidden. */}
              {isCompleted(board.squares[showing]) && photos[showing] !== undefined && (
                <SquarePhoto
                  friend
                  photo={{ ...photos[showing], width: 0, height: 0 }}
                  caption={board.squares[showing].caption ?? ''}
                />
              )}
              <CheerPicker
                cheers={cheersAt(cheers, showing)}
                mine={cheersAt(cheers, showing).find((item) => item.from === userId)?.emoji ?? null}
                name={friend.name}
                onPick={(emoji) => cheer(showing, emoji)}
              />
              {cheerFailed && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.note, styles.failed, { color: palette.text }]}
                >
                  That cheer didn&apos;t get through. Give it another go in a moment.
                </Text>
              )}
            </>
          )}
        </SquareDetails>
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
  heading: { alignSelf: 'stretch' },
  progress: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 24,
    marginTop: -2,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  note: { fontFamily: fonts.body, fontSize: 17, textAlign: 'center' },
  failed: { textAlign: 'left', fontSize: 15 },
  link: { fontFamily: fonts.bold, fontSize: 17 },
  hint: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
});
