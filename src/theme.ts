import { useColorScheme } from 'react-native';

const palettes = {
  light: {
    background: '#FFF9F0',
    text: '#2B2118',
    textMuted: '#7A6A5C',
    square: '#FFFFFF',
    squareBorder: '#E8DCCB',
    squareEmptyText: '#B8A998',
    done: '#FFD166',
    doneText: '#2B2118',
    bingo: '#EF476F',
    bingoText: '#FFFFFF',
    accent: '#EF476F',
    overlay: 'rgba(0,0,0,0.4)',
  },
  dark: {
    background: '#1B1612',
    text: '#FFF4E6',
    textMuted: '#B3A392',
    square: '#2A221C',
    squareBorder: '#3D3229',
    squareEmptyText: '#6E5F52',
    done: '#C9962B',
    doneText: '#1B1612',
    bingo: '#EF476F',
    bingoText: '#FFFFFF',
    accent: '#FF6B8B',
    overlay: 'rgba(0,0,0,0.6)',
  },
} as const;

export type Palette = { [K in keyof typeof palettes.light]: string };

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;
}
