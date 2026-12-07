import * as StoreReview from 'expo-store-review';

import { deviceReviews } from './reviews';

jest.mock('expo-store-review', () => ({
  isAvailableAsync: jest.fn(),
  requestReview: jest.fn(),
}));

describe('deviceReviews', () => {
  it('says what the phone says about showing the prompt', async () => {
    jest.mocked(StoreReview.isAvailableAsync).mockResolvedValue(false);
    expect(await deviceReviews.available()).toBe(false);
    jest.mocked(StoreReview.isAvailableAsync).mockResolvedValue(true);
    expect(await deviceReviews.available()).toBe(true);
  });

  it('asks with Apple’s own prompt', async () => {
    jest.mocked(StoreReview.requestReview).mockResolvedValue();
    await deviceReviews.ask();
    expect(StoreReview.requestReview).toHaveBeenCalledTimes(1);
  });
});
