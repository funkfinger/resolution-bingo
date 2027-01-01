import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useUserId } from '@/account/use-user-id';
import {
  defaultBoardTitle,
  completedCount,
  emptyPlaces,
  findBingos,
  goalCount,
  isBlackout,
  isCompleted,
  isFree,
  isSealed,
  seenBoard,
  toggleSquare,
  type Board,
} from '@/board/board';
import { SAVE_COPY } from '@/board/save-problem';
import { useBoard } from '@/board/use-board';
import { useBoardView } from '@/board/use-board-view';
import { BingoSign, type Celebration } from '@/components/bingo-sign';
import { BoardBanner, progressLine, setupLine } from '@/components/board-banner';
import { BoardGrid } from '@/components/board-grid';
import { BoardList } from '@/components/board-list';
import { BoardTitle, SealedStamp } from '@/components/board-title';
import { CheerList } from '@/components/cheers';
import { PrintButton } from '@/components/print-button';
import { SEAL_COPY, SealButton } from '@/components/seal-button';
import { ShareButton } from '@/components/share-button';
import { SquareDetails, type DetailsDraft } from '@/components/square-details';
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

/** What the card says under it, while it is set up and once it is sealed. */
export const BOARD_HINT = {
  /** Setting up, on the card: squares are held to move. */
  unsealed: 'Tap a square to fill it in. Hold one to move it.',
  /** Setting up, as a list: rows move by the handle on their left. */
  unsealedList: 'Tap a row to fill it in. Drag its handle to move it.',
  sealed: 'Tap a goal to see it, and to daub it done.',
  emptyOnSealed: 'Unseal your card to fill this square.',
} as const;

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
  const {
    board: kept,
    unsaved,
    setTitle,
    toggle,
    tellFriends,
    setFree,
    setCaption,
    rename,
    move,
    seal,
    unseal,
  } = useBoard(userId);
  // The card as its owner sees it: nothing daubed while it is being set up
  // (`docs/features/seal-the-card.md`). The widget shows the same.
  const board = kept === null ? null : seenBoard(kept);
  useCardWidget(board, widget);
  const { view, setView } = useBoardView();
  // What friends have left on my squares. Empty unless signed in and reachable.
  const friendsCheers = useMyCheers(supabase, userId);
  // A photo on a goal that is done: on this phone, and in the account when signed in.
  const { photos, busy, problem, add, remove, move: movePhotos } = usePhotos(camera, userId);
  // Why the last move didn't happen, shown over the list until the next one does.
  const [moveNote, setMoveNote] = useState<string | null>(null);
  // The seal stamp is being held: the hint says what sealing will do.
  const [holding, setHolding] = useState(false);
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

  const sealed = isSealed(board);
  const bingos = findBingos(board);
  // Squares the sweep has yet to reach are not mustard yet.
  const unswept = new Set((waiting?.steps ?? []).map((step) => step.index));
  const empties = emptyPlaces(board).length;
  const progress = sealed
    ? progressLine({ done: completedCount(board), goals: goalCount(board), bingos: bingos.length })
    : setupLine({ goals: goalCount(board), empties });
  /**
   * Saves what was changed in a goal's details on the sealed card: done or not, and its photo's
   * caption. A goal just done is daubed now, back on the card: the daub drops, and a line it
   * finished is swept and celebrated.
   */
  const saveDetails = (index: number, draft: DetailsDraft) => {
    const before = board.squares[index];
    setShowing(null);
    // A caption is the photo's, so it is kept only on a goal that has one.
    const caption = photos[index] === undefined ? '' : draft.caption;
    if (caption !== (before.caption ?? '')) setCaption(index, caption);
    if (draft.done === isCompleted(before)) return;
    // A goal's photo stays when it is marked not done: it is only drawn on a goal that is done,
    // so it is hidden until then and back when it is done again.
    if (!draft.done) {
      toggle(index);
      return;
    }
    const daubed = toggleSquare(board, index);
    const earned = celebrationBetween(board, daubed);
    toggle(index, true);
    // Friends hear of it now, and whether it got a photo.
    tellFriends(index, photos[index] !== undefined);
    // The daub lands: seen on the card (the list has no blot to drop), felt and heard.
    const onCard = view === 'grid';
    if (onCard) setLanding(index);
    haptics.daub();
    sounds.daub();
    if (earned !== null && onCard) {
      setWaiting({ steps: sweepOrder(board, daubed), text: earned });
    } else if (earned !== null) {
      // The sign's tap and its cheer come together, a moment after the daub's.
      const feel = earned === 'BLACKOUT!' ? haptics.blackout : haptics.bingo;
      after(SIGN_HAPTIC_MS, () => {
        feel();
        sounds.yay();
      });
      setCelebration({ id: (celebration?.id ?? 0) + 1, text: earned });
    }
  };

  /** Seals the card with a thump and a SEALED! sign. Friends are not told. */
  const sealCard = () => {
    seal();
    haptics.daub();
    sounds.daub();
    setMoveNote(null);
    setCelebration({ id: (celebration?.id ?? 0) + 1, text: 'SEALED!' });
  };

  // The grid and the list are two views of one board, so they share these.
  const squares = {
    board,
    bingoSquares: new Set(bingos.flat().filter((index) => !unswept.has(index))),
    // A tap never changes anything by itself. While the card is set up it opens the goal
    // editor; once sealed, a goal or a free square opens its details (where Done is).
    // Holding a square picks it up to move it, only while unsealed (`seal-the-card.md`).
    onPressSquare: (index: number) => {
      const square = board.squares[index];
      if (!sealed) setEditing(index);
      else if (square.title === '' && !isFree(square)) setMoveNote(BOARD_HINT.emptyOnSealed);
      else {
        setMoveNote(null);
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
        // The sign has had its moment: now, sometimes, Apple's "rate this app?". Sealing counts:
        // a filled card is real effort and a good feeling, and far sooner than a first bingo
        // (`docs/features/rating-prompt.md`). The wait in `askForRating` keeps it rare.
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
        <BoardTitle
          title={board.title ?? ''}
          fallback={defaultBoardTitle()}
          onChange={rename}
          sealed={sealed}
          onUnseal={() => {
            setMoveNote(null);
            unseal();
          }}
        />
        {/* The count, and on a sealed card its stamp at the end of the line, clear of the name. */}
        <View testID="progress-line" style={styles.progressLine}>
          <Text
            accessibilityLabel={progress.replace(' • ', ', ')}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[styles.progress, { color: palette.squareText }]}>
            {progress}
          </Text>
          {sealed && <SealedStamp />}
        </View>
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
            onMoveSquare={sealed ? undefined : (from, to) => void moveSquare(from, to)}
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
          onLift={sealed ? undefined : haptics.daub}
          onMoveSquare={sealed ? undefined : (from, to) => void moveSquare(from, to)}>
          {sign}
        </BoardGrid>
      )}

      <View style={styles.footer}>
        {/* A card the phone couldn't save says so here in both views, until it is saved; on the
            card, so does a move that couldn't happen. Both take the hint's place. */}
        {unsaved !== null && !holding ? (
          <Text accessibilityRole="alert" style={[styles.hint, { color: palette.squareText }]}>
            {SAVE_COPY[unsaved]}
          </Text>
        ) : view !== 'list' && moveNote !== null ? (
          <Text accessibilityRole="alert" style={[styles.hint, { color: palette.squareText }]}>
            {moveNote}
          </Text>
        ) : (
          <Text style={[styles.hint, { color: palette.textMuted }]}>
            {sealed
              ? BOARD_HINT.sealed
              : holding
                ? SEAL_COPY.sealing(empties)
                : view === 'list'
                  ? BOARD_HINT.unsealedList
                  : BOARD_HINT.unsealed}
          </Text>
        )}
        {/* Under the card and its hint: how the card is seen, then sealing it while it is set
            up, or printing and sharing it once it is sealed (nothing to print or share before). */}
        <View testID="board-controls" style={styles.controls}>
          <ViewSwitch view={view} onChange={setView} />
          {sealed ? (
            <>
              <PrintButton
                board={board}
                title={board.title ?? defaultBoardTitle()}
                photos={photos}
              />
              <ShareButton
                client={supabase}
                userId={userId}
                board={board}
                title={board.title ?? defaultBoardTitle()}
              />
            </>
          ) : (
            <SealButton
              empties={empties}
              onSeal={sealCard}
              onHolding={setHolding}
              onTick={haptics.daub}
            />
          )}
        </View>
      </View>

      {showing !== null && (
        <SquareDetails
          // A new visit to a square starts from the square as it is.
          key={showing}
          square={board.squares[showing]}
          index={showing}
          inBingo={bingos.flat().includes(showing)}
          onSave={(draft) => saveDetails(showing, draft)}
          onClose={() => setShowing(null)}
          photo={({ caption, onCaption }) => (
            <SquarePhoto
              photo={photos[showing]}
              busy={busy === showing}
              problem={problem}
              onTake={() => void add(showing, 'camera')}
              onChoose={() => void add(showing, 'library')}
              onRemove={() => {
                // The caption was the photo's: it goes with it, here and in the draft.
                remove(showing);
                setCaption(showing, '');
                onCaption('');
              }}
              caption={caption}
              onCaption={onCaption}
            />
          )}>
          {counts.has(showing) ? (
            <CheerList
              cheers={cheersAt(friendsCheers.cheers, showing)}
              names={friendsCheers.names}
            />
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
  // Its own line under the name; a long count shrinks to fit, the stamp keeping its size.
  progressLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: -2,
  },
  progress: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  // As wide as the card, so the stamp can give way on a narrow phone rather than spill off it.
  controls: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  list: { flex: 1, alignSelf: 'stretch' },
  moveNote: { fontFamily: fonts.semiBold, fontSize: 15, lineHeight: 19, paddingBottom: 8 },
  footer: { alignSelf: 'stretch', gap: 8, alignItems: 'center' },
  hint: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
});
