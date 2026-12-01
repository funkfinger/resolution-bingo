import { useEffect, useState } from 'react';

import { loadIntroSeen, saveIntroSeen } from './intro';

/**
 * Whether the introduction still has to be shown. `seen` is null until the
 * device has been asked. `finish` is for any way out of it: the end, Skip or
 * going to connect.
 */
export function useIntro(): { seen: boolean | null; finish: () => void } {
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadIntroSeen()
      // If the device can't say, don't put the introduction in front of
      // someone who may have seen it many times.
      .catch(() => true)
      .then((stored) => {
        if (!cancelled) setSeen(stored);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const finish = () => {
    setSeen(true);
    // If saving fails it shows once more next time, which does no harm.
    saveIntroSeen().catch(() => {});
  };

  return { seen, finish };
}
