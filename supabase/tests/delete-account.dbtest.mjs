// Deleting your own account: everything of yours goes, nobody else's does,
// and you can only ever delete yourself.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

// Counted as the database owner, past row-level security: what is really there.
const total = async (sql, params) => (await db.pool.query(sql, params)).rows[0].n;
const deleteMyAccount = (user) => db.as(user, (q) => q('select public.delete_my_account()'));

describe('deleting your account', () => {
  let leaver, friend, stranger;
  let leaverBoard, friendBoard, strangerBoard;

  // The leaver and the friend are friends and have cheered each other; the
  // stranger knows neither of them.
  beforeEach(async () => {
    leaver = await db.createUser('Leaver');
    friend = await db.createUser('Friend');
    stranger = await db.createUser('Stranger');
    await db.befriend(leaver, friend);
    leaverBoard = await db.createBoard(leaver, 'Learn to juggle');
    friendBoard = await db.createBoard(friend, 'Try pottery');
    strangerBoard = await db.createBoard(stranger, 'See the sea');
    const cheer = (from, board) =>
      db.as(from, (q) =>
        q(`insert into public.cheers (board_id, position, emoji) values ($1, 0, '🎉')`, [board]),
      );
    await cheer(friend, leaverBoard);
    await cheer(leaver, friendBoard);
  });

  it('removes the account and everything that belonged to it', async () => {
    await deleteMyAccount(leaver);

    assert.equal(await total('select count(*)::int as n from auth.users where id = $1', [leaver]), 0);
    // Profile: display name and invite code.
    assert.equal(await total('select count(*)::int as n from public.profiles where id = $1', [leaver]), 0);
    assert.equal(await total('select count(*)::int as n from public.boards where owner_id = $1', [leaver]), 0);
    assert.equal(await total('select count(*)::int as n from public.squares where board_id = $1', [leaverBoard]), 0);
    assert.equal(
      await total('select count(*)::int as n from public.friendships where $1 in (user_a, user_b)', [leaver]),
      0,
    );
    // Cheers they gave, and cheers friends left on their squares.
    assert.equal(await total('select count(*)::int as n from public.cheers where from_user = $1', [leaver]), 0);
    assert.equal(await total('select count(*)::int as n from public.cheers where board_id = $1', [leaverBoard]), 0);
  });

  it('leaves friends and strangers with their own data', async () => {
    await deleteMyAccount(leaver);

    for (const [person, board, title] of [
      [friend, friendBoard, 'Try pottery'],
      [stranger, strangerBoard, 'See the sea'],
    ]) {
      assert.equal(await total('select count(*)::int as n from auth.users where id = $1', [person]), 1);
      assert.equal(await total('select count(*)::int as n from public.profiles where id = $1', [person]), 1);
      const { rows } = await db.as(person, (q) =>
        q('select s.title from public.boards b join public.squares s on s.board_id = b.id where b.id = $1', [
          board,
        ]),
      );
      assert.deepEqual(rows, [{ title }]);
    }
    // The friend simply has one friend fewer, and no cheer from the leaver.
    assert.equal((await db.as(friend, (q) => q('select 1 from public.friendships'))).rowCount, 0);
    assert.equal((await db.as(friend, (q) => q('select 1 from public.profiles'))).rowCount, 1);
  });

  it('frees nothing of theirs for reuse: the old invite code stops working', async () => {
    const { rows } = await db.as(leaver, (q) => q('select public.my_friend_code() as code'));
    await deleteMyAccount(leaver);
    const entered = await db.as(stranger, (q) =>
      q('select public.enter_invite_code($1) as answer', [rows[0].code]),
    );
    assert.deepEqual(entered.rows[0].answer, { result: 'unknown-code' });
  });

  it('takes no argument, so there is nobody else to name', async () => {
    const { rows } = await db.pool.query(
      `select pronargs from pg_proc where proname = 'delete_my_account'`,
    );
    assert.deepEqual(rows, [{ pronargs: 0 }]);
    await assert.rejects(
      db.as(stranger, (q) => q('select public.delete_my_account($1)', [leaver])),
      { code: '42883' }, // no such function
    );
    assert.equal(await total('select count(*)::int as n from auth.users where id = $1', [leaver]), 1);
  });

  it('is the only way: accounts and profiles cannot be deleted directly', async () => {
    for (const who of [leaver, stranger]) {
      await assert.rejects(
        db.as(who, (q) => q('delete from auth.users where id = $1', [leaver])),
        { code: '42501' },
      );
      await assert.rejects(
        db.as(who, (q) => q('delete from public.profiles where id = $1', [leaver])),
        { code: '42501' },
      );
    }
    assert.equal(await total('select count(*)::int as n from auth.users where id = $1', [leaver]), 1);
  });

  it('is refused when signed out', async () => {
    const before = await total('select count(*)::int as n from auth.users');
    await assert.rejects(
      db.as(null, (q) => q('select public.delete_my_account()')),
      { code: '42501' },
    );
    assert.equal(await total('select count(*)::int as n from auth.users'), before);
  });

  it('is refused while your photos are still there, and not because of anyone else\'s', async () => {
    const add = (owner, board) =>
      db.as(owner, (q) =>
        q(`insert into storage.objects (bucket_id, name) values ('photos', $1)`, [`${owner}/${board}/0.jpg`]),
      );
    await add(leaver, leaverBoard);
    await add(friend, friendBoard);
    await assert.rejects(deleteMyAccount(leaver), { code: '55000' });
    assert.equal(await total('select count(*)::int as n from auth.users where id = $1', [leaver]), 1);

    await db.as(leaver, (q) => q(`delete from storage.objects where name like $1 || '/%'`, [leaver]));
    await deleteMyAccount(leaver);
    assert.equal(await total('select count(*)::int as n from auth.users where id = $1', [leaver]), 0);
    assert.equal(
      await total(`select count(*)::int as n from storage.objects where name like $1 || '/%'`, [friend]),
      1,
    );
  });

  it('is harmless to ask for twice', async () => {
    const before = await total('select count(*)::int as n from auth.users');
    await deleteMyAccount(leaver);
    await deleteMyAccount(leaver);
    assert.equal(await total('select count(*)::int as n from auth.users'), before - 1);
  });
});
