// A share link: the one door for someone who isn't signed in. It shows one
// board to whoever holds its id, and nothing else to anyone.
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
// Earlier tests leave their links behind in the same database, so look at one board's.
const sharesOf = (board) => rows('select 1 from private.board_shares where board_id = $1', [board]);

const share = async (who, board) =>
  (await db.as(who, (q) => q('select public.share_my_board($1) as id', [board]))).rows[0].id;
const myShare = async (who, board) =>
  (await db.as(who, (q) => q('select public.my_board_share($1) as id', [board]))).rows[0].id;
const stop = (who, board) => db.as(who, (q) => q('select public.stop_sharing_my_board($1)', [board]));
/** What the page gets. `who` null is someone not signed in. */
const shared = async (who, id) =>
  (await db.as(who, (q) => q('select public.shared_board($1) as board', [id]))).rows[0].board;

const denied = (promise) => assert.rejects(promise, { code: '42501' });

describe('a share link', () => {
  let ana, ben, stranger, anaBoard, benBoard;

  // Ana and Ben are friends; the stranger is nobody's friend. Ana's board has
  // a goal (square 0), a done goal (1), a free square (12) and an emptied one (2).
  beforeEach(async () => {
    ana = await db.createUser('Ana Example');
    ben = await db.createUser('Ben');
    stranger = await db.createUser('Sam');
    await db.befriend(ana, ben);
    anaBoard = await db.createBoard(ana, 'Fly a kite');
    benBoard = await db.createBoard(ben, 'Try pottery');
    await db.as(ana, async (q) => {
      await q(`update public.boards set title = 'Big Year' where id = $1`, [anaBoard]);
      await q(
        `insert into public.squares (board_id, position, title, completed_at)
           values ($1, 1, 'Learn to juggle', '2027-03-04T05:06:07Z')`,
        [anaBoard],
      );
      await q(`insert into public.squares (board_id, position, title) values ($1, 2, '')`, [anaBoard]);
      await q(`insert into public.squares (board_id, position, is_free) values ($1, 12, true)`, [
        anaBoard,
      ]);
    });
    await db.as(ben, (q) =>
      q(`insert into public.cheers (board_id, position, emoji) values ($1, 0, '🎉')`, [anaBoard]),
    );
  });

  describe('made by its owner', () => {
    it('is 22 URL-safe characters', async () => {
      assert.match(await share(ana, anaBoard), /^[A-Za-z0-9_-]{22}$/);
    });

    it('is different every time', async () => {
      const ids = new Set();
      for (let made = 0; made < 20; made += 1) ids.add(await share(ana, anaBoard));
      assert.equal(ids.size, 20);
    });

    it('can be read back by its owner', async () => {
      assert.equal(await myShare(ana, anaBoard), null);
      const id = await share(ana, anaBoard);
      assert.equal(await myShare(ana, anaBoard), id);
    });

    it('cannot be made for someone else\'s board, friend or not', async () => {
      await denied(share(ben, anaBoard));
      await denied(share(stranger, anaBoard));
      assert.deepEqual(await sharesOf(anaBoard), []);
    });

    it('cannot be made by someone not signed in', async () => {
      await denied(share(null, anaBoard));
    });
  });

  describe('opened', () => {
    it('shows the board to someone not signed in', async () => {
      const id = await share(ana, anaBoard);
      assert.deepEqual(await shared(null, id), {
        title: 'Big Year',
        year: 2027,
        squares: [
          { position: 0, title: 'Fly a kite', done: false, is_free: false },
          { position: 1, title: 'Learn to juggle', done: true, is_free: false },
          { position: 12, title: '', done: false, is_free: true },
        ],
        photos: [],
      });
    });

    it('shows it to someone signed in who is no friend', async () => {
      const id = await share(ana, anaBoard);
      assert.equal((await shared(stranger, id)).title, 'Big Year');
    });

    it('shows the board as it is now, not as it was when shared', async () => {
      const id = await share(ana, anaBoard);
      await db.as(ana, (q) =>
        q(`insert into public.squares (board_id, position, title) values ($1, 3, 'See a comet')`, [
          anaBoard,
        ]),
      );
      const titles = (await shared(null, id)).squares.map((square) => square.title);
      assert.ok(titles.includes('See a comet'));
    });

    it('shows a board with no squares as an empty card', async () => {
      const empty = await db.as(stranger, async (q) =>
        (await q('insert into public.boards (year) values (2027) returning id')).rows[0].id,
      );
      const id = await share(stranger, empty);
      assert.deepEqual(await shared(null, id), { title: '', year: 2027, squares: [], photos: [] });
    });

    it('says nothing of who made it, when, or who cheered', async () => {
      const id = await share(ana, anaBoard);
      const answer = JSON.stringify(await shared(null, id));
      for (const secret of [ana, ben, anaBoard, 'Ana Example', 'Ben', '2027-03-04', '🎉', id]) {
        assert.equal(answer.includes(secret), false, `the answer gives away ${secret}`);
      }
    });

    it('shows nothing for an id that was never made', async () => {
      await share(ana, anaBoard);
      assert.equal(await shared(null, 'AAAAAAAAAAAAAAAAAAAAAA'), null);
      assert.equal(await shared(null, ''), null);
      assert.equal(await shared(null, null), null);
      assert.equal(await shared(null, '%'), null);
    });

    it('shows only the board it was made for', async () => {
      const id = await share(ana, anaBoard);
      assert.equal(await shared(null, anaBoard), null);
      assert.equal(await shared(null, benBoard), null);
      assert.equal((await shared(null, id)).squares[0].title, 'Fly a kite');
    });
  });

  describe('turned off', () => {
    it('stops working when its owner stops sharing', async () => {
      const id = await share(ana, anaBoard);
      await stop(ana, anaBoard);
      assert.equal(await shared(null, id), null);
      assert.equal(await myShare(ana, anaBoard), null);
    });

    it('stops working when a new one is made', async () => {
      const old = await share(ana, anaBoard);
      const fresh = await share(ana, anaBoard);
      assert.equal(await shared(null, old), null);
      assert.equal((await shared(null, fresh)).title, 'Big Year');
    });

    it('cannot be turned off by anyone else', async () => {
      const id = await share(ana, anaBoard);
      await stop(ben, anaBoard);
      await stop(stranger, anaBoard);
      await denied(stop(null, anaBoard));
      assert.equal((await shared(null, id)).title, 'Big Year');
    });

    it('goes when the account is deleted', async () => {
      const id = await share(ana, anaBoard);
      await db.as(ana, (q) => q('select public.delete_my_account()'));
      assert.equal(await shared(null, id), null);
      assert.deepEqual(await sharesOf(anaBoard), []);
    });

    it('leaves another board\'s link alone', async () => {
      const anaId = await share(ana, anaBoard);
      const benId = await share(ben, benBoard);
      await stop(ana, anaBoard);
      assert.equal(await shared(null, anaId), null);
      assert.equal((await shared(null, benId)).squares[0].title, 'Try pottery');
    });
  });

  describe('with photos', () => {
    const link = async (who, board) =>
      (await db.as(who, (q) => q('select public.my_board_link($1) as link', [board]))).rows[0].link;
    const setPhotos = async (who, board, shown) =>
      (await db.as(who, (q) => q('select public.set_my_share_photos($1, $2) as now', [board, shown])))
        .rows[0].now;
    /** What the `shared-photo` function asks, with the server's own role. */
    const photoFile = async (id, square) =>
      (await db.asServer((q) => q('select public.shared_photo($1, $2) as name', [id, square]))).rows[0]
        .name;
    const file = (owner, board, square) => `${owner}/${board}/${square}.jpg`;
    const addPhoto = (owner, board, square) =>
      db.as(owner, (q) =>
        q(`insert into storage.objects (bucket_id, name) values ('photos', $1)`, [
          file(owner, board, square),
        ]),
      );

    // Ana has a photo on her done goal (1) and one kept for a goal not done (0).
    beforeEach(async () => {
      await addPhoto(ana, anaBoard, 1);
      await addPhoto(ana, anaBoard, 0);
    });

    it('shows none until its owner says so', async () => {
      const id = await share(ana, anaBoard);
      assert.deepEqual(await link(ana, anaBoard), { share_id: id, photos: false });
      assert.deepEqual((await shared(null, id)).photos, []);
      assert.equal(await photoFile(id, 1), null);
    });

    it('shows the photo on a done goal once turned on, and no other', async () => {
      const id = await share(ana, anaBoard);
      assert.equal(await setPhotos(ana, anaBoard, true), true);
      assert.deepEqual(await link(ana, anaBoard), { share_id: id, photos: true });
      assert.deepEqual((await shared(null, id)).photos, [1]);
      assert.equal(await photoFile(id, 1), file(ana, anaBoard, 1));
      // Kept for a goal that isn't done: hidden here as everywhere.
      assert.equal(await photoFile(id, 0), null);
      // Squares with no file, and places that aren't on a card.
      for (const square of [2, 12, 24, 25, -1, null]) {
        assert.equal(await photoFile(id, square), null);
      }
    });

    it('still gives away no ids to the page', async () => {
      const id = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      const answer = JSON.stringify(await shared(null, id));
      for (const secret of [ana, anaBoard, '.jpg']) {
        assert.equal(answer.includes(secret), false, `the answer gives away ${secret}`);
      }
    });

    it('stops showing them when turned off again', async () => {
      const id = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      assert.equal(await setPhotos(ana, anaBoard, false), false);
      assert.deepEqual((await shared(null, id)).photos, []);
      assert.equal(await photoFile(id, 1), null);
    });

    it('stops showing one when its goal is no longer done', async () => {
      const id = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      await db.as(ana, (q) =>
        q('update public.squares set completed_at = null where board_id = $1 and position = 1', [
          anaBoard,
        ]),
      );
      assert.deepEqual((await shared(null, id)).photos, []);
      assert.equal(await photoFile(id, 1), null);
    });

    it('keeps the choice for a new link, and the old link shows nothing', async () => {
      const old = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      const fresh = await share(ana, anaBoard);
      assert.equal(await photoFile(old, 1), null);
      assert.equal(await photoFile(fresh, 1), file(ana, anaBoard, 1));
    });

    it('starts off again for a link made after sharing was stopped', async () => {
      const old = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      await stop(ana, anaBoard);
      assert.equal(await photoFile(old, 1), null);
      const fresh = await share(ana, anaBoard);
      assert.deepEqual((await shared(null, fresh)).photos, []);
      assert.equal(await photoFile(fresh, 1), null);
    });

    it('has nothing to set on a board that is not shared', async () => {
      assert.equal(await setPhotos(ana, anaBoard, true), null);
      assert.equal(await link(ana, anaBoard), null);
    });

    it('cannot be turned on by anyone but the owner', async () => {
      const id = await share(ana, anaBoard);
      assert.equal(await setPhotos(ben, anaBoard, true), null);
      assert.equal(await setPhotos(stranger, anaBoard, true), null);
      await denied(setPhotos(null, anaBoard, true));
      assert.deepEqual((await shared(null, id)).photos, []);
    });

    it('does not tell anyone else the link', async () => {
      await share(ana, anaBoard);
      assert.equal(await link(ben, anaBoard), null);
      assert.equal(await link(stranger, anaBoard), null);
      await denied(link(null, anaBoard));
    });

    it('shows only the shared board\'s photos', async () => {
      await db.as(ben, (q) =>
        q('update public.squares set completed_at = now() where board_id = $1', [benBoard]),
      );
      await addPhoto(ben, benBoard, 0);
      const id = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      assert.equal(await photoFile(id, 0), null);
      const benId = await share(ben, benBoard);
      assert.equal(await photoFile(benId, 0), null);
    });

    it('names a file to the server only', async () => {
      const id = await share(ana, anaBoard);
      await setPhotos(ana, anaBoard, true);
      for (const who of [ana, ben, stranger, null]) {
        await denied(db.as(who, (q) => q('select public.shared_photo($1, 1)', [id])));
      }
    });
  });

  describe('kept from everyone else', () => {
    it('is not told to a friend, a stranger or someone not signed in', async () => {
      await share(ana, anaBoard);
      assert.equal(await myShare(ben, anaBoard), null);
      assert.equal(await myShare(stranger, anaBoard), null);
      await denied(myShare(null, anaBoard));
    });

    it('cannot be read from the table by anyone the app signs in', async () => {
      await share(ana, anaBoard);
      for (const who of [ana, ben, null]) {
        await denied(db.as(who, (q) => q('select share_id from private.board_shares')));
      }
    });
  });

  describe('someone not signed in', () => {
    it('still reads no table', async () => {
      await share(ana, anaBoard);
      for (const table of ['profiles', 'boards', 'squares', 'friendships', 'cheers']) {
        await denied(db.as(null, (q) => q(`select 1 from public.${table}`)));
      }
    });

    it('can call nothing in the database but the door', async () => {
      const { rows: callable } = await db.pool.query(`
        select p.proname
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'private')
          and has_function_privilege('anon', p.oid, 'execute')
        order by p.proname`);
      assert.deepEqual(
        callable.map((row) => row.proname),
        ['shared_board'],
      );
    });
  });
});
