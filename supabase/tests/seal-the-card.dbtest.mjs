// Sealing a card (docs/features/seal-the-card.md): a new card is unsealed; only its owner seals
// and unseals it; friends can read whether it is sealed; and the server refuses nothing else, so
// a phone from before sealing can still mark a goal done on an unsealed card.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

const sealed = async (board) =>
  (await db.pool.query('select sealed from public.boards where id = $1', [board])).rows[0].sealed;
const seal = (who, board, to = true) =>
  db.as(who, (q) => q('update public.boards set sealed = $2 where id = $1', [board, to]));

describe('sealing a card', () => {
  let ana, ben, cat, board;

  // Ana's card; Ben is her friend; Cat is not.
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    cat = await db.createUser('Cat');
    await db.befriend(ana, ben);
    board = await db.createBoard(ana, 'Bake bread');
  });

  it('starts unsealed', async () => {
    assert.equal(await sealed(board), false);
  });

  it('is sealed and unsealed by its owner', async () => {
    assert.equal((await seal(ana, board)).rowCount, 1);
    assert.equal(await sealed(board), true);
    assert.equal((await seal(ana, board, false)).rowCount, 1);
    assert.equal(await sealed(board), false);
  });

  it('is not sealed by a friend or a stranger', async () => {
    assert.equal((await seal(ben, board)).rowCount, 0);
    assert.equal((await seal(cat, board)).rowCount, 0);
    assert.equal(await sealed(board), false);
  });

  it('is read by a friend, not by a stranger', async () => {
    await seal(ana, board);
    const read = (who) =>
      db.as(
        who,
        async (q) => (await q('select sealed from public.boards where id = $1', [board])).rows,
      );
    assert.equal((await read(ben))[0].sealed, true);
    assert.deepEqual(await read(cat), []);
  });

  it('does not stop a goal being marked done on an unsealed card', async () => {
    const { rowCount } = await db.as(ana, (q) =>
      q('update public.squares set completed_at = now() where board_id = $1 and position = 0', [
        board,
      ]),
    );
    assert.equal(rowCount, 1);
  });

  it('leaves the owner, the year and nothing else open to change', async () => {
    await assert.rejects(
      db.as(ana, (q) => q('update public.boards set year = 2030 where id = $1', [board])),
      /permission denied/,
    );
  });
});
