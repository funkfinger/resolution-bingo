// Notifications: a phone's push token is its owner's to give and take back,
// nobody the app signs in can read one, and each event is announced once.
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
const tokensOf = async (user) =>
  (await rows('select token from private.push_tokens where user_id = $1 order by token', [user])).map(
    (row) => row.token,
  );
const save = (user, token) => db.as(user, (q) => q('select public.save_push_token($1)', [token]));
const MARK = 'a'.repeat(64);
const OTHER_MARK = 'b'.repeat(64);
const saveMarked = (user, token, phone) =>
  db.as(user, (q) => q('select public.save_phone_token($1, $2)', [token, phone]));
const remove = (user, token) => db.as(user, (q) => q('select public.remove_push_token($1)', [token]));

/** Asks as the Edge Function does. */
const claim = async (sender, kind, { board = null, square = null, other = null } = {}) =>
  (
    await db.asServer((q) =>
      q('select public.claim_notice($1, $2, $3, $4, $5) as notice', [sender, kind, board, square, other]),
    )
  ).rows[0].notice;

const cheer = (from, board, position = 0, emoji = '🎉') =>
  db.as(from, (q) =>
    q('insert into public.cheers (board_id, position, emoji) values ($1, $2, $3)', [board, position, emoji]),
  );

/** Puts done goals on the owner's board at these positions. */
const daub = (owner, board, positions) =>
  db.as(owner, async (q) => {
    for (const position of positions) {
      await q(
        `insert into public.squares (board_id, position, title, completed_at)
         values ($1, $2, 'Goal', now())
         on conflict (board_id, position) do update set title = 'Goal', completed_at = now()`,
        [board, position],
      );
    }
  });

describe('push tokens', () => {
  let ana, ben;
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
  });

  it('keeps a token for each of your phones', async () => {
    await save(ana, 'phone-1');
    await save(ana, 'phone-2');
    await save(ana, 'phone-1');
    assert.deepEqual(await tokensOf(ana), ['phone-1', 'phone-2']);
  });

  it('moves a phone to whoever signed in on it last', async () => {
    await save(ana, 'shared-phone');
    await save(ben, 'shared-phone');
    assert.deepEqual(await tokensOf(ana), []);
    assert.deepEqual(await tokensOf(ben), ['shared-phone']);
  });

  it('moves a marked phone only to someone signed in on that phone', async () => {
    await saveMarked(ana, 'marked-phone', MARK);
    // Someone who learned the token, with another phone or an older app.
    await assert.rejects(saveMarked(ben, 'marked-phone', OTHER_MARK), { code: '42501' });
    await assert.rejects(saveMarked(ben, 'marked-phone', null), { code: '42501' });
    await assert.rejects(save(ben, 'marked-phone'), { code: '42501' });
    assert.deepEqual(await tokensOf(ana), ['marked-phone']);
    assert.deepEqual(await tokensOf(ben), []);
    // Ben signs in on Ana's phone.
    await saveMarked(ben, 'marked-phone', MARK);
    assert.deepEqual(await tokensOf(ana), []);
    assert.deepEqual(await tokensOf(ben), ['marked-phone']);
  });

  it('marks a phone the first time a newer app hands its token over', async () => {
    await save(ana, 'updated-phone');
    await saveMarked(ana, 'updated-phone', MARK);
    await assert.rejects(save(ben, 'updated-phone'), { code: '42501' });
    // An older app on the same account still works, and the mark stays.
    await save(ana, 'updated-phone');
    await assert.rejects(save(ben, 'updated-phone'), { code: '42501' });
    assert.deepEqual(await tokensOf(ana), ['updated-phone']);
  });

  it('lets anyone sign in on a marked phone once its token was taken back', async () => {
    await saveMarked(ana, 'returned-phone', MARK);
    await remove(ana, 'returned-phone');
    await save(ben, 'returned-phone');
    assert.deepEqual(await tokensOf(ben), ['returned-phone']);
  });

  it('forgets your token when you ask, and only yours', async () => {
    await save(ana, 'ana-phone');
    await save(ben, 'ben-phone');
    await remove(ana, 'ana-phone');
    await remove(ana, 'ben-phone');
    assert.deepEqual(await tokensOf(ana), []);
    assert.deepEqual(await tokensOf(ben), ['ben-phone']);
  });

  it('goes with the account', async () => {
    await save(ana, 'ana-phone');
    await db.as(ana, (q) => q('select public.delete_my_account()'));
    assert.deepEqual(await rows(`select 1 from private.push_tokens where token = 'ana-phone'`), []);
  });

  it('cannot be read or written by anyone the app signs in', async () => {
    await save(ana, 'ana-phone');
    for (const who of [ana, ben, null]) {
      await assert.rejects(db.as(who, (q) => q('select * from private.push_tokens')), /permission denied/);
      await assert.rejects(db.as(who, (q) => q('select * from private.sent_notices')), /permission denied/);
    }
  });

  it('is not kept for someone signed out', async () => {
    await assert.rejects(db.as(null, (q) => q(`select public.save_push_token('x')`)), /permission denied/);
    await assert.rejects(saveMarked(null, 'x', MARK), /permission denied/);
  });

  it('keeps the server-only functions from the app', async () => {
    for (const who of [ana, null]) {
      await assert.rejects(
        db.as(who, (q) => q(`select public.claim_notice($1, 'friend', null, null, $2)`, [ana, ben])),
        /permission denied/,
      );
      await assert.rejects(
        db.as(who, (q) => q(`select public.forget_push_token('ana-phone')`)),
        /permission denied/,
      );
    }
  });

  it('lets the server forget a token the push service has dropped', async () => {
    await save(ana, 'dead-phone');
    await db.asServer((q) => q(`select public.forget_push_token('dead-phone')`));
    assert.deepEqual(await tokensOf(ana), []);
  });
});

