import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import {
  createBoard,
  createStarterBoard,
  isFree,
  isSealed,
  sealBoard,
  setSquareTitle,
  type Board,
  type Square,
} from './board';
import { reportError } from '@/crash/crash';

import type { RemoteBoard } from './board-remote';
import type { Move } from './board-sync';
import { loadBoard, loadSyncState, saveBoard, saveSyncState } from './board-storage';
import { useBoard } from './use-board';

jest.mock('@/crash/crash', () => ({ reportError: jest.fn() }));

const goal = (title: string, completedAt: string | null = null): Square => ({
  title,
  completedAt,
});

function boardWith(goals: Record<number, string>): Board {
  let board = createBoard();
  for (const [position, title] of Object.entries(goals)) {
    board = setSquareTitle(board, Number(position), title);
  }
  return board;
}

/** A server board held in memory. `saved` is what the server would have. */
function fakeServer(initial: [number, Square][] = []) {
  const saved = new Map(initial);
  // Every call, in order, so a test can see a save waited for a move.
  const log: string[] = [];
  const saveSquare = jest.fn(async (position: number, square: Square) => {
    saved.set(position, square);
  });
  const name = { title: '', sealed: false };
  const saveSealed = jest.fn(async (sealed: boolean) => {
    log.push(sealed ? 'seal' : 'unseal');
    name.sealed = sealed;
  });
  const saveTitle = jest.fn(async (title: string) => {
    name.title = title;
  });
  const announceBingo = jest.fn(async () => {});
  const announceGoal = jest.fn(async (_position: number, _photo?: boolean) => {});
  saveSquare.mockImplementation(async (position: number, square: Square) => {
    log.push(`save ${position}`);
    saved.set(position, square);
  });
  const swapSquares = jest.fn(async (move: Move) => {
    log.push(`swap ${move.a} ${move.b}`);
    saved.set(move.a, move.atA);
    saved.set(move.b, move.atB);
  });
  const open = jest.fn(async (): Promise<RemoteBoard> => ({
    squares: new Map(saved),
    title: name.title,
    sealed: name.sealed,
    saveSquare,
    saveTitle,
    saveSealed,
    swapSquares,
    announceGoal,
    announceBingo,
  }));
  return {
    saved,
    name,
    log,
    saveSquare,
    saveTitle,
    saveSealed,
    swapSquares,
    announceGoal,
    announceBingo,
    open,
  };
}

async function mount(userId: string | null, open: (userId: string) => Promise<RemoteBoard>) {
  const hook = await renderHook(({ id }: { id: string | null }) => useBoard(id, open), {
    initialProps: { id: userId },
  });
  await waitFor(() => expect(hook.result.current.board).not.toBeNull());
  return hook;
}

