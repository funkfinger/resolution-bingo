// Emailing a report: only the server can read the reports still to send,
// each is handed over until it is marked sent, and reporting again makes it
// unsent.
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
    const [one] = await waiting();
    await markSent(one);
    assert.deepEqual(await waiting(), []);
  });

  it('hands over the oldest first, each person\'s own report', async () => {
    await report(ana, ben, 'card');
    await report(cat, ben, 'name');
    assert.deepEqual(
      (await waiting()).map((one) => [one.reporter, one.reason]),
      [
        [ana, 'card'],
        [cat, 'name'],
      ],
    );
    // Marking one leaves the other waiting.
    await markSent((await waiting())[0]);
    assert.deepEqual((await waiting()).map((one) => one.reporter), [cat]);
  });

  it('makes a report unsent when the same friend is reported again', async () => {
    await report(ana, ben, 'card');
    await markSent((await waiting())[0]);
    await report(ana, ben, 'name');
    assert.deepEqual((await waiting()).map((one) => one.reason), ['name']);
  });

  it('does not mark a newer report sent with an older one\'s time', async () => {
    await report(ana, ben, 'card');
    const [first] = await waiting();
    await report(ana, ben, 'name');
    await markSent(first);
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
