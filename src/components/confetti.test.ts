import {
  BINGO_PIECES,
  BLACKOUT_PIECES,
  bingoConfetti,
  blackoutConfetti,
  pieceAt,
  type Piece,
} from './confetti';

const WIDTH = 300;
const HEIGHT = 400;

/** A piece let go at the top left, still, at the start. */
const dropped: Piece = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  gravity: 600,
  drag: 2,
  width: 8,
  height: 5,
  colour: 0,
  turn: 0,
  spin: 3,
  flutter: 10,
  start: 100,
  life: 2000,
};

describe('pieceAt', () => {
  it('hides a piece before it is thrown and after its life', () => {
    expect(pieceAt(dropped, 50, WIDTH, HEIGHT).opacity).toBe(0);
    expect(pieceAt(dropped, 2101, WIDTH, HEIGHT).opacity).toBe(0);
  });

  it('starts where it was put, as a share of the area', () => {
    const pose = pieceAt({ ...dropped, x: 0.5, y: 0.25 }, 100, WIDTH, HEIGHT);
    expect(pose).toMatchObject({ x: 150, y: 100, opacity: 1, flutter: 1 });
  });

  it('falls ever faster, but never faster than the air lets it', () => {
    const y = (ms: number) => pieceAt(dropped, ms + 100, WIDTH, HEIGHT).y;
    const early = y(200) - y(100);
    const late = y(1900) - y(1800);
    expect(late).toBeGreaterThan(early);
    // Its settled speed, gravity over drag, is 300 points a second: 30 in a tenth.
    expect(late).toBeLessThanOrEqual(30);
    expect(late).toBeGreaterThan(29);
  });

  it('slows a throw sideways, as paper does', () => {
    const thrown = { ...dropped, vx: 200, gravity: 0 };
    const x = (ms: number) => pieceAt(thrown, ms + 100, WIDTH, HEIGHT).x;
    expect(x(1000)).toBeCloseTo((200 * (1 - Math.exp(-2))) / 2);
    expect(x(1000) - x(900)).toBeLessThan(x(100) - x(0));
  });

  it('spins and flutters as it goes', () => {
    const pose = pieceAt(dropped, 600, WIDTH, HEIGHT);
    expect(pose.angle).toBeCloseTo(1.5);
    expect(pose.flutter).toBeCloseTo(Math.cos(5));
  });

  it('fades over the last quarter of its life', () => {
    expect(pieceAt(dropped, 100 + 1500, WIDTH, HEIGHT).opacity).toBe(1);
    expect(pieceAt(dropped, 100 + 1750, WIDTH, HEIGHT).opacity).toBeCloseTo(0.5);
    expect(pieceAt(dropped, 100 + 2000, WIDTH, HEIGHT).opacity).toBe(0);
  });
});

describe('the confetti thrown', () => {
  it('is the same every time', () => {
    expect(bingoConfetti()).toEqual(bingoConfetti());
    expect(blackoutConfetti()).toEqual(blackoutConfetti());
  });

  it('is gone before the sign is (2.6 s)', () => {
    for (const piece of [...bingoConfetti(), ...blackoutConfetti()]) {
      expect(piece.start + piece.life).toBeLessThanOrEqual(2600);
    }
  });

  it('for a bingo, drifts down over the whole card from just above it', () => {
    const pieces = bingoConfetti();
    expect(pieces).toHaveLength(BINGO_PIECES);
    expect(pieces.every((piece) => piece.y < 0 && piece.vy > 0)).toBe(true);
    expect(Math.min(...pieces.map((piece) => piece.x))).toBeLessThan(0.15);
    expect(Math.max(...pieces.map((piece) => piece.x))).toBeGreaterThan(0.85);
    expect(new Set(pieces.map((piece) => piece.colour))).toEqual(new Set([0, 1, 2]));
  });

  it('for a blackout, is thrown up and inwards from both lower corners', () => {
    const pieces = blackoutConfetti();
    expect(pieces).toHaveLength(BLACKOUT_PIECES);
    const left = pieces.filter((piece) => piece.x < 0.5);
    const right = pieces.filter((piece) => piece.x > 0.5);
    expect(left).toHaveLength(BLACKOUT_PIECES / 2);
    expect(left.every((piece) => piece.y === 1 && piece.vy < 0 && piece.vx > 0)).toBe(true);
    expect(right.every((piece) => piece.y === 1 && piece.vy < 0 && piece.vx < 0)).toBe(true);
    // It goes up over the card before it comes down.
    const highest = Math.min(
      ...pieces.map((piece) => pieceAt(piece, piece.start + 400, WIDTH, HEIGHT).y),
    );
    expect(highest).toBeLessThan(HEIGHT / 2);
  });
});
