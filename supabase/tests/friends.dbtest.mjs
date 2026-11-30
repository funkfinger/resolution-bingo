// Mutual friendship through invite codes, and cheers between friends.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

const codeOf = async (user) =>
  (await db.as(user, (q) => q('select friend_code from public.profiles where id = $1', [user]))).rows[0]
    .friend_code;
const friendCount = async (user) =>
  (await db.as(user, (q) => q('select 1 from public.friendships'))).rowCount;

describe('invites', () => {
  it('make both people friends at once', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    const { rows } = await db.as(b, async (q) => q('select public.accept_invite($1) as friend', [await codeOf(a)]));
    assert.equal(rows[0].friend, a);
    assert.equal(await friendCount(a), 1);
    assert.equal(await friendCount(b), 1);
  });

  it('ignore case and surrounding spaces', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    const code = `  ${(await codeOf(a)).toLowerCase()} `;
    await db.as(b, (q) => q('select public.accept_invite($1)', [code]));
    assert.equal(await friendCount(a), 1);
  });

  it('are harmless to accept twice or in both directions', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    await db.befriend(a, b);
    await db.befriend(a, b);
    await db.befriend(b, a);
    assert.equal(await friendCount(a), 1);
  });

  it('reject an unknown code', async () => {
    const a = await db.createUser('A');
    await assert.rejects(
      db.as(a, (q) => q(`select public.accept_invite('ZZZZZZZZZZ')`)),
      { code: 'P0002', message: 'No one has that invite code' },
    );
  });

  it('reject your own code', async () => {
    const a = await db.createUser('A');
    const code = await codeOf(a);
    await assert.rejects(db.as(a, (q) => q('select public.accept_invite($1)', [code])), {
      code: '22023',
    });
  });

  it('stop working once the code is regenerated', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    const old = await codeOf(a);
    const { rows } = await db.as(a, (q) => q('select public.regenerate_friend_code() as code'));
    assert.notEqual(rows[0].code, old);
    assert.equal(await codeOf(a), rows[0].code);
    await assert.rejects(db.as(b, (q) => q('select public.accept_invite($1)', [old])), { code: 'P0002' });
  });
});

describe('friendships', () => {
  it('cannot be created directly', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    const [lo, hi] = [a, b].sort();
    await assert.rejects(
      db.as(a, (q) => q('insert into public.friendships (user_a, user_b) values ($1, $2)', [lo, hi])),
      { code: '42501' },
    );
  });

  it('are hidden from people outside them', async () => {
    const [a, b, c] = [await db.createUser('A'), await db.createUser('B'), await db.createUser('C')];
    await db.befriend(a, b);
    assert.equal(await friendCount(c), 0);
  });

  it('can be ended by either person, which hides the boards again', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    await db.befriend(a, b);
    await db.createBoard(a);
    const visible = async () => (await db.as(b, (q) => q('select 1 from public.boards'))).rowCount;
    assert.equal(await visible(), 1);

    const { rowCount } = await db.as(b, (q) => q('delete from public.friendships'));
    assert.equal(rowCount, 1);
    assert.equal(await visible(), 0);
    assert.equal(await friendCount(a), 0);
  });

  it('cannot be ended by someone else', async () => {
    const [a, b, c] = [await db.createUser('A'), await db.createUser('B'), await db.createUser('C')];
    await db.befriend(a, b);
    assert.equal((await db.as(c, (q) => q('delete from public.friendships'))).rowCount, 0);
    assert.equal(await friendCount(a), 1);
  });
});

describe('cheers', () => {
  let owner, friend, otherFriend, stranger, board;
  const cheer = (user, emoji = '🎉') =>
    db.as(user, (q) =>
      q('insert into public.cheers (board_id, position, emoji) values ($1, 0, $2)', [board, emoji]),
    );
  const visibleCheers = async (user) =>
    (await db.as(user, (q) => q('select 1 from public.cheers where board_id = $1', [board]))).rowCount;

  before(async () => {
    owner = await db.createUser('Owner');
    friend = await db.createUser('Friend');
    otherFriend = await db.createUser('Other friend');
    stranger = await db.createUser('Stranger');
    await db.befriend(owner, friend);
    await db.befriend(owner, otherFriend);
    board = await db.createBoard(owner);
  });

  it('can be left by a friend', async () => {
    await cheer(friend);
    assert.equal(await visibleCheers(owner), 1);
  });

  it('are limited to one per friend per square', () => assert.rejects(cheer(friend), { code: '23505' }));

  it('can be seen by the owner\'s other friends but not by strangers', async () => {
    assert.equal(await visibleCheers(otherFriend), 1);
    assert.equal(await visibleCheers(stranger), 0);
  });

  it('cannot be left by a stranger', () => assert.rejects(cheer(stranger), { code: '42501' }));

  it('cannot be left on your own board', () => assert.rejects(cheer(owner), { code: '42501' }));

  it('cannot be left in someone else\'s name', () =>
    assert.rejects(
      db.as(otherFriend, (q) =>
        q(`insert into public.cheers (board_id, position, from_user, emoji) values ($1, 0, $2, '🔥')`, [
          board, friend,
        ]),
      ),
      { code: '42501' },
    ));

  it('only allow the fixed set of emoji', () =>
    assert.rejects(cheer(otherFriend, 'rude words'), { code: '23514' }));

  it('need a square that exists', () =>
    assert.rejects(
      db.as(otherFriend, (q) =>
        q(`insert into public.cheers (board_id, position, emoji) values ($1, 9, '🎉')`, [board]),
      ),
      { code: '23503' },
    ));

  it('can be changed or removed only by whoever left them', async () => {
    const update = (user) =>
      db.as(user, (q) => q(`update public.cheers set emoji = '🔥' where board_id = $1`, [board]));
    const remove = (user) => db.as(user, (q) => q('delete from public.cheers where board_id = $1', [board]));
    assert.equal((await update(owner)).rowCount, 0);
    assert.equal((await remove(otherFriend)).rowCount, 0);
    assert.equal((await update(friend)).rowCount, 1);
    assert.equal((await remove(friend)).rowCount, 1);
  });
});
