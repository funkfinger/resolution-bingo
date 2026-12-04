// Test harness: a throwaway database with the shim and every migration applied.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const ADMIN_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/postgres';

/** Creates a fresh database for one test file. Returns helpers and a cleanup. */
export async function createTestDb() {
  const name = `rb_test_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`create database ${name}`);

  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: url.toString(), max: 4 });

  async function close() {
    await pool.end();
    // pool.end() can resolve before the server has let go of every connection.
    // Dropping with force at that moment kills one mid-goodbye, and its error
    // lands after the tests finished and fails the file. Wait for them to go;
    // force stays as the fallback so a stuck connection can't block the drop.
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const { rows } = await admin.query(
        'select count(*)::int as open from pg_stat_activity where datname = $1',
        [name],
      );
      if (rows[0].open === 0) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await admin.query(`drop database ${name} with (force)`);
    await admin.end();
  }

  try {
    await pool.query(readFileSync(join(here, 'shim.sql'), 'utf8'));
    const migrations = join(here, '..', 'migrations');
    for (const file of readdirSync(migrations).sort()) {
      await pool.query(readFileSync(join(migrations, file), 'utf8'));
    }
  } catch (error) {
    // Don't leave connections open, or the test process never exits.
    await close();
    throw error;
  }

  /** Creates an account the way sign-up does and returns its id. */
  async function createUser(fullName) {
    const meta = fullName === undefined ? null : JSON.stringify({ full_name: fullName });
    const { rows } = await pool.query(
      'insert into auth.users (raw_user_meta_data) values ($1) returning id',
      [meta],
    );
    return rows[0].id;
  }

  /**
   * Runs queries as the API would for a signed-in user (or signed out, with
   * userId null). Everything is rolled back unless `commit` is true.
   */
  async function as(userId, fn, { commit = true } = {}) {
    const client = await pool.connect();
    try {
      await client.query('begin');
      if (userId === null) {
        await client.query('set local role anon');
      } else {
        await client.query('set local role authenticated');
        await client.query(`select set_config('request.jwt.claims', $1, true)`, [
          JSON.stringify({ sub: userId, role: 'authenticated' }),
        ]);
      }
      const result = await fn((text, params) => client.query(text, params));
      await client.query(commit ? 'commit' : 'rollback');
      return result;
    } catch (error) {
      await client.query('rollback');
      throw error;
    } finally {
      client.release();
    }
  }

  /** Runs queries as an Edge Function does with the server's own role. */
  async function asServer(fn) {
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query('set local role service_role');
      const result = await fn((text, params) => client.query(text, params));
      await client.query('commit');
      return result;
    } catch (error) {
      await client.query('rollback');
      throw error;
    } finally {
      client.release();
    }
  }

  /** Makes two users friends through the real invite flow. */
  async function befriend(a, b) {
    const { rows } = await as(a, (q) => q('select public.my_friend_code() as code'));
    await as(b, (q) => q('select public.enter_invite_code($1)', [rows[0].code]));
  }

  /** Creates a board with one titled square at position 0 and returns the board id. */
  async function createBoard(owner, title = 'Try pottery') {
    return as(owner, async (q) => {
      const { rows } = await q('insert into public.boards (year) values (2027) returning id');
      await q('insert into public.squares (board_id, position, title) values ($1, 0, $2)', [
        rows[0].id,
        title,
      ]);
      return rows[0].id;
    });
  }

  return { pool, createUser, as, asServer, befriend, createBoard, close };
}
