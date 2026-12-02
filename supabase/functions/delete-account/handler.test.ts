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

const noToken = { '/rest/v1/rpc/my_apple_refresh_token': () => Response.json(null) };

describe('delete-account', () => {
  it('revokes the token kept at sign-in, then deletes the account, as the caller', async () => {
    const network = fakeNetwork();
    const response = await handle(request(), withApple(pem), network.fetcher);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true, revoked: true });
    expect(network.calls.map((call) => call.url)).toEqual([
      `${SUPABASE}/auth/v1/user`,
      `${SUPABASE}/rest/v1/rpc/my_apple_refresh_token`,
      'https://appleid.apple.com/auth/revoke',
      `${SUPABASE}/rest/v1/rpc/delete_my_account`,
    ]);
    expect(network.fields('/auth/revoke').get('token')).toBe('kept-token');
    for (const ending of [
      '/rest/v1/rpc/my_apple_refresh_token',
      '/rest/v1/rpc/delete_my_account',
    ]) {
      const sent = network.sent(ending)[0].init as RequestInit;
      expect(sent.method).toBe('POST');
      expect(sent.headers).toMatchObject({
        authorization: 'Bearer user-jwt',
        apikey: 'publishable',
      });
    }
    expect(noted.mock.calls).toEqual([['Apple told: revocation accepted']]);
    expect(logged).not.toHaveBeenCalled();
  });

  it('reads the token before deleting, since it goes with the account', async () => {
    const network = fakeNetwork();
    await handle(request(), withApple(pem), network.fetcher);
    const order = network.calls.map((call) => call.url);
    expect(order.indexOf(`${SUPABASE}/rest/v1/rpc/my_apple_refresh_token`)).toBeLessThan(
      order.indexOf(`${SUPABASE}/rest/v1/rpc/delete_my_account`),
    );
  });

  it('deletes without telling Apple when no token was kept, and says so in the logs', async () => {
    const network = fakeNetwork(noToken);
    const response = await handle(request(), withApple(pem), network.fetcher);
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(network.sent('/auth/revoke')).toHaveLength(0);
    expect(noted.mock.calls).toEqual([['Apple not told: no token was kept for this account']]);
  });

  it('uses a code instead, for older versions of the app that still send one', async () => {
    const network = fakeNetwork();
    const response = await handle(
      request({ authorizationCode: 'code-1' }),
      withApple(pem),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ deleted: true, revoked: true });
    expect(network.fields('/auth/token').get('code')).toBe('code-1');
    expect(network.fields('/auth/revoke').get('token')).toBe('refresh-abc');
    expect(network.sent('/rest/v1/rpc/my_apple_refresh_token')).toHaveLength(0);
  });

  it('still deletes the account when Apple says no', async () => {
    const network = fakeNetwork({ '/auth/revoke': () => new Response('{}', { status: 400 }) });
    const response = await handle(request(), withApple(pem), network.fetcher);
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(network.sent('/rest/v1/rpc/delete_my_account')).toHaveLength(1);
    expect(noted).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('still deletes the account when the kept token cannot be read', async () => {
    const network = fakeNetwork({
      '/rest/v1/rpc/my_apple_refresh_token': () => new Response('{}', { status: 500 }),
    });
    const response = await handle(request(), withApple(pem), network.fetcher);
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(JSON.stringify(logged.mock.calls)).toContain('Could not read the kept token (500)');
  });

  it('logs why Apple said no, without the token or the key', async () => {
    const network = fakeNetwork({ '/auth/revoke': () => new Response('{}', { status: 400 }) });
    await handle(request(), withApple(pem), network.fetcher);
    const written = JSON.stringify(logged.mock.calls);
    expect(written).toContain('Apple refused the revocation (400)');
    expect(written).not.toContain('kept-token');
    expect(written).not.toContain('PRIVATE KEY');
  });

  it('deletes without asking Apple when the Apple key is not set up', async () => {
    const network = fakeNetwork();
    const response = await handle(request(), env(), network.fetcher);
    expect(await response.json()).toEqual({ deleted: true, revoked: false });
    expect(network.sent('/rest/v1/rpc/my_apple_refresh_token')).toHaveLength(0);
    expect(network.sent('/auth/revoke')).toHaveLength(0);
    expect(noted.mock.calls).toEqual([['Apple not told: the Apple key is not set up']]);
  });

  it('copes with a body that is not JSON', async () => {
    const bad = new Request('https://functions.example/delete-account', {
      method: 'POST',
      headers: { authorization: 'Bearer user-jwt', apikey: 'publishable' },
      body: 'not json',
    });
    expect((await handle(bad, withApple(pem), fakeNetwork().fetcher)).status).toBe(200);
  });

  it('does nothing for someone who is not signed in', async () => {
    const network = fakeNetwork({ '/auth/v1/user': () => new Response('{}', { status: 401 }) });
    const response = await handle(request(), withApple(pem), network.fetcher);
    expect(response.status).toBe(401);
    expect(network.calls).toHaveLength(1);
  });

  it('says so when the account could not be deleted', async () => {
    const network = fakeNetwork({
      '/rest/v1/rpc/delete_my_account': () => new Response('{}', { status: 500 }),
    });
    const response = await handle(request(), withApple(pem), network.fetcher);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'delete_failed', revoked: true });
  });
});
