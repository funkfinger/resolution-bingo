/**
 * Paper confetti with weight: where each piece is at a moment, worked out from where it
 * started, so a drawing can ask for any moment in any order (`docs/features/animation.md`).
 *
 * A piece is thrown, then falls under gravity against air drag, so it slows to a steady
 * drift like paper instead of dropping like a stone. It spins as it goes and flutters: it
 * turns edge-on and back, which reads as a flat piece tumbling.
 *
 * `pieceAt` runs on the UI thread too (Reanimated), so it and what it calls are worklets.
 */

/** One piece, as thrown. Places are fractions of the area it falls over; speeds are points a second. */
export type Piece = {
  /** Where it starts, across (0 the left edge, 1 the right) and down (0 the top, 1 the bottom). */
  x: number;
  y: number;
  /** How it is thrown: points a second, right and down (up is negative). */
  vx: number;
  vy: number;
  /** Points a second, every second, pulling it down. */
  gravity: number;
  /** How hard the air slows it, each second. Falling, it settles at `gravity / drag`. */
  drag: number;
  width: number;
  height: number;
  /** Which of the three confetti colours: the dauber's, mustard, or the text's. */
  colour: 0 | 1 | 2;
  /** How it is turned at the start, in radians, and how fast it spins, radians a second. */
  turn: number;
  spin: number;
  /** How fast it flutters, radians a second. */
  flutter: number;
  /** When it is thrown and how long it is up, in milliseconds from the start of the celebration. */
  start: number;
  life: number;
};

/** A piece at one moment: its centre in points, how it is turned, and how it shows. */
export type Pose = {
  x: number;
  y: number;
  /** Radians. */
  angle: number;
  /** Between -1 and 1: its height as drawn, as a share of its real height. */
  flutter: number;
  opacity: number;
};

/** The last quarter of a piece's life is spent fading. */
const FADE_FROM = 0.75;

const HIDDEN: Pose = { x: 0, y: 0, angle: 0, flutter: 1, opacity: 0 };

/** Where `piece` is `ms` milliseconds into the celebration, over an area `width` by `height`. */
export function pieceAt(piece: Piece, ms: number, width: number, height: number): Pose {
  'worklet';
  const age = ms - piece.start;
  if (age < 0 || age > piece.life) return HIDDEN;
  const t = age / 1000;
  // Under drag the speed decays as e^(-drag t); gravity pulls it towards its falling speed.
  const travel = (1 - Math.exp(-piece.drag * t)) / piece.drag;
  const falling = piece.gravity / piece.drag;
  const through = age / piece.life;
  return {
    x: piece.x * width + piece.vx * travel,
    y: piece.y * height + falling * t + (piece.vy - falling) * travel,
    angle: piece.turn + piece.spin * t,
    flutter: Math.cos(piece.flutter * t),
    opacity: through > FADE_FROM ? (1 - through) / (1 - FADE_FROM) : 1,
  };
}

/** The same numbers every time, so the confetti and its tests are repeatable. */
function numbers(seed: number) {
  let state = seed;
  return (low: number, high: number) => {
    // mulberry32
    state = (state + 0x6d2b79f5) | 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    const unit = ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    return low + unit * (high - low);
  };
}

/** How many pieces a bingo and a blackout throw. */
export const BINGO_PIECES = 34;
export const BLACKOUT_PIECES = 60;

/**
 * A bingo: pieces let go just above the card, all across it, over the first two thirds of a
 * second, drifting down over it.
 */
export function bingoConfetti(count = BINGO_PIECES): Piece[] {
  const random = numbers(7);
  return Array.from({ length: count }, (_, k) => ({
    x: random(0, 1),
    y: -0.04,
    vx: random(-40, 40),
    vy: random(40, 140),
    gravity: 620,
    drag: 2.2,
    width: random(6, 10),
    height: random(4, 7),
    colour: (k % 3) as Piece['colour'],
    turn: random(0, Math.PI * 2),
    spin: random(-7, 7),
    flutter: random(5, 12),
    start: (k % 12) * 55,
    life: 1900,
  }));
}

/**
 * A blackout: pieces thrown up and in from the card's two lower corners, in three bursts, so
 * they arc over the card and come down across it.
 */
export function blackoutConfetti(count = BLACKOUT_PIECES): Piece[] {
  const random = numbers(11);
  return Array.from({ length: count }, (_, k) => {
    const left = k % 2 === 0;
    // Up and towards the middle: about 60 degrees above the floor.
    const angle = random(-1.25, -0.85);
    const speed = random(650, 1000);
    return {
      x: left ? 0.04 : 0.96,
      y: 1,
      vx: (left ? 1 : -1) * Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      gravity: 900,
      drag: 1.6,
      width: random(6, 10),
      height: random(4, 7),
      colour: (k % 3) as Piece['colour'],
      turn: random(0, Math.PI * 2),
      spin: random(-9, 9),
      flutter: random(6, 14),
      start: (Math.floor(k / 2) % 3) * 280,
      life: 2000,
    };
  });
}
