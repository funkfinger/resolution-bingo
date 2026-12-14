import {
  CENTER_SQUARE,
  createBoard,
  createStarterBoard,
  isSealed,
  sealBoard,
  setSquareFree,
  setSquareTitle,
  type Board,
  type Square,
} from './board';
import { movingPlaces, noteMove, noteMoveSent, planSync, type Move } from './board-sync';

const EMPTY: Square = { title: '', completedAt: null };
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

describe('planSync', () => {
  describe('first sign-in on this device', () => {
    const neverSynced = { userId: null, pending: [] };

    it('sends every goal up when the account has no board yet', () => {
      const local = boardWith({ 0: 'Pottery', 7: 'Karaoke' });
      const plan = planSync(local, neverSynced, 'me', new Map());
      expect(plan.board).toEqual(local);
      expect(plan.state).toEqual({ userId: 'me', pending: [0, 7] });
    });

    it('keeps the account board and adds device goals only where it has none', () => {
      const local = boardWith({ 0: 'Pottery', 1: 'Karaoke' });
      const remote = new Map([
        [1, goal('See a comet', '2027-01-02T03:04:05.000Z')],
        [2, goal('Nap')],
      ]);
      const plan = planSync(local, neverSynced, 'me', remote);
      expect(plan.board.squares[0]).toEqual(goal('Pottery'));
      expect(plan.board.squares[1]).toEqual(goal('See a comet', '2027-01-02T03:04:05.000Z'));
      expect(plan.board.squares[2]).toEqual(goal('Nap'));
      expect(plan.state).toEqual({ userId: 'me', pending: [0] });
    });

    it('treats a cleared server square as free', () => {
      const plan = planSync(boardWith({ 3: 'Pottery' }), neverSynced, 'me', new Map([[3, EMPTY]]));
      expect(plan.board.squares[3]).toEqual(goal('Pottery'));
      expect(plan.state.pending).toEqual([3]);
    });

    it('ignores edits tracked while signed out; the whole board is new to the server', () => {
      const plan = planSync(
        boardWith({ 4: 'Pottery' }),
        { userId: null, pending: [9] },
        'me',
        new Map(),
      );
      expect(plan.state.pending).toEqual([4]);
    });
  });

  describe('same account as last time', () => {
    it('takes the server board, except for changes not sent yet', () => {
      const local = boardWith({ 0: 'Old title', 1: 'Edited here' });
      const remote = new Map([
        [0, goal('Changed on another phone')],
        [1, goal('Stale')],
        [5, goal('Added on another phone')],
      ]);
      const plan = planSync(local, { userId: 'me', pending: [1] }, 'me', remote);
      expect(plan.board.squares[0]).toEqual(goal('Changed on another phone'));
      expect(plan.board.squares[1]).toEqual(goal('Edited here'));
      expect(plan.board.squares[5]).toEqual(goal('Added on another phone'));
      expect(plan.state).toEqual({ userId: 'me', pending: [1] });
    });

    it('keeps an unsent clearing of a square', () => {
      const plan = planSync(
        createBoard(),
        { userId: 'me', pending: [2] },
        'me',
        new Map([[2, goal('Nap')]]),
      );
      expect(plan.board.squares[2]).toEqual(EMPTY);
    });

    it('empties squares the server no longer has', () => {
      const plan = planSync(
        boardWith({ 6: 'Gone' }),
        { userId: 'me', pending: [] },
        'me',
        new Map(),
      );
      expect(plan.board).toEqual(createBoard());
    });
  });

  describe('a different account', () => {
    it("replaces the device board and sends nothing of the other person's", () => {
      const local = boardWith({ 0: "Someone else's goal" });
      const plan = planSync(
        local,
        { userId: 'them', pending: [0] },
        'me',
        new Map([[1, goal('Mine')]]),
      );
      expect(plan.board.squares[0]).toEqual(EMPTY);
      expect(plan.board.squares[1]).toEqual(goal('Mine'));
      expect(plan.state).toEqual({ userId: 'me', pending: [] });
    });
  });
});

