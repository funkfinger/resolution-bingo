import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useUserId } from '@/account/use-user-id';
import {
  defaultBoardTitle,
  completedCount,
  findBingos,
  goalCount,
  isBlackout,
  isCompleted,
  isFree,
  toggleSquare,
  type Board,
} from '@/board/board';
import { useBoard } from '@/board/use-board';
import { useBoardView } from '@/board/use-board-view';
import { BingoSign, type Celebration } from '@/components/bingo-sign';
import { BoardBanner, progressLine } from '@/components/board-banner';
import { BoardGrid } from '@/components/board-grid';
import { BoardList } from '@/components/board-list';
import { BoardTitle } from '@/components/board-title';
import { CheerList } from '@/components/cheers';
import { PrintButton } from '@/components/print-button';
import { ShareButton } from '@/components/share-button';
import { SquareDetails } from '@/components/square-details';
import { SquareEditor } from '@/components/square-editor';
import { SquarePhoto } from '@/components/square-photo';
import { SWEEP_START_MS, sweepEnd, sweepOrder, type SweepStep } from '@/components/sweep';
import { ViewSwitch } from '@/components/view-switch';
import { cheerCounts, cheersAt } from '@/friends/cheers-remote';
import { useMyCheers } from '@/friends/use-my-cheers';
import { deviceHaptics, type Haptics } from '@/haptics/haptics';
import { useBoardMargin } from '@/layout';
import { clearDestination, useDestination } from '@/notifications/opened';
import { type Camera } from '@/photo/camera';
import { PHOTO_COPY } from '@/photo/photo';
import { usePhotos } from '@/photo/use-photos';
import { askForRating } from '@/rating/rating';
import { deviceReviews, type Reviews } from '@/rating/reviews';
import { deviceSounds, type Sounds } from '@/sound/sounds';
import { fonts, usePalette } from '@/theme';
import { type CardWidget, homeWidget, useCardWidget } from '@/widget/widget';

/**
 * What marking or unmarking a goal is worth celebrating, if anything: the last
 * goal on the board, or a line that wasn't finished before.
 */
export function celebrationFor(board: Board, index: number): Celebration | null {
  return celebrationBetween(board, toggleSquare(board, index));
}

/**
 * What a change to the card is worth celebrating: a full card, or a line that wasn't finished
 * before. A move is never celebrated (Jay, 2026-12-12; `docs/features/move-squares.md`).
 */
function celebrationBetween(before: Board, after: Board): Celebration | null {
  if (isBlackout(after) && !isBlackout(before)) return 'BLACKOUT!';
  const had = new Set(findBingos(before).map((line) => line.join()));
  return findBingos(after).some((line) => !had.has(line.join())) ? 'BINGO!' : null;
}

/** How long after the daub's tap the tap for a sign comes, so they are felt as two. */
export const SIGN_HAPTIC_MS = 300;

type Props = {
  /** Tests pass a fake camera. */
  camera?: Camera;
  /** Tests pass a fake, to see what was felt. */
  haptics?: Haptics;
  /** Tests pass a fake, to see whether a rating was asked for. */
  reviews?: Reviews;
  /** Tests pass a fake, to see what was heard. */
  sounds?: Sounds;
  /** Tests pass a fake, to see what the Home Screen widget was handed. */
  widget?: CardWidget;
};