describe('announcing a cheer', () => {
  let owner, friend, stranger, board;
  beforeEach(async () => {
    owner = await db.createUser('Owner');
    friend = await db.createUser('Pat');
    stranger = await db.createUser('Stranger');
    await db.befriend(owner, friend);
    board = await db.createBoard(owner, 'Fly a kite');
    await save(owner, 'owner-phone');
    await save(friend, 'friend-phone');
  });

  it("tells the board's owner who cheered, which goal and with what", async () => {
    await cheer(friend, board, 0, '🔥');
    assert.deepEqual(await claim(friend, 'cheer', { board, square: 0 }), {
      kind: 'cheer',
      name: 'Pat',
      goal: 'Fly a kite',
      emoji: '🔥',
      position: 0,
      tokens: ['owner-phone'],
    });
  });

  it('says it once, even if the cheer is taken back and given again', async () => {
    await cheer(friend, board);
    assert.notEqual(await claim(friend, 'cheer', { board, square: 0 }), null);
    assert.equal(await claim(friend, 'cheer', { board, square: 0 }), null);
    await db.as(friend, (q) => q('delete from public.cheers where board_id = $1', [board]));
    await cheer(friend, board);
    assert.equal(await claim(friend, 'cheer', { board, square: 0 }), null);
  });

  it('says nothing about a cheer that is not there', async () => {
    assert.equal(await claim(friend, 'cheer', { board, square: 0 }), null);
    assert.equal(await claim(stranger, 'cheer', { board, square: 0 }), null);
    await cheer(friend, board);
    assert.equal(await claim(stranger, 'cheer', { board, square: 0 }), null);
    assert.equal(await claim(friend, 'cheer', { board, square: 1 }), null);
  });

  it('says nothing once the friendship has ended, however it ended', async () => {
    await cheer(friend, board);
    await db.as(friend, (q) => q('delete from public.friendships'));
    assert.equal(await claim(friend, 'cheer', { board, square: 0 }), null);
    // Even for a cheer that was somehow left behind.
    await db.pool.query(
      `insert into public.cheers (board_id, position, from_user, emoji) values ($1, 0, $2, '🎉')`,
      [board, friend],
    );
    assert.equal(await claim(friend, 'cheer', { board, square: 0 }), null);
  });

  it('still counts as said when the owner has no phone to tell', async () => {
    await remove(owner, 'owner-phone');
    await cheer(friend, board);
    assert.deepEqual((await claim(friend, 'cheer', { board, square: 0 })).tokens, []);
    assert.equal(await claim(friend, 'cheer', { board, square: 0 }), null);
  });

  it('forgets what was said when the one who did it deletes their account', async () => {
    await cheer(friend, board);
    await claim(friend, 'cheer', { board, square: 0 });
    await db.as(friend, (q) => q('select public.delete_my_account()'));
    assert.deepEqual(await rows('select 1 from private.sent_notices where about = $1', [friend]), []);
  });
});

