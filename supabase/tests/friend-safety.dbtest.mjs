// Removing a friend ends it for good; a report is kept where nobody the app
// signs in can read it.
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
const codeOf = async (user) =>
  (await rows('select friend_code from public.profiles where id = $1', [user]))[0].friend_code;
const areFriends = async (a, b) =>
  (await rows('select 1 from public.friendships where $1 in (user_a, user_b) and $2 in (user_a, user_b)', [a, b]))
    .length === 1;
const removeFriend = async (me, other) =>
  (await db.as(me, (q) => q('select public.remove_friend($1) as code', [other]))).rows[0].code;
const report = (me, other, reason) =>
  db.as(me, (q) => q('select public.report_friend($1, $2)', [other, reason]));
const cheer = (from, board) =>
  db.as(from, (q) =>
    q(`insert into public.cheers (board_id, position, emoji) values ($1, 0, '🎉')`, [board]),
  );

describe('removing a friend', () => {
  let ana, ben, cat, anaBoard, benBoard;

  // Ana is friends with Ben and Cat. Everyone has cheered Ana; Ana has cheered Ben.
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    cat = await db.createUser('Cat');
    await db.befriend(ana, ben);
    await db.befriend(ana, cat);
    anaBoard = await db.createBoard(ana, 'Fly a kite');
    benBoard = await db.createBoard(ben, 'Try pottery');
    await cheer(ben, anaBoard);
    await cheer(cat, anaBoard);
    await cheer(ana, benBoard);
  });

  it('ends the friendship, and only that one', async () => {
    await removeFriend(ana, ben);
    assert.equal(await areFriends(ana, ben), false);
    assert.equal(await areFriends(ana, cat), true);
  });

  it("hides each one's card from the other", async () => {
    await removeFriend(ana, ben);
    const seen = async (who, board) =>
      (await db.as(who, (q) => q('select 1 from public.squares where board_id = $1', [board]))).rows.length;
    assert.equal(await seen(ben, anaBoard), 0);
    assert.equal(await seen(ana, benBoard), 0);
    assert.equal(await seen(cat, anaBoard), 1);
  });

  it('takes away the cheers the two left each other, and nobody else\'s', async () => {
    await removeFriend(ana, ben);
    const from = async (board) =>
      (await rows('select from_user from public.cheers where board_id = $1', [board])).map((row) => row.from_user);
    assert.deepEqual(await from(anaBoard), [cat]);
    assert.deepEqual(await from(benBoard), []);
  });

  it('gives a new invite code, so the old one cannot be used to come back', async () => {
    const old = await codeOf(ana);
    const fresh = await removeFriend(ana, ben);
    assert.notEqual(fresh, old);
    assert.equal(await codeOf(ana), fresh);
    const { rows: answer } = await db.as(ben, (q) =>
      q('select public.enter_invite_code($1) as answer', [old]),
    );
    assert.equal(answer[0].answer.result, 'unknown-code');
    assert.equal(await areFriends(ana, ben), false);
  });

  it("leaves the other person's invite code alone", async () => {
    const bens = await codeOf(ben);
    await removeFriend(ana, ben);
    assert.equal(await codeOf(ben), bens);
  });

  it('changes nothing, code included, for someone who is not a friend', async () => {
    const stranger = await db.createUser('Stranger');
    const old = await codeOf(ana);
    assert.equal(await removeFriend(ana, stranger), old);
    assert.equal(await areFriends(ana, ben), true);
    assert.equal(
      (await rows('select 1 from public.cheers where board_id in ($1, $2)', [anaBoard, benBoard])).length,
      3,
    );
  });

  it('cannot end a friendship between two other people', async () => {
    await removeFriend(cat, ben);
    assert.equal(await areFriends(ana, ben), true);
  });

  it('is refused for someone signed out', async () => {
    await assert.rejects(db.as(null, (q) => q('select public.remove_friend($1)', [ben])), /permission denied/);
  });
});

