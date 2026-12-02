import { SUPABASE, env, fakeNetwork, makeAppleKey, request, withApple } from '../_shared/testing';
import { handle } from './handler';

let pem = '';
beforeAll(async () => {
  ({ pem } = await makeAppleKey());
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

describe('apple-token', () => {
  it('swaps the code for a refresh token and keeps it, as the caller', async () => {
    const network = fakeNetwork();
    const response = await handle(
      request({ authorizationCode: 'code-1' }),
      withApple(pem),
      network.fetcher,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ kept: true });
    expect(network.calls.map((call) => call.url)).toEqual([
      `${SUPABASE}/auth/v1/user`,
      'https://appleid.apple.com/auth/token',
      `${SUPABASE}/rest/v1/rpc/save_apple_refresh_token`,
    ]);
    expect(network.fields('/auth/token').get('code')).toBe('code-1');
    const saved = network.sent('/rest/v1/rpc/save_apple_refresh_token')[0].init as RequestInit;
    expect(saved.headers).toMatchObject({
      authorization: 'Bearer user-jwt',
      apikey: 'publishable',
    });
    expect(JSON.parse(saved.body as string)).toEqual({ token: 'refresh-abc' });
    expect(noted.mock.calls).toEqual([['Apple token kept']]);
  });

  it('never sends the token back to the app', async () => {
    const response = await handle(
      request({ authorizationCode: 'code-1' }),
      withApple(pem),
      fakeNetwork().fetcher,
    );
    expect(await response.text()).not.toContain('refresh-abc');
  });

  it('wants a code', async () => {
    const network = fakeNetwork();
    for (const body of [{}, { authorizationCode: '' }, { authorizationCode: 7 }]) {
      const response = await handle(request(body), withApple(pem), network.fetcher);
      expect(response.status).toBe(400);
    }
    expect(network.sent('/auth/token')).toHaveLength(0);
  });

  it('keeps nothing, and says so, when the Apple key is not set up', async () => {
    const network = fakeNetwork();
    const response = await handle(request({ authorizationCode: 'c' }), env(), network.fetcher);
    expect(await response.json()).toEqual({ kept: false });
    expect(network.sent('/auth/token')).toHaveLength(0);
    expect(noted.mock.calls).toEqual([['Apple token not kept: the Apple key is not set up']]);
  });

  it('keeps nothing when Apple refuses the code, and logs why without the code', async () => {
    const network = fakeNetwork({ '/auth/token': () => new Response('{}', { status: 400 }) });
    const response = await handle(
      request({ authorizationCode: 'secret-code' }),
      withApple(pem),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ kept: false });
    expect(network.sent('/rest/v1/rpc/save_apple_refresh_token')).toHaveLength(0);
    const written = JSON.stringify(logged.mock.calls);
    expect(written).toContain('Apple refused the authorization code (400)');
    expect(written).not.toContain('secret-code');
  });

  it('says so when the token could not be saved, without the token', async () => {
    const network = fakeNetwork({
      '/rest/v1/rpc/save_apple_refresh_token': () => new Response('{}', { status: 500 }),
    });
    const response = await handle(
      request({ authorizationCode: 'c' }),
      withApple(pem),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ kept: false });
    const written = JSON.stringify(logged.mock.calls);
    expect(written).toContain('Could not save it (500)');
    expect(written).not.toContain('refresh-abc');
  });

  it('does nothing for someone who is not signed in', async () => {
    const network = fakeNetwork({ '/auth/v1/user': () => new Response('{}', { status: 401 }) });
    const response = await handle(
      request({ authorizationCode: 'c' }),
      withApple(pem),
      network.fetcher,
    );
    expect(response.status).toBe(401);
    expect(network.calls).toHaveLength(1);
  });
});
