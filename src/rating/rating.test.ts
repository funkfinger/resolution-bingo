import AsyncStorage from '@react-native-async-storage/async-storage';

import { askForRating, RATING_STORAGE_KEY, RATING_WAIT_DAYS, timeToAsk } from './rating';
import { type Reviews } from './reviews';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2027, 0, 15);

function fake(available = true) {
  const reviews = {
    available: jest.fn(() => Promise.resolve(available)),
    ask: jest.fn(() => Promise.resolve()),
  } satisfies Reviews;
  return reviews;
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('timeToAsk', () => {
  it('is yes when this phone has never asked', () => {
    expect(timeToAsk(null, NOW)).toBe(true);
  });

  it('is no until the wait is over', () => {
    expect(timeToAsk(NOW - DAY, NOW)).toBe(false);
    expect(timeToAsk(NOW - (RATING_WAIT_DAYS * DAY - 1), NOW)).toBe(false);
    expect(timeToAsk(NOW - RATING_WAIT_DAYS * DAY, NOW)).toBe(true);
  });

  it('does not wait forever on a clock that was set back', () => {
    expect(timeToAsk(NOW + 400 * DAY, NOW)).toBe(true);
  });
});

describe('askForRating', () => {
  it('asks, and remembers when', async () => {
    const reviews = fake();
    expect(await askForRating(reviews, NOW)).toBe(true);
    expect(reviews.ask).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem(RATING_STORAGE_KEY)).toBe(String(NOW));
  });

  it('does not ask again at the next bingo', async () => {
    const reviews = fake();
    await askForRating(reviews, NOW);
    expect(await askForRating(reviews, NOW + DAY)).toBe(false);
    expect(reviews.ask).toHaveBeenCalledTimes(1);
  });

  it('asks again when the wait is over', async () => {
    const reviews = fake();
    await askForRating(reviews, NOW);
    expect(await askForRating(reviews, NOW + RATING_WAIT_DAYS * DAY)).toBe(true);
    expect(reviews.ask).toHaveBeenCalledTimes(2);
  });

  it('does nothing, and remembers nothing, where the prompt cannot show', async () => {
    const reviews = fake(false);
    expect(await askForRating(reviews, NOW)).toBe(false);
    expect(reviews.ask).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem(RATING_STORAGE_KEY)).toBeNull();
  });

  it('is quiet when the phone refuses, and does not try again straight away', async () => {
    const reviews = fake();
    reviews.ask.mockRejectedValue(new Error('no'));
    expect(await askForRating(reviews, NOW)).toBe(false);
    expect(await askForRating(reviews, NOW + DAY)).toBe(false);
    expect(reviews.ask).toHaveBeenCalledTimes(1);
  });

  it('is quiet when it cannot tell whether the prompt can show', async () => {
    const reviews = fake();
    reviews.available.mockRejectedValue(new Error('no'));
    expect(await askForRating(reviews, NOW)).toBe(false);
    expect(reviews.ask).not.toHaveBeenCalled();
  });

  it('takes what is kept as never asked when it makes no sense', async () => {
    await AsyncStorage.setItem(RATING_STORAGE_KEY, 'soon');
    const reviews = fake();
    expect(await askForRating(reviews, NOW)).toBe(true);
  });

  it('uses the time now when it is given none', async () => {
    const reviews = fake();
    expect(await askForRating(reviews)).toBe(true);
    expect(Number(await AsyncStorage.getItem(RATING_STORAGE_KEY))).toBeGreaterThan(NOW - 400 * DAY);
  });
});
