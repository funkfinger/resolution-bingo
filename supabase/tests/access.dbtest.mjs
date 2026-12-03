// Who can see and change what. These are the rules that keep boards private
// to their owner and the owner's friends.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
let alice, bob, carol; // alice and bob are friends; carol is a stranger to both
let aliceBoard;

before(async () => {
  db = await createTestDb();
  alice = await db.createUser('Alice');
  bob = await db.createUser('Bob');
  carol = await db.createUser('Carol');
  await db.befriend(alice, bob);
  aliceBoard = await db.createBoard(alice);
});

after(() => db.close());

const count = async (user, sql, params) =>
  (await db.as(user, (q) => q(sql, params))).rowCount;

const denied = (promise) => assert.rejects(promise, { code: '42501' });

describe('signing up', () => {
  it('creates a profile with the name and an invite code', async () => {
    const { rows } = await db.as(alice, (q) =>
      q('select display_name, public.my_friend_code() as code from public.profiles where id = $1', [
        alice,
      ]),
    );
    assert.equal(rows[0].display_name, 'Alice');
    assert.match(rows[0].code, /^[0-9A-F]{10}$/);
  });

  it('copes with a missing name and trims a long one', async () => {
    const anon = await db.createUser();
    const long = await db.createUser('x'.repeat(100));
    const name = async (id) =>
      (await db.as(id, (q) => q('select display_name from public.profiles where id = $1', [id])))
        .rows[0].display_name;
    assert.equal(await name(anon), '');
    assert.equal((await name(long)).length, 40);
  });
});

describe('signed-out visitors', () => {
  for (const table of ['profiles', 'boards', 'squares', 'friendships', 'cheers']) {
    it(`cannot read ${table}`, () => denied(db.as(null, (q) => q(`select 1 from public.${table}`))));
  }

  it('cannot enter an invite code', () =>
    denied(db.as(null, (q) => q(`select public.enter_invite_code('ABCDEF0123')`))));

  it('have no invite code to ask for', () =>
    denied(db.as(null, (q) => q('select public.my_friend_code()'))));
});

describe('profiles', () => {
  it('shows you yourself and your friends only', async () => {
    const ids = async (user) =>
      (await db.as(user, (q) => q('select id from public.profiles'))).rows.map((r) => r.id).sort();
    assert.deepEqual(await ids(alice), [alice, bob].sort());
    assert.deepEqual(await ids(carol), [carol]);
  });

  it('lets you rename yourself but nobody else', async () => {
    assert.equal(
      await count(alice, `update public.profiles set display_name = 'Al' where id = $1`, [alice]),
      1,
    );
    assert.equal(
      await count(alice, `update public.profiles set display_name = 'Hacked' where id = $1`, [bob]),
      0,
    );
  });

  // A friend who could read your code could pass it on, or keep it and come
  // back after you removed them.
  it('never hands over an invite code, a friend\'s or your own', async () => {
    await denied(db.as(bob, (q) => q('select friend_code from public.profiles where id = $1', [alice])));
    await denied(db.as(alice, (q) => q('select friend_code from public.profiles where id = $1', [alice])));
    await denied(db.as(bob, (q) => q('select * from public.profiles')));
  });

  it('gives you your own invite code when you ask for it', async () => {
    const code = async (user) =>
      (await db.as(user, (q) => q('select public.my_friend_code() as code'))).rows[0].code;
    assert.match(await code(alice), /^[0-9A-F]{10}$/);
    assert.notEqual(await code(alice), await code(bob));
  });

  it('does not let you set your own invite code or id', async () => {
    await denied(db.as(alice, (q) => q(`update public.profiles set friend_code = 'AAAAAAAAAA'`)));
    await denied(db.as(alice, (q) => q(`update public.profiles set id = gen_random_uuid()`)));
  });

  it('does not let you create or delete profiles', async () => {
    await denied(db.as(alice, (q) => q(`insert into public.profiles (id) values (gen_random_uuid())`)));
    await denied(db.as(alice, (q) => q(`delete from public.profiles`)));
  });
});

