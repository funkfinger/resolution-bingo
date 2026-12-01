import { handle, makeClientSecret, readAppleConfig, revokeWithApple } from './handler';

const SUPABASE = 'https://project.example';
const TEAM = 'TEAM123456';
const KEY_ID = 'KEY1234567';

let pem = '';
let publicKey: CryptoKey;

/** A throwaway key of the kind Apple issues (P-256), made fresh for the tests. */
beforeAll(async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  publicKey = pair.publicKey;
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const lines = btoa(String.fromCharCode(...der)).match(/.{1,64}/g) as string[];
  pem = `-----BEGIN PRIVATE KEY-----\n${lines.join('\n')}\n-----END PRIVATE KEY-----\n`;
});

const env = (extra: Record<string, string | undefined> = {}) => {
  const all: Record<string, string | undefined> = { SUPABASE_URL: SUPABASE, ...extra };
  return (name: string) => all[name];
};
const withApple = () => env({ APPLE_TEAM_ID: TEAM, APPLE_KEY_ID: KEY_ID, APPLE_PRIVATE_KEY: pem });

const fromBase64url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const decode = (part: string) => JSON.parse(new TextDecoder().decode(fromBase64url(part)));

type Call = { url: string; init?: RequestInit };

/** Stands in for Supabase and Apple. Each entry is a path ending and what it answers. */
function fakeNetwork(answers: Record<string, () => Response> = {}) {
  const calls: Call[] = [];
  const all: Record<string, () => Response> = {
    '/auth/v1/user': () => Response.json({ id: 'user-1' }),
    '/auth/token': () => Response.json({ refresh_token: 'refresh-abc' }),
    '/auth/revoke': () => new Response(null, { status: 200 }),
    '/rest/v1/rpc/delete_my_account': () => new Response(null, { status: 204 }),
    ...answers,
  };
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const match = Object.keys(all).find((ending) => url.endsWith(ending));
    if (!match) throw new Error(`unexpected request to ${url}`);
    return all[match]();
  };
  const sent = (ending: string) => calls.filter((call) => call.url.endsWith(ending));
  const fields = (ending: string) => new URLSearchParams(sent(ending)[0].init?.body as string);
  return { fetcher, calls, sent, fields };
}

const request = (body: unknown = {}, headers: Record<string, string> = {}) =>
  new Request('https://functions.example/delete-account', {
    method: 'POST',
    headers: { authorization: 'Bearer user-jwt', apikey: 'publishable', ...headers },
    body: JSON.stringify(body),
  });

let logged: jest.SpyInstance;
let noted: jest.SpyInstance;
beforeEach(() => {
  logged = jest.spyOn(console, 'error').mockImplementation(() => {});
  noted = jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  logged.mockRestore();
  noted.mockRestore();
});

describe('readAppleConfig', () => {
  it('is null until all three parts of the key are set', () => {
    expect(readAppleConfig(env())).toBeNull();
    expect(readAppleConfig(env({ APPLE_TEAM_ID: TEAM, APPLE_KEY_ID: KEY_ID }))).toBeNull();
  });

  it('uses the app’s bundle id unless told otherwise', () => {
    expect(readAppleConfig(withApple())?.clientId).toBe('com.funkfinger.bingo');
    const other = env({
      APPLE_TEAM_ID: TEAM,
      APPLE_KEY_ID: KEY_ID,
      APPLE_PRIVATE_KEY: pem,
      APPLE_CLIENT_ID: 'com.example.other',
    });
    expect(readAppleConfig(other)?.clientId).toBe('com.example.other');
  });
});

describe('makeClientSecret', () => {
  const config = () => ({ teamId: TEAM, keyId: KEY_ID, privateKey: pem, clientId: 'com.app' });

  it('says who is calling, for five minutes, in the form Apple asks for', async () => {
    const now = Date.UTC(2026, 11, 1);
    const [header, payload] = (await makeClientSecret(config(), now)).split('.');
    expect(decode(header)).toEqual({ alg: 'ES256', kid: KEY_ID });
    expect(decode(payload)).toEqual({
      iss: TEAM,
      iat: now / 1000,
      exp: now / 1000 + 300,
      aud: 'https://appleid.apple.com',
      sub: 'com.app',
    });
  });

  it('is signed with the key, so Apple can check it', async () => {
    const token = await makeClientSecret(config());
    const [header, payload, signature] = token.split('.');
    const genuine = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      fromBase64url(signature),
      new TextEncoder().encode(`${header}.${payload}`),
    );
    expect(genuine).toBe(true);
  });

  it('reads a key whose line breaks were written out as \\n', async () => {
    const oneLine = pem.replace(/\n/g, '\\n');
    await expect(makeClientSecret({ ...config(), privateKey: oneLine })).resolves.toMatch(/\./);
  });
});

