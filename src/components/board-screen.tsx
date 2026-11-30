import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/account/supabase';
import { useUserId } from '@/account/use-user-id';
import { completedCount, findBingos, goalCount, isBlackout, isFree } from '@/board/board';
import { useBoard } from '@/board/use-board';
import { AccountBar } from '@/components/account-bar';
import { BoardGrid } from '@/components/board-grid';
import { SquareEditor } from '@/components/square-editor';
import { usePalette } from '@/theme';

export function bingoMessage(bingoCount: number, blackout: boolean): string | null {
  if (blackout) return 'Blackout! You did everything!';
  if (bingoCount === 0) return null;
  return bingoCount === 1 ? 'Bingo!' : `Bingo! ${bingoCount} lines`;
}

export function BoardScreen() {
  const palette = usePalette();
  const userId = useUserId(supabase);
  const { board, setTitle, toggle, setFree } = useBoard(userId);
  const [editing, setEditing] = useState<number | null>(null);

  if (board === null) {
    return (
      <View style={[styles.loading, { backgroundColor: palette.background }]}>
        <ActivityIndicator accessibilityLabel="Loading your board" />
      </View>
    );
  }

  const bingos = findBingos(board);
  const message = bingoMessage(bingos.length, isBlackout(board));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>
          My Bingo Board
        </Text>
        <Text style={[styles.progress, { color: palette.textMuted }]}>
          {completedCount(board)} of {goalCount(board)} done
        </Text>
      </View>

      <BoardGrid
        board={board}
        bingoSquares={new Set(bingos.flat())}
        onPressSquare={(index) =>
          board.squares[index].title === '' ? setEditing(index) : toggle(index)
        }
        onLongPressSquare={setEditing}
      />

      <View style={styles.footer}>
        {message !== null && (
          <Text accessibilityLiveRegion="polite" style={[styles.bingo, { color: palette.accent }]}>
            {message}
          </Text>
        )}
        <Text style={[styles.hint, { color: palette.textMuted }]}>
          Tap a square to add a goal or mark it done. Hold to edit.
        </Text>
        <AccountBar client={supabase} userId={userId} />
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
  screen: { flex: 1, padding: 16, gap: 16, alignItems: 'center' },
  header: { alignSelf: 'stretch', gap: 4 },
  heading: { fontSize: 28, fontWeight: '800' },
  progress: { fontSize: 15 },
  footer: { alignSelf: 'stretch', gap: 8, alignItems: 'center' },
  bingo: { fontSize: 26, fontWeight: '800' },
  hint: { fontSize: 13, textAlign: 'center' },
});
