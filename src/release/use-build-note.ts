import Constants from 'expo-constants';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  STORE_LOOKUP_URL,
  decide,
  loadKept,
  readLookup,
  saveKept,
  shouldAsk,
  type BuildNote,
  type Kept,
  type StoreAnswer,
} from './build-note';

const NONE: BuildNote = { kind: 'none' };

/** How long Apple gets to answer before the app stops waiting. */
const PATIENCE_MS = 5000;

/** Asks Apple what the store has. null for no network, a slow answer or one it cannot read. */
export async function askStore(): Promise<StoreAnswer | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PATIENCE_MS);
  try {
    const response = await fetch(STORE_LOOKUP_URL, {
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return readLookup(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type Options = {
  /** The version of the code that is running. Tests pass their own. */
  running?: string | null;
  /** Tests pass a fake App Store. */
  ask?: () => Promise<StoreAnswer | null>;
  now?: () => number;
};

/**
 * Whether there is a newer build to tell this person about, asked when the
 * app opens and at most once a day. Until the phone and Apple have answered
 * there is nothing to say, and if either fails there never is.
 *
 * `dismiss` puts the gentle note away for good, for that line of versions.
 */
export function useBuildNote({
  running = Constants.expoConfig?.version ?? null,
  ask = askStore,
  now = Date.now,
}: Options = {}): { note: BuildNote; dismiss: () => void } {
  const [kept, setKept] = useState<Kept | null>(null);
  // The newest of what is kept, for the two things that write it: Apple's
  // answer arriving and the note being put away. Either may come first.
  const latest = useRef<Kept | null>(null);
  const keep = useCallback((next: Kept) => {
    latest.current = next;
    setKept(next);
    // If saving fails the same thing is learned again next time.
    saveKept(next).catch(() => {});
  }, []);
  // Read once, when the app opens: tests and callers pass these at the start.
  const start = useRef({ ask, now });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await loadKept();
      if (cancelled) return;
      // What was learned last time shows straight away, without waiting on Apple.
      latest.current = stored;
      setKept(stored);
      const at = start.current.now();
      if (!shouldAsk(stored, at)) return;
      const answer = await start.current.ask().catch(() => null);
      if (cancelled) return;
      const current = latest.current ?? stored;
      // No answer keeps the last one: a phone that was told once stays told.
      keep({ ...current, askedAt: at, store: answer ?? current.store });
    })();
    return () => {
      cancelled = true;
    };
  }, [keep]);

  const note = kept === null ? NONE : decide(running, kept);

  const dismiss = useCallback(() => {
    const current = latest.current;
    if (current === null) return;
    const showing = decide(running, current);
    if (showing.kind === 'gentle') keep({ ...current, dismissed: showing.line });
  }, [keep, running]);

  return { note, dismiss };
}
