import { useSyncExternalStore } from 'react';

import type { Destination } from './notifications';

/**
 * The place a tapped notification leads, held until the screen it names has
 * shown it. Set from the root layout, read by the board and Friends screens.
 */
let pending: Destination | null = null;
const listeners = new Set<() => void>();

function change(next: Destination | null): void {
  pending = next;
  listeners.forEach((listener) => listener());
}

export const openDestination = (destination: Destination) => change(destination);
export const clearDestination = () => change(null);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDestination(): Destination | null {
  return useSyncExternalStore(
    subscribe,
    () => pending,
    () => pending,
  );
}
