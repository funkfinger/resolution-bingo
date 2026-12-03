import {
  exchangeCode,
  makeClientSecret,
  readAppleConfig,
  revokeToken,
  signedInCaller,
} from './apple';
import { KEY_ID, SUPABASE, TEAM, env, fakeNetwork, makeAppleKey, request } from './testing';

let pem = '';
let publicKey: CryptoKey;
beforeAll(async () => {
  ({ pem, publicKey } = await makeAppleKey());
});

const config = () => ({ teamId: TEAM, keyId: KEY_ID, privateKey: pem, clientId: 'com.app' });
const fromBase64url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const decode = (part: string) => JSON.parse(new TextDecoder().decode(fromBase64url(part)));

describe('readAppleConfig', () => {
  it('is null until all three parts of the key are set', () => {
    expect(readAppleConfig(env())).toBeNull();
    expect(readAppleConfig(env({ APPLE_TEAM_ID: TEAM, APPLE_KEY_ID: KEY_ID }))).toBeNull();
  });

  it('uses the app’s bundle id unless told otherwise', () => {
    const key = { APPLE_TEAM_ID: TEAM, APPLE_KEY_ID: KEY_ID, APPLE_PRIVATE_KEY: pem };
    expect(readAppleConfig(env(key))?.clientId).toBe('com.funkfinger.bingo');
    const other = env({ ...key, APPLE_CLIENT_ID: 'com.example.other' });
    expect(readAppleConfig(other)?.clientId).toBe('com.example.other');
  });
});

describe('makeClientSecret', () => {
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

describe('exchangeCode', () => {
  it('swaps the code for a refresh token', async () => {
    const network = fakeNetwork();
    await expect(exchangeCode(config(), 'code-1', network.fetcher)).resolves.toBe('refresh-abc');

    expect(network.calls.map((call) => call.url)).toEqual(['https://appleid.apple.com/auth/token']);
    const exchange = network.fields('/auth/token');
    expect(exchange.get('code')).toBe('code-1');
    expect(exchange.get('grant_type')).toBe('authorization_code');
    expect(exchange.get('client_id')).toBe('com.app');
    expect(exchange.get('client_secret')).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it('stops if Apple refuses the code', async () => {
    const network = fakeNetwork({ '/auth/token': () => new Response('{}', { status: 400 }) });
    await expect(exchangeCode(config(), 'old', network.fetcher)).rejects.toThrow('400');
  });

  it('stops if Apple sends no refresh token', async () => {
    const network = fakeNetwork({ '/auth/token': () => Response.json({}) });
    await expect(exchangeCode(config(), 'c', network.fetcher)).rejects.toThrow('no refresh');
  });
});

describe('revokeToken', () => {
  it('revokes the refresh token', async () => {
    const network = fakeNetwork();
    await revokeToken(config(), 'refresh-abc', network.fetcher);

    expect(network.calls.map((call) => call.url)).toEqual([
      'https://appleid.apple.com/auth/revoke',
    ]);
    const revoke = network.fields('/auth/revoke');
    expect(revoke.get('token')).toBe('refresh-abc');
    expect(revoke.get('token_type_hint')).toBe('refresh_token');
    expect(revoke.get('client_id')).toBe('com.app');
    expect(revoke.get('client_secret')).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it('says so if Apple refuses', async () => {
    const network = fakeNetwork({ '/auth/revoke': () => new Response('{}', { status: 400 }) });
    await expect(revokeToken(config(), 't', network.fetcher)).rejects.toThrow('revocation (400)');
  });
});

describe('signedInCaller', () => {
  it('checks the sign-in with Supabase and hands back how to act as that person', async () => {
    const network = fakeNetwork();
    await expect(signedInCaller(request(), env(), network.fetcher)).resolves.toEqual({
      url: SUPABASE,
      headers: { authorization: 'Bearer user-jwt', apikey: 'publishable' },
      id: 'user-1',
    });
    expect(network.calls).toEqual([
      {
        url: `${SUPABASE}/auth/v1/user`,
        init: { headers: { authorization: 'Bearer user-jwt', apikey: 'publishable' } },
      },
    ]);
  });

  const status = async (made: Request, settings = env(), network = fakeNetwork()) => {
    const answer = await signedInCaller(made, settings, network.fetcher);
    return { status: (answer as Response).status, calls: network.calls.length };
  };

  it('turns away someone whose sign-in Supabase does not accept', async () => {
    const network = fakeNetwork({ '/auth/v1/user': () => new Response('{}', { status: 401 }) });
    expect(await status(request(), env(), network)).toEqual({ status: 401, calls: 1 });
  });

  it('turns away a request with no sign-in, without asking anyone', async () => {
    const anonymous = new Request('https://functions.example/a-function', {
      method: 'POST',
      headers: { apikey: 'publishable' },
      body: '{}',
    });
    expect(await status(anonymous)).toEqual({ status: 401, calls: 0 });
  });

  it('only answers POST', async () => {
    const get = new Request('https://functions.example/a-function');
    expect(await status(get)).toEqual({ status: 405, calls: 0 });
  });

  it('says it is not set up without the project’s address or a key', async () => {
    expect((await status(request(), () => undefined)).status).toBe(500);
    const noKey = new Request('https://functions.example/a-function', {
      method: 'POST',
      headers: { authorization: 'Bearer user-jwt' },
      body: '{}',
    });
    expect((await status(noKey)).status).toBe(500);
    // The project's own key is used when the app sent none.
    const answer = await signedInCaller(
      noKey,
      env({ SUPABASE_ANON_KEY: 'anon' }),
      fakeNetwork().fetcher,
    );
    expect(answer).toMatchObject({ headers: { apikey: 'anon' } });
  });
});
