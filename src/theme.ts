import { useColorScheme } from 'react-native';

// The "Vintage card" style: see docs/design/design-spec.md.
export const palettes = {
  light: {
    background: '#F3E9D2',
    /** Behind the board, as a grid or a list, so its squares and rows read as lighter paper. */
    backgroundDeep: '#E4D5B5',
    text: '#2A1A14',
    textMuted: '#6B4A3F',
    square: '#F3E9D2',
    /** The card's rules: the grid is drawn as squares on a backing of this colour. */
    squareBorder: '#B3261E',
    squareText: '#B3261E',
    squareEmptyText: '#A14A40',
    squarePressed: '#E6D9BC',
    /** The dauber blot on a done goal, not a square fill. */
    done: '#B3261E',
    doneText: '#F3E9D2',
    /** The square background behind the blot on a completed line. */
    bingo: '#E9B44C',
    bingoText: '#2A1A14',
    accent: '#B3261E',
    accentText: '#F3E9D2',
    /** A friend's dauber blot. It is the only thing that differs on a friend's card. */
    friendDone: '#1F4E79',
    /** A done goal's words on a friend's blot. */
    friendDoneText: '#F3E9D2',
    overlay: 'rgba(42, 26, 20, 0.5)',
  },
  dark: {
    background: '#12332B',
    // Not chosen by design yet: a deeper bottle green, standing in.
    backgroundDeep: '#0B241E',
    text: '#F0E2C4',
    textMuted: '#C4CDB4',
    square: '#12332B',
    squareBorder: '#F0E2C4',
    squareText: '#F0E2C4',
    squareEmptyText: '#C4CDB4',
    squarePressed: '#1B4439',
    done: '#FF6A4D',
    doneText: '#0B241E',
    bingo: '#E9B44C',
    bingoText: '#2A1A14',
    accent: '#FF6A4D',
    accentText: '#0B241E',
    friendDone: '#1F4E79',
    friendDoneText: '#F3E9D2',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type Palette = { [K in keyof typeof palettes.light]: string };

/** The light colours whatever the phone is set to: for paper (`board-print.ts`). */
export const lightPalette: Palette = palettes.light;

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}

/**
 * Font family names, as loaded in `src/app/_layout.tsx`. Each weight is its
 * own family, so pick one of these and never set `fontWeight` beside it.
 */
export const fonts = {
  /** Alfa Slab One: the banner letters and the bingo message. */
  display: 'AlfaSlabOne_400Regular',
  body: 'BarlowCondensed_500Medium',
  semiBold: 'BarlowCondensed_600SemiBold',
  bold: 'BarlowCondensed_700Bold',
  boldItalic: 'BarlowCondensed_700Bold_Italic',
} as const;