describe('announcing a new friend', () => {
  let ana, ben, cat;
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    cat = await db.createUser('Cat');
    await db.befriend(ana, ben);
    await save(ana, 'ana-phone');
    await save(ben, 'ben-phone');
  });

  it('tells the other person, once for the pair', async () => {
    assert.deepEqual(await claim(ben, 'friend', { other: ana }), {
      kind: 'friend',
      name: 'Ben',
      friend: ben,
      tokens: ['ana-phone'],
    });
    assert.equal(await claim(ben, 'friend', { other: ana }), null);
    assert.equal(await claim(ana, 'friend', { other: ben }), null);
  });

  it('says nothing about people who are not friends, or about yourself', async () => {
    assert.equal(await claim(cat, 'friend', { other: ana }), null);
    assert.equal(await claim(ana, 'friend', { other: cat }), null);
    assert.equal(await claim(ana, 'friend', { other: ana }), null);
    assert.equal(await claim(ana, 'friend'), null);
  });
});

describe('announcing a bingo', () => {
  let owner, pat, sam, stranger, board;
  beforeEach(async () => {
    owner = await db.createUser('Owner');
    pat = await db.createUser('Pat');
    sam = await db.createUser('Sam');
    stranger = await db.createUser('Stranger');
    await db.befriend(owner, pat);
    await db.befriend(owner, sam);
    board = await db.createBoard(owner, 'Goal');
    await save(pat, 'pat-phone');
    await save(sam, 'sam-phone');
    await save(stranger, 'stranger-phone');
    await save(owner, 'owner-phone');
  });

  it('tells every friend, and nobody else, when a line is finished', async () => {
    await daub(owner, board, [0, 1, 2, 3, 4]);
    assert.deepEqual(await claim(owner, 'bingo', { board }), {
      kind: 'bingo',
      name: 'Owner',
      friend: owner,
      tokens: ['pat-phone', 'sam-phone'],
    });
  });

  it('says nothing until a line is finished', async () => {
    await daub(owner, board, [0, 1, 2, 3]);
    assert.equal(await claim(owner, 'bingo', { board }), null);
  });

  it('counts a free square, but not a line of nothing else', async () => {
    // The bottom row and the middle square are free.
    await db.as(owner, (q) =>
      q(
        `insert into public.squares (board_id, position, is_free)
         select $1, position, true from unnest(array[20, 21, 22, 23, 24, 12]) position`,
        [board],
      ),
    );
    assert.equal(await claim(owner, 'bingo', { board }), null);
    // The diagonal 4, 8, 12, 16, 20 has two free squares; the other three are goals.
    await daub(owner, board, [4, 8]);
    assert.equal(await claim(owner, 'bingo', { board }), null);
    await daub(owner, board, [16]);
    assert.equal((await claim(owner, 'bingo', { board })).kind, 'bingo');
  });

  it('says each line once, even if a daub is taken back and put on again', async () => {
    await daub(owner, board, [0, 1, 2, 3, 4]);
    assert.notEqual(await claim(owner, 'bingo', { board }), null);
    assert.equal(await claim(owner, 'bingo', { board }), null);
    await db.as(owner, (q) =>
      q('update public.squares set completed_at = null where board_id = $1 and position = 4', [board]),
    );
    await daub(owner, board, [4]);
    assert.equal(await claim(owner, 'bingo', { board }), null);
    // A second line is news.
    await daub(owner, board, [5, 10, 15, 20]);
    assert.equal((await claim(owner, 'bingo', { board })).kind, 'bingo');
  });

  it('announces a blackout once, in place of the last lines', async () => {
    await daub(owner, board, Array.from({ length: 24 }, (_, position) => position));
    assert.equal((await claim(owner, 'bingo', { board })).kind, 'bingo');
    await daub(owner, board, [24]);
    assert.equal((await claim(owner, 'bingo', { board })).kind, 'blackout');
    assert.equal(await claim(owner, 'bingo', { board }), null);
  });

  it("says nothing about a board that is not the caller's", async () => {
    await daub(owner, board, [0, 1, 2, 3, 4]);
    assert.equal(await claim(pat, 'bingo', { board }), null);
    assert.equal(await claim(stranger, 'bingo', { board }), null);
  });

  it('answers nothing for a kind it does not know, or a caller it does not know', async () => {
    assert.equal(await claim(owner, 'reminder', { board }), null);
    assert.equal(await claim('00000000-0000-4000-8000-000000000000', 'bingo', { board }), null);
  });
});