describe('planSync with free squares', () => {
  const FREE: Square = { title: '', completedAt: null, free: true };
  const neverSynced = { userId: null, pending: [] };

  it('sends free squares set before signing in', () => {
    const local = setSquareFree(boardWith({ 0: 'Pottery' }), 12, true);
    const plan = planSync(local, neverSynced, 'me', new Map());
    expect(plan.board).toEqual(local);
    expect(plan.state.pending).toEqual([0, 12]);
  });

  it("keeps the account's free square over a goal written before signing in", () => {
    const plan = planSync(boardWith({ 3: 'Karaoke' }), neverSynced, 'me', new Map([[3, FREE]]));
    expect(plan.board.squares[3]).toEqual(FREE);
    expect(plan.state.pending).toEqual([]);
  });

  it("keeps the account's goal over a free square set before signing in", () => {
    const local = setSquareFree(createBoard(), 3, true);
    const plan = planSync(local, neverSynced, 'me', new Map([[3, goal('Karaoke')]]));
    expect(plan.board.squares[3]).toEqual(goal('Karaoke'));
    expect(plan.state.pending).toEqual([]);
  });

  it('takes free squares from the server on the same account', () => {
    const plan = planSync(
      createBoard(),
      { userId: 'me', pending: [] },
      'me',
      new Map([[12, FREE]]),
    );
    expect(plan.board.squares[12]).toEqual(FREE);
  });
});

describe('planSync and the board title', () => {
  const named = (title: string): Board => ({ ...createBoard(), title });

  it('sends up a title chosen before signing in when the account has none', () => {
    const plan = planSync(named('Mine'), { userId: null, pending: [] }, 'me', new Map(), '');
    expect(plan.board.title).toBe('Mine');
    expect(plan.state).toEqual({ userId: 'me', pending: [], titlePending: true });
  });

  it("keeps the account's title over one chosen before signing in", () => {
    const plan = planSync(named('Mine'), { userId: null, pending: [] }, 'me', new Map(), 'Theirs');
    expect(plan.board.title).toBe('Theirs');
    expect(plan.state.titlePending).toBeUndefined();
  });

  it('takes the server title on the same account, unless a rename is unsent', () => {
    const synced = { userId: 'me', pending: [] };
    expect(planSync(named('Old'), synced, 'me', new Map(), 'New').board.title).toBe('New');

    const unsent = { ...synced, titlePending: true as const };
    const plan = planSync(named('Mine'), unsent, 'me', new Map(), 'Server');
    expect(plan.board.title).toBe('Mine');
    expect(plan.state.titlePending).toBe(true);
  });

  it('sends up a title that was cleared but not sent', () => {
    const unsent = { userId: 'me', pending: [], titlePending: true as const };
    const plan = planSync(createBoard(), unsent, 'me', new Map(), 'Server');
    expect('title' in plan.board).toBe(false);
    expect(plan.state.titlePending).toBe(true);
  });

  it('leaves the title out when neither side has one', () => {
    const plan = planSync(createBoard(), { userId: 'me', pending: [] }, 'me', new Map());
    expect('title' in plan.board).toBe(false);
  });

  it("replaces someone else's title with this account's", () => {
    const theirs = { userId: 'them', pending: [], titlePending: true as const };
    const plan = planSync(named('Theirs'), theirs, 'me', new Map(), 'Mine');
    expect(plan.board.title).toBe('Mine');
    expect(plan.state).toEqual({ userId: 'me', pending: [] });
  });
});

describe('planSync and the card a person starts with', () => {
  const fresh = { userId: null, pending: [] };

  it('sends the free middle square to an account with no card yet', () => {
    const plan = planSync(createStarterBoard(), fresh, 'me', new Map());
    expect(plan.board).toEqual(createStarterBoard());
    expect(plan.state.pending).toEqual([CENTER_SQUARE]);
  });

  it('does not put it on a card the account already has', () => {
    const remote = new Map([[0, { title: 'Pottery', completedAt: null }]]);
    const plan = planSync(createStarterBoard(), fresh, 'me', remote);
    expect(plan.board.squares[CENTER_SQUARE]).toEqual({ title: '', completedAt: null });
    expect(plan.state.pending).toEqual([]);
  });

  it('counts a card with only a name as a card the account has', () => {
    const plan = planSync(createStarterBoard(), fresh, 'me', new Map(), 'Mine');
    expect(plan.board.squares[CENTER_SQUARE]).toEqual({ title: '', completedAt: null });
    expect(plan.state.pending).toEqual([]);
  });

  it('keeps the free middle square once the person has added a goal', () => {
    const remote = new Map([[0, { title: 'Pottery', completedAt: null }]]);
    const local = setSquareTitle(createStarterBoard(), 1, 'Karaoke');
    expect(planSync(local, fresh, 'me', remote).state.pending).toEqual([1, CENTER_SQUARE]);
  });

  it("starts a new account's card on a phone that held someone else's", () => {
    const theirs = setSquareTitle(createBoard(), 0, 'Not mine');
    const plan = planSync(theirs, { userId: 'them', pending: [] }, 'me', new Map());
    expect(plan.board).toEqual(createStarterBoard());
    expect(plan.state.pending).toEqual([CENTER_SQUARE]);
  });
});

