import { useSyncExternalStore } from 'react';

/**
 * The invite code an invite link carried, held until the Friends screen has
 * put it in the box (`invite-link.ts`). Kept in memory only: it is someone
 * else's code, and tapping the link again brings it back.
 */
let pending: string | null = null;
const listeners = new Set<() => void>();

function change(next: string | null): void {
  pending = next;
  listeners.forEach((listener) => listener());
}

export const offerInvite = (code: string) => change(code);
export const clearInvite = () => change(null);
/** The code waiting right now, for code that isn't a component. */
export const waitingInvite = () => pending;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useInvite(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => pending,
    () => pending,
  );
}