describe('revokeWithApple', () => {
  const config = () => ({ teamId: TEAM, keyId: KEY_ID, privateKey: pem, clientId: 'com.app' });

  it('swaps the code for a refresh token, then revokes that token', async () => {
    const network = fakeNetwork();
    await revokeWithApple(config(), 'code-1', network.fetcher);

    expect(network.calls.map((call) => call.url)).toEqual([
      'https://appleid.apple.com/auth/token',
      'https://appleid.apple.com/auth/revoke',
    ]);
    const exchange = network.fields('/auth/token');
    expect(exchange.get('code')).toBe('code-1');
    expect(exchange.get('grant_type')).toBe('authorization_code');
    expect(exchange.get('client_id')).toBe('com.app');
    expect(exchange.get('client_secret')).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);

    const revoke = network.fields('/auth/revoke');
    expect(revoke.get('token')).toBe('refresh-abc');
    expect(revoke.get('token_type_hint')).toBe('refresh_token');
    expect(revoke.get('client_id')).toBe('com.app');
  });

  it('stops if Apple refuses the code', async () => {
    const network = fakeNetwork({ '/auth/token': () => new Response('{}', { status: 400 }) });
    await expect(revokeWithApple(config(), 'old', network.fetcher)).rejects.toThrow('400');
    expect(network.sent('/auth/revoke')).toHaveLength(0);
  });

  it('stops if Apple sends no refresh token', async () => {
    const network = fakeNetwork({ '/auth/token': () => Response.json({}) });
    await expect(revokeWithApple(config(), 'c', network.fetcher)).rejects.toThrow('no refresh');
  });

  it('says so if Apple refuses the revocation', async () => {
    const network = fakeNetwork({ '/auth/revoke': () => new Response('{}', { status: 400 }) });
    await expect(revokeWithApple(config(), 'c', network.fetcher)).rejects.toThrow('revocation');
  });
});

