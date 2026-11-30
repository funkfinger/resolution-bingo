import { useCallback, useEffect, useRef, useState } from 'react';

import { setSquareTitle, toggleSquare, type Board } from './board';
import { loadBoard, saveBoard } from './board-storage';

export type UseBoard = {
  /** null until the saved board has loaded. */
  board: Board | null;
  setTitle: (index: number, title: string) => void;
  toggle: (index: number) => void;
};

/** Loads the board from the device and saves every change back to it. */
export function useBoard(): UseBoard {
  const [board, setBoard] = useState<Board | null>(null);
  // Latest board, so two quick taps in one render both build on current state.
  const latest = useRef<Board | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadBoard().then((loaded) => {
      if (cancelled) return;
      latest.current = loaded;
      setBoard(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback((change: (board: Board) => Board) => {
    const current = latest.current;
    if (current === null) return;
    const next = change(current);
    if (next === current) return;
    latest.current = next;
    setBoard(next);
    void saveBoard(next);
  }, []);

  const setTitle = useCallback(
    (index: number, title: string) => update((b) => setSquareTitle(b, index, title)),
    [update],
  );
  const toggle = useCallback((index: number) => update((b) => toggleSquare(b, index)), [update]);

  return { board, setTitle, toggle };
}