const settled = (check: () => void | Promise<void>) => waitFor(check);

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('a new card', () => {
  it('starts with the middle square free', async () => {
    const { result } = await mount(null, fakeServer().open);
    expect(result.current.board).toEqual(createStarterBoard());
  });

  it('gives its free middle square to an account that has no card yet', async () => {
    const server = fakeServer();
    await mount('me', server.open);
    await settled(() =>
      expect(server.saved.get(12)).toEqual({ title: '', completedAt: null, free: true }),
    );
  });

  it('leaves a card the account already has as it is', async () => {
    const server = fakeServer([[0, goal('Pottery')]]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Pottery'));
    expect(result.current.board?.squares[12]).toEqual({ title: '', completedAt: null });
    expect(server.saveSquare).not.toHaveBeenCalled();
  });
});

describe('useBoard signed out', () => {
  it('never talks to the server and remembers what changed', async () => {
    const server = fakeServer();
    const { result } = await mount(null, server.open);
    await act(async () => result.current.setTitle(3, 'Pottery'));

    expect(result.current.board?.squares[3].title).toBe('Pottery');
    expect(server.open).not.toHaveBeenCalled();
    await settled(async () => expect((await loadSyncState()).pending).toEqual([3]));
  });

  it('makes a square free and back again', async () => {
    const { result } = await mount(null, fakeServer().open);
    await act(async () => result.current.setFree(12, true));
    expect(result.current.board?.squares[12]).toEqual({ title: '', completedAt: null, free: true });
    await settled(async () => expect((await loadBoard()).squares[12].free).toBe(true));

    await act(async () => result.current.setFree(12, false));
    expect(result.current.board?.squares[12]).toEqual({ title: '', completedAt: null });
  });

  it('ignores changes that change nothing', async () => {
    const { result } = await mount(null, fakeServer().open);
    await act(async () => result.current.toggle(0)); // empty squares can't be completed
    expect(await loadSyncState()).toEqual({ userId: null, pending: [] });
  });
});

describe('useBoard signed in', () => {
  it('uploads a board made before signing in', async () => {
    await saveBoard(boardWith({ 0: 'Pottery', 6: 'Karaoke' }));
    const server = fakeServer();
    const { result } = await mount('me', server.open);

    await settled(() => expect(server.saved.size).toBe(2));
    expect(server.saved.get(6)).toEqual(goal('Karaoke'));
    expect(result.current.board?.squares[0].title).toBe('Pottery');
    await settled(async () => expect(await loadSyncState()).toEqual({ userId: 'me', pending: [] }));
  });

  it('shows the account board on a new device', async () => {
    const server = fakeServer([[2, goal('See a comet', '2027-01-02T03:04:05.000Z')]]);
    const { result } = await mount('me', server.open);

    await settled(() => expect(result.current.board?.squares[2].title).toBe('See a comet'));
    expect(server.saveSquare).not.toHaveBeenCalled();
    await settled(async () => expect((await loadBoard()).squares[2].title).toBe('See a comet'));
  });

  it('sends each change as it happens', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await settled(() => expect(server.open).toHaveBeenCalledWith('me'));
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));

    await act(async () => result.current.setTitle(4, 'Nap'));
    await act(async () => result.current.toggle(4));

    await settled(() => expect(server.saved.get(4)?.completedAt).not.toBeNull());
    expect(server.saved.get(4)?.title).toBe('Nap');
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
  });

  it('sends a free square to the server', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await settled(() => expect(server.open).toHaveBeenCalled());
    await act(async () => result.current.setFree(12, true));
    await settled(() =>
      expect(server.saved.get(12)).toEqual({ title: '', completedAt: null, free: true }),
    );
  });

  it('keeps a change that could not be sent and sends it next time', async () => {
    await saveBoard(createBoard());
    const server = fakeServer();
    server.saveSquare.mockRejectedValueOnce(new Error('offline'));
    const first = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    await act(async () => first.result.current.setTitle(1, 'Karaoke'));
    await settled(() => expect(server.saveSquare).toHaveBeenCalledTimes(1));
    expect(server.saved.size).toBe(0);
    expect((await loadSyncState()).pending).toEqual([1]);
    await first.unmount();

    const second = await mount('me', server.open);
    await settled(() => expect(server.saved.get(1)).toEqual(goal('Karaoke')));
    expect(second.result.current.board?.squares[1].title).toBe('Karaoke');
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
  });

  it('carries on with the device board when the server cannot be reached', async () => {
    await saveBoard(boardWith({ 0: 'Pottery' }));
    const open = jest.fn().mockRejectedValue(new Error('offline'));
    const { result } = await mount('me', open);
    await settled(() => expect(open).toHaveBeenCalled());

    await act(async () => result.current.toggle(0));
    expect(result.current.board?.squares[0].completedAt).not.toBeNull();
    await settled(async () => expect((await loadSyncState()).pending).toEqual([0]));
  });

  it('stops sending after signing out, then catches up on signing back in', async () => {
    await saveBoard(createBoard());
    const server = fakeServer();
    const { result, rerender } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));

    await rerender({ id: null });
    await act(async () => result.current.setTitle(8, 'Written while signed out'));
    expect(server.saveSquare).not.toHaveBeenCalled();

    await rerender({ id: 'me' });
    await settled(() => expect(server.saved.get(8)?.title).toBe('Written while signed out'));
  });

  it("does not upload the previous person's board to a different account", async () => {
    await saveBoard(boardWith({ 0: "Someone else's goal" }));
    await saveSyncState({ userId: 'them', pending: [0] });
    const server = fakeServer([[1, goal('Mine')]]);
    const { result } = await mount('me', server.open);

    await settled(() => expect(result.current.board?.squares[1].title).toBe('Mine'));
    expect(result.current.board?.squares[0].title).toBe('');
    expect(server.saveSquare).not.toHaveBeenCalled();
  });

  it('only clears a pending change once the latest edit has been sent', async () => {
    const server = fakeServer();
    let release: () => void = () => {};
    server.saveSquare.mockImplementationOnce(
      (position, square) =>
        new Promise<void>((resolve) => {
          release = () => {
            server.saved.set(position, square);
            resolve();
          };
        }),
    );
    const { result } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));

    await act(async () => result.current.setTitle(2, 'First'));
    await settled(() => expect(server.saveSquare).toHaveBeenCalledTimes(1));
    await act(async () => result.current.setTitle(2, 'Second'));
    await act(async () => release());

    await settled(() => expect(server.saved.get(2)?.title).toBe('Second'));
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
  });
});

