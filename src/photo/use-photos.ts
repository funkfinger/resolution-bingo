import { useCallback, useEffect, useRef, useState } from 'react';

import { deviceCamera, type Camera } from './camera';
import {
  NO_PHOTOS,
  PHOTO_COPY,
  loadPhotos,
  savePhotos,
  withPhoto,
  withoutPhoto,
  type Photos,
} from './photo';

export type UsePhotos = {
  photos: Photos;
  /** The square a photo is being taken, chosen or made ready for. */
  busy: number | null;
  /** Something to tell the person about their last try, in the app's words. */
  problem: string | null;
  /** Adds or replaces the square's photo, from the camera or the library. */
  add: (index: number, from: 'camera' | 'library') => Promise<void>;
  remove: (index: number) => void;
};

/**
 * The photos on my card, kept on this phone. Until they have been read there
 * are none; if reading or the camera fails there are none either.
 */
export function usePhotos(camera: Camera = deviceCamera): UsePhotos {
  const [photos, setPhotos] = useState<Photos>(NO_PHOTOS);
  const [busy, setBusy] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The newest, for a photo that arrives after another change.
  const latest = useRef<Photos>(NO_PHOTOS);
  const keep = useCallback((next: Photos) => {
    latest.current = next;
    setPhotos(next);
    // If saving fails the photo is still here until the app closes.
    savePhotos(next).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadPhotos().then((stored) => {
      if (cancelled) return;
      // Anything added before the read finished wins.
      const merged = { ...stored, ...latest.current };
      latest.current = merged;
      setPhotos(merged);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const add = useCallback(
    async (index: number, from: 'camera' | 'library') => {
      setProblem(null);
      setBusy(index);
      try {
        const taken = await (from === 'camera' ? camera.take() : camera.choose());
        if (taken.kind === 'photo') keep(withPhoto(latest.current, index, taken.photo));
        else if (taken.kind === 'denied') setProblem(PHOTO_COPY.noCamera);
      } catch {
        setProblem(PHOTO_COPY.problem);
      } finally {
        setBusy(null);
      }
    },
    [camera, keep],
  );

  const remove = useCallback(
    (index: number) => {
      setProblem(null);
      const next = withoutPhoto(latest.current, index);
      if (next !== latest.current) keep(next);
    },
    [keep],
  );

  return { photos, busy, problem, add, remove };
}
