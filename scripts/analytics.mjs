// How the app is doing, beside the last time it was checked.
//
//   node scripts/analytics.mjs                       rankings, ratings, accounts and goals
//   node scripts/analytics.mjs add store name=number ...   numbers read from App Store Connect
//   node scripts/analytics.mjs add ads name=number ...     numbers read from Apple Ads
//
// Add --disable-warning=MODULE_TYPELESS_PACKAGE_JSON after node to keep it quiet.
// The check-analytics skill runs this and reads the two pages it can't reach.
// What it finds is kept in ~/.funkfinger-bingo/analytics.jsonl (ANALYTICS_FILE to
// change it), outside this public repository. Counts only: no names, ids or goals.
// The comparing and the words are in analytics-report.ts (tested by jest).
import { execFile } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { goalNumbers, parseHistory, parsePairs, place, report } from './analytics-report.ts';

const APP = 6841231389;
// The test friend is not a person using the app.
const TEST_FRIEND = 'aaaaaaaa-0000-4000-8000-000000000001';
const SEARCHES = [
  '2027 bingo',
  'bingo 2027',
  'resolution bingo',
  'new year bingo',
  'new years bingo',
  "new year's bingo",
  'new year resolution bingo',
  'resolution bingo 2027',
  'new year resolution',
  'new year resolutions',
  'goal bingo',
  'bingo card 2027',
];
const FILE = process.env.ANALYTICS_FILE ?? join(homedir(), '.funkfinger-bingo', 'analytics.jsonl');

async function apple(path, params) {
  const url = `https://itunes.apple.com/${path}?${new URLSearchParams({ country: 'us', ...params })}`;
  const answer = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!answer.ok) throw new Error(`Apple answered ${answer.status}`);
  return (await answer.json()).results;
}

async function rankings() {
  const places = {};
  for (const term of SEARCHES) {
    // One at a time, a second apart: Apple refuses a burst.
    const apps = await apple('search', { term, entity: 'software', limit: '200' });
    if (apps.length === 0) throw new Error(`Apple gave no results for "${term}"`);
    places[term] = place(
      apps.map((app) => app.trackId),
      APP,
    );
    await sleep(1000);
  }
  return places;
}

async function ratings() {
  const [app] = await apple('lookup', { id: String(APP) });
  if (!app) throw new Error('Apple does not list the app');
  return { ratings: app.userRatingCount ?? 0, average: app.averageUserRating ?? 0 };
}

async function accounts() {
  const sql = `select count(s.*) filter (where s.title <> '')::int as goals,
    count(s.*) filter (where s.completed_at is not null)::int as done
    from public.profiles p left join public.boards b on b.owner_id = p.id
    left join public.squares s on s.board_id = b.id
    where p.id <> '${TEST_FRIEND}' group by p.id`;
  const { stdout } = await promisify(execFile)(
    'supabase',
    ['db', 'query', '--remote', '--read-only', sql],
    { cwd: join(dirname(fileURLToPath(import.meta.url)), '..'), timeout: 60000 },
  );
  const { rows } = JSON.parse(stdout.slice(stdout.indexOf('{'), stdout.lastIndexOf('}') + 1));
  return {
    ...goalNumbers(rows.map((row) => Number(row.goals))),
    'goals done': rows.reduce((sum, row) => sum + Number(row.done), 0),
  };
}

const now = new Date();
const two = (n) => String(n).padStart(2, '0');
const reading = { day: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}` };

const [command, group, ...rest] = process.argv.slice(2);
if (command === 'add' && (group === 'store' || group === 'ads')) {
  reading[group] = parsePairs(rest);
} else if (command === undefined) {
  const sources = { rankings, ratings, accounts };
  await Promise.all(
    Object.entries(sources).map(async ([name, read]) => {
      try {
        reading[name] = await read();
      } catch (error) {
        console.error(`Could not read ${name}: ${String(error.message).split('\n')[0]}`);
        process.exitCode = 1;
      }
    }),
  );
} else {
  console.error('Usage: analytics.mjs [add store|ads name=number ...]');
  process.exit(2);
}

const history = existsSync(FILE) ? parseHistory(readFileSync(FILE, 'utf8')) : [];
console.log(report(reading, history));
if (Object.keys(reading).length > 1) {
  mkdirSync(dirname(FILE), { recursive: true, mode: 0o700 });
  appendFileSync(FILE, `${JSON.stringify(reading)}\n`, { mode: 0o600 });
}
