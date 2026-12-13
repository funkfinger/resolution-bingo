import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { deviceCamera, type Camera } from './camera';
import {
  NO_PHOTOS,
  PHOTO_COPY,
  loadPhotos,
  savePhotos,
  withPhoto,
  withoutPhoto,
  type Photo,
  type Photos,
} from './photo';
import { NONE_KEPT, openMyPhotoStore, type KeptPhotos, type PhotoStore } from './photo-store';
import {
  INITIAL_PHOTO_SYNC,
  loadPhotoSync,
  noteAdded,
  noteGone,
  noteRemoved,
  noteSent,
  planPhotoSync,
  savePhotoSync,
  shownPhotos,
  swapPhotos,
  type PhotoSync,
  type ShownPhotos,
} from './photo-sync';

export type UsePhotos = {
  /** What to draw on each square: this phone's photos and the account's. */
  photos: ShownPhotos;
  /** The square a photo is being taken, chosen or made ready for. */
  busy: number | null;
  /** Something to tell the person about their last try, in the app's words. */
  problem: string | null;
  /** Adds or replaces the square's photo, from the camera or the library. */
  add: (index: number, from: 'camera' | 'library') => Promise<void>;
  remove: (index: number) => void;
  /**
   * Swaps the photos of two squares, for a move on the card. False, with a `problem`, when a
   * photo that is only in the account couldn't be brought to the phone: the move should wait.
   */
  move: (a: number, b: number) => Promise<boolean>;
};

/**
 * The photos on my card. They are kept on this phone, and while someone is
 * signed in (`userId`) in their account too: a photo taken here is shown at
 * once and sent when it can be, and one taken on another device is shown
 * from the account. The account is met when the card opens and each time the
 * app comes back to the front.
 *
 * The phone's copy always works on its own. If the account can't be reached,
 * what has to go up or come off waits for the next time.
 */
