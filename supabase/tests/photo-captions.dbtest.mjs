// A caption on a photo: kept on the square, written only by the card's owner, seen by friends,
// at most 80 characters, moved with its square, and copied into a report.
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
const captionAt = async (board, position) =>
  (
    await rows('select photo_caption from public.squares where board_id = $1 and position = $2', [
      board,
      position,
    ])
  )[0]?.photo_caption;
const setCaption = (who, board, position, caption) =>
  db.as(who, (q) =>
    q('update public.squares set photo_caption = $3 where board_id = $1 and position = $2', [
      board,
      position,
      caption,
    ]),
  );
const DONE = '2027-02-03T04:05:06.789Z';

describe('a caption on a photo', () => {
  let ana, ben, cat, board;

  // Ana's card: "Bake bread" done at 0. Ben is her friend; Cat is not.
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    cat = await db.createUser('Cat');
    await db.befriend(ana, ben);
    board = await db.createBoard(ana, 'Bake bread');
    await db.as(ana, (q) =>
      q('update public.squares set completed_at = $2 where board_id = $1 and position = 0', [
        board,
        DONE,
      ]),
    );
  });

  it('is empty until one is written', async () => {
    assert.equal(await captionAt(board, 0), '');
  });

  it('is written by the owner and read by a friend, not by anyone else', async () => {
    const { rowCount } = await setCaption(ana, board, 0, 'still warm!');
    assert.equal(rowCount, 1);
    const read = async (who) =>
      (
        await db.as(who, (q) =>
          q('select photo_caption from public.squares where board_id = $1 and position = 0', [
            board,
          ]),
        )
      ).rows.map((r) => r.photo_caption);
    assert.deepEqual(await read(ben), ['still warm!']);
    assert.deepEqual(await read(cat), []);
  });

  it("can't be changed by a friend", async () => {
    await setCaption(ana, board, 0, 'still warm!');
    const { rowCount } = await setCaption(ben, board, 0, 'burnt');
    assert.equal(rowCount, 0);
    assert.equal(await captionAt(board, 0), 'still warm!');
  });

  it('holds 80 characters and no more', async () => {
    await setCaption(ana, board, 0, 'x'.repeat(80));
    assert.equal((await captionAt(board, 0)).length, 80);
    await assert.rejects(() => setCaption(ana, board, 0, 'x'.repeat(81)), /photo_caption_length/);
  });

  it('is left alone by a save that names only the goal, as builds without captions do', async () => {
    await setCaption(ana, board, 0, 'still warm!');
    await db.as(ana, (q) =>
      q(
        `insert into public.squares (board_id, position, title, completed_at, is_free)
           values ($1, 0, 'Bake bread', $2, false)
         on conflict (board_id, position) do update
           set title = excluded.title, completed_at = excluded.completed_at, is_free = excluded.is_free`,
        [board, DONE],
      ),
    );
    assert.equal(await captionAt(board, 0), 'still warm!');
  });

  it('moves with its square when two are swapped, and stays put when the swap is sent again', async () => {
    await setCaption(ana, board, 0, 'still warm!');
    const swap = () =>
      db.as(ana, (q) =>
        q('select public.swap_squares($1, 0, 3, $2, null, false, $3, $4, false) as swapped', [
          board,
          '',
          'Bake bread',
          DONE,
        ]),
      );
    assert.equal((await swap()).rows[0].swapped, true);
    assert.equal(await captionAt(board, 0), '');
    assert.equal(await captionAt(board, 3), 'still warm!');
    assert.equal((await swap()).rows[0].swapped, false);
    assert.equal(await captionAt(board, 3), 'still warm!');
  });

  it("is copied into a report, beside the photo's name", async () => {
    await setCaption(ana, board, 0, 'still warm!');
    const name = `${ana}/${board}/0.jpg`;
    await db.as(ana, (q) =>
      q("insert into storage.objects (bucket_id, name) values ('photos', $1)", [name]),
    );
    await db.as(ben, (q) => q(`select public.report_friend($1, 'photo')`, [ana]));
    const [report] = await rows('select snapshot from private.reports where reported = $1', [ana]);
    assert.deepEqual(report.snapshot.boards[0].photos, [
      { square: 0, goal: 'Bake bread', caption: 'still warm!', file: name },
    ]);
  });
});
