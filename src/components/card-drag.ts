import { BOARD_SIZE } from '@/board/board';
import { INNER_RULE, type Size } from '@/components/card-layout';

/**
 * Where a square picked up on the card lands: the square under its middle once it has been
 * dragged `dx`, `dy` points. Past the card's edge it lands on the nearest square there.
 */
export function cardDropPlace(
  from: number,
  dx: number,
  dy: number,
  square: Size,
  columns = BOARD_SIZE,
  rows = BOARD_SIZE,
): number {
  if (square.width <= 0 || square.height <= 0) return from;
  const across = square.width + INNER_RULE;
  const down = square.height + INNER_RULE;
  const clamp = (value: number, most: number) => Math.min(most, Math.max(0, value));
  const column = clamp((from % columns) + Math.round(dx / across), columns - 1);
  const row = clamp(Math.floor(from / columns) + Math.round(dy / down), rows - 1);
  return row * columns + column;
}

/** The square one step away for VoiceOver's move actions, or null at the card's edge. */
export function cardStep(
  from: number,
  action: string,
  columns = BOARD_SIZE,
  rows = BOARD_SIZE,
): number | null {
  const column = from % columns;
  const row = Math.floor(from / columns);
  if (action === 'moveLeft') return column > 0 ? from - 1 : null;
  if (action === 'moveRight') return column < columns - 1 ? from + 1 : null;
  if (action === 'moveUp') return row > 0 ? from - columns : null;
  if (action === 'moveDown') return row < rows - 1 ? from + columns : null;
  return null;
}