export function BoardScreen({
  camera,
  haptics = deviceHaptics,
  reviews = deviceReviews,
  sounds = deviceSounds,
  widget = homeWidget,
}: Props = {}) {
  const palette = usePalette();
  const wide = useBoardMargin();
  const userId = useUserId(supabase);
  const { board, setTitle, toggle, tellFriends, setFree, rename, move } = useBoard(userId);
  // The Home and Lock Screen widget shows the card as it is here.
  useCardWidget(board, widget);
  const { view, setView } = useBoardView();
  // What friends have left on my squares. Empty unless signed in and reachable.
  const friendsCheers = useMyCheers(supabase, userId);
  // A photo on a goal that is done: on this phone, and in the account when signed in.
  const { photos, busy, problem, add, remove, move: movePhotos } = usePhotos(camera, userId);
  // Why the last move didn't happen, shown over the list until the next one does.
  const [moveNote, setMoveNote] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  // A tapped notification about a cheer opens that goal's details.
  const destination = useDestination();
  const showing = picked ?? (destination?.screen === 'board' ? destination.square : null);
  const setShowing = (index: number | null) => {
    setPicked(index);
    if (index === null && destination?.screen === 'board') clearDestination();
  };
  // `id` makes each celebration a new sign, so two in a row both play.
  const [celebration, setCelebration] = useState<{ id: number; text: Celebration } | null>(null);
  // A sign earned in a goal's details waits until they close: it plays over the card.
  const [earned, setEarned] = useState<Celebration | null>(null);
  // A goal marked done whose details are still open. The card behind them
  // shows it not done yet, so the daub is seen to land when they close.
  const [fresh, setFresh] = useState<number | null>(null);
  // The square whose blot is dropping onto the card.
  const [landing, setLanding] = useState<number | null>(null);
  // A sign earned on the card waits for its daub to land: then the mustard sweeps along the
  // line, and the sign follows (`docs/features/animation.md`). Until then the line is not mustard.
  const [waiting, setWaiting] = useState<{ steps: SweepStep[]; text: Celebration } | null>(null);
  const [sweep, setSweep] = useState<{ id: number; delays: Map<number, number> } | null>(null);
  // The timers for what follows a daub: the sign's tap, the sweep's end, the sign.
  const later = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      later.current.forEach(clearTimeout);
    },
    [],
  );
  const after = (ms: number, then: () => void) => {
    later.current.push(setTimeout(then, ms));
  };

  if (board === null || view === null) {
    return (
      <View style={[styles.loading, { backgroundColor: palette.backgroundDeep }]}>
        <ActivityIndicator accessibilityLabel="Loading your board" />
      </View>
    );
  }

  // The card as it is drawn: without a daub that hasn't landed yet.
  const shown =
    fresh !== null && isCompleted(board.squares[fresh]) ? toggleSquare(board, fresh) : board;
  const bingos = findBingos(shown);
  // Squares the sweep has yet to reach are not mustard yet.
  const unswept = new Set((waiting?.steps ?? []).map((step) => step.index));
  const progress = progressLine({
    done: completedCount(shown),
    goals: goalCount(shown),
    bingos: bingos.length,
  });
  /** Leaves a goal's details for the card, where a sign it earned now plays. */
  const leaveDetails = () => {
    // Friends hear of a goal just done now, and whether it got a photo.
    if (showing !== null) tellFriends(showing, photos[showing] !== undefined);
    // On the card the daub drops in, and a line it finished is swept once it has landed.
    const onCard = fresh !== null && view === 'grid';
    if (fresh !== null) {
      // The daub lands: seen on the card (the list has no blot to drop), felt and heard.
      if (onCard) setLanding(fresh);
      haptics.daub();
      sounds.daub();
    }
    if (earned !== null && onCard) {
      setWaiting({ steps: sweepOrder(shown, board), text: earned });
    } else if (earned !== null) {
      if (fresh !== null) {
        // The sign's tap and its cheer come together, a moment after the daub's.
        const feel = earned === 'BLACKOUT!' ? haptics.blackout : haptics.bingo;
        after(SIGN_HAPTIC_MS, () => {
          feel();
          sounds.yay();
        });
      }
      setCelebration({ id: (celebration?.id ?? 0) + 1, text: earned });
    }
    setFresh(null);
    setEarned(null);
    setShowing(null);
  };
  // The grid and the list are two views of one board, so they share these.
  const squares = {
    board: shown,
    bingoSquares: new Set(bingos.flat().filter((index) => !unswept.has(index))),
    // A tap never changes anything by itself: a goal or a free square opens
    // its details (where "Mark done" is), an empty square opens the editor.
    // Holding a square picks it up to move it (`docs/features/move-squares.md`).
    onPressSquare: (index: number) => {
      const square = board.squares[index];
      if (square.title === '' && !isFree(square)) setEditing(index);
      else {
        setShowing(index);
        // A friend may have cheered since the board was opened.
        friendsCheers.refresh();
      }
    },
  };
  const counts = cheerCounts(friendsCheers.cheers, board);

  /**
   * Swaps two squares; their photos and cheers go along. Nothing is celebrated, even a line
   * the move finishes: moving is arranging the card, not playing it (Jay, 2026-12-12).
   */
  const moveSquare = async (from: number, to: number) => {
    if (!(await movePhotos(from, to))) {
      setMoveNote(PHOTO_COPY.cantMove);
      return;
    }
    setMoveNote(null);
    move(from, to);
    // Friends' cheers are kept by place: read again once the server has them in their new places.
    friendsCheers.refresh();
  };

  /** The daub has landed: a line it finished is swept now, then its sign plays. */
  const landed = () => {
    setLanding(null);
    if (waiting === null) return;
    const { steps, text } = waiting;
    const id = (celebration?.id ?? 0) + 1;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        // With reduced motion the line turns mustard at once, without the bounce's wait.
        const delays = new Map(
          steps.map((step) => [step.index, still ? 0 : SWEEP_START_MS + step.at] as const),
        );
        setWaiting(null);
        setSweep({ id, delays });
        const feel = text === 'BLACKOUT!' ? haptics.blackout : haptics.bingo;
        // The tap comes as the sweep starts; the sign and its cheer when it has passed.
        after(still ? 0 : SWEEP_START_MS, feel);
        after(still ? 0 : SWEEP_START_MS + sweepEnd(steps), () => {
          setSweep(null);
          setCelebration({ id, text });
          sounds.yay();
        });
      });
  };

  const sign = celebration !== null && (
    <BingoSign
      key={celebration.id}
      text={celebration.text}
      onDone={() => {
        setCelebration(null);
        // The sign has had its moment: now, sometimes, Apple's "rate this app?".
        void askForRating(reviews);
      }}
    />
  );

  return (
    <SafeAreaView
      edges={['top']}
      testID="board-screen"
      style={[
        styles.screen,
        // Darker than the paper, in both views, so the squares and rows read
        // as lighter paper lying on it.
        { backgroundColor: palette.backgroundDeep, paddingHorizontal: SIDE + wide },
      ]}>
      <BoardBanner />
      {/* The name and the count read as one heading, so they sit close. */}
      <View style={styles.heading}>
        <BoardTitle title={board.title ?? ''} fallback={defaultBoardTitle()} onChange={rename} />
        <Text
          accessibilityLabel={progress.replace(' • ', ', ')}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={[styles.progress, { color: palette.squareText }]}>
          {progress}
        </Text>
      </View>

      {/* The grid grows into the room it has; the sign goes over the card itself. */}
      {view === 'list' ? (
        <View style={styles.list}>
          {moveNote !== null && (
            <Text
              accessibilityRole="alert"
              style={[styles.moveNote, { color: palette.squareText }]}>
              {moveNote}
            </Text>
          )}
          <BoardList
            {...squares}
            cheerCounts={counts}
            onMoveSquare={(from, to) => void moveSquare(from, to)}
          />
          {sign}
        </View>
      ) : (
        <BoardGrid
          {...squares}
          cheerCounts={counts}
          landing={landing}
          onLanded={landed}
          sweep={sweep}
          onLift={haptics.daub}
          onMoveSquare={(from, to) => void moveSquare(from, to)}>
          {sign}
        </BoardGrid>
      )}

      <View style={styles.footer}>
        {/* On the card, a move that couldn't happen says so here, in place of the hint. */}
        {view !== 'list' && moveNote !== null ? (
          <Text accessibilityRole="alert" style={[styles.hint, { color: palette.squareText }]}>
            {moveNote}
          </Text>
        ) : (
          <Text style={[styles.hint, { color: palette.textMuted }]}>
            Tap a goal to see it, and to daub it done.
          </Text>
        )}
        {/* Under the card and its hint: these change how the card is seen, not the card. */}
        <View testID="board-controls" style={styles.controls}>
          <ViewSwitch view={view} onChange={setView} />
          <PrintButton board={board} title={board.title ?? defaultBoardTitle()} photos={photos} />
          <ShareButton
            client={supabase}
            userId={userId}
            board={board}
            title={board.title ?? defaultBoardTitle()}
          />
        </View>
      </View>

      {showing !== null && (
        <SquareDetails
          square={board.squares[showing]}
          index={showing}
          inBingo={findBingos(board).flat().includes(showing)}
          onToggleDone={() => {
            const wasDone = isCompleted(board.squares[showing]);
            const text = celebrationFor(board, showing);
            // A goal's photo stays when it is marked not done: it is only drawn on a
            // goal that is done, so it is hidden until then and back when it is done again.
            // Friends are told when the details close, not before: there may be a photo to come.
            toggle(showing, !wasDone);
            if (wasDone) {
              // Back to the board, where the daub is seen to go.
              setEarned(null);
              setFresh(null);
              setShowing(null);
            } else {
              // The details stay: this is where a photo of it is offered. The
              // daub shows on the square's picture, and any sign waits for the card.
              setEarned(text);
              setFresh(showing);
            }
          }}
          onEdit={() => {
            setEditing(showing);
            leaveDetails();
          }}
          onClose={leaveDetails}>
          {isCompleted(board.squares[showing]) || counts.has(showing) ? (
            <>
              {isCompleted(board.squares[showing]) && (
                <SquarePhoto
                  photo={photos[showing]}
                  busy={busy === showing}
                  problem={problem}
                  onTake={() => void add(showing, 'camera')}
                  onChoose={() => void add(showing, 'library')}
                  onRemove={() => remove(showing)}
                />
              )}
              {counts.has(showing) && (
                <CheerList
                  cheers={cheersAt(friendsCheers.cheers, showing)}
                  names={friendsCheers.names}
                />
              )}
            </>
          ) : undefined}
        </SquareDetails>
      )}

      {editing !== null && (
        <SquareEditor
          haptics={haptics}
          initialTitle={board.squares[editing].title}
          taken={board.squares.map((square) => square.title)}
          free={isFree(board.squares[editing])}
          onSetFree={(free) => {
            remove(editing);
            setFree(editing, free);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
          onSave={(title) => {
            // An emptied square is no longer done, so its photo goes too.
            if (title.trim() === '') remove(editing);
            setTitle(editing, title);
            setEditing(null);
          }}
        />
      )}
    </SafeAreaView>
  );
}

// 21pt side margins: the card is 348pt wide on a 390pt phone. A wide screen adds to them.
const SIDE = 21;

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  screen: {
    flex: 1,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    alignItems: 'center',
  },
  heading: { alignSelf: 'stretch' },
  // Its own line under the name; a long count shrinks to fit.
  progress: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 24,
    marginTop: -2,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  list: { flex: 1, alignSelf: 'stretch' },
  moveNote: { fontFamily: fonts.semiBold, fontSize: 15, lineHeight: 19, paddingBottom: 8 },
  footer: { alignSelf: 'stretch', gap: 8, alignItems: 'center' },
  hint: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
});
