// How the app is doing, beside the last time it was checked.
//
//   node scripts/analytics.mjs                       rankings, ratings, accounts, downloads by day
//   node scripts/analytics.mjs add store name=number ...   numbers read from App Store Connect
//   node scripts/analytics.mjs add ads name=number ...     numbers read from Apple Ads
//
// Add --disable-warning=MODULE_TYPELESS_PACKAGE_JSON after node to keep it quiet.
// The check-analytics skill runs this and reads the two pages it can't reach.
// What it finds is kept in ~/.funkfinger-bingo/analytics.jsonl (ANALYTICS_FILE to
// change it), outside this public repository. Counts only: no names, ids or goals.
// Downloads come from Apple's daily sales reports, with a key that can only read
// reports. ~/.funkfinger-bingo/app-store.json says which: {"keyId", "issuerId",
// "vendor"}; the key itself is ~/.appstoreconnect/private_keys/AuthKey_<keyId>.p8.
// The comparing and the words are in analytics-report.ts (tested by jest).
import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';

import {
  daysBetween,
  downloadLines,
  firstTimeDownloads,
  goalNumbers,
  keptDays,
  parseHistory,
  parsePairs,
  place,
  refusedDay,
  report,
} from './analytics-report.ts';
import { token } from './app-store-key.ts';

const APP = 6841231389;
const LAUNCH = '2026-12-05';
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

// Only the days not kept from an earlier check. Yesterday's comes out in the morning, Pacific time.
async function days() {
  const { keyId, issuerId, vendor } = JSON.parse(
    readFileSync(join(homedir(), '.funkfinger-bingo', 'app-store.json'), 'utf8'),
  );
  const key = join(homedir(), '.appstoreconnect', 'private_keys', `AuthKey_${keyId}.p8`);
  const bearer = token({ keyId, issuerId }, Date.now(), (message) =>
    execFileSync('openssl', ['dgst', '-sha256', '-sign', key], { input: message }),
  );
  const pacific = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' });
  const yesterday = pacific.format(Date.now() - 86_400_000);
  const kept = keptDays(history);
  const found = {};
  for (const day of daysBetween(LAUNCH, yesterday).filter((each) => !(each in kept))) {
    const query = new URLSearchParams({
      'filter[frequency]': 'DAILY',
      'filter[reportType]': 'SALES',
      'filter[reportSubType]': 'SUMMARY',
      'filter[vendorNumber]': vendor,
      'filter[reportDate]': day,
    });
    const answer = await fetch(`https://api.appstoreconnect.apple.com/v1/salesReports?${query}`, {
      headers: { Authorization: `Bearer ${bearer}`, Accept: 'application/a-gzip' },
      signal: AbortSignal.timeout(20000),
    });
    const downloads = answer.ok
      ? firstTimeDownloads(gunzipSync(Buffer.from(await answer.arrayBuffer())).toString(), APP)
      : refusedDay(answer.status, (await answer.json()).errors?.[0]?.detail ?? '');
    if (downloads !== null) found[day] = downloads;
  }
  return found;
}

const history = existsSync(FILE) ? parseHistory(readFileSync(FILE, 'utf8')) : [];
const now = new Date();
const two = (n) => String(n).padStart(2, '0');
const reading = { day: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}` };

const [command, group, ...rest] = process.argv.slice(2);
if (command === 'add' && (group === 'store' || group === 'ads')) {
  reading[group] = parsePairs(rest);
} else if (command === undefined) {
  const sources = { rankings, ratings, accounts, days };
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

console.log(report(reading, history));
if (command === undefined) {
  // An old number is not today's: when the days could not be read, say missing.
  const known = reading.days ? { ...keptDays(history), ...reading.days } : {};
  console.log(`\nDownloads (Apple's sales reports, Pacific days)\n${downloadLines(known, LAUNCH)}`);
}
if (Object.keys(reading).length > 1) {
  mkdirSync(dirname(FILE), { recursive: true, mode: 0o700 });
  appendFileSync(FILE, `${JSON.stringify(reading)}\n`, { mode: 0o600 });
}
