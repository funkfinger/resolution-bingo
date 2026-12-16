import { inviteCodeFrom } from '@/friends/invite-link';

import { type AppGroup } from './app-group';
import { CLIP_INVITE_KEY, takeClipInvite } from './clip-invite';
import table from './invite-links.json';

/** An App Group in memory, as the clip would leave it. */
function fakeGroup(kept: Record<string, string> = {}): AppGroup & { kept: Record<string, string> } {
  return {
    kept,
    get: (key) => kept[key] ?? null,
    remove: (key) => {
      delete kept[key];
    },
  };
}

describe('the invite links the clip and the app both read', () => {
  // The same table is run against the clip's Swift by scripts/clip-check.sh.
  it.each(table.links)('$link carries $code', ({ link, code }) => {
    expect(inviteCodeFrom(link)).toBe(code);
  });
});

describe('takeClipInvite', () => {
  it('takes the code the clip left, once', () => {
    const group = fakeGroup({ [CLIP_INVITE_KEY]: 'AB12CD34EF' });
    expect(takeClipInvite(group)).toBe('AB12CD34EF');
    expect(group.kept).toEqual({});
    expect(takeClipInvite(group)).toBeNull();
  });

  it('tidies a code as the server stores it', () => {
    expect(takeClipInvite(fakeGroup({ [CLIP_INVITE_KEY]: 'ab12c d34ef' }))).toBe('AB12CD34EF');
  });

  it('finds nothing when the clip left nothing, and leaves other keys alone', () => {
    const group = fakeGroup({ card: '{}' });
    expect(takeClipInvite(group)).toBeNull();
    expect(group.kept).toEqual({ card: '{}' });
  });

  it.each(['', '---', 'A'.repeat(21)])(
    'drops %p, which is no code, so it never comes back',
    (kept) => {
      const group = fakeGroup({ [CLIP_INVITE_KEY]: kept });
      expect(takeClipInvite(group)).toBeNull();
      expect(group.kept).toEqual({});
    },
  );

  it('never throws when the storage does', () => {
    const broken: AppGroup = {
      get: () => {
        throw new Error('no group');
      },
      remove: () => {},
    };
    expect(takeClipInvite(broken)).toBeNull();
    const stuck: AppGroup = {
      get: () => 'AB12CD34EF',
      remove: () => {
        throw new Error('read only');
      },
    };
    expect(takeClipInvite(stuck)).toBe('AB12CD34EF');
  });

  it('reads the key the clip writes', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const swift: string = require('fs').readFileSync('targets/clip/InviteCode.swift', 'utf8');
    expect(swift).toContain(`static let key = "${CLIP_INVITE_KEY}"`);
    expect(swift).toContain('static let group = "group.com.funkfinger.bingo"');
  });
});
