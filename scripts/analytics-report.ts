// What the analytics check keeps and says. Pure: scripts/analytics.mjs gathers
// the numbers, this compares them with the last ones and writes the lines.

/** One group of numbers, by label. null is "looked for and not there". */
export type Numbers = Record<string, number | null>;

export const GROUPS = ['rankings', 'ratings', 'accounts', 'store', 'ads'] as const;
export type Group = (typeof GROUPS)[number];

/** What one check found. A group that could not be read is left out, never zero. */
export type Reading = { day: string; note?: string; days?: Days } & Partial<Record<Group, Numbers>>;

/** First-time downloads by day, 'YYYY-MM-DD'. A day that is not there has not been read. */
export type Days = Record<string, number>;

const TITLES: Record<Group, string> = {
  rankings: 'Search rankings (US, lower is better)',
  ratings: 'Store ratings',
  accounts: 'Accounts and goals (signed-in people only)',
  store: 'App Store Connect, last 30 days',
  ads: 'Apple Ads, last 7 days',
};

/** Our place in a list of app ids, counting from 1, or null when we are not in it. */
export function place(ids: number[], app: number): number | null {
  const index = ids.indexOf(app);
  return index === -1 ? null : index + 1;
}

/** Goals per account, as the numbers worth following. */
export function goalNumbers(goals: number[]): Numbers {
  const withGoals = goals.filter((n) => n > 0);
  const total = goals.reduce((sum, n) => sum + n, 0);
  const average = (of: number[]) => (of.length ? Math.round((total / of.length) * 10) / 10 : 0);
  return {
    accounts: goals.length,
    'with goals': withGoals.length,
    'average goals (all)': average(goals),
    'average goals (those with any)': average(withGoals),
  };
}

/** Reads `downloads=30 "page views=89"` from the command line. */
export function parsePairs(pairs: string[]): Numbers {
  if (pairs.length === 0) throw new Error('Give at least one name=number.');
  return Object.fromEntries(
    pairs.map((pair) => {
      const [, name, value] = /^([^=]+)=(\d+(?:\.\d+)?)$/.exec(pair) ?? [];
      if (!name) throw new Error(`Not name=number: ${pair}`);
      return [name.trim(), Number(value)];
    }),
  );
}

/** The kept readings, one JSON object a line, oldest first. */
export function parseHistory(text: string): Reading[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Reading);
}

/** The latest reading of a group from a day before this one: a second look the same day is not news. */
export function previous(history: Reading[], group: Group, day: string): Reading | undefined {
  return history
    .filter((reading) => reading.day < day && reading[group])
    .sort((a, b) => (a.day < b.day ? -1 : 1))
    .at(-1);
}

/** Every day from one to another, both included. */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let at = Date.parse(from); at <= Date.parse(to); at += 86_400_000) {
    days.push(new Date(at).toISOString().slice(0, 10));
  }
  return days;
}

/** The daily downloads kept so far, from every reading. */
export function keptDays(history: Reading[]): Days {
  return Object.assign({}, ...history.map((reading) => reading.days ?? {}));
}

// Apple's product types for an app got for the first time: iPhone, universal, iPad.
// 3F is a download again and 7F an update.
const FIRST_TIME = ['1', '1F', '1T'];

/** First-time downloads of one app in a daily sales report (Apple's tab-separated text). */
export function firstTimeDownloads(tsv: string, app: number): number {
  const [head = [], ...rows] = tsv
    .trim()
    .split('\n')
    .map((line) => line.split('\t').map((cell) => cell.trim()));
  const [id, type, units] = ['Apple Identifier', 'Product Type Identifier', 'Units'].map((name) => {
    const index = head.indexOf(name);
    if (index === -1) throw new Error(`The sales report has no "${name}" column`);
    return index;
  });
  return rows
    .filter((row) => row[id] === String(app) && FIRST_TIME.includes(row[type]))
    .reduce((sum, row) => sum + Number(row[units]), 0);
}

/** What a refused daily report means: 0 for a day nobody downloaded, null for one not out yet. */
export function refusedDay(status: number, detail: string): 0 | null {
  if (status === 404 && /no sales/i.test(detail)) return 0;
  if (status === 404 && /not available yet/i.test(detail)) return null;
  throw new Error(`Apple answered ${status}: ${detail}`);
}

/**
 * The downloads as plain lines, for the daily graph. "missing" is a number we don't have, never 0.
 * The days are Pacific ones, so they differ a little from the App Store Connect page (UTC).
 */
export function downloadLines(days: Days, launch: string): string {
  const read = Object.keys(days).sort();
  const last = read.at(-1);
  if (!last) {
    return [
      'last day covered: missing',
      'first-time downloads by day: missing',
      'total first-time downloads since launch: missing',
    ].join('\n');
  }
  const all = daysBetween(launch, last);
  const whole = all.every((day) => day in days);
  const total = all.reduce((sum, day) => sum + (days[day] ?? 0), 0);
  const week = all.slice(-7).map((day) => `${day}=${days[day] ?? 'missing'}`);
  return [
    `last day covered: ${last}`,
    `first-time downloads by day: ${week.join(', ')}`,
    `total first-time downloads since launch: ${whole ? total : 'missing'}`,
  ].join('\n');
}

const show = (value: number | null) => (value === null ? 'not found' : String(value));

function change(group: Group, now: number | null, before: number | null | undefined): string {
  if (before === undefined) return 'new';
  if (now === before) return 'same';
  if (now === null || before === null) return `was ${show(before)}`;
  if (group === 'rankings') {
    return `${now < before ? 'up' : 'down'} ${Math.abs(now - before)}, was ${before}`;
  }
  const by = Math.round((now - before) * 100) / 100;
  return `${by > 0 ? '+' : ''}${by}, was ${before}`;
}

/** The report: each group read, beside the last reading of it. */
export function report(reading: Reading, history: Reading[]): string {
  const sections = GROUPS.flatMap((group) => {
    const numbers = reading[group];
    if (!numbers) return [];
    const last = previous(history, group, reading.day);
    const rows = Object.entries(numbers).map(
      ([name, value]) =>
        `  ${name}: ${show(value)} (${change(group, value, last?.[group]?.[name])})`,
    );
    const since = last ? `compared with ${last.day}` : 'nothing earlier to compare with';
    return [[`${TITLES[group]}, ${since}`, ...rows].join('\n')];
  });
  return [`${reading.day}${reading.note ? ` (${reading.note})` : ''}`, ...sections].join('\n\n');
}
