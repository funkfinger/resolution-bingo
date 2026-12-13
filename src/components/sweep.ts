import { BOARD_SIZE, findBingos, isBlackout, type Board } from '@/board/board';

/**
 * The mustard sweep (`docs/design/design-spec.md`, Celebrations; `docs/features/animation.md`):
 * after the last daub of a line settles, mustard fills in behind the daubers one square at a
 * time along the line, and each dauber bounces as it is reached. A blackout floods the card
 * row by row instead.
 */

/** How long after the last daub settles the sweep starts. */
export const SWEEP_START_MS = 200;
/** Between one square of a line and the next. */
export const SWEEP_STEP_MS = 60;
/** Between one row of a blackout and the next. */
export const FLOOD_ROW_MS = 80;
/** How long a dauber's bounce takes. */
export const BOUNCE_MS = 260;

/** A square turning mustard, `at` milliseconds into the sweep. */
export type SweepStep = { index: number; at: number };

/**
 * Which squares turn mustard going from `before` to `after`, and when, earliest first.
 * Squares already mustard (on a line finished before) are not swept again.
 */
export function sweepOrder(before: Board, after: Board): SweepStep[] {
  const old = findBingos(before);
  const mustard = new Set(old.flat());
  if (isBlackout(after) && !isBlackout(before)) {
    return after.squares
      .map((_, index) => index)
      .filter((index) => !mustard.has(index))
      .map((index) => ({ index, at: Math.floor(index / BOARD_SIZE) * FLOOD_ROW_MS }));
  }
  const oldLines = new Set(old.map((line) => line.join()));
  const when = new Map<number, number>();
  for (const line of findBingos(after)) {
    if (oldLines.has(line.join())) continue;
    line.forEach((index, k) => {
      if (mustard.has(index)) return;
      const at = k * SWEEP_STEP_MS;
      const earlier = when.get(index);
      if (earlier === undefined || at < earlier) when.set(index, at);
    });
  }
  return [...when]
    .map(([index, at]) => ({ index, at }))
    .sort((a, b) => a.at - b.at || a.index - b.index);
}

/** When the last square of a sweep has turned and bounced. */
export function sweepEnd(steps: readonly SweepStep[]): number {
  return steps.reduce((last, step) => Math.max(last, step.at), 0) + BOUNCE_MS;
}
