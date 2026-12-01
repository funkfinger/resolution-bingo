import { useEffect, useState } from 'react';

import {
  DEFAULT_APPEARANCE,
  applyAppearance,
  loadAppearance,
  saveAppearance,
  type AppearanceChoice,
} from '@/appearance';

/**
 * The saved light / dark / system choice. Reading it applies it, so the app
 * calls this once at start; `choice` is null until then. Kept on the device:
 * it is how this phone should look, not part of the account.
 */
export function useAppearance(): {
  choice: AppearanceChoice | null;
  setChoice: (choice: AppearanceChoice) => void;
} {
  const [choice, setLoaded] = useState<AppearanceChoice | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadAppearance()
      // A choice that can't be read is not worth holding the app up for.
      .catch(() => DEFAULT_APPEARANCE)
      .then((stored) => {
        if (cancelled) return;
        applyAppearance(stored);
        setLoaded(stored);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setChoice = (next: AppearanceChoice) => {
    applyAppearance(next);
    setLoaded(next);
    // If saving fails the choice still holds until the app is closed.
    saveAppearance(next).catch(() => {});
  };

  return { choice, setChoice };
}
