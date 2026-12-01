import { cardLayout, SHORTEST, TALLEST } from './card-layout';

const board = { columns: 5, rows: 5 };

describe('cardLayout', () => {
  it('draws square squares when no height is given', () => {
    // One row of four: 8pt of rule outside, three 3pt rules between.
    const side = (200 - 8 - 9) / 4;
    const { card, square } = cardLayout({ columns: 4, rows: 1, width: 200 });
    expect(square).toEqual({ width: side, height: side });
    expect(card.width).toBeCloseTo(200);
    expect(card.height).toBeCloseTo(8 + side);
  });

  it('gives a 390pt phone the squares the spec describes', () => {
    expect(cardLayout({ ...board, width: 348 }).square.width).toBeCloseTo(65.6);
  });

  it('fills the room it is given', () => {
    const { card, square } = cardLayout({ ...board, width: 348, height: 440 });
    expect(card.width).toBeCloseTo(348);
    expect(card.height).toBeCloseTo(440);
    expect(square.width).toBeCloseTo(65.6);
    expect(square.height).toBeCloseTo(84);
  });

  it.each([
    ['iPhone SE', 333, 340],
    ['iPhone 17', 360, 470],
    ['iPhone 17 Pro Max', 398, 566],
  ])('fills the room on an %s', (_name, width, height) => {
    expect(cardLayout({ ...board, width, height }).card.height).toBeCloseTo(height);
  });

  it('stops growing when squares would be more than half again as tall as wide', () => {
    const { card, square } = cardLayout({ ...board, width: 348, height: 900 });
    expect(square.height).toBeCloseTo(square.width * TALLEST);
    expect(card.height).toBeCloseTo(20 + 5 * square.height);
    expect(card.height).toBeLessThan(900);
  });

  it('gets narrower, not squashed, when there is too little height', () => {
    const { card, square } = cardLayout({ ...board, width: 1158, height: 260 });
    expect(card.height).toBeCloseTo(260);
    expect(square.height).toBeCloseTo(48);
    expect(square.height).toBeCloseTo(square.width * SHORTEST);
    expect(card.width).toBeCloseTo(20 + 5 * 64);
  });

  it('keeps its width while squares are no flatter than three quarters', () => {
    const height = 20 + 5 * 65.6 * 0.8;
    expect(cardLayout({ ...board, width: 348, height }).card.width).toBeCloseTo(348);
  });

  it('survives a width too small for its own rules', () => {
    expect(cardLayout({ ...board, width: 10, height: 10 })).toEqual({
      card: { width: 20, height: 20 },
      square: { width: 0, height: 0 },
    });
  });
});
