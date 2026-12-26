import {
  goalNumbers,
  parseHistory,
  parsePairs,
  place,
  previous,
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
