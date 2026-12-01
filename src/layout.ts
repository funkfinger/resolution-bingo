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
