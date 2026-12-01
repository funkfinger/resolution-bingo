import { doneLine } from './done-date';

// Built from local parts, so the tests mean the same in any time zone.
const at = (year: number, month: number, day: number, hour = 12) =>
  new Date(year, month - 1, day, hour);

describe('doneLine', () => {
  const now = at(2027, 3, 10, 9);

  it('says today for any time earlier the same day', () => {
    expect(doneLine(at(2027, 3, 10, 0).toISOString(), now)).toBe('Done today');
    expect(doneLine(now.toISOString(), now)).toBe('Done today');
  });

  it('says yesterday for the day before, however few hours ago', () => {
    expect(doneLine(at(2027, 3, 9, 23).toISOString(), now)).toBe('Done yesterday');
    expect(doneLine(at(2027, 3, 9, 1).toISOString(), now)).toBe('Done yesterday');
  });

  it('gives the day and month for anything older this year', () => {
    expect(doneLine(at(2027, 3, 8).toISOString(), now, 'en-US')).toBe('Done on March 8');
    expect(doneLine(at(2027, 1, 2).toISOString(), now, 'en-US')).toBe('Done on January 2');
  });

  it('adds the year once it is not this year', () => {
    expect(doneLine(at(2026, 12, 3).toISOString(), now, 'en-US')).toBe(
      'Done on December 3, 2026',
    );
  });

  it('writes the date the way the language does', () => {
    expect(doneLine(at(2027, 3, 8).toISOString(), now, 'en-GB')).toBe('Done on 8 March');
  });

  it('uses the current time and the phone’s language when given neither', () => {
    expect(doneLine(new Date().toISOString())).toBe('Done today');
    expect(doneLine(at(2001, 5, 6).toISOString())).toMatch(/^Done on .*2001/);
  });
});
