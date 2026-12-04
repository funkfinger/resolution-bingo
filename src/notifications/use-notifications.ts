import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';

import { loadChoice, notNow, turnOff, turnOn } from './notifications';
import { devicePush, type Push } from './push';

/**
 * - `unasked`: never asked; the card on Friends may show.
 * - `later`: said "not now" to the card.
 * - `blocked`: the phone's own settings say no; only Settings can change it.
 * - `unavailable`: in a browser. Nothing is shown about notifications at all.
 */
export type NotificationsState =
  'loading' | 'unavailable' | 'unasked' | 'later' | 'on' | 'off' | 'blocked';

export type UseNotifications = {
  state: NotificationsState;
  /** True when turning on last failed to reach the server. */
  failed: boolean;
  turnOn: () => void;
  turnOff: () => void;
  notNow: () => void;
};

/** This phone's notifications setting, for the card on Friends and the switch on Account. */
export function useNotifications(
  client: SupabaseClient,
  push: Push = devicePush,
): UseNotifications {
  const [state, setState] = useState<NotificationsState>(
    push.supported ? 'loading' : 'unavailable',
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!push.supported) return;
    let cancelled = false;
    Promise.all([loadChoice(), push.permission().catch(() => 'undetermined' as const)]).then(
      ([choice, permission]) => {
        if (cancelled) return;
        if (permission === 'denied') setState('blocked');
        else if (choice === 'on') setState(permission === 'granted' ? 'on' : 'off');
        else setState(choice ?? 'unasked');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [push]);

  const on = useCallback(() => {
    setFailed(false);
    void turnOn(client, push).then((result) => {
      if (result === 'failed') setFailed(true);
      else setState(result);
    });
  }, [client, push]);

  const off = useCallback(() => {
    setFailed(false);
    setState('off');
    void turnOff(client);
  }, [client]);

  const later = useCallback(() => {
    setState('later');
    void notNow();
  }, []);

  return { state, failed, turnOn: on, turnOff: off, notNow: later };
}
