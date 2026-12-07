import * as StoreReview from 'expo-store-review';

/**
 * Apple's own "enjoying this app?" prompt. The only file that talks to
 * `expo-store-review`; everything else takes a `Reviews`, so tests pass a fake.
 */
export type Reviews = {
  /** Whether this copy of the app can show it. Not in TestFlight, not in a browser. */
  available: () => Promise<boolean>;
  /** Asks the phone to show it. Apple decides whether it really does. */
  ask: () => Promise<void>;
};

export const deviceReviews: Reviews = {
  available: () => StoreReview.isAvailableAsync(),
  ask: () => StoreReview.requestReview(),
};
