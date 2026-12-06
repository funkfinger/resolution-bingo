import { inviteCodeFrom, inviteLink, isInviteLink, placeFor, systemPath } from './invite-link';
import { clearInvite, offerInvite, useInvite, waitingInvite } from './invited';
import { renderHook, act } from '@testing-library/react-native';

const CODE = 'AB12CD34EF';

afterEach(() => clearInvite());

describe('inviteLink', () => {
  it('is the share site, /invite, and the code after the #', () => {
    expect(inviteLink(CODE)).toBe(`https://bingo.funkfinger.com/invite#${CODE}`);
  });

  it('takes a code as it is shown, in two groups', () => {
    expect(inviteLink('ab12c d34ef')).toBe(`https://bingo.funkfinger.com/invite#${CODE}`);
  });

  it('reads back as the same code', () => {
    expect(inviteCodeFrom(inviteLink(CODE))).toBe(CODE);
  });
});

describe('inviteCodeFrom', () => {
  it.each([
    ['the link the app makes', `https://bingo.funkfinger.com/invite#${CODE}`],
    ['the path the router is left with', `/invite/${CODE}`],
    ['that path with the code after the #', `/invite#${CODE}`],
    ['with a slash before the #', `https://bingo.funkfinger.com/invite/#${CODE}`],
    ['with the code in the path', `https://bingo.funkfinger.com/invite/${CODE}`],
    ['in small letters', `https://bingo.funkfinger.com/invite#${CODE.toLowerCase()}`],
    [
      'with a space in the code',
      'https://bingo.funkfinger.com/invite#AB12C%20D34EF'.replace('%20', ' '),
    ],
    ['with a query a message app added', `https://bingo.funkfinger.com/invite?utm=x#${CODE}`],
    ['with capitals in the address', `HTTPS://Bingo.Funkfinger.com/Invite#${CODE}`],
    ['with the app’s own scheme', `resolutionbingo://invite#${CODE}`],
    ['with the app’s own scheme and three slashes', `resolutionbingo:///invite/${CODE}`],
    ['with spaces around it', `  https://bingo.funkfinger.com/invite#${CODE}\n`],
  ])('reads the code from %s', (_what, address) => {
    expect(inviteCodeFrom(address)).toBe(CODE);
  });

  it.each([
    ['a share link', 'https://bingo.funkfinger.com/Ab3_dE-6hI9kLmN2pQr5tU'],
    ['an invite link with no code', 'https://bingo.funkfinger.com/invite'],
    ['an invite link with only punctuation for a code', 'https://bingo.funkfinger.com/invite#--'],
    ['a code far too long to be one', `https://bingo.funkfinger.com/invite#${'A'.repeat(21)}`],
    ['another site', `https://example.com/invite#${CODE}`],
    [
      'a site that only starts like ours',
      `https://bingo.funkfinger.com.example.com/invite#${CODE}`,
    ],
    ['something deeper than an invite', `https://bingo.funkfinger.com/invite/${CODE}/more`],
    ['a path that only starts with invite', `https://bingo.funkfinger.com/invited#${CODE}`],
    ['a path inside the app', '/friends'],
    ['the invite path with nothing after it', '/invite'],
    ['nothing', ''],
  ])('finds no code in %s', (_what, address) => {
    expect(inviteCodeFrom(address)).toBeNull();
  });
});

describe('systemPath', () => {
  const pending = () => waitingInvite();

  it('sends an invite link to Friends, keeping its code for the screen', () => {
    expect(systemPath(`https://bingo.funkfinger.com/invite#${CODE}`)).toBe('/friends');
    expect(pending()).toBe(CODE);
  });

  it('does the same for the app’s own scheme', () => {
    expect(systemPath(`resolutionbingo://invite#${CODE}`)).toBe('/friends');
    expect(pending()).toBe(CODE);
  });

  it('sends anything else on the share site to the board, keeping nothing', () => {
    expect(systemPath('https://bingo.funkfinger.com/Ab3_dE-6hI9kLmN2pQr5tU')).toBe('/');
    expect(systemPath('https://bingo.funkfinger.com')).toBe('/');
    expect(pending()).toBeNull();
  });

  it('sends an invite link that lost its code to Friends all the same', () => {
    expect(systemPath('https://bingo.funkfinger.com/invite')).toBe('/friends');
    expect(systemPath('resolutionbingo:///invite')).toBe('/friends');
    expect(pending()).toBeNull();
  });

  it.each(['/friends', '/', 'resolutionbingo://friends', 'exp://127.0.0.1:8081/--/account', ''])(
    'leaves %p as it came',
    (path) => {
      expect(systemPath(path)).toBe(path);
      expect(pending()).toBeNull();
    },
  );
});

describe('isInviteLink', () => {
  it.each([
    `https://bingo.funkfinger.com/invite#${CODE}`,
    'https://bingo.funkfinger.com/invite',
    'resolutionbingo:///invite',
    '/invite',
    `/invite/${CODE}`,
  ])('knows %p as one', (address) => {
    expect(isInviteLink(address)).toBe(true);
  });

  it.each([
    'https://bingo.funkfinger.com/',
    '/friends',
    '/invited',
    'https://example.com/invite',
    '',
  ])('knows %p is not one', (address) => {
    expect(isInviteLink(address)).toBe(false);
  });
});

describe('placeFor', () => {
  it('sends an invite path to Friends with its code waiting', () => {
    expect(placeFor(`/invite/${CODE}`)).toBe('/friends');
    expect(waitingInvite()).toBe(CODE);
  });

  it('sends an invite path with no code to Friends, with nothing waiting', () => {
    expect(placeFor('/invite')).toBe('/friends');
    expect(waitingInvite()).toBeNull();
  });

  it('sends anything else to the board', () => {
    expect(placeFor('/nowhere')).toBe('/');
    expect(placeFor('/Ab3_dE-6hI9kLmN2pQr5tU')).toBe('/');
    expect(placeFor('')).toBe('/');
    expect(waitingInvite()).toBeNull();
  });
});

describe('the invite that is waiting', () => {
  it('is told to whoever is listening, and forgotten when cleared', async () => {
    const { result } = await renderHook(() => useInvite());
    expect(result.current).toBeNull();
    await act(() => offerInvite(CODE));
    expect(result.current).toBe(CODE);
    await act(() => clearInvite());
    expect(result.current).toBeNull();
  });

  it('keeps only the latest', async () => {
    const { result } = await renderHook(() => useInvite());
    await act(() => offerInvite(CODE));
    await act(() => offerInvite('ZZ99ZZ99ZZ'));
    expect(result.current).toBe('ZZ99ZZ99ZZ');
  });
});