describe('boards and squares', () => {
  it('are visible to the owner and to friends', async () => {
    for (const user of [alice, bob]) {
      assert.equal(await count(user, 'select 1 from public.boards where id = $1', [aliceBoard]), 1);
      assert.equal(await count(user, 'select 1 from public.squares where board_id = $1', [aliceBoard]), 1);
    }
  });

  it('are invisible to strangers', async () => {
    assert.equal(await count(carol, 'select 1 from public.boards'), 0);
    assert.equal(await count(carol, 'select 1 from public.squares'), 0);
  });

  it('can be edited by the owner', async () => {
    assert.equal(
      await count(alice, `update public.squares set completed_at = now() where board_id = $1`, [aliceBoard]),
      1,
    );
  });

  it('cannot be edited by a friend or a stranger', async () => {
    for (const user of [bob, carol]) {
      assert.equal(
        await count(user, `update public.squares set title = 'Hacked' where board_id = $1`, [aliceBoard]),
        0,
      );
      await assert.rejects(
        db.as(user, (q) =>
          q(`insert into public.squares (board_id, position, title) values ($1, 5, 'Hacked')`, [aliceBoard]),
        ),
        { code: '42501' },
      );
    }
  });

  it('cannot be created in someone else\'s name', () =>
    denied(db.as(bob, (q) => q('insert into public.boards (owner_id, year) values ($1, 2028)', [alice]))));

  it('allow one board per person per year', async () => {
    await assert.rejects(
      db.as(alice, (q) => q('insert into public.boards (year) values (2027)')),
      { code: '23505' },
    );
  });

  it('cannot be moved to another board or position', () =>
    denied(db.as(alice, (q) => q('update public.squares set position = 3 where board_id = $1', [aliceBoard]))));

  it('reject bad positions, long titles and completed empty squares', async () => {
    const insert = (position, title, completed) =>
      db.as(alice, (q) =>
        q('insert into public.squares (board_id, position, title, completed_at) values ($1, $2, $3, $4)', [
          aliceBoard, position, title, completed,
        ]),
      );
    await assert.rejects(insert(25, 'x', null), { code: '23514' });
    await assert.rejects(insert(-1, 'x', null), { code: '23514' });
    await assert.rejects(insert(1, 'x'.repeat(61), null), { code: '23514' });
    await assert.rejects(insert(1, '', new Date()), { code: '23514' });
  });

  it('can be made free by the owner, and only without a goal', async () => {
    const insert = (position, title, completed, free) =>
      db.as(alice, (q) =>
        q(
          'insert into public.squares (board_id, position, title, completed_at, is_free) values ($1, $2, $3, $4, $5)',
          [aliceBoard, position, title, completed, free],
        ),
      );
    await insert(12, '', null, true);
    await assert.rejects(insert(13, 'Try pottery', null, true), { code: '23514' });

    // Friends see which squares are free.
    const seen = await db.as(bob, (q) =>
      q('select is_free from public.squares where board_id = $1 and position = 12', [aliceBoard]),
    );
    assert.equal(seen.rows[0].is_free, true);

    // A free square can't be given a goal or marked done while it stays free...
    const update = (sql) => db.as(alice, (q) => q(`${sql} where board_id = $1 and position = 12`, [aliceBoard]));
    await assert.rejects(update(`update public.squares set title = 'Try pottery'`), { code: '23514' });
    // ...but the owner can turn it back into a goal.
    assert.equal(
      (await update(`update public.squares set is_free = false, title = 'Try pottery'`)).rowCount,
      1,
    );
  });

  it('cannot be made free by a friend or a stranger', async () => {
    for (const user of [bob, carol]) {
      assert.equal(
        await count(user, 'update public.squares set is_free = true where board_id = $1', [aliceBoard]),
        0,
      );
    }
  });

  it('can be named by the owner, who sees the name, as do friends', async () => {
    assert.equal(
      await count(alice, `update public.boards set title = 'Alice''s Goals' where id = $1`, [aliceBoard]),
      1,
    );
    for (const user of [alice, bob]) {
      const { rows } = await db.as(user, (q) =>
        q('select title from public.boards where id = $1', [aliceBoard]),
      );
      assert.equal(rows[0].title, "Alice's Goals");
    }
  });

  it('start with no name', async () => {
    const dave = await db.createUser('Dave');
    const board = await db.createBoard(dave);
    const { rows } = await db.as(dave, (q) => q('select title from public.boards where id = $1', [board]));
    assert.equal(rows[0].title, '');
  });

  it('cannot be named by a friend or a stranger', async () => {
    for (const user of [bob, carol]) {
      assert.equal(
        await count(user, `update public.boards set title = 'Hacked' where id = $1`, [aliceBoard]),
        0,
      );
    }
  });

  it('cannot change owner or year, and reject a name over 30 characters', async () => {
    await denied(db.as(alice, (q) => q('update public.boards set owner_id = $1 where id = $2', [bob, aliceBoard])));
    await denied(db.as(alice, (q) => q('update public.boards set year = 2030 where id = $1', [aliceBoard])));
    await assert.rejects(
      db.as(alice, (q) => q('update public.boards set title = $1 where id = $2', ['x'.repeat(31), aliceBoard])),
      { code: '23514' },
    );
  });

  it('record when a square last changed', async () => {
    const read = async () =>
      (await db.as(alice, (q) => q('select updated_at from public.squares where board_id = $1', [aliceBoard])))
        .rows[0].updated_at;
    const before = await read();
    await db.as(alice, (q) => q(`update public.squares set title = 'Try pottery!' where board_id = $1`, [aliceBoard]));
    assert.ok((await read()) > before);
  });
});
