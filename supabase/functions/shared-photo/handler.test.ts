import { SUPABASE, env, fakeNetwork } from '../_shared/testing';
import { KEEP_SECONDS, handle, readAsked } from './handler';

const ID = 'Ab3_dE-6hI9kLmN2pQr5tU';
const FILE = 'owner-1/board-1/3.jpg';
const SERVER_KEY = 'server-key';

const withKey = () => env({ SUPABASE_SERVICE_ROLE_KEY: SERVER_KEY });
/** A request as the page sends it: not signed in, with the publishable key. */
const ask = (body: unknown, method = 'POST') =>
  new Request('https://functions.example/shared-photo', {
    method,
    headers: { apikey: 'publishable' },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
/** A network where the database names this file and Storage has it. */
const networkWith = (name: string | null, answers: Record<string, () => Response> = {}) =>
  fakeNetwork({
    '/rest/v1/rpc/shared_photo': () => Response.json(name),
    [`/storage/v1/object/photos/${FILE}`]: () =>
      new Response('picture-bytes', { headers: { 'content-type': 'application/octet-stream' } }),
    ...answers,
  });

let logged: jest.SpyInstance;
beforeEach(() => {
  logged = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  logged.mockRestore();
});

describe('readAsked', () => {
  it('takes a share id and a place on the card', () => {
    expect(readAsked({ share_id: ID, square: 0 })).toEqual({ shareId: ID, square: 0 });
    expect(readAsked({ share_id: ID, square: 24 })).toEqual({ shareId: ID, square: 24 });
  });

  it.each([
    ['nothing', null],
    ['a word', 'photo'],
    ['no id', { square: 3 }],
    ['a short id', { share_id: 'abc', square: 3 }],
    ['an id with other characters', { share_id: `${ID.slice(0, 21)}/`, square: 3 }],
    ['no square', { share_id: ID }],
    ['a square off the card', { share_id: ID, square: 25 }],
    ['a square before the card', { share_id: ID, square: -1 }],
    ['half a square', { share_id: ID, square: 1.5 }],
    ['a square in words', { share_id: ID, square: '3' }],
  ])('turns away %s', (_what, body) => {
    expect(readAsked(body)).toBeNull();
  });
});

describe('shared-photo', () => {
  it('passes the picture on to someone not signed in', async () => {
    const network = networkWith(FILE);
    const response = await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('picture-bytes');
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('cache-control')).toBe(`private, max-age=${KEEP_SECONDS}`);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('asks the database which file, as the server', async () => {
    const network = networkWith(FILE);
    await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);

    const [asked] = network.sent('/rest/v1/rpc/shared_photo');
    expect(asked.url).toBe(`${SUPABASE}/rest/v1/rpc/shared_photo`);
    expect(JSON.parse(asked.init?.body as string)).toEqual({ share_id: ID, square: 3 });
    expect(asked.init?.headers).toMatchObject({
      authorization: `Bearer ${SERVER_KEY}`,
      apikey: SERVER_KEY,
    });
    const [read] = network.sent(`/storage/v1/object/photos/${FILE}`);
    expect(read.init?.headers).toMatchObject({ authorization: `Bearer ${SERVER_KEY}` });
  });

  it('never tells the page the file’s name', async () => {
    const network = networkWith(FILE);
    const response = await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);
    const headers = [...response.headers.entries()].flat().join(' ');
    expect(headers).not.toContain('owner-1');
    expect(headers).not.toContain('board-1');
  });

  it('says 404 when the database names no file, and reads nothing', async () => {
    const network = networkWith(null);
    const response = await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found' });
    expect(network.calls).toHaveLength(1);
  });

  it('says the same 404 for a request it does not understand, asking nobody', async () => {
    const network = networkWith(FILE);
    const response = await handle(ask({ share_id: 'nope', square: 3 }), withKey(), network.fetcher);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found' });
    expect(network.calls).toHaveLength(0);
  });

  it('says 404 when the file has gone from Storage', async () => {
    const network = networkWith(FILE, {
      [`/storage/v1/object/photos/${FILE}`]: () => new Response('{}', { status: 404 }),
    });
    const response = await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);
    expect(response.status).toBe(404);
  });

  it('says so, without detail, when the database fails', async () => {
    const network = networkWith(FILE, {
      '/rest/v1/rpc/shared_photo': () => new Response('{}', { status: 500 }),
    });
    const response = await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'failed' });
    expect(logged).toHaveBeenCalledWith('No photo shown:', 'The database answered 500');
  });

  it('says so when Storage fails', async () => {
    const network = networkWith(FILE, {
      [`/storage/v1/object/photos/${FILE}`]: () => new Response('{}', { status: 503 }),
    });
    const response = await handle(ask({ share_id: ID, square: 3 }), withKey(), network.fetcher);

    expect(response.status).toBe(500);
    expect(logged).toHaveBeenCalledWith('No photo shown:', 'Storage answered 503');
  });

  it('does nothing without the server key', async () => {
    const network = networkWith(FILE);
    const response = await handle(ask({ share_id: ID, square: 3 }), env(), network.fetcher);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'not_configured' });
    expect(network.calls).toHaveLength(0);
  });

  it('answers a browser checking whether it may ask', async () => {
    const network = networkWith(FILE);
    const response = await handle(ask(null, 'OPTIONS'), withKey(), network.fetcher);

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-allow-headers')).toContain('apikey');
    expect(network.calls).toHaveLength(0);
  });

  it('takes nothing but a POST', async () => {
    const network = networkWith(FILE);
    const response = await handle(ask(null, 'GET'), withKey(), network.fetcher);
    expect(response.status).toBe(405);
    expect(network.calls).toHaveLength(0);
  });
});
