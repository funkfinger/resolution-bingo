// Emailing a report: only the server can read the reports still to send,
// each is handed over until it is marked sent, and reporting again makes it
// unsent. Nobody can make it send a flood: one email a day for a pair, five a
// day from one reporter, and never the same report to two calls at once.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import { createTestDb } from './db.mjs';

let db;
after(() => db.close());
before(async () => {
  db = await createTestDb();
});

const report = (me, other, reason) =>
  db.as(me, (q) => q('select public.report_friend($1, $2)', [other, reason]));
/** Asks as the Edge Function does. */
const waiting = async () =>
  (await db.asServer((q) => q('select public.reports_to_email() as reports'))).rows[0].reports;
const markSent = (one) =>
  db.asServer((q) =>
    q('select public.mark_report_emailed($1, $2, $3)', [one.reporter, one.reported, one.reported_at]),
  );

/** Lets time pass for every report: both limits look back from now. */
const wait = (time) =>
  db.pool.query(
    `update private.reports
     set handed_at = handed_at - $1::interval, last_emailed_at = last_emailed_at - $1::interval`,
    [time],
  );

describe('reports to email', () => {
  let ana, ben, cat;
  beforeEach(async () => {
    // This file has its own database; start each test with no reports.
    await db.pool.query('delete from private.reports');
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    cat = await db.createUser('Cat');
    await db.befriend(ana, ben);
    await db.befriend(cat, ben);
    await db.createBoard(ben, 'Rude goal');
  });

  it('hands the server who reported whom, why, and what was there', async () => {
    await report(ana, ben, 'card');
    const [one, ...rest] = await waiting();
    assert.deepEqual(rest, []);
    assert.equal(one.reporter, ana);
    assert.equal(one.reporter_name, 'Ana');
    assert.equal(one.reported, ben);
    assert.equal(one.reason, 'card');
    assert.equal(one.snapshot.name, 'Ben');
    assert.deepEqual(one.snapshot.boards[0].goals, ['Rude goal']);
    assert.equal(typeof one.reported_at, 'string');
  });

  it('keeps handing a report over until it is marked sent, then never again', async () => {
    await report(ana, ben, 'card');
    assert.equal((await waiting()).length, 1);
    // Its email failed: nobody marked it. It comes round again.
    await wait('11 minutes');
    const [one] = await waiting();
    await markSent(one);
    await wait('2 days');
    assert.deepEqual(await waiting(), []);
  });

  it('does not hand the same report to two calls while it is being sent', async () => {
    await report(ana, ben, 'card');
    const calls = await Promise.all([waiting(), waiting(), waiting()]);
    assert.equal(calls.flat().length, 1);
    await wait('9 minutes');
    assert.deepEqual(await waiting(), []);
  });

  it('emails one pair once a day, however often they report', async () => {
    await report(ana, ben, 'card');
    await markSent((await waiting())[0]);
    for (const reason of ['name', 'other', 'photo']) {
      await report(ana, ben, reason);
      await wait('11 minutes');
      assert.deepEqual(await waiting(), []);
    }
    // The last one was kept, and goes once the day is up.
    await wait('1 day');
    assert.deepEqual((await waiting()).map((one) => one.reason), ['photo']);
  });

  it('still counts the email when the friend is reported again while it is sent', async () => {
    await report(ana, ben, 'card');
    const [first] = await waiting();
    await report(ana, ben, 'name');
    await markSent(first);
    await wait('11 minutes');
    assert.deepEqual(await waiting(), []);
  });

  it('emails five a day from one reporter, and holds nobody else back', async () => {
    const busy = await db.createUser('Busy');
    for (let n = 0; n < 7; n += 1) {
      const friend = await db.createUser(`Friend ${n}`);
      await db.befriend(busy, friend);
      await report(busy, friend, 'card');
    }
    await report(ana, ben, 'card');
    const first = await waiting();
    assert.equal(first.filter((one) => one.reporter === busy).length, 5);
    assert.equal(first.filter((one) => one.reporter === ana).length, 1);
    for (const one of first) await markSent(one);
    await wait('11 minutes');
    assert.deepEqual(await waiting(), []);
    await wait('1 day');
    assert.equal((await waiting()).length, 2);
  });

  it('hands over the oldest first, each person\'s own report', async () => {
    await report(ana, ben, 'card');
    await report(cat, ben, 'name');
    const both = await waiting();
    assert.deepEqual(
      both.map((one) => [one.reporter, one.reason]),
      [
        [ana, 'card'],
        [cat, 'name'],
      ],
    );
    // Marking one leaves the other waiting.
    await markSent(both[0]);
    await wait('11 minutes');
    assert.deepEqual((await waiting()).map((one) => one.reporter), [cat]);
  });

  it('makes a report unsent when the same friend is reported again', async () => {
    await report(ana, ben, 'card');
    await markSent((await waiting())[0]);
    await report(ana, ben, 'name');
    await wait('1 day');
    assert.deepEqual((await waiting()).map((one) => one.reason), ['name']);
  });

  it('does not mark a newer report sent with an older one\'s time', async () => {
    await report(ana, ben, 'card');
    const [first] = await waiting();
    await report(ana, ben, 'name');
    await markSent(first);
    await wait('1 day');
    assert.deepEqual((await waiting()).map((one) => one.reason), ['name']);
  });

  it('still hands over a report whose reporter has no profile name', async () => {
    await db.pool.query(`update public.profiles set display_name = '' where id = $1`, [ana]);
    await report(ana, ben, 'other');
    assert.equal((await waiting())[0].reporter_name, '');
  });

  it('cannot be read or marked by anyone the app signs in', async () => {
    await report(ana, ben, 'card');
    for (const who of [ana, ben, null]) {
      await assert.rejects(db.as(who, (q) => q('select public.reports_to_email()')), /permission denied/);
      await assert.rejects(
        db.as(who, (q) => q('select public.mark_report_emailed($1, $2, now())', [ana, ben])),
        /permission denied/,
      );
    }
    assert.equal((await waiting()).length, 1);
  });
});
