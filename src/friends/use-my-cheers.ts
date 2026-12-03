import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { boardYear } from '@/board/board';

import { loadMyCheers, NO_CHEERS, type MyCheers } from './cheers-remote';

/**
 * The cheers friends have left on my board, with their names. Empty when
 * signed out, when there is no backend, and when the server can't be reached:
 * cheers are a nice extra and never hold the board up. Read when the board
 * opens, when the app comes back to the front, and whenever `refresh` is called.
 */
export function useMyCheers(
  client: SupabaseClient | null,
  userId: string | null,
): MyCheers & { refresh: () => void } {
  const [mine, setMine] = useState<MyCheers>(NO_CHEERS);
  const [turn, setTurn] = useState(0);
  const refresh = useCallback(() => setTurn((current) => current + 1), []);

  useEffect(() => {
    if (client === null || userId === null) return;
    let cancelled = false;
    loadMyCheers(client, userId, boardYear()).then(
      (loaded) => {
        if (!cancelled) setMine(loaded);
      },
      // Keep what was last seen.
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [client, userId, turn]);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => appState.remove();
  }, [refresh]);

  // Signed out: nothing of the last person's is shown.
  return { ...(client === null || userId === null ? NO_CHEERS : mine), refresh };
}
