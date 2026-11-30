import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createBoard, setSquareTitle, type Board, type Square } from './board';
import type { RemoteBoard } from './board-remote';
import { loadBoard, loadSyncState, saveBoard, saveSyncState } from './board-storage';
import { useBoard } from './use-board';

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
  const saveSquare = jest.fn(async (position: number, square: Square) => {
    saved.set(position, square);
  });
  const open = jest.fn(async (): Promise<RemoteBoard> => ({
    squares: new Map(saved),
    saveSquare,
  }));
  return { saved, saveSquare, open };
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
