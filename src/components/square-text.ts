/**
 * How a goal is set inside a square. The square is a fixed box, so the size
 * comes from the goal's length (docs/design/design-spec.md) and anything
 * that still doesn't fit is cut off with an ellipsis.
 */
export type SquareTextFit = { fontSize: number; lineHeight: number; lines: number };

/**
 * `longestWord` is the longest word that still fits across a square at that
 * size; a longer one drops to the next size down so it isn't broken mid-word.
 */
const STEPS: readonly { upTo: number; longestWord: number; fontSize: number; lines: number }[] = [
  { upTo: 12, longestWord: 7, fontSize: 18, lines: 2 },
  { upTo: 28, longestWord: 8, fontSize: 15.5, lines: 3 },
  { upTo: 44, longestWord: 10, fontSize: 13.5, lines: 4 },
  { upTo: Infinity, longestWord: Infinity, fontSize: 12, lines: 4 },
];

const LINE_HEIGHT = 1.05;

export function squareTextFit(title: string): SquareTextFit {
  const text = title.trim();
  const longestWord = Math.max(...text.split(/\s+/).map((word) => word.length));
  // The last step takes everything, so there is always a match.
  const step =
    STEPS.find(
      (candidate) => text.length <= candidate.upTo && longestWord <= candidate.longestWord,
    ) ?? STEPS[STEPS.length - 1];
  return {
    fontSize: step.fontSize,
    lineHeight: Math.round(step.fontSize * LINE_HEIGHT * 10) / 10,
    lines: step.lines,
  };
}

/** The dauber blot is turned a little differently on each square, in degrees. */
const BLOT_TURNS = [-8, 5, 12, -4] as const;

export function blotRotation(index: number): number {
  return BLOT_TURNS[index % BLOT_TURNS.length];
}
