import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import {
  loadNoticeChoices,
  saveNoticeChoice,
  withChoice,
  type News,
  type NoticeChoices,
} from './notice-choices';

const NONE: NoticeChoices = new Map();

/**
 * What I have chosen to hear about each friend, and a way to change it.
 * Loaded only while `wanted` (notifications are on for this phone), and read
 * again each time the app comes back to the front: another device may have
 * changed them. A change shows at once and is put back if the server did not
 * take it.
 */
export function useNoticeChoices(client: SupabaseClient, wanted: boolean) {
  const [choices, setChoices] = useState<NoticeChoices>(NONE);
  const [reads, setReads] = useState(0);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') setReads((now) => now + 1);
    });
    return () => appState.remove();
  }, []);

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    loadNoticeChoices(client).then(
      (loaded) => {
        if (!cancelled) setChoices(loaded);
      },
      // Everything shows as on, which is what the server assumes too.
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [client, wanted, reads]);

  const choose = useCallback(
    (friendId: string, news: News, on: boolean) => {
      setChoices((now) => withChoice(now, friendId, news, on));
      saveNoticeChoice(client, friendId, news, on).catch(() => {
        setChoices((now) => withChoice(now, friendId, news, !on));
      });
    },
    [client],
  );

  return { choices, choose };
}
