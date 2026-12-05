// A finished goal is announced to friends, and each person chooses, friend
// by friend, whether to hear of goals, bingos and blackouts.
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
const save = (user, token) => db.as(user, (q) => q('select public.save_push_token($1)', [token]));

/** Asks as the Edge Function does. */
const claim = async (sender, kind, { board = null, square = null, other = null } = {}) =>
  (
    await db.asServer((q) =>
      q('select public.claim_notice($1, $2, $3, $4, $5) as notice', [sender, kind, board, square, other]),
    )
  ).rows[0].notice;

/** Puts done goals on the owner's board at these positions. */
const daub = (owner, board, positions, { title = 'Goal', when = 'now()' } = {}) =>
  db.as(owner, async (q) => {
    for (const position of positions) {
      await q(
        `insert into public.squares (board_id, position, title, completed_at)
         values ($1, $2, $3, ${when})
         on conflict (board_id, position) do update set title = $3, completed_at = ${when}`,
        [board, position, title],
      );
    }
  });

const choose = (listener, friend, news, wanted) =>
  db.as(listener, (q) => q('select public.set_notice_choice($1, $2, $3)', [friend, news, wanted]));
// Kept choices that these people made or are about. Earlier tests' rows are still in the table.
const keptAmong = (...people) =>
  rows('select 1 from private.notice_choices where listener = any ($1) or about = any ($1)', [people]);
const choicesOf = async (listener) =>
  (await db.as(listener, (q) => q('select public.my_notice_choices() as choices'))).rows[0].choices;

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

describe('announcing a finished goal', () => {
  it('tells every friend, and nobody else, which goal', async () => {
    await daub(owner, board, [7], { title: 'Fly a kite' });
    assert.deepEqual(await claim(owner, 'goal', { board, square: 7 }), {
      kind: 'goal',
      name: 'Owner',
      goal: 'Fly a kite',
      friend: owner,
      tokens: ['pat-phone', 'sam-phone'],
    });
  });

  it('says it once, even if the daub is taken back and put on again', async () => {
    await daub(owner, board, [7]);
    assert.notEqual(await claim(owner, 'goal', { board, square: 7 }), null);
    assert.equal(await claim(owner, 'goal', { board, square: 7 }), null);
    await db.as(owner, (q) =>
      q('update public.squares set completed_at = null where board_id = $1 and position = 7', [board]),
    );
    await daub(owner, board, [7]);
    assert.equal(await claim(owner, 'goal', { board, square: 7 }), null);
  });

  it('says nothing about a goal not done, a free square, or an empty one', async () => {
    // Position 0 has a goal that is not done.
    assert.equal(await claim(owner, 'goal', { board, square: 0 }), null);
    assert.equal(await claim(owner, 'goal', { board, square: 9 }), null);
    await db.as(owner, (q) =>
      q('insert into public.squares (board_id, position, is_free) values ($1, 12, true)', [board]),
    );
    assert.equal(await claim(owner, 'goal', { board, square: 12 }), null);
    await daub(owner, board, [3], { title: '  ' });
    assert.equal(await claim(owner, 'goal', { board, square: 3 }), null);
  });

  it('says nothing about a goal done long ago, and leaves it unclaimed', async () => {
    // A card filled in before signing in reaches the server all at once: not news.
    await daub(owner, board, [7], { when: `now() - interval '2 hours'` });
    assert.equal(await claim(owner, 'goal', { board, square: 7 }), null);
    assert.deepEqual(await rows('select 1 from private.sent_notices where about = $1', [owner]), []);
  });

  it("says nothing about a board that is not the caller's", async () => {
    await daub(owner, board, [7]);
    assert.equal(await claim(pat, 'goal', { board, square: 7 }), null);
    assert.equal(await claim(stranger, 'goal', { board, square: 7 }), null);
  });

  it('leaves the goal that finished a line to the bingo, for those who hear bingos', async () => {
    await daub(owner, board, [0, 1, 2, 3, 4]);
    // Sam has turned bingos off for Owner, so still hears of the goal.
    await choose(sam, owner, 'bingos', false);
    assert.deepEqual((await claim(owner, 'goal', { board, square: 4 })).tokens, ['sam-phone']);
    assert.deepEqual((await claim(owner, 'bingo', { board })).tokens, ['pat-phone']);
  });

  it('leaves the goal that filled the card to the blackout, for those who hear blackouts', async () => {
    await daub(owner, board, Array.from({ length: 25 }, (_, position) => position));
    await choose(sam, owner, 'blackouts', false);
    assert.deepEqual((await claim(owner, 'goal', { board, square: 24 })).tokens, ['sam-phone']);
    const blackout = await claim(owner, 'bingo', { board });
    assert.equal(blackout.kind, 'blackout');
    assert.deepEqual(blackout.tokens, ['pat-phone']);
  });
});

