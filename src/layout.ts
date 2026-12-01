import { useWindowDimensions } from 'react-native';

/**
 * The widest phone the screens were drawn for (an iPhone Pro Max). On anything
 * wider, such as an iPad, every screen lays out as it would at this width and
 * sits in the middle, so the card and the text never stretch.
 */
export const PHONE_WIDTH = 440;

/**
 * The room to leave on each side of a window so what is between is no wider
 * than a phone. Nothing on a phone. A screen adds this to its usual side padding.
 */
export function wideMargin(windowWidth: number): number {
  return Math.max(0, Math.floor((windowWidth - PHONE_WIDTH) / 2));
}

/** `wideMargin` for the window the app is in now; follows rotation and resizing. */
export function useWideMargin(): number {
  return wideMargin(useWindowDimensions().width);
}

/**
 * How wide the board screen's column is. The card grows down the screen, and
 * a square is only so much taller than it is wide (`TALLEST` in
 * `card-layout.ts`), so on a tall window a phone-wide card would stop short.
 * Half the window's height is about the width at which the card reaches the
 * bottom; never narrower than a phone's column, never wider than the window.
 * On every phone this is the window's own width.
 */
export function boardColumn(windowWidth: number, windowHeight: number): number {
  return Math.min(windowWidth, Math.max(PHONE_WIDTH, Math.round(windowHeight / 2)));
}

/** The room on each side of the board screen's column, as `wideMargin` is for other screens. */
export function useBoardMargin(): number {
  const { width, height } = useWindowDimensions();
  return Math.max(0, Math.floor((width - boardColumn(width, height)) / 2));
}
