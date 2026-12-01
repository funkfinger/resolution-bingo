import * as Print from 'expo-print';
import { Alert, Platform, Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { completedCount, type Board } from '@/board/board';
import { boardPrintHtml } from '@/board/board-print';
import { usePalette } from '@/theme';

/** What the question before printing says. */
export const PRINT_COPY = {
  title: 'Print your card',
  ask: 'Print it with your daubs on, or clean, to daub by hand?',
  daubed: 'With my daubs',
  clean: 'Clean card',
  cancel: 'Not now',
} as const;

/**
 * Opens the phone's print dialog with the board as a one-page card. On iOS
 * the same dialog saves a PDF.
 */
export async function printBoard(board: Board, title: string, daubed: boolean): Promise<void> {
  try {
    await Print.printAsync({ html: boardPrintHtml(board, title, { daubed }) });
  } catch {
    // On iOS, closing the dialog without printing is reported as a failure.
    // It can't be told apart from a real one, and the dialog shows its own
    // errors, so there is nothing for the app to say.
  }
}

type Props = {
  board: Board;
  /** The board's name as shown in the header, default included. */
  title: string;
};

/**
 * The printer button in the board's header. With goals done it asks first
 * whether to print the daubs; with none there is nothing to choose.
 */
export function PrintButton({ board, title }: Props) {
  const palette = usePalette();
  // On the web the print call prints the page on screen, not the card.
  if (Platform.OS === 'web') return null;

  const onPress = () => {
    if (completedCount(board) === 0) {
      void printBoard(board, title, false);
      return;
    }
    Alert.alert(PRINT_COPY.title, PRINT_COPY.ask, [
      { text: PRINT_COPY.daubed, onPress: () => void printBoard(board, title, true) },
      { text: PRINT_COPY.clean, onPress: () => void printBoard(board, title, false) },
      { text: PRINT_COPY.cancel, style: 'cancel' },
    ]);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Print your board"
      accessibilityHint="Opens the print dialog, where you can also save a PDF"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.square, borderColor: palette.squareBorder },
        pressed && styles.pressed,
      ]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" testID="print-icon">
        <Path
          d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z"
          fill="none"
          stroke={palette.squareText}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // As tall as the Board / List switch beside it, with the same 2pt rule.
  button: { width: 48, height: 48, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
