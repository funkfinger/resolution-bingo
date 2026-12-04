import { useEffect, useRef } from 'react';

import { supabase } from '@/account/supabase';
import { useUserId } from '@/account/use-user-id';

import { destinationFor, keepFresh, type Destination } from './notifications';
import { openDestination } from './opened';
import { devicePush, listenForTaps, showWhileOpen } from './push';

/**
 * What the app does about notifications as it starts, for the root layout:
 * lets one show while the app is open, keeps this phone's token with whoever
 * is signed in, and sends a tapped notification to its screen (`onGo`), which
 * then opens the goal or the friend's card it was about.
 */
export function useNotificationsAtStart(onGo: (screen: Destination['screen']) => void): void {
  const userId = useUserId(supabase);
  // The latest `onGo`, so listening starts once and not on every render.
  const go = useRef(onGo);
  useEffect(() => {
    go.current = onGo;
  }, [onGo]);

  useEffect(() => {
    showWhileOpen();
    return listenForTaps((data) => {
      const destination = destinationFor(data);
      if (destination === null) return;
      openDestination(destination);
      go.current(destination.screen);
    });
  }, []);

  useEffect(() => {
    if (supabase !== null && userId !== null) void keepFresh(supabase, devicePush);
  }, [userId]);
}
