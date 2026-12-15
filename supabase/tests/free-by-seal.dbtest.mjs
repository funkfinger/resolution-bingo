// Unsealing gives back the empty squares: sealing marks the squares it made free
// (`free_by_seal`). Written only by the card's owner; lost whenever a square stops being free.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

// As the database owner, past row-level security: what is really there.
const at = async (board, position) =>
  (
    await db.pool.query(
      'select is_free, free_by_seal from public.squares where board_id = $1 and position = $2',
      [board, position],
    )
  ).rows[0];
const update = (who, board, position, set) =>
  db.as(who, (q) =>
    q(`update public.squares set ${set} where board_id = $1 and position = $2`, [board, position]),
  );

describe('a square made free by sealing', () => {
  let ana, ben, board;

  // Ana's card has "Try pottery" at 0 and nothing else. Ben is her friend.
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    await db.befriend(ana, ben);
    board = await db.createBoard(ana);
  });

  it('is unmarked until sealing marks it', async () => {
    await db.as(ana, (q) =>
      q('insert into public.squares (board_id, position, is_free) values ($1, 4, true)', [board]),
    );
    assert.deepEqual(await at(board, 4), { is_free: true, free_by_seal: false });
  });

  it('is marked by the owner, on a new row or one already there', async () => {
    await db.as(ana, (q) =>
      q(
        'insert into public.squares (board_id, position, is_free, free_by_seal) values ($1, 4, true, true)',
        [board],
      ),
    );
    assert.deepEqual(await at(board, 4), { is_free: true, free_by_seal: true });
    await db.as(ana, (q) =>
      q('insert into public.squares (board_id, position) values ($1, 5)', [board]),
    );
    const { rowCount } = await update(ana, board, 5, 'is_free = true, free_by_seal = true');
    assert.equal(rowCount, 1);
    assert.deepEqual(await at(board, 5), { is_free: true, free_by_seal: true });
  });

  it("can't be marked or unmarked by a friend", async () => {
    await db.as(ana, (q) =>
      q(
        'insert into public.squares (board_id, position, is_free, free_by_seal) values ($1, 4, true, true)',
        [board],
      ),
    );
    const { rowCount } = await update(ben, board, 4, 'free_by_seal = false');
    assert.equal(rowCount, 0);
    assert.equal((await at(board, 4)).free_by_seal, true);
  });

  it('loses the mark when it stops being free, even from a build that never sends it', async () => {
    await db.as(ana, (q) =>
      q(
        'insert into public.squares (board_id, position, is_free, free_by_seal) values ($1, 4, true, true)',
        [board],
      ),
    );
    // An older build gives the square a goal, naming only the columns it knows.
    await update(ana, board, 4, "is_free = false, title = 'Fly a kite'");
    assert.deepEqual(await at(board, 4), { is_free: false, free_by_seal: false });
    // Made free again by hand later, it has no mark.
    await update(ana, board, 4, "title = '', is_free = true");
    assert.deepEqual(await at(board, 4), { is_free: true, free_by_seal: false });
  });

  it('is never kept on a square that is not free', async () => {
    await db.as(ana, (q) =>
      q('insert into public.squares (board_id, position, free_by_seal) values ($1, 6, true)', [
        board,
      ]),
    );
    assert.deepEqual(await at(board, 6), { is_free: false, free_by_seal: false });
  });
});
