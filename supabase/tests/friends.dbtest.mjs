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
  (await db.as(user, (q) => q('select public.my_friend_code() as code'))).rows[0].code;
const enter = async (user, code) =>
  (await db.as(user, (q) => q('select public.enter_invite_code($1) as answer', [code]))).rows[0].answer;
const friendCount = async (user) =>
  (await db.as(user, (q) => q('select 1 from public.friendships'))).rowCount;

describe('invites', () => {
  it('make both people friends at once', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    assert.deepEqual(await enter(b, await codeOf(a)), { result: 'friends', friend_id: a });
    assert.equal(await friendCount(a), 1);
    assert.equal(await friendCount(b), 1);
  });

  it('ignore case and surrounding spaces', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    await enter(b, `  ${(await codeOf(a)).toLowerCase()} `);
    assert.equal(await friendCount(a), 1);
  });

  it('are harmless to accept twice or in both directions', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    await db.befriend(a, b);
    await db.befriend(a, b);
    await db.befriend(b, a);
    assert.equal(await friendCount(a), 1);
  });

  it('say so when nobody has the code', async () => {
    const a = await db.createUser('A');
    assert.deepEqual(await enter(a, 'ZZZZZZZZZZ'), { result: 'unknown-code' });
    assert.equal(await friendCount(a), 0);
  });

  it('say so when the code is your own', async () => {
    const a = await db.createUser('A');
    assert.deepEqual(await enter(a, await codeOf(a)), { result: 'own-code' });
    assert.equal(await friendCount(a), 0);
  });

  it('stop working once the code is regenerated', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    const old = await codeOf(a);
    const { rows } = await db.as(a, (q) => q('select public.regenerate_friend_code() as code'));
    assert.notEqual(rows[0].code, old);
    assert.equal(await codeOf(a), rows[0].code);
    assert.deepEqual(await enter(b, old), { result: 'unknown-code' });
  });

  it('can only be entered through the function with the limit', async () => {
    const a = await db.createUser('A');
    await assert.rejects(db.as(a, (q) => q(`select public.accept_invite('ZZZZZZZZZZ')`)), {
      code: '42883',
    });
  });
});

describe('guessing invite codes', () => {
  const guessWrong = async (user, times) => {
    for (let guess = 0; guess < times; guess += 1) {
      assert.deepEqual(await enter(user, 'ZZZZZZZZZZ'), { result: 'unknown-code' });
    }
  };

  it('stops after ten wrong codes in an hour, even for a right one', async () => {
    const [a, guesser] = [await db.createUser('A'), await db.createUser('Guesser')];
    await guessWrong(guesser, 10);
    assert.deepEqual(await enter(guesser, 'ZZZZZZZZZZ'), { result: 'too-many' });
    assert.deepEqual(await enter(guesser, await codeOf(a)), { result: 'too-many' });
    assert.equal(await friendCount(a), 0);
  });

  it('starts again once the hour has passed', async () => {
    const [a, guesser] = [await db.createUser('A'), await db.createUser('Guesser')];
    await guessWrong(guesser, 10);
    await db.pool.query(
      `update private.invite_attempts set attempted_at = now() - interval '61 minutes' where user_id = $1`,
      [guesser],
    );
    assert.deepEqual(await enter(guesser, await codeOf(a)), { result: 'friends', friend_id: a });
    // Old guesses are thrown away, not kept.
    const { rowCount } = await db.pool.query(
      'select 1 from private.invite_attempts where user_id = $1',
      [guesser],
    );
    assert.equal(rowCount, 0);
  });

  it('does not count right codes or your own', async () => {
    const [a, b] = [await db.createUser('A'), await db.createUser('B')];
    await guessWrong(b, 9);
    for (let turn = 0; turn < 3; turn += 1) {
      assert.deepEqual(await enter(b, await codeOf(b)), { result: 'own-code' });
      assert.deepEqual(await enter(b, await codeOf(a)), { result: 'friends', friend_id: a });
    }
  });

  it('counts each person on their own', async () => {
    const [a, guesser, c] = [
      await db.createUser('A'),
      await db.createUser('Guesser'),
      await db.createUser('C'),
    ];
    await guessWrong(guesser, 10);
    assert.deepEqual(await enter(c, await codeOf(a)), { result: 'friends', friend_id: a });
  });

  it('keeps who guessed and when out of reach', async () => {
    const a = await db.createUser('A');
    await assert.rejects(db.as(a, (q) => q('select 1 from private.invite_attempts')), {
      code: '42501',
    });
  });

  it('forgets the guesses with the account', async () => {
    const guesser = await db.createUser('Guesser');
    await guessWrong(guesser, 2);
    await db.as(guesser, (q) => q('select public.delete_my_account()'));
    const { rowCount } = await db.pool.query(
      'select 1 from private.invite_attempts where user_id = $1',
      [guesser],
    );
    assert.equal(rowCount, 0);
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

  it('take the cheers the two left each other with them, and no others', async () => {
    const [a, b, c] = [await db.createUser('A'), await db.createUser('B'), await db.createUser('C')];
    await db.befriend(a, b);
    await db.befriend(a, c);
    const [boardA, boardB] = [await db.createBoard(a), await db.createBoard(b)];
    for (const [from, board] of [[b, boardA], [c, boardA], [a, boardB]]) {
      await db.as(from, (q) =>
        q(`insert into public.cheers (board_id, position, emoji) values ($1, 0, '🎉')`, [board]),
      );
    }
    await db.as(b, (q) => q('delete from public.friendships'));
    const { rows } = await db.pool.query(
      'select from_user from public.cheers where board_id in ($1, $2)',
      [boardA, boardB],
    );
    assert.deepEqual(rows, [{ from_user: c }]);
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
