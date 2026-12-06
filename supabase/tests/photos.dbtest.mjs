// Photos in the account: you see your own and your friends', and only the
// owner can add, replace or remove one. Storage asks the database these
// questions as the person, one row per file, so the rules are tested on rows.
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

const add = (who, name, bucket = 'photos') =>
  db.as(who, (q) => q('insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name]));
/** The names `who` is shown out of the ones asked about. null is someone not signed in. */
const seen = async (who, names) =>
  (
    await db.as(who, (q) =>
      q('select name from storage.objects where name = any($1) order by name', [names]),
    )
  ).rows.map((row) => row.name);
/** How many files a replace touched. */
const replace = async (who, name) =>
  (
    await db.as(who, (q) =>
      q('update storage.objects set updated_at = now() where name = $1', [name]),
    )
  ).rowCount;
const move = async (who, name, to) =>
  (await db.as(who, (q) => q('update storage.objects set name = $2 where name = $1', [name, to])))
    .rowCount;
const remove = async (who, name) =>
  (await db.as(who, (q) => q('delete from storage.objects where name = $1', [name]))).rowCount;
const exists = async (name) =>
  (await rows('select 1 from storage.objects where name = $1', [name])).length === 1;

const denied = (promise) => assert.rejects(promise, { code: '42501' });

describe('the photos bucket', () => {
  it('is private, takes JPEGs only and nothing over 2 MB', async () => {
    const [bucket] = await rows(`select * from storage.buckets where id = 'photos'`);
    assert.equal(bucket.public, false);
    assert.equal(Number(bucket.file_size_limit), 2 * 1024 * 1024);
    assert.deepEqual([...bucket.allowed_mime_types], ['image/jpeg']);
  });
});

describe('a photo', () => {
  let ana, ben, stranger, anaBoard, benBoard, anaPhoto;

  // Ana and Ben are friends; the stranger is nobody's friend. Ana has a photo
  // on square 3.
  beforeEach(async () => {
    ana = await db.createUser('Ana');
    ben = await db.createUser('Ben');
    stranger = await db.createUser('Sam');
    await db.befriend(ana, ben);
    anaBoard = await db.createBoard(ana);
    benBoard = await db.createBoard(ben);
    anaPhoto = `${ana}/${anaBoard}/3.jpg`;
    await add(ana, anaPhoto);
  });

  describe('added', () => {
    it('goes on a square of my own board', async () => {
      assert.equal(await exists(anaPhoto), true);
      await add(ana, `${ana}/${anaBoard}/0.jpg`);
      await add(ana, `${ana}/${anaBoard}/24.jpg`);
      assert.equal(await exists(`${ana}/${anaBoard}/24.jpg`), true);
    });

    it('cannot go under someone else\'s name, friend or not', async () => {
      await denied(add(ben, `${ana}/${anaBoard}/4.jpg`));
      await denied(add(stranger, `${ana}/${anaBoard}/4.jpg`));
      assert.equal(await exists(`${ana}/${anaBoard}/4.jpg`), false);
    });

    it('cannot go on a board that is not mine, under my own name', async () => {
      await denied(add(ben, `${ben}/${anaBoard}/4.jpg`));
      await denied(add(ben, `${ben}/${ben}/4.jpg`));
    });

    it('cannot have any other kind of name', async () => {
      const mine = `${ana}/${anaBoard}`;
      for (const name of [
        `${mine}/25.jpg`,
        `${mine}/-1.jpg`,
        `${mine}/03.jpg`,
        `${mine}/3.png`,
        `${mine}/3.jpg.exe`,
        `${mine}/3`,
        `${mine}/more/3.jpg`,
        `${ana}/3.jpg`,
        `${mine.toUpperCase()}/3.jpg`,
        '3.jpg',
        '',
      ]) {
        await denied(add(ana, name));
      }
    });

    it('cannot be added by someone who is not signed in', async () => {
      await denied(add(null, `${ana}/${anaBoard}/4.jpg`));
    });

    it('cannot go in any other bucket', async () => {
      await db.pool.query(`insert into storage.buckets (id, name) values ('other', 'other')
                           on conflict do nothing`);
      await denied(add(ana, `${ana}/${anaBoard}/4.jpg`, 'other'));
    });
  });

  describe('seen', () => {
    it('by its owner', async () => {
      assert.deepEqual(await seen(ana, [anaPhoto]), [anaPhoto]);
    });

    it('by a friend', async () => {
      assert.deepEqual(await seen(ben, [anaPhoto]), [anaPhoto]);
    });

    it('not by anyone else', async () => {
      assert.deepEqual(await seen(stranger, [anaPhoto]), []);
    });

    it('not by someone who is not signed in', async () => {
      assert.deepEqual(await seen(null, [anaPhoto]), []);
    });

    it('no longer by a friend who has been removed', async () => {
      await db.as(ana, (q) => q('select public.remove_friend($1)', [ben]));
      assert.deepEqual(await seen(ben, [anaPhoto]), []);
      assert.deepEqual(await seen(ana, [anaPhoto]), [anaPhoto]);
    });

    it('only among my own and my friends\', when I ask for everything', async () => {
      const benPhoto = `${ben}/${benBoard}/7.jpg`;
      await add(ben, benPhoto);
      const samBoard = await db.createBoard(stranger);
      const samPhoto = `${stranger}/${samBoard}/1.jpg`;
      await add(stranger, samPhoto);

      const all = [anaPhoto, benPhoto, samPhoto];
      assert.deepEqual(await seen(ana, all), [anaPhoto, benPhoto].sort());
      assert.deepEqual(await seen(stranger, all), [samPhoto]);
    });

    it('not when it is in the bucket under a name that belongs to nobody', async () => {
      // Only the server's own role could put one there.
      await db.pool.query(`insert into storage.objects (bucket_id, name) values ('photos', 'loose.jpg')
                           on conflict do nothing`);
      assert.deepEqual(await seen(ana, ['loose.jpg']), []);
    });
  });

  describe('replaced', () => {
    it('by its owner', async () => {
      assert.equal(await replace(ana, anaPhoto), 1);
    });

    it('not by a friend or anyone else', async () => {
      assert.equal(await replace(ben, anaPhoto), 0);
      assert.equal(await replace(stranger, anaPhoto), 0);
      assert.equal(await replace(null, anaPhoto), 0);
    });

    it('cannot be moved to a name that is not mine', async () => {
      await denied(move(ana, anaPhoto, `${ben}/${benBoard}/3.jpg`));
      await denied(move(ana, anaPhoto, `${ana}/${anaBoard}/nope.jpg`));
      assert.equal(await exists(anaPhoto), true);
    });
  });

  describe('removed', () => {
    it('by its owner', async () => {
      assert.equal(await remove(ana, anaPhoto), 1);
      assert.equal(await exists(anaPhoto), false);
    });

    it('not by a friend or anyone else', async () => {
      assert.equal(await remove(ben, anaPhoto), 0);
      assert.equal(await remove(stranger, anaPhoto), 0);
      assert.equal(await remove(null, anaPhoto), 0);
      assert.equal(await exists(anaPhoto), true);
    });
  });
});

describe('the photo helpers', () => {
  it('cannot be called by someone who is not signed in', async () => {
    await denied(db.as(null, (q) => q(`select private.photo_owner('x')`)));
    await denied(db.as(null, (q) => q(`select private.is_my_photo('x')`)));
  });
});
