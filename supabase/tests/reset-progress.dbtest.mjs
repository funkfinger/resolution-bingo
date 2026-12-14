// scripts/reset-progress.sql: clearing one account's progress clears its done marks, captions
// and the record of what its friends were told, and nothing else: not its goals, free squares,
// cheers or friends, and nothing of anyone else's.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

const script = readFileSync(new URL('../../scripts/reset-progress.sql', import.meta.url), 'utf8');
const reset = (user) => db.pool.query(script.replaceAll('__USER_ID__', user));
const rows = async (sql, params) => (await db.pool.query(sql, params)).rows;
const DONE = '2027-02-03T04:05:06.789Z';

/** Ana's or Ben's card: a done goal with a caption at 0, an open goal at 1, free at 12. */
async function card(owner) {
  const board = await db.createBoard(owner, 'Bake bread');
  await db.pool.query(
    `update public.squares set completed_at = $2, photo_caption = 'still warm!'
     where board_id = $1 and position = 0`,
    [board, DONE],
  );
  await db.pool.query(
    `insert into public.squares (board_id, position, title, is_free) values
     ($1, 1, 'Swim in the sea', false), ($1, 12, '', true)`,
    [board],
  );
  return board;
}

const squares = (board) =>
  rows(
    `select position, title, completed_at, photo_caption, is_free from public.squares
     where board_id = $1 order by position`,
    [board],
  );
const notices = (about) =>
  rows('select key from private.sent_notices where about = $1 order by key', [about]);

describe('resetting progress', () => {
  let ana, ben, anaBoard, benBoard;

  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    await db.befriend(ana, ben);
    anaBoard = await card(ana);
    benBoard = await card(ben);
    await db.pool.query(
      `insert into public.cheers (board_id, position, from_user, emoji) values ($1, 0, $2, '🎉')`,
      [anaBoard, ben],
    );
    const notice = (key, about) =>
      db.pool.query('insert into private.sent_notices (key, about) values ($1, $2)', [key, about]);
    await notice(`goal:${anaBoard}:0`, ana);
    await notice(`bingo:${anaBoard}:3`, ana);
    await notice(`blackout:${anaBoard}`, ana);
    await notice(`cheer:${anaBoard}:${ben}`, ana);
    await notice(`goal:${benBoard}:0`, ben);
  });

  it('clears done marks and captions, and keeps the goals and free squares', async () => {
    await reset(ana);
    assert.deepEqual(await squares(anaBoard), [
      { position: 0, title: 'Bake bread', completed_at: null, photo_caption: '', is_free: false },
      {
        position: 1,
        title: 'Swim in the sea',
        completed_at: null,
        photo_caption: '',
        is_free: false,
      },
      { position: 12, title: '', completed_at: null, photo_caption: '', is_free: true },
    ]);
  });

  it('forgets which goals, bingos and blackouts friends were told about, not cheers', async () => {
    await reset(ana);
    assert.deepEqual(await notices(ana), [{ key: `cheer:${anaBoard}:${ben}` }]);
  });

  it('keeps cheers and friends', async () => {
    await reset(ana);
    assert.equal(
      (await rows('select 1 from public.cheers where board_id = $1', [anaBoard])).length,
      1,
    );
    const friends = await rows('select 1 from public.friendships where $1 in (user_a, user_b)', [
      ana,
    ]);
    assert.equal(friends.length, 1);
  });

  it("leaves a friend's card and notices alone", async () => {
    const before = { squares: await squares(benBoard), notices: await notices(ben) };
    await reset(ana);
    assert.deepEqual({ squares: await squares(benBoard), notices: await notices(ben) }, before);
    assert.equal(before.squares[0].photo_caption, 'still warm!');
  });
});
