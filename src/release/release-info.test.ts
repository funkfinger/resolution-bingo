import { describeRelease, readRelease, type Release } from './release-info';

const none: Release = { version: null, update: null, commit: null, updatedAt: null };

describe('describeRelease', () => {
  it('says the version, then the update, its day and its commit', () => {
    expect(
      describeRelease('Funkfinger Bingo', {
        version: '1.0.1',
        update: '197',
        commit: 'a63b68d0c1f4e5a6b7c8d9e0f1a2b3c4d5e6f7a8',
        updatedAt: new Date(2026, 11, 5, 9, 30),
      }),
    ).toEqual(['Funkfinger Bingo 1.0.1', 'Update 197 · 5 Dec 2026 · a63b68d']);
  });

  it("says a store build's own code is as installed", () => {
    expect(describeRelease('Funkfinger Bingo', { ...none, version: '1.0.1' })).toEqual([
      'Funkfinger Bingo 1.0.1',
      'As installed',
    ]);
  });

  it('leaves out what it does not know', () => {
    expect(describeRelease('Funkfinger Bingo', { ...none, commit: 'abcdef1234' })).toEqual([
      'Funkfinger Bingo',
      'abcdef1',
    ]);
    expect(
      describeRelease('Funkfinger Bingo', { ...none, updatedAt: new Date(2027, 0, 9) }),
    ).toEqual(['Funkfinger Bingo', '9 Jan 2027']);
  });
});

describe('readRelease', () => {
  it('reads the update number and commit that CI put in the code', () => {
    expect(readRelease({ update: '197', commit: 'a63b68d' })).toMatchObject({
      update: '197',
      commit: 'a63b68d',
    });
  });

  it('knows neither in code that CI did not publish', () => {
    expect(readRelease({ update: '', commit: undefined })).toMatchObject({
      update: null,
      commit: null,
    });
    expect(readRelease()).toMatchObject({ update: null, commit: null });
  });
});
