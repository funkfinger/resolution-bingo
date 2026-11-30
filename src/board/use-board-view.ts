import { useEffect, useState } from 'react';

import { DEFAULT_BOARD_VIEW, loadBoardView, saveBoardView, type BoardView } from './board-view';

/**
 * Which view of the board is showing, remembered between launches. `view` is
 * null until the saved choice has been read, so the screen doesn't flash the
 * grid at someone who prefers the list.
 */
export function useBoardView(): { view: BoardView | null; setView: (view: BoardView) => void } {
  const [view, setViewState] = useState<BoardView | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadBoardView()
      .catch(() => DEFAULT_BOARD_VIEW)
      .then((loaded) => {
        // A choice made while loading wins over the saved one.
        if (!cancelled) setViewState((current) => current ?? loaded);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function setView(next: BoardView) {
    setViewState(next);
    // The choice is a convenience; failing to save it is not worth an error.
    saveBoardView(next).catch(() => {});
  }

  return { view, setView };
}