describe('handle', () => {
  it('revokes with Apple, then deletes the account, as the caller', async () => {
    const network = fakeNetwork();
    const response = await handle(
      request({ authorizationCode: 'code-1' }),
      withApple(),
      network.fetcher,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true, revoked: true });
    expect(network.calls.map((call) => call.url)).toEqual([
      `${SUPABASE}/auth/v1/user`,
      'https://appleid.apple.com/auth/token',
      'https://appleid.apple.com/auth/revoke',
      `${SUPABASE}/rest/v1/rpc/delete_my_account`,
    ]);
    const remove = network.sent('/rest/v1/rpc/delete_my_account')[0].init as RequestInit;
    expect(remove.method).toBe('POST');
    expect(remove.headers).toMatchObject({
      authorization: 'Bearer user-jwt',
      apikey: 'publishable',
    });
  });

  it('still deletes the account when Apple says no', async () => {
    const network = fakeNetwork({ '/auth/token': () => new Response('{}', { status: 400 }) });
    const response = await handle(
      request({ authorizationCode: 'stale' }),
      withApple(),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(network.sent('/rest/v1/rpc/delete_my_account')).toHaveLength(1);
  });

  it('logs why Apple said no, without the code or any token', async () => {
    const network = fakeNetwork({ '/auth/token': () => new Response('{}', { status: 400 }) });
    await handle(request({ authorizationCode: 'secret-code' }), withApple(), network.fetcher);
    const written = JSON.stringify(logged.mock.calls);
    expect(written).toContain('Apple refused the authorization code (400)');
    expect(written).not.toContain('secret-code');
    expect(written).not.toContain('PRIVATE KEY');
  });

  it('notes in the logs that Apple was told, without the code', async () => {
    const network = fakeNetwork();
    await handle(request({ authorizationCode: 'secret-code' }), withApple(), network.fetcher);
    expect(noted.mock.calls).toEqual([['Apple told: revocation accepted']]);
    expect(logged).not.toHaveBeenCalled();
  });

  it('notes in the logs when the app sent no code', async () => {
    await handle(request({}), withApple(), fakeNetwork().fetcher);
    expect(noted.mock.calls).toEqual([['Apple not told: the app sent no authorization code']]);
  });

  it('notes the app’s reason for having no code, if it looks like an error name', async () => {
    await handle(
      request({ noCodeBecause: 'ERR_REQUEST_UNKNOWN' }),
      withApple(),
      fakeNetwork().fetcher,
    );
    expect(noted.mock.calls).toEqual([
      ['Apple not told: the app sent no authorization code (ERR_REQUEST_UNKNOWN)'],
    ]);
  });

  it('keeps anything else the app sends as a reason out of the logs', async () => {
    await handle(
      request({ noCodeBecause: 'jay@example.com\nfake line' }),
      withApple(),
      fakeNetwork().fetcher,
    );
    await handle(request({ noCodeBecause: 42 }), withApple(), fakeNetwork().fetcher);
    expect(noted.mock.calls).toEqual([
      ['Apple not told: the app sent no authorization code'],
      ['Apple not told: the app sent no authorization code'],
    ]);
  });

  it('notes in the logs when the Apple key is not set up', async () => {
    await handle(request({ authorizationCode: 'code-1' }), env(), fakeNetwork().fetcher);
    expect(noted.mock.calls).toEqual([['Apple not told: the Apple key is not set up']]);
  });

  it('leaves only the error in the logs when Apple says no', async () => {
    const network = fakeNetwork({ '/auth/token': () => new Response('{}', { status: 400 }) });
    await handle(request({ authorizationCode: 'stale' }), withApple(), network.fetcher);
    expect(noted).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('deletes without asking Apple when there is no code', async () => {
    const network = fakeNetwork();
    const response = await handle(request({}), withApple(), network.fetcher);
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(network.sent('/auth/token')).toHaveLength(0);
  });

  it('deletes without asking Apple when the Apple key is not set up', async () => {
    const network = fakeNetwork();
    const response = await handle(request({ authorizationCode: 'code-1' }), env(), network.fetcher);
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(network.sent('/auth/token')).toHaveLength(0);
  });

  it('copes with a body that is not JSON', async () => {
    const network = fakeNetwork();
    const bad = new Request('https://functions.example/delete-account', {
      method: 'POST',
      headers: { authorization: 'Bearer user-jwt', apikey: 'publishable' },
      body: 'not json',
    });
    expect((await handle(bad, withApple(), network.fetcher)).status).toBe(200);
  });

  it('does nothing for someone who is not signed in', async () => {
    const network = fakeNetwork({ '/auth/v1/user': () => new Response('{}', { status: 401 }) });
    const response = await handle(
      request({ authorizationCode: 'c' }),
      withApple(),
      network.fetcher,
    );
    expect(response.status).toBe(401);
    expect(network.calls).toHaveLength(1);
  });

  it('does nothing without a sign-in token at all', async () => {
    const network = fakeNetwork();
    const anonymous = new Request('https://functions.example/delete-account', {
      method: 'POST',
      headers: { apikey: 'publishable' },
      body: '{}',
    });
    expect((await handle(anonymous, withApple(), network.fetcher)).status).toBe(401);
    expect(network.calls).toHaveLength(0);
  });

  it('says so when the account could not be deleted', async () => {
    const network = fakeNetwork({
      '/rest/v1/rpc/delete_my_account': () => new Response('{}', { status: 500 }),
    });
    const response = await handle(
      request({ authorizationCode: 'code-1' }),
      withApple(),
      network.fetcher,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'delete_failed', revoked: true });
  });

  it('only answers POST', async () => {
    const get = new Request('https://functions.example/delete-account');
    expect((await handle(get, withApple(), fakeNetwork().fetcher)).status).toBe(405);
  });

  it('says it is not set up without the project’s address or a key', async () => {
    const network = fakeNetwork();
    expect((await handle(request(), () => undefined, network.fetcher)).status).toBe(500);
    const noKey = new Request('https://functions.example/delete-account', {
      method: 'POST',
      headers: { authorization: 'Bearer user-jwt' },
      body: '{}',
    });
    expect((await handle(noKey, env(), network.fetcher)).status).toBe(500);
    expect((await handle(noKey, env({ SUPABASE_ANON_KEY: 'anon' }), network.fetcher)).status).toBe(
      200,
    );
  });
});