describe('moves the server has not had yet', () => {
  const move = (a: number, b: number, atA: string, atB: string): Move => ({
    a,
    b,
    atA: goal(atA),
    atB: goal(atB),
  });

  it('are kept in order and let go of oldest first', () => {
    let state = noteMove({ userId: 'me', pending: [] }, move(0, 1, 'B', 'A'));
    state = noteMove(state, move(2, 3, 'D', 'C'));
    expect(movingPlaces(state)).toEqual(new Set([0, 1, 2, 3]));
    state = noteMoveSent(state);
    expect(state.moves).toEqual([move(2, 3, 'D', 'C')]);
    expect(noteMoveSent(state)).toEqual({ userId: 'me', pending: [] });
  });

  it("keep this phone's squares at their places over the server's older copy", () => {
    const local = boardWith({ 0: 'Karaoke', 1: 'Pottery', 2: 'Kite' });
    const state = { userId: 'me', pending: [], moves: [move(0, 1, 'Karaoke', 'Pottery')] };
    const remote = new Map([
      [0, goal('Pottery')],
      [1, goal('Karaoke')],
      [2, goal('Kite (from the iPad)')],
    ]);
    const plan = planSync(local, state, 'me', remote);
    expect(plan.board.squares[0].title).toBe('Karaoke');
    expect(plan.board.squares[1].title).toBe('Pottery');
    expect(plan.board.squares[2].title).toBe('Kite (from the iPad)');
    expect(plan.state.moves).toEqual(state.moves);
  });

  it("are dropped for anyone else's account", () => {
    const state = { userId: 'someone', pending: [], moves: [move(0, 1, 'B', 'A')] };
    const plan = planSync(boardWith({ 0: 'B', 1: 'A' }), state, 'me', new Map([[0, goal('X')]]));
    expect(plan.state).toEqual({ userId: 'me', pending: [] });
  });
});

describe('planSync and the seal', () => {
  const sealed = sealBoard(boardWith({ 0: 'Kayak a lake' }));
  const unsealed = boardWith({ 0: 'Kayak a lake' });
  const neverSynced = { userId: null, pending: [] };

  it("takes the account's seal when nothing was changed here", () => {
    const synced = { userId: 'me', pending: [] };
    expect(isSealed(planSync(unsealed, synced, 'me', new Map(), '', true).board)).toBe(true);
    expect(isSealed(planSync(sealed, synced, 'me', new Map(), '', false).board)).toBe(false);
  });

  it('keeps a seal or unseal made here that the server has not had', () => {
    const unsent = { userId: 'me', pending: [], sealedPending: true as const };
    const plan = planSync(sealed, unsent, 'me', new Map(), '', false);
    expect(isSealed(plan.board)).toBe(true);
    expect(plan.state.sealedPending).toBe(true);
    expect(isSealed(planSync(unsealed, unsent, 'me', new Map(), '', true).board)).toBe(false);
  });

  it('on a first sign-in, seals the account with a card sealed here, and nothing else', () => {
    const plan = planSync(sealed, neverSynced, 'me', new Map(), '', false);
    expect(isSealed(plan.board)).toBe(true);
    expect(plan.state.sealedPending).toBe(true);
    const kept = planSync(unsealed, neverSynced, 'me', new Map(), '', true);
    expect(isSealed(kept.board)).toBe(true);
    expect(kept.state.sealedPending).toBeUndefined();
  });

  it("takes another account's seal as it is", () => {
    const other = { userId: 'them', pending: [] };
    expect(
      isSealed(planSync(sealed, other, 'me', new Map([[0, goal('Nap')]]), '', false).board),
    ).toBe(false);
    expect(
      isSealed(planSync(unsealed, other, 'me', new Map([[0, goal('Nap')]]), '', true).board),
    ).toBe(true);
  });
});
