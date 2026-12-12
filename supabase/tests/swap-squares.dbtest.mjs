// Moving squares: the owner swaps two squares, and friends' cheers go with
// them. Nobody else can, and sending the same swap twice does not swap back.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

// As the database owner, past row-level security: what is really there.
const rows = async (sql, params) => (await db.pool.query(sql, params)).rows;
const squares = async (board) =>
  Object.fromEntries(
    (
      await rows(
        'select position, title, completed_at, is_free from public.squares where board_id = $1',
        [board],
      )
    ).map((r) => [r.position, r]),
  );
const cheersOn = async (board) =>
  (
    await rows(
      'select position, from_user, emoji from public.cheers where board_id = $1 order by position, emoji',
      [board],
    )
  ).map((r) => `${r.position}:${r.emoji}`);
const cheer = (from, board, position, emoji) =>
  db.as(from, (q) =>
    q('insert into public.cheers (board_id, position, emoji) values ($1, $2, $3)', [
      board,
      position,
      emoji,
    ]),
  );
// What each place should hold afterwards: [title, completed_at, free].
const swap = (who, board, a, b, atA, atB) =>
  db.as(who, (q) =>
    q('select public.swap_squares($1, $2, $3, $4, $5, $6, $7, $8, $9) as swapped', [
      board,
      a,
      b,
      ...atA,
      ...atB,
    ]),
  );
const DONE = '2027-02-03T04:05:06.789Z';

describe('swapping two squares', () => {
  let ana, ben, cat, board;

  // Ana's card: "Fly a kite" at 0, "Bake bread" done at 1. Ben and Cat are her friends.
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    cat = await db.createUser('Cat');
    await db.befriend(ana, ben);
    await db.befriend(ana, cat);
    board = await db.createBoard(ana, 'Fly a kite');
    await db.as(ana, (q) =>
      q(
        'insert into public.squares (board_id, position, title, completed_at) values ($1, 1, $2, $3)',
        [board, 'Bake bread', DONE],
      ),
    );
  });

  it('puts each square in the other place', async () => {
    const { rows: result } = await swap(
      ana,
      board,
      0,
      1,
      ['Bake bread', DONE, false],
      ['Fly a kite', null, false],
    );
    assert.equal(result[0].swapped, true);
    const after = await squares(board);
    assert.equal(after[0].title, 'Bake bread');
    assert.equal(after[0].completed_at.toISOString(), DONE);
    assert.equal(after[1].title, 'Fly a kite');
    assert.equal(after[1].completed_at, null);
  });

  it('takes the cheers along, a friend who cheered both included', async () => {
    await cheer(ben, board, 0, '🎉');
    await cheer(ben, board, 1, '🔥');
    await cheer(cat, board, 1, '👏');
    await swap(ana, board, 0, 1, ['Bake bread', DONE, false], ['Fly a kite', null, false]);
    assert.deepEqual(await cheersOn(board), ['0:👏', '0:🔥', '1:🎉']);
  });

  it('takes along what friends were already told about the goal and its cheers', async () => {
    const note = (key) =>
      db.pool.query('insert into private.sent_notices (key, about) values ($1, $2)', [key, ana]);
    await note(`goal:${board}:1`);
    await note(`cheer:${board}:0:${ben}`);
    await note(`cheer:${board}:1:${ben}`);
    await note(`cheer:${board}:1:${cat}`);
    await note(`bingo:${board}:0`);
    await swap(ana, board, 0, 1, ['Bake bread', DONE, false], ['Fly a kite', null, false]);
    const keys = (
      await rows('select key from private.sent_notices where about = $1 order by key', [ana])
    )
      .map((r) => r.key)
      .sort();
    assert.deepEqual(
      keys,
      [
        `bingo:${board}:0`,
        `cheer:${board}:0:${ben}`,
        `cheer:${board}:0:${cat}`,
        `cheer:${board}:1:${ben}`,
        `goal:${board}:0`,
      ].sort(),
    );
  });

  it('does nothing when sent again, so it never swaps back', async () => {
    await cheer(ben, board, 0, '🎉');
    const args = [board, 0, 1, ['Bake bread', DONE, false], ['Fly a kite', null, false]];
    await swap(ana, ...args);
    const { rows: again } = await swap(ana, ...args);
    assert.equal(again[0].swapped, false);
    assert.equal((await squares(board))[0].title, 'Bake bread');
    assert.deepEqual(await cheersOn(board), ['1:🎉']);
  });

  it('moves onto a place the server has no row for, and moves a free square', async () => {
    await db.as(ana, (q) =>
      q('insert into public.squares (board_id, position, is_free) values ($1, 12, true)', [board]),
    );
    await swap(ana, board, 12, 20, ['', null, false], ['', null, true]);
    const after = await squares(board);
    assert.equal(after[12].is_free, false);
    assert.equal(after[20].is_free, true);
  });

  it("won't touch someone else's card, even a friend's", async () => {
    await assert.rejects(
      swap(ben, board, 0, 1, ['Bake bread', DONE, false], ['Fly a kite', null, false]),
      /Not your card/,
    );
    assert.equal((await squares(board))[0].title, 'Fly a kite');
  });

  it('wants two different places on the card', async () => {
    await assert.rejects(
      swap(ana, board, 0, 0, ['', null, false], ['', null, false]),
      /Two different/,
    );
    await assert.rejects(
      swap(ana, board, 0, 25, ['', null, false], ['', null, false]),
      /Two different/,
    );
  });

  it('is not open to someone signed out', async () => {
    await assert.rejects(
      swap(null, board, 0, 1, ['Bake bread', DONE, false], ['Fly a kite', null, false]),
      /permission denied/,
    );
  });
});
