import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';

import { loadChoice, notNow, turnOff, turnOn } from './notifications';
import { devicePush, type Push } from './push';

/**
 * - `unasked`: never asked; the card on Friends may show.
 * - `later`: said "not now"; a quiet button on Friends, and the switch on Account, can turn it on.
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

/**
 * Everything on screen that shows the setting: the dialog, the card and the button on Friends,
 * the switch on Account. An answer given in one is told to the others, so none is left behind.
 */
const showing = new Set<(state: NotificationsState) => void>();

function tell(state: NotificationsState) {
  showing.forEach((show) => show(state));
}

/** This phone's notifications setting, for Friends and the switch on Account. */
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

  useEffect(() => {
    showing.add(setState);
    return () => {
      showing.delete(setState);
    };
  }, []);

  const on = useCallback(() => {
    setFailed(false);
    void turnOn(client, push).then((result) => {
      if (result === 'failed') setFailed(true);
      else tell(result);
    });
  }, [client, push]);

  const off = useCallback(() => {
    setFailed(false);
    tell('off');
    void turnOff(client);
  }, [client]);

  const later = useCallback(() => {
    tell('later');
    void notNow();
  }, []);

  return { state, failed, turnOn: on, turnOff: off, notNow: later };
}
