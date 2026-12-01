import { blotRotation, squareTextFit } from './square-text';

describe('squareTextFit', () => {
  // Words of five letters, so only the goal's length decides.
  const words = (length: number) =>
    'abcde '.repeat(20).slice(0, length).trimEnd().padEnd(length, 'x');

  it.each([
    [10, 18, 2],
    [12, 18, 2],
    [13, 15.5, 3],
    [28, 15.5, 3],
    [29, 13.5, 4],
    [44, 13.5, 4],
    [45, 12, 4],
    [60, 12, 4],
    [200, 12, 4],
  ])('sets a goal of %i characters at %fpt on up to %i lines', (length, fontSize, lines) => {
    expect(squareTextFit(words(length))).toMatchObject({ fontSize, lines });
  });

  it.each([
    ['Fly a kite', 18],
    ['Go bowling', 18],
    ['Try pottery', 18],
    ['Go kayaking', 15.5],
    ['Go ziplining', 13.5],
    ['Visit a lighthouse', 13.5],
    ['See a planetarium', 12],
  ])('drops a size rather than break a long word: %s', (title, fontSize) => {
    expect(squareTextFit(title).fontSize).toBe(fontSize);
  });

  it('ignores spaces around the goal', () => {
    expect(squareTextFit('  Fly a kite  ').fontSize).toBe(18);
  });

  it('keeps lines tight', () => {
    expect(squareTextFit('Fly a kite').lineHeight).toBeCloseTo(18.9);
    expect(squareTextFit('abcde '.repeat(9)).lineHeight).toBeCloseTo(12.6);
  });
});

describe('blotRotation', () => {
  it('cycles through four turns', () => {
    expect([0, 1, 2, 3, 4, 24].map(blotRotation)).toEqual([-8, 5, 12, -4, -8, -8]);
  });
});