describe('choosing what to hear about a friend', () => {
  it('starts with everything on, and nothing kept', async () => {
    assert.deepEqual(await choicesOf(pat), []);
    assert.deepEqual(await keptAmong(owner, pat, sam, stranger), []);
  });

  it('turns one kind off for one friend, and on again', async () => {
    await choose(pat, owner, 'goals', false);
    assert.deepEqual(await choicesOf(pat), [
      { friend: owner, goals: false, bingos: true, blackouts: true },
    ]);
    await choose(pat, owner, 'blackouts', false);
    await choose(pat, owner, 'goals', true);
    assert.deepEqual(await choicesOf(pat), [
      { friend: owner, goals: true, bingos: true, blackouts: false },
    ]);
  });

  it('is only ever your own: nobody else sees or changes it', async () => {
    await choose(pat, owner, 'goals', false);
    assert.deepEqual(await choicesOf(sam), []);
    assert.deepEqual(await choicesOf(owner), []);
    // Sam's choice about Owner does not touch Pat's.
    await choose(sam, owner, 'goals', true);
    assert.equal((await choicesOf(pat))[0].goals, false);
  });

  it('keeps a finished goal from someone who turned goals off for that friend', async () => {
    await choose(pat, owner, 'goals', false);
    await daub(owner, board, [7]);
    assert.deepEqual((await claim(owner, 'goal', { board, square: 7 })).tokens, ['sam-phone']);
  });

  it('keeps a bingo from someone who turned bingos off, but not a blackout', async () => {
    await choose(pat, owner, 'bingos', false);
    await daub(owner, board, [0, 1, 2, 3, 4]);
    assert.deepEqual((await claim(owner, 'bingo', { board })).tokens, ['sam-phone']);
    await daub(owner, board, Array.from({ length: 25 }, (_, position) => position));
    assert.deepEqual((await claim(owner, 'bingo', { board })).tokens, ['pat-phone', 'sam-phone']);
  });

  it('keeps a blackout from someone who turned blackouts off', async () => {
    await choose(pat, owner, 'blackouts', false);
    await daub(owner, board, Array.from({ length: 25 }, (_, position) => position));
    const blackout = await claim(owner, 'bingo', { board });
    assert.equal(blackout.kind, 'blackout');
    assert.deepEqual(blackout.tokens, ['sam-phone']);
  });

  it('is about one friend only: another friend is still heard', async () => {
    const other = await db.createBoard(sam, 'Goal');
    await choose(pat, owner, 'goals', false);
    await db.befriend(pat, sam);
    await daub(sam, other, [7]);
    assert.ok((await claim(sam, 'goal', { board: other, square: 7 })).tokens.includes('pat-phone'));
  });

  it('can only be set about a friend, by someone signed in, for a kind that exists', async () => {
    await assert.rejects(choose(pat, stranger, 'goals', false), /Not a friend/);
    await assert.rejects(choose(pat, pat, 'goals', false), /Not a friend/);
    await assert.rejects(choose(pat, owner, 'cheers', false), /Not a kind of news/);
    await assert.rejects(choose(null, owner, 'goals', false), /permission denied/);
    await assert.rejects(choicesOf(null), /permission denied/);
    assert.deepEqual(await keptAmong(owner, pat, sam, stranger), []);
  });

  it('cannot be read or written directly by anyone the app signs in', async () => {
    await choose(pat, owner, 'goals', false);
    for (const who of [pat, owner, null]) {
      await assert.rejects(db.as(who, (q) => q('select * from private.notice_choices')), /permission denied/);
    }
  });

  it('goes with the friendship, so friends again start from everything on', async () => {
    await choose(pat, owner, 'goals', false);
    await choose(owner, pat, 'bingos', false);
    await choose(sam, owner, 'goals', false);
    await db.as(pat, (q) => q('select public.remove_friend($1)', [owner]));
    assert.deepEqual(await choicesOf(pat), []);
    assert.deepEqual(await choicesOf(owner), []);
    // Sam and Owner are still friends.
    assert.equal((await choicesOf(sam)).length, 1);
  });

  it('goes with either account', async () => {
    await choose(pat, owner, 'goals', false);
    await choose(sam, owner, 'goals', false);
    assert.equal((await keptAmong(owner)).length, 2);
    await db.as(pat, (q) => q('select public.delete_my_account()'));
    assert.equal((await keptAmong(owner)).length, 1);
    await db.as(owner, (q) => q('select public.delete_my_account()'));
    assert.deepEqual(await keptAmong(owner, pat, sam), []);
  });
});
