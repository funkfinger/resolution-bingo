// Apple's refresh token: you can keep and read back your own, and that is all.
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
const save = (user, token) =>
  db.as(user, (q) => q('select public.save_apple_refresh_token($1)', [token]));
const mine = async (user) =>
  (await db.as(user, (q) => q('select public.my_apple_refresh_token() as token'))).rows[0].token;

describe('Apple refresh tokens', () => {
  let ana, ben;

  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
  });

  it('keeps your token and gives it back to you', async () => {
    await save(ana, 'ana-token');
    assert.equal(await mine(ana), 'ana-token');
  });

  it('has nothing for someone who never kept one', async () => {
    await save(ana, 'ana-token');
    assert.equal(await mine(ben), null);
  });

  it('replaces the old token when you sign in again', async () => {
    await save(ana, 'first');
    await save(ana, 'second');
    assert.equal(await mine(ana), 'second');
    assert.equal(
      await total('select count(*)::int as n from private.apple_tokens where user_id = $1', [ana]),
      1,
    );
  });

  it('never gives you anyone else’s', async () => {
    await save(ana, 'ana-token');
    await save(ben, 'ben-token');
    assert.equal(await mine(ana), 'ana-token');
    assert.equal(await mine(ben), 'ben-token');
    // No argument to name another person with.
    await assert.rejects(
      db.as(ben, (q) => q('select public.my_apple_refresh_token($1)', [ana])),
      { code: '42883' }, // no such function
    );
  });

  it('cannot be read, written or deleted directly, signed in or not', async () => {
    await save(ana, 'ana-token');
    for (const who of [ana, ben, null]) {
      for (const sql of [
        'select * from private.apple_tokens',
        `insert into private.apple_tokens (user_id, refresh_token) values ('${ben}', 'x')`,
        `update private.apple_tokens set refresh_token = 'x'`,
        'delete from private.apple_tokens',
      ]) {
        await assert.rejects(
          db.as(who, (q) => q(sql)),
          { code: '42501' },
          `${who === null ? 'signed out' : 'signed in'}: ${sql}`,
        );
      }
    }
    assert.equal(await mine(ana), 'ana-token');
  });

  it('is refused when signed out', async () => {
    const before = await total('select count(*)::int as n from private.apple_tokens');
    await assert.rejects(
      db.as(null, (q) => q(`select public.save_apple_refresh_token('x')`)),
      { code: '42501' },
    );
    await assert.rejects(
      db.as(null, (q) => q('select public.my_apple_refresh_token()')),
      { code: '42501' },
    );
    assert.equal(await total('select count(*)::int as n from private.apple_tokens'), before);
  });

  it('refuses an empty token', async () => {
    await assert.rejects(save(ana, ''), { code: '23514' });
    assert.equal(await mine(ana), null);
  });

  it('goes when the account is deleted', async () => {
    await save(ana, 'ana-token');
    await save(ben, 'ben-token');
    await db.as(ana, (q) => q('select public.delete_my_account()'));
    assert.equal(
      await total('select count(*)::int as n from private.apple_tokens where user_id = $1', [ana]),
      0,
    );
    assert.equal(await mine(ben), 'ben-token');
  });
});
