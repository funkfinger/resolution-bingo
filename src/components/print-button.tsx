import * as Print from 'expo-print';
import { Alert, Platform, Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { completedCount, isCompleted, type Board } from '@/board/board';
import { boardPrintHtml } from '@/board/board-print';
import { printPicture, type PrintPicture } from '@/photo/camera';
import type { ShownPhotos } from '@/photo/photo-sync';
import { usePalette } from '@/theme';

/** What the question before printing says. */
export const PRINT_COPY = {
  title: 'Print your card',
  /** With a goal done. */
  ask: 'With your daubs on, or clean, to daub by hand? Black and white saves ink.',
  /** With nothing done yet. */
  askLook: 'In colour, or in black and white to save ink?',
  colourDaubed: 'Colour, with my daubs',
  colourClean: 'Colour, clean',
  blackDaubed: 'Black and white, with my daubs',
  blackClean: 'Black and white, clean',
  colour: 'Colour',
  black: 'Black and white',
  cancel: 'Not now',
} as const;

/** How a card is printed: with its daubs or clean, in colour or black and white. */
export type PrintLook = { daubed: boolean; colour: boolean };

/**
 * The photos on done goals, each made small and ready for the page. The
 * phone's own copy first, then the account's. One that can't be made ready
 * is left out: the goal is then printed with its daub, as before.
 */
export async function photosForPrint(
  board: Board,
  photos: ShownPhotos,
  picture: PrintPicture,
): Promise<Record<number, string>> {
  const ready: Record<number, string> = {};
  await Promise.all(
    Object.entries(photos).map(async ([key, photo]) => {
      const index = Number(key);
      const square = board.squares[index];
      // A photo on a goal since marked not done is kept, hidden. Not printed either.
      if (square === undefined || !isCompleted(square)) return;
      for (const uri of [photo.uri, photo.spare?.uri]) {
        if (uri === undefined) continue;
        try {
          ready[index] = await picture(uri);
          return;
        } catch {
          // Try the other copy, if there is one.
        }
      }
    }),
  );
  return ready;
}

/**
 * Opens the phone's print dialog with the board as a one-page card. On iOS
 * the same dialog saves a PDF. A daubed card has the photos on its done goals.
 */
export async function printBoard(
  board: Board,
  title: string,
  { daubed, colour }: PrintLook,
  photos: ShownPhotos = {},
  picture: PrintPicture = printPicture,
): Promise<void> {
  try {
    const pictures = daubed ? await photosForPrint(board, photos, picture) : {};
    await Print.printAsync({
      html: boardPrintHtml(board, title, {
        daubed,
        colour,
        photos: pictures,
        ios: Platform.OS === 'ios',
      }),
    });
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
  /** The photos on the card. A daubed card is printed with them. */
  photos?: ShownPhotos;
  /** Tests pass a fake. */
  picture?: PrintPicture;
};

/**
 * The printer button in the board's header. It asks first: colour or black and white and, with
 * goals done, whether to print the daubs. One question, so printing stays one more tap.
 */
export function PrintButton({ board, title, photos, picture }: Props) {
  const palette = usePalette();
  // On the web the print call prints the page on screen, not the card.
  if (Platform.OS === 'web') return null;

  const print = (look: PrintLook) => () => void printBoard(board, title, look, photos, picture);
  const onPress = () => {
    // Nothing done: nothing to daub, so only colour or black and white.
    if (completedCount(board) === 0) {
      Alert.alert(PRINT_COPY.title, PRINT_COPY.askLook, [
        { text: PRINT_COPY.colour, onPress: print({ daubed: false, colour: true }) },
        { text: PRINT_COPY.black, onPress: print({ daubed: false, colour: false }) },
        { text: PRINT_COPY.cancel, style: 'cancel' },
      ]);
      return;
    }
    Alert.alert(PRINT_COPY.title, PRINT_COPY.ask, [
      { text: PRINT_COPY.colourDaubed, onPress: print({ daubed: true, colour: true }) },
      { text: PRINT_COPY.colourClean, onPress: print({ daubed: false, colour: true }) },
      { text: PRINT_COPY.blackDaubed, onPress: print({ daubed: true, colour: false }) },
      { text: PRINT_COPY.blackClean, onPress: print({ daubed: false, colour: false }) },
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
