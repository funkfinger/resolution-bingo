import {
  daysBetween,
  downloadLines,
  firstTimeDownloads,
  goalNumbers,
  keptDays,
  parseHistory,
  parsePairs,
  place,
  previous,
  refusedDay,
  report,
  type Reading,
} from './analytics-report';

describe('place', () => {
  it('counts from one, and is null when we are not there', () => {
    expect(place([7, 8, 9], 8)).toBe(2);
    expect(place([7, 8, 9], 1)).toBeNull();
  });
});

describe('goalNumbers', () => {
  it('averages over everyone and over those with goals', () => {
    expect(goalNumbers([24, 6, 0, 0])).toEqual({
      accounts: 4,
      'with goals': 2,
      'average goals (all)': 7.5,
      'average goals (those with any)': 15,
    });
  });

  it('manages with no accounts', () => {
    expect(goalNumbers([])['average goals (all)']).toBe(0);
  });
});

describe('parsePairs', () => {
  it('reads names and numbers', () => {
    expect(parsePairs(['downloads=30', 'page views=89', 'spend=4.39'])).toEqual({
      downloads: 30,
      'page views': 89,
      spend: 4.39,
    });
  });

  it.each([[['downloads']], [['downloads=2.56K']], [['=3']], [[]]])('refuses %j', (pairs) => {
    expect(() => parsePairs(pairs)).toThrow();
  });
});

const history: Reading[] = parseHistory(`
{"day":"2026-12-25","rankings":{"new year bingo":12,"goal bingo":36,"2027 bingo":null}}
{"day":"2026-12-21","rankings":{"new year bingo":146}}
{"day":"2026-12-26","rankings":{"new year bingo":11}}
`);

describe('previous', () => {
  it('is the latest earlier day that has the group, not the same day', () => {
    expect(previous(history, 'rankings', '2026-12-26')?.day).toBe('2026-12-25');
    expect(previous(history, 'store', '2026-12-26')).toBeUndefined();
  });
});

describe('report', () => {
  it('says which way each ranking went', () => {
    const text = report(
      {
        day: '2026-12-26',
        rankings: { 'new year bingo': 10, 'goal bingo': 40, '2027 bingo': 34, 'nye bingo': 5 },
      },
      history,
    );
    expect(text).toContain('compared with 2026-12-25');
    expect(text).toContain('new year bingo: 10 (up 2, was 12)');
    expect(text).toContain('goal bingo: 40 (down 4, was 36)');
    expect(text).toContain('2027 bingo: 34 (was not found)');
    expect(text).toContain('nye bingo: 5 (new)');
  });

  it('gives other numbers as a difference, and leaves out what was not read', () => {
    const text = report(
      { day: '2026-12-25', note: 'through 12-24', store: { downloads: 30, views: 9 } },
      [{ day: '2026-12-23', store: { downloads: 21, views: 9 } }],
    );
    expect(text).toContain('2026-12-25 (through 12-24)');
    expect(text).toContain('downloads: 30 (+9, was 21)');
    expect(text).toContain('views: 9 (same)');
    expect(text).not.toContain('Apple Ads');
  });

  it('says when there is nothing to compare with', () => {
    expect(report({ day: '2026-12-25', ads: { taps: 4 } }, [])).toContain('nothing earlier');
  });
});

describe('daysBetween', () => {
  it('has both ends, over a new year', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(daysBetween('2027-01-02', '2027-01-01')).toEqual([]);
  });
});

describe('keptDays', () => {
  it('puts every reading together, and manages without any', () => {
    expect(
      keptDays([
        { day: '2026-12-29', days: { '2026-12-27': 12 } },
        { day: '2026-12-29', ads: { taps: 1 } },
        { day: '2026-12-30', days: { '2026-12-28': 18 } },
      ]),
    ).toEqual({ '2026-12-27': 12, '2026-12-28': 18 });
    expect(keptDays([])).toEqual({});
  });
});

describe('firstTimeDownloads', () => {
  const head = 'Provider\tProduct Type Identifier\tUnits\tApple Identifier';

  it('counts first downloads of this app: not updates, downloads again or other apps', () => {
    const tsv = [
      head,
      'APPLE\t1F\t9\t42',
      'APPLE\t1F\t3\t42',
      'APPLE\t7F\t14\t42',
      'APPLE\t3F\t2\t42',
      'APPLE\t1F\t100\t7',
      '',
    ].join('\n');
    expect(firstTimeDownloads(tsv, 42)).toBe(12);
    expect(firstTimeDownloads(head, 42)).toBe(0);
  });

  it('refuses a report without the columns, rather than counting nothing', () => {
    expect(() => firstTimeDownloads('Provider\tUnits\nAPPLE\t3', 42)).toThrow('Apple Identifier');
  });
});

describe('refusedDay', () => {
  it('tells a day with no downloads from one that is not out yet', () => {
    expect(refusedDay(404, 'There were no sales for the date specified.')).toBe(0);
    expect(refusedDay(404, 'Report is not available yet. Daily reports are…')).toBeNull();
  });

  it('does not take any other refusal for a number', () => {
    expect(() => refusedDay(403, 'not allowed')).toThrow('403');
    expect(() => refusedDay(404, 'something new')).toThrow('something new');
  });
});

describe('downloadLines', () => {
  const launch = '2026-12-05';

  it('gives the last seven days and the total', () => {
    const days = Object.fromEntries(
      daysBetween(launch, '2026-12-13').map((day, index) => [day, index]),
    );
    expect(downloadLines(days, launch).split('\n')).toEqual([
      'last day covered: 2026-12-13',
      'first-time downloads by day: 2026-12-07=2, 2026-12-08=3, 2026-12-09=4, 2026-12-10=5, 2026-12-11=6, 2026-12-12=7, 2026-12-13=8',
      'total first-time downloads since launch: 36',
    ]);
  });

  it('says missing for a day not read, and gives no total without it', () => {
    const text = downloadLines({ '2026-12-05': 3, '2026-12-07': 0 }, launch);
    expect(text).toContain('2026-12-05=3, 2026-12-06=missing, 2026-12-07=0');
    expect(text).toContain('since launch: missing');
  });

  it('says missing for all of it when nothing was read', () => {
    expect(downloadLines({}, launch).match(/missing/g)).toHaveLength(3);
  });
});