describe('reporting a friend', () => {
  let ana, ben, stranger;
  // The database is shared by every test in this file, so look only at Ana's reports.
  const reportsBy = (reporter) =>
    rows('select * from private.reports where reporter = $1', [reporter]);

  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    stranger = await db.createUser('Stranger');
    await db.befriend(ana, ben);
    await db.createBoard(ben, 'Try pottery');
  });

  it('keeps who, whom, why, and what their name and card said', async () => {
    await report(ana, ben, 'card');
    const [kept] = await reportsBy(ana);
    assert.equal(kept.reporter, ana);
    assert.equal(kept.reported, ben);
    assert.equal(kept.reason, 'card');
    assert.equal(kept.snapshot.name, 'Ben');
    assert.deepEqual(kept.snapshot.boards.map((board) => board.goals), [['Try pottery']]);
  });

  it('keeps what was there even after they change it', async () => {
    await report(ana, ben, 'card');
    await db.as(ben, (q) => q(`update public.squares set title = 'Nothing to see'`));
    assert.equal((await rows(`select 1 from public.squares where title = 'Nothing to see'`)).length, 1);
    const [kept] = await reportsBy(ana);
    assert.deepEqual(kept.snapshot.boards[0].goals, ['Try pottery']);
  });

  it('replaces an earlier report of the same person', async () => {
    await report(ana, ben, 'card');
    await report(ana, ben, 'name');
    assert.deepEqual((await reportsBy(ana)).map((kept) => kept.reason), ['name']);
  });

  it('can be about a photo, and keeps which goals had one and where the file is', async () => {
    const [{ id: board }] = await rows('select id from public.boards where owner_id = $1', [ben]);
    await db.as(ben, async (q) => {
      await q(`insert into public.squares (board_id, position, title) values ($1, 7, 'Fly a kite')`, [
        board,
      ]);
      // Square 0 has a goal; square 7's goal is not done; square 9 has no goal at all.
      for (const square of [7, 0, 9]) {
        await q(`insert into storage.objects (bucket_id, name) values ('photos', $1)`, [
          `${ben}/${board}/${square}.jpg`,
        ]);
      }
    });
    // Someone else's photo, and a loose file in the bucket, are not Ben's.
    const strangerBoard = await db.createBoard(stranger);
    await db.as(stranger, (q) =>
      q(`insert into storage.objects (bucket_id, name) values ('photos', $1)`, [
        `${stranger}/${strangerBoard}/0.jpg`,
      ]),
    );
    await db.pool.query(
      `insert into storage.objects (bucket_id, name) values ('photos', 'loose.jpg') on conflict do nothing`,
    );

    await report(ana, ben, 'photo');
    const [kept] = await reportsBy(ana);
    assert.equal(kept.reason, 'photo');
    assert.deepEqual(kept.snapshot.boards[0].photos, [
      { square: 0, goal: 'Try pottery', caption: '', file: `${ben}/${board}/0.jpg` },
      { square: 7, goal: 'Fly a kite', caption: '', file: `${ben}/${board}/7.jpg` },
      { square: 9, goal: '', caption: '', file: `${ben}/${board}/9.jpg` },
    ]);
  });

  it('keeps an empty list of photos for a card with none', async () => {
    await report(ana, ben, 'card');
    const [kept] = await reportsBy(ana);
    assert.deepEqual(kept.snapshot.boards[0].photos, []);
  });

  it('takes only the reasons it knows', async () => {
    await assert.rejects(report(ana, ben, 'because'));
  });

  it('is only for friends, whose cards are the only ones you can see', async () => {
    await assert.rejects(report(ana, stranger, 'card'), /Not one of your friends/);
    await assert.rejects(report(ana, ana, 'card'), /Not one of your friends/);
    assert.deepEqual(await reportsBy(ana), []);
  });

  it('cannot be read by anyone the app signs in, the reporter included', async () => {
    await report(ana, ben, 'card');
    for (const who of [ana, ben, null]) {
      await assert.rejects(db.as(who, (q) => q('select * from private.reports')), /permission denied/);
    }
  });

  it('outlives the friendship and the reported account, and goes with the reporter', async () => {
    await report(ana, ben, 'card');
    await db.as(ana, (q) => q('select public.remove_friend($1)', [ben]));
    await db.as(ben, (q) => q('select public.delete_my_account()'));
    assert.equal((await reportsBy(ana)).length, 1);
    await db.as(ana, (q) => q('select public.delete_my_account()'));
    assert.equal((await reportsBy(ana)).length, 0);
  });

  it('is refused for someone signed out', async () => {
    await assert.rejects(
      db.as(null, (q) => q(`select public.report_friend($1, 'card')`, [ben])),
      /permission denied/,
    );
  });
});
