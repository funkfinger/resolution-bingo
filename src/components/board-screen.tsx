import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useUserId } from '@/account/use-user-id';
import { completedCount, findBingos, goalCount, isBlackout, isFree } from '@/board/board';
import { useBoard } from '@/board/use-board';
import { useBoardView } from '@/board/use-board-view';
import { BoardBanner, progressLine } from '@/components/board-banner';
import { BoardGrid } from '@/components/board-grid';
import { BoardList } from '@/components/board-list';
import { SquareEditor } from '@/components/square-editor';
import { ViewSwitch } from '@/components/view-switch';
import { fonts, usePalette } from '@/theme';

export function bingoMessage(bingoCount: number, blackout: boolean): string | null {
  if (blackout) return 'Blackout!';
  if (bingoCount === 0) return null;
  return bingoCount === 1 ? "That's a bingo!" : `${bingoCount} bingos!`;
}

export function BoardScreen() {
  const palette = usePalette();
  const userId = useUserId(supabase);
  const { board, setTitle, toggle, setFree } = useBoard(userId);
  const { view, setView } = useBoardView();
  const [editing, setEditing] = useState<number | null>(null);

  if (board === null || view === null) {
    return (
      <View style={[styles.loading, { backgroundColor: palette.background }]}>
        <ActivityIndicator accessibilityLabel="Loading your board" />
      </View>
    );
  }

  const bingos = findBingos(board);
  const message = bingoMessage(bingos.length, isBlackout(board));
  const progress = progressLine({
    done: completedCount(board),
    goals: goalCount(board),
    bingos: bingos.length,
  });
  // The grid and the list are two views of one board, so they share these.
  const squares = {
    board,
    bingoSquares: new Set(bingos.flat()),
    // Only a goal can be marked done; an empty or free square opens the editor.
    onPressSquare: (index: number) =>
      board.squares[index].title === '' ? setEditing(index) : toggle(index),
    onLongPressSquare: setEditing,
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: palette.background }]}>
      <BoardBanner />
      <View style={styles.bar}>
        <Text
          accessibilityLabel={progress.replace(' • ', ', ')}
          style={[styles.progress, { color: palette.squareText }]}>
          {progress}
        </Text>
        <ViewSwitch view={view} onChange={setView} />
      </View>

      {view === 'list' ? <BoardList {...squares} /> : <BoardGrid {...squares} />}

      <View style={styles.footer}>
        {message !== null && (
          <Text accessibilityLiveRegion="polite" style={[styles.bingo, { color: palette.accent }]}>
            {message}
          </Text>
        )}
        <Text style={[styles.hint, { color: palette.textMuted }]}>
          Tap a goal to daub it done. Hold to edit.
        </Text>
      </View>

      {editing !== null && (
        <SquareEditor
          initialTitle={board.squares[editing].title}
          taken={board.squares.map((square) => square.title)}
          free={isFree(board.squares[editing])}
          onSetFree={(free) => {
            setFree(editing, free);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
          onSave={(title) => {
            setTitle(editing, title);
            setEditing(null);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // 21pt side margins: the card is 348pt wide on a 390pt phone.
  screen: {
    flex: 1,
    paddingHorizontal: 21,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 12,
    alignItems: 'center',
  },
  bar: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12 },
  progress: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 13,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  footer: { alignSelf: 'stretch', gap: 8, alignItems: 'center' },
  bingo: { fontFamily: fonts.display, fontSize: 34, transform: [{ rotate: '-3deg' }] },
  hint: { fontFamily: fonts.body, fontSize: 15, textAlign: 'center' },
});
