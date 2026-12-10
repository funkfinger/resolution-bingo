import { line, problems, type Base } from './native-line';

const OLD = 'aaaa';
const NEW = 'bbbb';
const main = (recorded: string, version: string, released = true): Base => ({
  branch: 'main',
  recorded,
  version,
  released,
});

describe('line', () => {
  it('reads the first two numbers of a version', () => {
    expect(line('1.0.3')).toEqual([1, 0]);
    expect(line('2.11.0')).toEqual([2, 11]);
  });

  it('refuses anything that is not three numbers', () => {
    expect(() => line('1.0')).toThrow('Not a version');
  });
});

describe('problems', () => {
  it('has nothing to say when nothing native changed', () => {
    expect(
      problems({ actual: OLD, recorded: OLD, version: '1.0.2', base: main(OLD, '1.0.1') }),
    ).toEqual([]);
  });

  it('wants the file to say what the code really is', () => {
    const [problem] = problems({ actual: NEW, recorded: OLD, version: '1.1.0', base: null });
    expect(problem).toMatch(/native side changed/);
    expect(problem).toMatch(/native-line\.mjs --write/);
  });

  it('accepts a native change with the second number raised', () => {
    expect(
      problems({ actual: NEW, recorded: NEW, version: '1.1.0', base: main(OLD, '1.0.4') }),
    ).toEqual([]);
  });

  it('accepts a native change with the first number raised', () => {
    expect(
      problems({ actual: NEW, recorded: NEW, version: '2.0.0', base: main(OLD, '1.4.0') }),
    ).toEqual([]);
  });

  it('refuses a native change with only the third number raised', () => {
    const [problem] = problems({
      actual: NEW,
      recorded: NEW,
      version: '1.0.5',
      base: main(OLD, '1.0.4'),
    });
    expect(problem).toMatch(/still 1\.0\.5/);
  });

  it('lets the second number go up with no native change (a database break)', () => {
    expect(
      problems({ actual: OLD, recorded: OLD, version: '1.1.0', base: main(OLD, '1.0.4') }),
    ).toEqual([]);
  });

  it('never lets a release branch change its native side, whatever the version says', () => {
    const [problem] = problems({
      actual: NEW,
      recorded: NEW,
      version: '1.1.0',
      base: { branch: 'release/1.0', recorded: OLD, version: '1.0.4', released: true },
    });
    expect(problem).toMatch(/release\/1\.0 keeps one native side/);
  });

  it('lets a version not yet on the App Store take more native changes under the same number', () => {
    expect(
      problems({ actual: NEW, recorded: NEW, version: '1.3.0', base: main(OLD, '1.3.0', false) }),
    ).toEqual([]);
  });

  it('still wants a new number once that version is on the App Store', () => {
    const [problem] = problems({
      actual: NEW,
      recorded: NEW,
      version: '1.3.0',
      base: main(OLD, '1.3.0', true),
    });
    expect(problem).toMatch(/still 1\.3\.0/);
    expect(problem).toMatch(/1\.3\.0 is on the App Store/);
  });

  it('never lets an unreleased version go backwards or sideways on a release branch', () => {
    const [problem] = problems({
      actual: NEW,
      recorded: NEW,
      version: '1.3.0',
      base: { branch: 'release/1.3', recorded: OLD, version: '1.3.0', released: false },
    });
    expect(problem).toMatch(/keeps one native side/);
  });

  it('is content with a true file when there is nothing to compare with', () => {
    expect(problems({ actual: NEW, recorded: NEW, version: '1.0.0', base: null })).toEqual([]);
  });
});
