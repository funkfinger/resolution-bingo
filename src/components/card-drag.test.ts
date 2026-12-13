import { INNER_RULE } from '@/components/card-layout';

import { cardDropPlace, cardStep } from './card-drag';

const square = { width: 60, height: 80 };
const across = square.width + INNER_RULE;
const down = square.height + INNER_RULE;

describe('cardDropPlace', () => {
  it('stays put for a small wobble', () => {
    expect(cardDropPlace(12, 10, -15, square)).toBe(12);
  });

  it('lands on the square under the middle of the dragged one', () => {
    expect(cardDropPlace(12, across, 0, square)).toBe(13);
    expect(cardDropPlace(12, 0, -down, square)).toBe(7);
    expect(cardDropPlace(12, -2 * across + 20, 2 * down - 30, square)).toBe(20);
  });

  it('goes to the nearest square when dragged past the card', () => {
    expect(cardDropPlace(0, -500, -500, square)).toBe(0);
    expect(cardDropPlace(0, 2000, 2000, square)).toBe(24);
    expect(cardDropPlace(4, 900, 0, square)).toBe(4);
  });

  it('stays put before the card has been measured', () => {
    expect(cardDropPlace(6, 300, 300, { width: 0, height: 0 })).toBe(6);
  });
});

describe('cardStep', () => {
  it('goes one square each way', () => {
    expect(cardStep(12, 'moveUp')).toBe(7);
    expect(cardStep(12, 'moveDown')).toBe(17);
    expect(cardStep(12, 'moveLeft')).toBe(11);
    expect(cardStep(12, 'moveRight')).toBe(13);
  });

  it('goes nowhere off the card, or for anything else', () => {
    expect(cardStep(0, 'moveUp')).toBeNull();
    expect(cardStep(0, 'moveLeft')).toBeNull();
    expect(cardStep(24, 'moveDown')).toBeNull();
    expect(cardStep(24, 'moveRight')).toBeNull();
    expect(cardStep(5, 'activate')).toBeNull();
  });
});