export function usePhotos(
  camera: Camera = deviceCamera,
  userId: string | null = null,
  open: (userId: string) => Promise<PhotoStore | null> = openMyPhotoStore,
): UsePhotos {
  const [photos, setPhotos] = useState<Photos>(NO_PHOTOS);
  const [kept, setKept] = useState<KeptPhotos>(NONE_KEPT);
  const [sync, setSync] = useState<PhotoSync>(INITIAL_PHOTO_SYNC);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The newest, for a photo that arrives after another change.
  const latest = useRef<Photos>(NO_PHOTOS);
  const state = useRef<PhotoSync>(INITIAL_PHOTO_SYNC);
  const store = useRef<PhotoStore | null>(null);
  // Who is signed in right now; null when nobody is, or nothing is loaded yet.
  const who = useRef<string | null>(null);
  // Everything that talks to the account waits in one line, so a photo is
  // never sent after the removal that came later.
  const line = useRef<Promise<void>>(Promise.resolve());

  const keep = useCallback((next: Photos) => {
    if (next === latest.current) return;
    latest.current = next;
    setPhotos(next);
    // If saving fails the photo is still here until the app closes.
    savePhotos(next).catch(() => {});
  }, []);
  const note = useCallback((next: PhotoSync) => {
    if (next === state.current) return;
    state.current = next;
    setSync(next);
    savePhotoSync(next).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadPhotos(), loadPhotoSync()]).then(([stored, storedSync]) => {
      if (cancelled) return;
      // Anything added or taken off before the read finished wins.
      const changed = state.current;
      let merged = { ...stored, ...latest.current };
      let mergedSync = storedSync;
      for (const index of changed.unsent) mergedSync = noteAdded(mergedSync, index);
      for (const index of changed.removed) {
        merged = withoutPhoto(merged, index);
        mergedSync = noteRemoved(mergedSync, index);
      }
      latest.current = merged;
      state.current = mergedSync;
      setPhotos(merged);
      setSync(mergedSync);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Sends what is waiting: removals first, then photos. What fails keeps waiting. */
  const flush = useCallback(() => {
    line.current = line.current.then(async () => {
      const target = store.current;
      if (target === null) return;
      for (const index of [...state.current.removed]) {
        try {
          await target.remove(index);
        } catch {
          continue;
        }
        if (store.current !== target) return;
        note(noteGone(state.current, index));
      }
      for (const index of [...state.current.unsent]) {
        const photo = latest.current[index];
        if (photo === undefined) {
          note(noteSent(state.current, index));
          continue;
        }
        try {
          await target.send(index, photo);
        } catch {
          continue;
        }
        if (store.current !== target) return;
        // Replaced meanwhile: the newer one is still waiting, with its own send to come.
        if (latest.current[index] === photo) note(noteSent(state.current, index));
      }
    });
  }, [note]);

  /** Meets the account: settles whose photos these are, sends what waits, reads what is there. */
  const meet = useCallback(() => {
    line.current = line.current.then(async () => {
      const id = who.current;
      if (id === null) return;
      let opened: PhotoStore | null;
      try {
        opened = await open(id);
      } catch {
        return; // Offline or the server is unhappy: carry on with the phone's photos.
      }
      // No board in the account yet, or signed out while the answer was on its way.
      if (opened === null || who.current !== id) return;
      const plan = planPhotoSync(latest.current, state.current, id);
      keep(plan.photos);
      note(plan.state);
      store.current = opened;
    });
    flush();
    line.current = line.current.then(async () => {
      const target = store.current;
      if (target === null) return;
      try {
        const found = await target.kept();
        if (store.current === target) setKept(found);
      } catch {
        // The phone's own photos still show.
      }
    });
  }, [open, keep, note, flush]);

  useEffect(() => {
    if (!loaded || userId === null) return;
    who.current = userId;
    meet();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') meet();
    });
    return () => {
      appState.remove();
      who.current = null;
      store.current = null;
      setKept(NONE_KEPT);
    };
  }, [loaded, userId, meet]);

  const add = useCallback(
    async (index: number, from: 'camera' | 'library') => {
      setProblem(null);
      setBusy(index);
      try {
        const taken = await (from === 'camera' ? camera.take() : camera.choose());
        if (taken.kind === 'photo') {
          keep(withPhoto(latest.current, index, taken.photo));
          note(noteAdded(state.current, index));
          flush();
        } else if (taken.kind === 'denied') setProblem(PHOTO_COPY.noCamera);
      } catch {
        setProblem(PHOTO_COPY.problem);
      } finally {
        setBusy(null);
      }
    },
    [camera, keep, note, flush],
  );

  const remove = useCallback(
    (index: number) => {
      setProblem(null);
      keep(withoutPhoto(latest.current, index));
      // Noted even when this phone has no photo there: the account might.
      note(noteRemoved(state.current, index));
      // Forgotten here too, so it doesn't come back once the account has let go of it.
      setKept((before) => {
        if (!(index in before)) return before;
        const rest = { ...before };
        delete rest[index];
        return rest;
      });
      flush();
    },
    [keep, note, flush],
  );

  const move = useCallback(
    async (a: number, b: number) => {
      setProblem(null);
      // A photo only in the account (taken on another device) is copied here first, so it can
      // be sent to its new place like one taken here.
      const brought: Record<number, Photo> = {};
      for (const index of [a, b]) {
        const there = kept[index];
        if (latest.current[index] !== undefined || there === undefined) continue;
        if (state.current.removed.includes(index)) continue;
        try {
          brought[index] = await camera.copy(there.uri);
        } catch {
          setProblem(PHOTO_COPY.cantMove);
          return false;
        }
      }
      const moved = swapPhotos(latest.current, kept, state.current, a, b, brought);
      keep(moved.photos);
      note(moved.state);
      // What the account had at the two places is out of date: forgotten until it is read again.
      setKept((before) => {
        if (!(a in before) && !(b in before)) return before;
        const rest = { ...before };
        delete rest[a];
        delete rest[b];
        return rest;
      });
      flush();
      return true;
    },
    [camera, kept, keep, note, flush],
  );

  const shown = useMemo(() => shownPhotos(photos, kept, sync), [photos, kept, sync]);

  return { photos: shown, busy, problem, add, remove, move };
}
