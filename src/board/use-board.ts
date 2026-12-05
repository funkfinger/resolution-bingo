import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  findBingos,
  isCompleted,
  setBoardTitle,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
  type Board,
} from './board';
import { openMyBoard, type RemoteBoard } from './board-remote';
import { loadBoard, loadSyncState, saveBoard, saveSyncState } from './board-storage';
import { INITIAL_SYNC_STATE, planSync, type SyncState } from './board-sync';

export type UseBoard = {
  /** null until the saved board has loaded. */
  board: Board | null;
  setTitle: (index: number, title: string) => void;
  toggle: (index: number) => void;
  setFree: (index: number, free: boolean) => void;
  /** Names the board; an empty name goes back to the default. */
  rename: (title: string) => void;
};

/**
 * Loads the board from the device and saves every change back to it. While
 * someone is signed in (`userId`), the board is also kept in step with their
 * account: read when the board opens and again each time the app comes back
 * to the front, so a change made on another device shows up here. The device
 * copy always works on its own: if the server can't be reached, changes wait
 * and are sent the next time the board meets the server.
 */
export function useBoard(
  userId: string | null = null,
  openRemote: (userId: string) => Promise<RemoteBoard> = openMyBoard,
): UseBoard {
  const [board, setBoard] = useState<Board | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Latest board, so two quick taps in one render both build on current state.
  const latest = useRef<Board | null>(null);
  const sync = useRef<SyncState>(INITIAL_SYNC_STATE);
  const remote = useRef<RemoteBoard | null>(null);
  // Sends run one at a time so two edits to a square arrive in order. Reading
  // the server's board waits in the same line: it never overtakes a send, so
  // what it reads is never older than a change this device has already sent.
  const sending = useRef<Promise<void>>(Promise.resolve());
  // Who is signed in right now; null when nobody is, or the board is not loaded.
  const who = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadBoard(), loadSyncState()]).then(([loadedBoard, loadedSync]) => {
      if (cancelled) return;
      latest.current = loadedBoard;
      sync.current = loadedSync;
      setBoard(loadedBoard);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const send = useCallback((position: number) => {
    sending.current = sending.current.then(async () => {
      const target = remote.current;
      const current = latest.current;
      if (target === null || current === null) return;
      const square = current.squares[position];
      try {
        await target.saveSquare(position, square);
      } catch {
        return; // Stays pending; retried the next time the board is opened.
      }
      // Signed out meanwhile, or edited again (that edit has its own send queued).
      if (remote.current !== target || latest.current?.squares[position] !== square) return;
      sync.current = {
        ...sync.current,
        pending: sync.current.pending.filter((p) => p !== position),
      };
      await saveSyncState(sync.current);
      // A goal that is done has reached the server: friends may hear of it. The
      // server says it once, and not at all for one done long ago.
      if (isCompleted(square)) void target.announceGoal(position);
      // A goal just done, the whole card now on the server, and a line finished:
      // friends may hear of it. The server works out whether any line is news.
      if (
        isCompleted(square) &&
        sync.current.pending.length === 0 &&
        findBingos(current).length > 0
      ) {
        void target.announceBingo();
      }
    });
  }, []);

  const sendTitle = useCallback(() => {
    sending.current = sending.current.then(async () => {
      const target = remote.current;
      const current = latest.current;
      if (target === null || current === null) return;
      const title = current.title ?? '';
      try {
        await target.saveTitle(title);
      } catch {
        return; // Stays pending; retried the next time the board is opened.
      }
      // Signed out meanwhile, or renamed again (that rename has its own send queued).
      if (remote.current !== target || (latest.current?.title ?? '') !== title) return;
      const { titlePending: _sent, ...rest } = sync.current;
      sync.current = rest;
      await saveSyncState(sync.current);
    });
  }, []);

  /** Reads the account's board and settles this device's copy with it. */
  const meet = useCallback(() => {
    sending.current = sending.current.then(async () => {
      const id = who.current;
      if (id === null) return;
      let opened: RemoteBoard;
      try {
        opened = await openRemote(id);
      } catch {
        return; // Offline or the server is unhappy: carry on with the device copy.
      }
      const current = latest.current;
      // Signed out, or someone else signed in, while the answer was on its way.
      if (who.current !== id || current === null) return;
      // A change made here meanwhile is in `pending`, so it is kept and sent.
      const plan = planSync(current, sync.current, id, opened.squares, opened.title);
      latest.current = plan.board;
      sync.current = plan.state;
      remote.current = opened;
      setBoard(plan.board);
      void saveBoard(plan.board);
      void saveSyncState(plan.state);
      plan.state.pending.forEach(send);
      if (plan.state.titlePending) sendTitle();
    });
  }, [openRemote, send, sendTitle]);

  useEffect(() => {
    if (!loaded || userId === null) return;
    who.current = userId;
    meet();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') meet();
    });
    return () => {
      appState.remove();
      who.current = null;
      remote.current = null;
    };
  }, [loaded, userId, meet]);

  const update = useCallback(
    (index: number, change: (board: Board) => Board) => {
      const current = latest.current;
      if (current === null) return;
      const next = change(current);
      if (next === current) return;
      latest.current = next;
      setBoard(next);
      if (!sync.current.pending.includes(index)) {
        sync.current = {
          ...sync.current,
          pending: [...sync.current.pending, index],
        };
      }
      void saveBoard(next);
      void saveSyncState(sync.current);
      send(index);
    },
    [send],
  );

  const setTitle = useCallback(
    (index: number, title: string) => update(index, (b) => setSquareTitle(b, index, title)),
    [update],
  );
  const toggle = useCallback(
    (index: number) => update(index, (b) => toggleSquare(b, index)),
    [update],
  );

  const setFree = useCallback(
    (index: number, free: boolean) => update(index, (b) => setSquareFree(b, index, free)),
    [update],
  );

  const rename = useCallback(
    (title: string) => {
      const current = latest.current;
      if (current === null) return;
      const next = setBoardTitle(current, title);
      if (next === current) return;
      latest.current = next;
      setBoard(next);
      sync.current = { ...sync.current, titlePending: true };
      void saveBoard(next);
      void saveSyncState(sync.current);
      sendTitle();
    },
    [sendTitle],
  );

  return { board, setTitle, toggle, setFree, rename };
}
