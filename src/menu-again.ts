import { useEffect, useRef } from 'react';

/**
 * A tap on the bottom menu's place you are already on. The menu tells this; a screen that has
 * somewhere to go back to (a friend's card on Friends) listens (`docs/features/friends.md`).
 */
type Listener = (route: string) => void;
const listeners = new Set<Listener>();

/** Tells every screen listening that `route` was tapped while already showing. */
export function tappedAgain(route: string) {
  listeners.forEach((listener) => listener(route));
}

/** Calls `then` whenever `route` is tapped in the menu while it is already showing. */
export function useTappedAgain(route: string, then: () => void) {
  const latest = useRef(then);
  useEffect(() => {
    latest.current = then;
  });
  useEffect(() => {
    const listener: Listener = (tapped) => {
      if (tapped === route) latest.current();
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [route]);
}
