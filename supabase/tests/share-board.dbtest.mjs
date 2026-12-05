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
      assert.deepEqual(await shared(null, id), { title: '', year: 2027, squares: [] });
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
