import { blotInsetY, blotRotation, squareTextFit, textWidth } from './square-text';

// Squares as the board draws them (see card-layout): the old square one on a
// 390pt phone, then an iPhone SE, an iPhone 17 and an iPhone 17 Pro Max.
const square = { width: 65.6, height: 65.6 };
const se = { width: 62.6, height: 66.6 };
const tall = { width: 68, height: 91.8 };
const tallest = { width: 75.6, height: 106.8 };

describe('textWidth', () => {
  it('knows narrow letters from wide ones', () => {
    expect(textWidth('ill')).toBeLessThan(textWidth('nap'));
    expect(textWidth('nap')).toBeLessThan(textWidth('mmm'));
  });

  it('never comes out narrower than the font sets a word', () => {
    // Barlow Condensed Bold's own advance widths, in ems.
    expect(textWidth('lighthouse')).toBeGreaterThan(3.79);
    expect(textWidth('marshmallows')).toBeGreaterThan(5.31);
    expect(textWidth('planetarium')).toBeGreaterThan(4.39);
    // And not so much wider that a size is lost for nothing.
    expect(textWidth('lighthouse')).toBeLessThan(3.79 * 1.08);
  });

  it('gives an emoji more room than a letter', () => {
    expect(textWidth('🎳')).toBeGreaterThan(textWidth('M'));
  });
});

describe('squareTextFit', () => {
  it.each(['Nap', 'Fly a kite', 'Go bowling', 'Go 🎳 bowling'])(
    'sets a short goal at the largest size: %s',
    (title) => {
      expect(squareTextFit(title, square).fontSize).toBe(18);
    },
  );

  it.each([
    ['Visit a lighthouse', 14],
    ['Throw a party for no reason', 15],
    ['See a planetarium show', 12],
  ])('drops a size rather than break a word or lose a line: %s', (title, fontSize) => {
    expect(squareTextFit(title, square).fontSize).toBe(fontSize);
  });

  it('never sets a word wider than the square, on any phone', () => {
    for (const title of ['Visit a lighthouse', 'Go ziplining', 'See a planetarium']) {
      for (const size of [square, se, tall, tallest]) {
        const { fontSize } = squareTextFit(title, size);
        const longest = Math.max(...title.split(' ').map(textWidth));
        expect(longest * fontSize).toBeLessThanOrEqual(size.width - 8);
      }
    }
  });

  it('uses a taller square for larger type', () => {
    for (const title of ['Visit a lighthouse', 'Throw a party for no reason']) {
      const sizes = [square, tall, tallest].map((size) => squareTextFit(title, size).fontSize);
      expect(sizes[1]).toBeGreaterThan(sizes[0]);
      expect(sizes[2]).toBeGreaterThanOrEqual(sizes[1]);
    }
    expect(squareTextFit('Throw a party for no reason', tallest).fontSize).toBe(18);
  });

  it('and for more lines, so a long goal that was cut off now fits', () => {
    const long = 'Cook through five recipes from the book on the shelf';
    expect(squareTextFit(long, square)).toMatchObject({ fontSize: 12, lines: 4 });
    expect(squareTextFit(long, tall)).toMatchObject({ fontSize: 12, lines: 5 });
    expect(squareTextFit(long, tallest)).toMatchObject({ fontSize: 13, lines: 5 });
  });

  it('goes below 12pt only to keep a long word whole', () => {
    expect(squareTextFit('Roast marshmallows', square).fontSize).toBe(10);
    expect(squareTextFit('Roast marshmallows', tallest).fontSize).toBe(12);
    // Plenty of words, none of them long: cut off at 12pt, not shrunk.
    expect(squareTextFit('x '.repeat(100), square)).toMatchObject({ fontSize: 12, lines: 4 });
  });

  it('gives up on a word no size can hold', () => {
    expect(squareTextFit('Supercalifragilisticexpialidocious', square).fontSize).toBe(12);
  });

  it('lets a goal have every line the square holds', () => {
    expect(squareTextFit('Nap', square).lines).toBe(2);
    expect(squareTextFit('Nap', tallest).lines).toBe(4);
    expect(squareTextFit('Nap', { width: 60, height: 10 }).lines).toBe(1);
  });

  it('ignores spaces around the goal, and an empty one', () => {
    expect(squareTextFit('  Fly a kite  ', square).fontSize).toBe(18);
    expect(squareTextFit('', square).fontSize).toBe(18);
  });

  it('keeps lines tight', () => {
    expect(squareTextFit('Fly a kite', square).lineHeight).toBeCloseTo(18.9);
    expect(squareTextFit('x '.repeat(100), square).lineHeight).toBeCloseTo(12.6);
  });
});

describe('blotRotation', () => {
  it('cycles through four turns', () => {
    expect([0, 1, 2, 3, 4, 24].map(blotRotation)).toEqual([-8, 5, 12, -4, -8, -8]);
  });
});

describe('blotInsetY', () => {
  it('is 2pt on a square square, as on every side', () => {
    expect(blotInsetY(square)).toBeCloseTo(2);
  });

  it('grows on a tall square, so the blot is at most a quarter taller than wide', () => {
    const inset = blotInsetY(tallest);
    expect(tallest.height - 2 * inset).toBeCloseTo((tallest.width - 4) * 1.25);
  });

  it('stays 2pt on a square wider than tall', () => {
    expect(blotInsetY({ width: 64, height: 48 })).toBeCloseTo(2);
  });
});
