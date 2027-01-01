import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { reportError } from '@/crash/crash';

import {
  findBingos,
  emptyPlaces,
  isCompleted,
  sealBoard,
  sealFreedPlaces,
  setBoardTitle,
  setSquareCaption,
  setSquareFree,
  setSquareTitle,
  swapSquares,
  toggleSquare,
  unsealBoard,
  type Board,
} from './board';
import { openMyBoard, type RemoteBoard } from './board-remote';
import { loadBoard, loadSyncState, saveBoard, saveSyncState } from './board-storage';
import {
  INITIAL_SYNC_STATE,
  movingPlaces,
  noteMove,
  noteMoveSent,
  planSync,
  type SyncState,
} from './board-sync';
import { saveProblem, type SaveProblem } from './save-problem';

export type UseBoard = {
  /** null until the saved board has loaded. */
  board: Board | null;
  /** Why the newest changes aren't saved on this phone, until they are; null when all is well. */
  unsaved: SaveProblem | null;
  setTitle: (index: number, title: string) => void;
  /**
   * Marks a goal done, or not done if it was. With `quiet`, friends are not
   * told a goal is done until `tellFriends`: its details are still open.
   */
  toggle: (index: number, quiet?: boolean) => void;
  /**
   * The person has finished with a goal marked done quietly: friends may hear
   * of it now, and whether it has a photo. Nothing happens for any other square.
   */
  tellFriends: (index: number, photo: boolean) => void;
  setFree: (index: number, free: boolean) => void;
  /** The line under a goal's photo; empty takes it off. */
  setCaption: (index: number, caption: string) => void;
  /** Names the board; an empty name goes back to the default. */
  rename: (title: string) => void;
  /** Swaps two squares: each goes to the other's place, with its cheers and anything else on it. */
  move: (from: number, to: number) => void;
  /** Seals the card: its empty squares become free, and squares can be daubed. */
  seal: () => void;
  /** Unseals the card to edit it. Done marks are kept, out of sight until it is sealed again. */
  unseal: () => void;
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
  // Goals done quietly: friends hear once the person has finished with them.
  // `reached` are those already on the server; `pictured` those let go before
  // they got there, with whether they had a photo.
  const quiet = useRef(new Set<number>());
  const reached = useRef(new Set<number>());
  const pictured = useRef(new Map<number, boolean>());

  const [unsaved, setUnsaved] = useState<SaveProblem | null>(null);
  const saves = useRef(0);
  const problem = useRef<SaveProblem | null>(null);

  /**
   * Saves the card, and what the server hasn't had, on the phone. Never throws: the card on the
   * screen is right either way, and the sends that wait for this must go on. What went wrong is
   * in `unsaved` until a later save works.
   */
  const keep = useCallback(async () => {
    const current = latest.current;
    if (current === null) return;
    saves.current += 1;
    const mine = saves.current;
    // Both are tried, even when one fails.
    const done = await Promise.allSettled([saveBoard(current), saveSyncState(sync.current)]);
    // A newer save has the last word.
    if (mine !== saves.current) return;
    const failure = done.find((one) => one.status === 'rejected');
    const went = failure === undefined ? null : saveProblem(failure.reason);
    // A full phone is nobody's bug. Anything else is worth hearing of, once.
    if (went === 'failed' && problem.current === null) reportError(failure?.reason);
    problem.current = went;
    setUnsaved(went);
  }, []);

  // Back from making room: try again, without waiting for the next change.
  useEffect(() => {
    if (unsaved === null) return;
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void keep();
    });
    return () => appState.remove();
  }, [unsaved, keep]);

  /** Asks the server to tell friends about a goal that is done and saved, and any line it finished. */
  const tell = useCallback((target: RemoteBoard, position: number, photo: boolean) => {
    void target.announceGoal(position, photo);
    // The whole card on the server and a line finished: the server works out
    // whether any line is news.
    const current = latest.current;
    if (current !== null && sync.current.pending.length === 0 && findBingos(current).length > 0) {
      void target.announceBingo();
    }
  }, []);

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

  const send = useCallback(
    (position: number) => {
      sending.current = sending.current.then(async () => {
        const target = remote.current;
        const current = latest.current;
        if (target === null || current === null) return;
        // A move not yet sent sets this place first; this waits for it (`sendMove`).
        if (movingPlaces(sync.current).has(position)) return;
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
        await keep();
        if (!isCompleted(square)) return;
        // A goal that is done has reached the server: friends may hear of it,
        // unless its details are still open. The server says it once, and not
        // at all for one done long ago.
        if (quiet.current.has(position)) {
          reached.current.add(position);
          return;
        }
        const photo = pictured.current.get(position) ?? false;
        pictured.current.delete(position);
        tell(target, position, photo);
      });
    },
    [tell, keep],
  );

  /** Sends the oldest move the server hasn't had, then the saves that waited for it. */
  const sendMove = useCallback(() => {
    sending.current = sending.current.then(async () => {
      const target = remote.current;
      const move = sync.current.moves?.[0];
      if (target === null || move === undefined) return;
      try {
        await target.swapSquares(move);
      } catch {
        return; // Stays noted; sent the next time the board meets the server.
      }
      // Signed out, or settled with the server, meanwhile.
      if (remote.current !== target || sync.current.moves?.[0] !== move) return;
      sync.current = noteMoveSent(sync.current);
      await keep();
      for (const position of [move.a, move.b]) {
        if (sync.current.pending.includes(position)) send(position);
      }
      // A move tells friends nothing, even one that lines up a bingo (Jay, 2026-12-12).
    });
  }, [send, keep]);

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
      await keep();
    });
  }, [keep]);

  const sendSealed = useCallback(() => {
    sending.current = sending.current.then(async () => {
      const target = remote.current;
      const current = latest.current;
      if (target === null || current === null) return;
      const sealed = current.sealed === true;
      try {
        await target.saveSealed(sealed);
      } catch {
        return; // Stays pending; retried the next time the board is opened.
      }
      // Signed out meanwhile, or sealed or unsealed again (that has its own send queued).
      if (remote.current !== target || (latest.current?.sealed === true) !== sealed) return;
      const { sealedPending: _sent, ...rest } = sync.current;
      sync.current = rest;
      await keep();
    });
  }, [keep]);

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
      const plan = planSync(current, sync.current, id, opened.squares, opened.title, opened.sealed);
      latest.current = plan.board;
      sync.current = plan.state;
      remote.current = opened;
      setBoard(plan.board);
      void keep();
      // Moves first: a save for one of their places waits for them anyway.
      (plan.state.moves ?? []).forEach(() => sendMove());
      plan.state.pending.forEach(send);
      if (plan.state.titlePending) sendTitle();
      if (plan.state.sealedPending) sendSealed();
    });
  }, [openRemote, send, sendMove, sendTitle, sendSealed, keep]);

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
      void keep();
      send(index);
    },
    [send, keep],
  );

  const setTitle = useCallback(
    (index: number, title: string) => update(index, (b) => setSquareTitle(b, index, title)),
    [update],
  );
  const toggle = useCallback(
    (index: number, later = false) => {
      // Whatever was waiting for this square is out of date either way.
      quiet.current.delete(index);
      reached.current.delete(index);
      pictured.current.delete(index);
      const current = latest.current;
      if (later && current !== null && !isCompleted(current.squares[index])) {
        quiet.current.add(index);
      }
      update(index, (b) => toggleSquare(b, index));
    },
    [update],
  );

  const tellFriends = useCallback(
    (index: number, photo: boolean) => {
      if (!quiet.current.delete(index)) return;
      const target = remote.current;
      if (reached.current.delete(index)) {
        if (target !== null) tell(target, index, photo);
      } else {
        // Not on the server yet: said when it gets there.
        pictured.current.set(index, photo);
      }
    },
    [tell],
  );

  const setFree = useCallback(
    (index: number, free: boolean) => update(index, (b) => setSquareFree(b, index, free)),
    [update],
  );

  const setCaption = useCallback(
    (index: number, caption: string) => update(index, (b) => setSquareCaption(b, index, caption)),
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
      void keep();
      sendTitle();
    },
    [sendTitle, keep],
  );

  const move = useCallback(
    (from: number, to: number) => {
      const current = latest.current;
      if (current === null || from === to) return;
      const next = swapSquares(current, from, to);
      latest.current = next;
      setBoard(next);
      // Never met an account: there is nothing on a server to swap. The first sign-in
      // sends the card as it is.
      const met = sync.current.userId !== null;
      if (met) {
        sync.current = noteMove(sync.current, {
          a: from,
          b: to,
          atA: next.squares[from],
          atB: next.squares[to],
        });
      }
      void keep();
      if (met) sendMove();
    },
    [sendMove, keep],
  );

  /** Seals or unseals the card: squares sealing makes free are sent, then the seal itself. */
  const setSealed = useCallback(
    (sealed: boolean) => {
      const current = latest.current;
      if (current === null || (current.sealed === true) === sealed) return;
      // The squares that change with the seal: empty ones made free, or made empty again.
      const freed = sealed ? emptyPlaces(current) : sealFreedPlaces(current);
      const next = sealed ? sealBoard(current) : unsealBoard(current);
      latest.current = next;
      setBoard(next);
      const pending = [...sync.current.pending];
      for (const index of freed) if (!pending.includes(index)) pending.push(index);
      sync.current = { ...sync.current, pending, sealedPending: true };
      void keep();
      freed.forEach(send);
      sendSealed();
    },
    [send, sendSealed, keep],
  );
  const seal = useCallback(() => setSealed(true), [setSealed]);
  const unseal = useCallback(() => setSealed(false), [setSealed]);

  return {
    board,
    unsaved,
    setTitle,
    toggle,
    tellFriends,
    setFree,
    setCaption,
    rename,
    move,
    seal,
    unseal,
  };
}