describe('useBoard and the board title', () => {
  it('renames the board on the device when signed out', async () => {
    const server = fakeServer();
    const { result } = await mount(null, server.open);
    await act(async () => result.current.rename('Mine'));

    expect(result.current.board?.title).toBe('Mine');
    expect(server.saveTitle).not.toHaveBeenCalled();
    await settled(async () => expect((await loadBoard()).title).toBe('Mine'));
    await settled(async () => expect((await loadSyncState()).titlePending).toBe(true));
  });

  it('ignores a rename that changes nothing', async () => {
    const { result } = await mount(null, fakeServer().open);
    await act(async () => result.current.rename('  '));
    expect(await loadSyncState()).toEqual({ userId: null, pending: [] });
  });

  it('uploads a title chosen before signing in', async () => {
    await saveBoard({ ...createBoard(), title: 'Mine' });
    const server = fakeServer();
    await mount('me', server.open);
    await settled(() => expect(server.name.title).toBe('Mine'));
    await settled(async () => expect(await loadSyncState()).toEqual({ userId: 'me', pending: [] }));
  });

  it("shows the account's title on a new device", async () => {
    const server = fakeServer();
    server.name.title = 'From my other phone';
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.title).toBe('From my other phone'));
    expect(server.saveTitle).not.toHaveBeenCalled();
  });

  it('sends a rename as it happens', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    await act(async () => result.current.rename('Mine'));
    await settled(() => expect(server.name.title).toBe('Mine'));
    await settled(async () => expect((await loadSyncState()).titlePending).toBeUndefined());
  });

  it('keeps a rename that could not be sent and sends it next time', async () => {
    const server = fakeServer();
    server.saveTitle.mockRejectedValueOnce(new Error('offline'));
    const first = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    await act(async () => first.result.current.rename('Mine'));
    await settled(() => expect(server.saveTitle).toHaveBeenCalledTimes(1));
    expect(server.name.title).toBe('');
    expect((await loadSyncState()).titlePending).toBe(true);
    await first.unmount();

    const second = await mount('me', server.open);
    await settled(() => expect(server.name.title).toBe('Mine'));
    expect(second.result.current.board?.title).toBe('Mine');
    await settled(async () => expect((await loadSyncState()).titlePending).toBeUndefined());
  });

  it('only clears a pending rename once the latest one has been sent', async () => {
    const server = fakeServer();
    let release: () => void = () => {};
    server.saveTitle.mockImplementationOnce(
      (title) =>
        new Promise<void>((resolve) => {
          release = () => {
            server.name.title = title;
            resolve();
          };
        }),
    );
    const { result } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));

    await act(async () => result.current.rename('First'));
    await settled(() => expect(server.saveTitle).toHaveBeenCalledTimes(1));
    await act(async () => result.current.rename('Second'));
    await act(async () => release());

    await settled(() => expect(server.name.title).toBe('Second'));
    await settled(async () => expect((await loadSyncState()).titlePending).toBeUndefined());
  });
});

describe('telling friends about a bingo', () => {
  const done = { title: 'Goal', completedAt: '2027-01-02T00:00:00.000Z' };

  it('asks once the goal that finished a line has reached the server', async () => {
    const server = fakeServer([0, 1, 2, 3].map((position) => [position, done]));
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[3].completedAt).not.toBeNull());
    await act(async () => result.current.setTitle(4, 'Nap'));
    await settled(() => expect(server.saved.get(4)?.title).toBe('Nap'));
    expect(server.announceBingo).not.toHaveBeenCalled();

    await act(async () => result.current.toggle(4));
    await settled(() => expect(server.announceBingo).toHaveBeenCalledTimes(1));
  });

  it('says nothing for a daub that finishes no line, or for taking one back', async () => {
    const server = fakeServer([0, 1, 2, 3, 4].map((position) => [position, done]));
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[4].completedAt).not.toBeNull());

    // Taking a daub back: nothing new to say.
    await act(async () => result.current.toggle(4));
    await settled(() => expect(server.saved.get(4)?.completedAt).toBeNull());
    // A goal done elsewhere, with no line finished.
    await act(async () => result.current.setTitle(9, 'Swim'));
    await act(async () => result.current.toggle(9));
    await settled(() => expect(server.saved.get(9)?.completedAt).not.toBeNull());
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
    expect(server.announceBingo).not.toHaveBeenCalled();
  });

  it('tells friends about a goal once it is done and on the server, not before', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await act(async () => result.current.setTitle(9, 'Swim'));
    await settled(() => expect(server.saved.get(9)?.title).toBe('Swim'));
    expect(server.announceGoal).not.toHaveBeenCalled();

    await act(async () => result.current.toggle(9));
    await settled(() => expect(server.announceGoal).toHaveBeenCalledWith(9, false));
    expect(server.announceGoal).toHaveBeenCalledTimes(1);

    // Taking the daub back says nothing more.
    await act(async () => result.current.toggle(9));
    await settled(() => expect(server.saved.get(9)?.completedAt).toBeNull());
    expect(server.announceGoal).toHaveBeenCalledTimes(1);
  });

  it('waits to tell friends about a goal done quietly, then says whether it has a photo', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await act(async () => result.current.setTitle(9, 'Swim'));
    await act(async () => result.current.toggle(9, true));
    await settled(() => expect(server.saved.get(9)?.completedAt).not.toBeNull());
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
    expect(server.announceGoal).not.toHaveBeenCalled();

    await act(async () => result.current.tellFriends(9, true));
    expect(server.announceGoal).toHaveBeenCalledWith(9, true);
    // Once: letting go of it again says nothing more.
    await act(async () => result.current.tellFriends(9, true));
    expect(server.announceGoal).toHaveBeenCalledTimes(1);
  });

  it('tells friends when the goal reaches the server, if it was let go before then', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await act(async () => result.current.setTitle(9, 'Swim'));
    await settled(() => expect(server.saved.get(9)?.title).toBe('Swim'));
    let arrive: () => void = () => {};
    server.saveSquare.mockImplementationOnce(
      () => new Promise<void>((resolve) => (arrive = resolve)),
    );
    await act(async () => result.current.toggle(9, true));
    await act(async () => result.current.tellFriends(9, true));
    expect(server.announceGoal).not.toHaveBeenCalled();

    await act(async () => arrive());
    await settled(() => expect(server.announceGoal).toHaveBeenCalledWith(9, true));
    expect(server.announceGoal).toHaveBeenCalledTimes(1);
  });

  it('holds a bingo back with the goal that finished it', async () => {
    const server = fakeServer([0, 1, 2, 3].map((position) => [position, done]));
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[3].completedAt).not.toBeNull());
    await act(async () => result.current.setTitle(4, 'Nap'));
    await settled(() => expect(server.saved.get(4)?.title).toBe('Nap'));

    await act(async () => result.current.toggle(4, true));
    await settled(() => expect(server.saved.get(4)?.completedAt).not.toBeNull());
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
    expect(server.announceBingo).not.toHaveBeenCalled();

    await act(async () => result.current.tellFriends(4, false));
    expect(server.announceGoal).toHaveBeenCalledWith(4, false);
    expect(server.announceBingo).toHaveBeenCalledTimes(1);
  });

  it('says nothing for a goal done quietly and taken straight back', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await act(async () => result.current.setTitle(9, 'Swim'));
    await act(async () => result.current.toggle(9, true));
    await act(async () => result.current.toggle(9));
    await settled(() => expect(server.saved.get(9)?.completedAt).toBeNull());
    await act(async () => result.current.tellFriends(9, false));
    expect(server.announceGoal).not.toHaveBeenCalled();
  });

  it('says nothing when the goal could not be sent', async () => {
    const server = fakeServer([0, 1, 2, 3].map((position) => [position, done]));
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[3].completedAt).not.toBeNull());
    await act(async () => result.current.setTitle(4, 'Nap'));
    await settled(() => expect(server.saved.get(4)?.title).toBe('Nap'));

    server.saveSquare.mockRejectedValueOnce(new Error('offline'));
    await act(async () => result.current.toggle(4));
    await settled(() => expect(server.saveSquare).toHaveBeenCalledTimes(2));
    expect(server.announceBingo).not.toHaveBeenCalled();
    expect(server.announceGoal).not.toHaveBeenCalled();
  });
});

describe('a change made on another device', () => {
  let listeners: ((state: AppStateStatus) => void)[];
  /** The app goes to the back and comes to the front again. */
  const comeBack = () =>
    act(async () => {
      listeners.forEach((listener) => listener('background'));
      listeners.forEach((listener) => listener('active'));
    });

  beforeEach(() => {
    listeners = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      const heard = listener as (state: AppStateStatus) => void;
      listeners.push(heard);
      return {
        remove: () => {
          listeners = listeners.filter((other) => other !== heard);
        },
      } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('shows up when the app comes back to the front', async () => {
    const server = fakeServer([[0, goal('Pottery')]]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Pottery'));

    // The other device daubs a goal, adds one and names the card.
    server.saved.set(0, goal('Pottery', '2027-03-01T10:00:00.000Z'));
    server.saved.set(7, goal('Kayak'));
    server.name.title = 'Big year';
    await comeBack();

    await settled(() => expect(result.current.board?.squares[7].title).toBe('Kayak'));
    expect(result.current.board?.squares[0].completedAt).toBe('2027-03-01T10:00:00.000Z');
    expect(result.current.board?.title).toBe('Big year');
    expect((await loadBoard()).squares[7].title).toBe('Kayak');
    expect(server.saveSquare).not.toHaveBeenCalled();
  });

  it('is not read for going to the back, only for coming to the front', async () => {
    const server = fakeServer();
    await mount('me', server.open);
    await settled(() => expect(server.open).toHaveBeenCalledTimes(1));

    await act(async () => listeners.forEach((listener) => listener('background')));
    await act(async () => listeners.forEach((listener) => listener('inactive')));

    expect(server.open).toHaveBeenCalledTimes(1);
  });

  it('never replaces a change made here while the answer was on its way', async () => {
    const server = fakeServer([[0, goal('Pottery')]]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Pottery'));

    // The next read answers with the board as it was, but only when let go.
    let answer: () => void = () => {};
    const stale = await server.open();
    server.open.mockClear();
    server.open.mockImplementationOnce(
      () => new Promise<RemoteBoard>((resolve) => (answer = () => resolve(stale))),
    );
    await comeBack();
    await settled(() => expect(server.open).toHaveBeenCalledTimes(1));

    await act(async () => result.current.setTitle(0, 'Raku pottery'));
    await act(async () => answer());

    await settled(() => expect(server.saved.get(0)?.title).toBe('Raku pottery'));
    expect(result.current.board?.squares[0].title).toBe('Raku pottery');
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
  });

  it('is read only after a change on its way up has arrived', async () => {
    const server = fakeServer([[0, goal('Pottery')]]);
    let arrive: () => void = () => {};
    server.saveSquare.mockImplementationOnce(
      (position, square) =>
        new Promise<void>((resolve) => {
          arrive = () => {
            server.saved.set(position, square);
            resolve();
          };
        }),
    );
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Pottery'));
    server.open.mockClear();

    await act(async () => result.current.setTitle(0, 'Raku pottery'));
    await settled(() => expect(server.saveSquare).toHaveBeenCalledTimes(1));
    await comeBack();
    // Still waiting behind the send: reading now would bring back "Pottery".
    expect(server.open).not.toHaveBeenCalled();

    await act(async () => arrive());

    await settled(() => expect(server.open).toHaveBeenCalledTimes(1));
    await settled(async () => expect((await loadSyncState()).pending).toEqual([]));
    expect(result.current.board?.squares[0].title).toBe('Raku pottery');
  });

  it('keeps the device board, and keeps sending, when the server cannot be reached', async () => {
    const server = fakeServer([[0, goal('Pottery')]]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Pottery'));

    server.open.mockRejectedValueOnce(new Error('offline'));
    await comeBack();
    await settled(() => expect(server.open).toHaveBeenCalledTimes(2));
    expect(result.current.board?.squares[0].title).toBe('Pottery');

    await act(async () => result.current.setTitle(3, 'Nap'));
    await settled(() => expect(server.saved.get(3)?.title).toBe('Nap'));
  });

  it('sends what could not be sent before, when the app comes back', async () => {
    const server = fakeServer();
    const { result } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    await settled(() => expect(server.saved.has(12)).toBe(true));

    server.saveSquare.mockRejectedValueOnce(new Error('offline'));
    await act(async () => result.current.setTitle(5, 'Nap'));
    await settled(async () => expect((await loadSyncState()).pending).toEqual([5]));
    expect(server.saved.has(5)).toBe(false);

    await comeBack();

    await settled(() => expect(server.saved.get(5)?.title).toBe('Nap'));
    expect(result.current.board?.squares[5].title).toBe('Nap');
  });

  it('is not looked for when nobody is signed in, or after signing out', async () => {
    const server = fakeServer();
    const hook = await mount(null, server.open);
    await comeBack();
    expect(server.open).not.toHaveBeenCalled();

    await hook.rerender({ id: 'me' });
    await settled(() => expect(server.open).toHaveBeenCalledTimes(1));
    await hook.rerender({ id: null });
    await comeBack();

    expect(server.open).toHaveBeenCalledTimes(1);
    expect(listeners).toHaveLength(0);
  });
});

describe('moving squares', () => {
  it('swaps two squares on the phone and keeps the card that way', async () => {
    await saveBoard(boardWith({ 0: 'Kite', 1: 'Bread' }));
    const { result } = await mount(null, fakeServer().open);
    await act(async () => result.current.move(0, 1));
    expect(result.current.board?.squares[0].title).toBe('Bread');
    expect(result.current.board?.squares[1].title).toBe('Kite');
    await settled(async () => expect((await loadBoard()).squares[0].title).toBe('Bread'));
    // Never met an account: nothing waits for a server.
    expect((await loadSyncState()).moves).toBeUndefined();
  });

  it('tells the server what each place holds afterwards', async () => {
    const server = fakeServer([
      [0, goal('Kite')],
      [1, goal('Bread', '2027-02-03T04:05:06.789Z')],
    ]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Kite'));
    await act(async () => result.current.move(0, 1));
    await settled(() =>
      expect(server.swapSquares).toHaveBeenCalledWith({
        a: 0,
        b: 1,
        atA: goal('Bread', '2027-02-03T04:05:06.789Z'),
        atB: goal('Kite'),
      }),
    );
    await settled(async () => expect((await loadSyncState()).moves).toBeUndefined());
    expect(server.saveSquare).not.toHaveBeenCalled();
  });

  it('keeps a move made offline and sends it the next time the card opens', async () => {
    const server = fakeServer([
      [0, goal('Kite')],
      [1, goal('Bread')],
    ]);
    const first = await mount('me', server.open);
    await settled(() => expect(first.result.current.board?.squares[0].title).toBe('Kite'));
    server.swapSquares.mockRejectedValueOnce(new Error('offline'));
    await act(async () => first.result.current.move(0, 1));
    await settled(async () => expect((await loadSyncState()).moves).toHaveLength(1));
    await first.unmount();

    const { result } = await mount('me', server.open);
    await settled(() => expect(server.saved.get(0)?.title).toBe('Bread'));
    // The server's older copy did not undo the move on the phone.
    expect(result.current.board?.squares[0].title).toBe('Bread');
    await settled(async () => expect((await loadSyncState()).moves).toBeUndefined());
  });

  it('sends an edit to a moved square after the move, never before', async () => {
    const server = fakeServer([
      [0, goal('Kite')],
      [1, goal('Bread')],
    ]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Kite'));
    await act(async () => {
      result.current.setTitle(0, 'Kite festival');
      result.current.move(0, 1);
    });
    await settled(() => expect(server.saved.get(1)?.title).toBe('Kite festival'));
    expect(server.saved.get(0)?.title).toBe('Bread');
    expect(server.log.indexOf('swap 0 1')).toBeLessThan(server.log.lastIndexOf('save 0'));
  });

  it('tells friends nothing, even when the move lines up a bingo', async () => {
    const done = '2027-02-03T04:05:06.789Z';
    const server = fakeServer([
      [0, goal('A', done)],
      [1, goal('B', done)],
      [2, goal('C', done)],
      [3, goal('D', done)],
      [9, goal('E', done)],
    ]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[9].title).toBe('E'));
    expect(server.announceBingo).not.toHaveBeenCalled();
    await act(async () => result.current.move(9, 4));
    await settled(() => expect(server.swapSquares).toHaveBeenCalled());
    await settled(async () => expect((await loadSyncState()).moves).toBeUndefined());
    expect(server.announceBingo).not.toHaveBeenCalled();
    expect(server.announceGoal).not.toHaveBeenCalled();
  });
});

describe('sealing the card', () => {
  it('seals on the phone when signed out: empty squares become free', async () => {
    await saveBoard(boardWith({ 0: 'Kayak a lake' }));
    const server = fakeServer();
    const { result } = await mount(null, server.open);
    await act(async () => result.current.seal());
    const board = result.current.board as Board;
    expect(isSealed(board)).toBe(true);
    expect(board.squares[0].title).toBe('Kayak a lake');
    expect(board.squares.slice(1).every(isFree)).toBe(true);
    expect(server.saveSealed).not.toHaveBeenCalled();
    await settled(async () => expect(isSealed(await loadBoard())).toBe(true));
  });

  it('sends the freed squares, then the seal', async () => {
    await saveBoard(boardWith({ 0: 'Kayak a lake', 1: 'Nap' }));
    const server = fakeServer([
      [0, goal('Kayak a lake')],
      [1, goal('Nap')],
    ]);
    const { result } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    server.log.length = 0;
    await act(async () => result.current.seal());
    await settled(() => expect(server.name.sealed).toBe(true));
    expect(server.log.at(-1)).toBe('seal');
    expect(server.log.filter((call) => call.startsWith('save'))).toHaveLength(23);
    expect(isFree(server.saved.get(24) as Square)).toBe(true);
    await settled(async () => expect(await loadSyncState()).toEqual({ userId: 'me', pending: [] }));
  });

  it('unseals, giving back the squares that were empty, and tells the server', async () => {
    const set = boardWith({ 0: 'Kayak a lake' });
    await saveBoard(sealBoard(set));
    const server = fakeServer();
    server.name.sealed = true;
    const { result } = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    await act(async () => result.current.unseal());
    expect(isSealed(result.current.board as Board)).toBe(false);
    expect((result.current.board as Board).squares).toEqual(set.squares);
    await settled(() => expect(server.name.sealed).toBe(false));
    // The squares made empty again reach the server too.
    expect(server.saved.get(1)).toEqual({ title: '', completedAt: null });
  });

  it("takes the account's seal from another device", async () => {
    const server = fakeServer([[0, goal('Kayak a lake')]]);
    server.name.sealed = true;
    const { result } = await mount('me', server.open);
    await settled(() => expect(isSealed(result.current.board as Board)).toBe(true));
    expect(server.saveSealed).not.toHaveBeenCalled();
  });

  it('keeps a seal that could not be sent and sends it next time', async () => {
    const server = fakeServer();
    server.saveSealed.mockRejectedValueOnce(new Error('offline'));
    const first = await mount('me', server.open);
    await settled(async () => expect((await loadSyncState()).userId).toBe('me'));
    await act(async () => first.result.current.seal());
    await settled(() => expect(server.saveSealed).toHaveBeenCalledTimes(1));
    expect(server.name.sealed).toBe(false);
    expect((await loadSyncState()).sealedPending).toBe(true);
    await first.unmount();

    const second = await mount('me', server.open);
    await settled(() => expect(server.name.sealed).toBe(true));
    expect(isSealed(second.result.current.board as Board)).toBe(true);
  });

  it('does nothing when already sealed', async () => {
    await saveBoard(sealBoard(createStarterBoard()));
    const { result } = await mount(null, fakeServer().open);
    const before = result.current.board;
    await act(async () => result.current.seal());
    expect(result.current.board).toBe(before);
  });
});

describe('a phone with no room left', () => {
  const FULL = new Error(
    'Failed to write value.Error Domain=NSCocoaErrorDomain Code=640 "the volume is out of space"',
  );
  /** Every save on the phone fails, until `room` is called. */
  function fillPhone(error = FULL) {
    const kept = jest.mocked(AsyncStorage.setItem).getMockImplementation();
    jest.mocked(AsyncStorage.setItem).mockImplementation(async () => {
      throw error;
    });
    return { room: () => jest.mocked(AsyncStorage.setItem).mockImplementation(kept) };
  }
  let phone: ReturnType<typeof fillPhone> | null = null;
  let heard: ((state: AppStateStatus) => void)[];
  beforeEach(() => {
    heard = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      heard.push(listener as (state: AppStateStatus) => void);
      return { remove: () => {} } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });
  afterEach(() => {
    phone?.room();
    phone = null;
    jest.mocked(reportError).mockClear();
  });

  it('says so, and stops saying it once a save works', async () => {
    const { result } = await mount(null, fakeServer().open);
    expect(result.current.unsaved).toBeNull();
    phone = fillPhone();
    await act(async () => result.current.setTitle(3, 'Pottery'));
    await settled(() => expect(result.current.unsaved).toBe('full'));
    // The card on the screen carries on.
    expect(result.current.board?.squares[3].title).toBe('Pottery');
    expect(reportError).not.toHaveBeenCalled();

    phone.room();
    await act(async () => result.current.setTitle(4, 'Swim'));
    await settled(() => expect(result.current.unsaved).toBeNull());
    expect((await loadBoard()).squares[3].title).toBe('Pottery');
  });

  it('still sends every change to the account', async () => {
    const server = fakeServer([[0, goal('Chess')]]);
    const { result } = await mount('me', server.open);
    await settled(() => expect(result.current.board?.squares[0].title).toBe('Chess'));
    phone = fillPhone();
    await act(async () => result.current.setTitle(3, 'Pottery'));
    await act(async () => result.current.setTitle(4, 'Swim'));
    await act(async () => result.current.rename('Our year'));
    await settled(() => expect(server.name.title).toBe('Our year'));
    expect(server.saved.get(3)?.title).toBe('Pottery');
    expect(server.saved.get(4)?.title).toBe('Swim');
  });

  it('saves the card when the person comes back from making room', async () => {
    const { result } = await mount(null, fakeServer().open);
    phone = fillPhone();
    await act(async () => result.current.setTitle(3, 'Pottery'));
    await settled(() => expect(result.current.unsaved).toBe('full'));

    phone.room();
    await act(async () => heard.forEach((listener) => listener('active')));
    await settled(() => expect(result.current.unsaved).toBeNull());
    expect((await loadBoard()).squares[3].title).toBe('Pottery');
    expect((await loadSyncState()).pending).toEqual([3]);
  });

  it('reports any other failure, once', async () => {
    const { result } = await mount(null, fakeServer().open);
    const odd = new Error('Error Domain=NSCocoaErrorDomain Code=513');
    phone = fillPhone(odd);
    await act(async () => result.current.setTitle(3, 'Pottery'));
    await settled(() => expect(result.current.unsaved).toBe('failed'));
    await act(async () => result.current.setTitle(4, 'Swim'));
    expect(jest.mocked(reportError).mock.calls).toEqual([[odd]]);
  });
});
