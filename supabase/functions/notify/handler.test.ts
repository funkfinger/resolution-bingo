import { SUPABASE, env, fakeNetwork, request } from '../_shared/testing';
import {
  EXPO_PUSH,
  type Notice,
  type Pause,
  PICTURE_SECONDS,
  PICTURE_TRIES,
  PICTURE_WAIT_MS,
  handle,
  readAsked,
  wordsFor,
} from './handler';

const BOARD = '11111111-1111-4111-8111-111111111111';
const FRIEND = '22222222-2222-4222-8222-222222222222';
const SERVER_KEY = 'server-key';

const withKey = () => env({ SUPABASE_SERVICE_ROLE_KEY: SERVER_KEY });
const cheerNotice: Notice = {
  kind: 'cheer',
  name: 'Pat',
  goal: 'Fly a kite',
  emoji: '🔥',
  position: 3,
  tokens: ['phone-1'],
};
const ok = (count: number) => () =>
  Response.json({
    data: Array.from({ length: count }, () => ({ status: 'ok', id: 'x' })),
  });
/** A network where the database answers this notice and Expo takes everything. */
const networkWith = (notice: Notice | null, answers: Record<string, () => Response> = {}) =>
  fakeNetwork({
    '/rest/v1/rpc/claim_notice': () => Response.json(notice),
    '/rest/v1/rpc/forget_push_token': () => new Response(null, { status: 204 }),
    '/push/send': ok(notice?.tokens.length ?? 0),
    ...answers,
  });
const bodyOf = (call: { init?: RequestInit }) => JSON.parse(call.init?.body as string);
const noWait: Pause = async () => {};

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

describe('notify', () => {
  it('asks the database as the server, saying who called, then tells the phone', async () => {
    const network = networkWith(cheerNotice);
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ told: 1 });
    expect(network.calls.map((call) => call.url)).toEqual([
      `${SUPABASE}/auth/v1/user`,
      `${SUPABASE}/rest/v1/rpc/claim_notice`,
      EXPO_PUSH,
    ]);
    const claimed = network.sent('/rest/v1/rpc/claim_notice')[0];
    expect(claimed.init?.headers).toMatchObject({
      authorization: `Bearer ${SERVER_KEY}`,
      apikey: SERVER_KEY,
    });
    // Who is calling comes from their sign-in, never from what they sent.
    expect(bodyOf(claimed)).toEqual({
      sender: 'user-1',
      kind: 'cheer',
      board: BOARD,
      square: 3,
      other: null,
    });
    expect(bodyOf(network.sent('/push/send')[0])).toEqual([
      {
        to: 'phone-1',
        sound: 'default',
        title: 'Pat cheered you on 🔥',
        body: 'Fly a kite',
        data: { kind: 'cheer', position: 3 },
      },
    ]);
    expect(noted.mock.calls).toEqual([['Told: cheer to 1 of 1 phones']]);
  });

  it('ignores a sender the app made up', async () => {
    const network = networkWith(null);
    await handle(
      request({ kind: 'friend', other: FRIEND, sender: FRIEND }),
      withKey(),
      network.fetcher,
    );
    expect(bodyOf(network.sent('/rest/v1/rpc/claim_notice')[0])).toEqual({
      sender: 'user-1',
      kind: 'friend',
      board: null,
      square: null,
      other: FRIEND,
    });
  });

  it('never sends a push token back to the app, or to the logs', async () => {
    const network = networkWith(
      { ...cheerNotice, tokens: ['secret-token'] },
      {
        '/push/send': () =>
          Response.json({
            data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }],
          }),
      },
    );
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );
    expect(await response.text()).not.toContain('secret-token');
    expect(JSON.stringify([noted.mock.calls, logged.mock.calls])).not.toContain('secret-token');
  });

  it('sends nothing when the database says there is nothing to say', async () => {
    const network = networkWith(null);
    const response = await handle(
      request({ kind: 'bingo', board: BOARD }),
      withKey(),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ told: 0 });
    expect(network.sent('/push/send')).toHaveLength(0);
    expect(noted.mock.calls).toEqual([['Nothing to say: bingo']]);
  });

  it('sends nothing when nobody has a phone to tell', async () => {
    const network = networkWith({ ...cheerNotice, tokens: [] });
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ told: 0 });
    expect(network.sent('/push/send')).toHaveLength(0);
    expect(noted.mock.calls).toEqual([['Nobody to tell: cheer']]);
  });

  it('forgets a phone the push service no longer knows', async () => {
    const notice: Notice = {
      kind: 'bingo',
      name: 'Pat',
      friend: FRIEND,
      tokens: ['live', 'dead'],
    };
    const network = networkWith(notice, {
      '/push/send': () =>
        Response.json({
          data: [
            { status: 'ok', id: 'x' },
            {
              status: 'error',
              message: 'gone',
              details: { error: 'DeviceNotRegistered' },
            },
          ],
        }),
    });
    const response = await handle(
      request({ kind: 'bingo', board: BOARD }),
      withKey(),
      network.fetcher,
    );

    expect(await response.json()).toEqual({ told: 1 });
    const forgotten = network.sent('/rest/v1/rpc/forget_push_token');
    expect(forgotten.map(bodyOf)).toEqual([{ token: 'dead' }]);
    expect(forgotten[0].init?.headers).toMatchObject({ apikey: SERVER_KEY });
    expect(noted.mock.calls).toEqual([['Told: bingo to 1 of 2 phones, 1 forgotten']]);
  });

  it('keeps a phone that failed for another reason', async () => {
    const network = networkWith(cheerNotice, {
      '/push/send': () =>
        Response.json({
          data: [{ status: 'error', details: { error: 'MessageRateExceeded' } }],
        }),
    });
    await handle(request({ kind: 'cheer', board: BOARD, square: 3 }), withKey(), network.fetcher);
    expect(network.sent('/rest/v1/rpc/forget_push_token')).toHaveLength(0);
  });

  it('sends to many phones a hundred at a time', async () => {
    const tokens = Array.from({ length: 230 }, (_, index) => `phone-${index}`);
    const batches: number[] = [];
    const network = networkWith({
      kind: 'bingo',
      name: 'Pat',
      friend: FRIEND,
      tokens,
    });
    const fetcher = async (url: string, init?: RequestInit) => {
      if (url !== EXPO_PUSH) return network.fetcher(url, init);
      const count = JSON.parse(init?.body as string).length;
      batches.push(count);
      return ok(count)();
    };
    const response = await handle(request({ kind: 'bingo', board: BOARD }), withKey(), fetcher);
    expect(batches).toEqual([100, 100, 30]);
    expect(await response.json()).toEqual({ told: 230 });
  });

  it('says so, and tells the app nothing went, when the push service refuses', async () => {
    const network = networkWith(cheerNotice, {
      '/push/send': () => new Response('{}', { status: 503 }),
    });
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ told: 0 });
    expect(JSON.stringify(logged.mock.calls)).toContain('The push service refused (503)');
  });

  it('says so when the database cannot be asked', async () => {
    const network = networkWith(cheerNotice, {
      '/rest/v1/rpc/claim_notice': () => new Response('{}', { status: 500 }),
    });
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ told: 0 });
    expect(network.sent('/push/send')).toHaveLength(0);
    expect(JSON.stringify(logged.mock.calls)).toContain('Could not ask the database (500)');
  });

  it('does nothing without the server key, and never logs one', async () => {
    const network = networkWith(cheerNotice);
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      env(),
      network.fetcher,
    );
    expect(response.status).toBe(500);
    expect(network.sent('/rest/v1/rpc/claim_notice')).toHaveLength(0);
    expect(logged.mock.calls).toEqual([['Nobody told: the server key is not set']]);
  });

  it('turns away what it cannot understand, before asking anything', async () => {
    const network = networkWith(cheerNotice);
    for (const body of [
      {},
      { kind: 'reminder', board: BOARD },
      { kind: 'cheer', board: BOARD },
      { kind: 'cheer', board: BOARD, square: 25 },
      { kind: 'cheer', board: BOARD, square: 1.5 },
      { kind: 'cheer', board: 'not-a-board', square: 1 },
      { kind: 'friend' },
      { kind: 'bingo', board: "x'; drop table" },
    ]) {
      const response = await handle(request(body), withKey(), network.fetcher);
      expect(response.status).toBe(400);
    }
    expect(network.sent('/rest/v1/rpc/claim_notice')).toHaveLength(0);
  });

  it('does nothing for someone who is not signed in', async () => {
    const network = networkWith(cheerNotice, {
      '/auth/v1/user': () => new Response('{}', { status: 401 }),
    });
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );
    expect(response.status).toBe(401);
    expect(network.calls).toHaveLength(1);
  });

  it('does nothing when the sign-in check does not say who it is', async () => {
    const network = networkWith(cheerNotice, {
      '/auth/v1/user': () => Response.json({}),
    });
    const response = await handle(
      request({ kind: 'cheer', board: BOARD, square: 3 }),
      withKey(),
      network.fetcher,
    );
    expect(response.status).toBe(401);
    expect(network.calls).toHaveLength(1);
  });
});

describe('a finished goal', () => {
  it('asks the database about that square, then tells the friends', async () => {
    const network = networkWith({
      kind: 'goal',
      name: 'Pat',
      goal: 'Fly a kite',
      friend: FRIEND,
      tokens: ['phone-1', 'phone-2'],
    });
    const response = await handle(
      request({ kind: 'goal', board: BOARD, square: 7 }),
      withKey(),
      network.fetcher,
    );
    expect(await response.json()).toEqual({ told: 2 });
    expect(bodyOf(network.sent('/rest/v1/rpc/claim_notice')[0])).toMatchObject({
      kind: 'goal',
      board: BOARD,
      square: 7,
      other: null,
    });
    expect(bodyOf(network.sent('/push/send')[0])[0]).toMatchObject({
      to: 'phone-1',
      title: 'Pat finished a goal!',
      body: 'Fly a kite',
      data: { kind: 'goal', friend: FRIEND },
    });
  });

  it('says so when the app says the goal has a photo', async () => {
    const network = networkWith({
      kind: 'goal',
      name: 'Pat',
      goal: 'Fly a kite',
      friend: FRIEND,
      tokens: ['phone-1'],
    });
    await handle(
      request({ kind: 'goal', board: BOARD, square: 7, photo: true }),
      withKey(),
      network.fetcher,
      noWait,
    );
    // The database is asked the same thing: a photo only changes the words.
    expect(bodyOf(network.sent('/rest/v1/rpc/claim_notice')[0])).not.toHaveProperty('photo');
    expect(bodyOf(network.sent('/push/send')[0])[0]).toMatchObject({
      title: 'Pat finished a goal, with a photo!',
      body: 'Fly a kite',
      data: { kind: 'goal', friend: FRIEND },
    });
  });
});

describe('the photo in the notification', () => {
  const goalNotice: Notice = {
    kind: 'goal',
    name: 'Pat',
    goal: 'Fly a kite',
    friend: FRIEND,
    tokens: ['phone-1', 'phone-2'],
  };
  // Where the caller's own photo for that square lives, and what Storage answers.
  const SIGN = `/storage/v1/object/sign/photos/user-1/${BOARD}/7.jpg`;
  const SIGNED = `/object/sign/photos/user-1/${BOARD}/7.jpg?token=abc`;
  const signed = () => Response.json({ signedURL: SIGNED });
  const missing = () => Response.json({ error: 'not_found' }, { status: 400 });
  const ask = (
    network: ReturnType<typeof networkWith>,
    body: unknown = { kind: 'goal', board: BOARD, square: 7, photo: true },
    pause: Pause = noWait,
  ) => handle(request(body), withKey(), network.fetcher, pause);
  const message = (network: ReturnType<typeof networkWith>) =>
    bodyOf(network.sent('/push/send')[0])[0];

  it('puts a one-day address for the photo on every phone told, and asks iOS to fetch it', async () => {
    const network = networkWith(goalNotice, { [SIGN]: signed });
    const response = await ask(network);

    expect(await response.json()).toEqual({ told: 2 });
    const asked = network.sent(SIGN)[0];
    expect(asked.url).toBe(`${SUPABASE}${SIGN}`);
    expect(asked.init?.method).toBe('POST');
    expect(asked.init?.headers).toMatchObject({ authorization: `Bearer ${SERVER_KEY}` });
    expect(bodyOf(asked)).toEqual({ expiresIn: PICTURE_SECONDS });
    expect(PICTURE_SECONDS).toBe(86400);

    for (const sent of bodyOf(network.sent('/push/send')[0])) {
      expect(sent).toMatchObject({
        title: 'Pat finished a goal, with a photo!',
        richContent: { image: `${SUPABASE}/storage/v1${SIGNED}` },
        mutableContent: true,
      });
    }
    expect(noted).toHaveBeenCalledWith('Told: goal to 2 of 2 phones, with its photo');
  });

  it('works out the file from who is calling, whatever else the app sends', async () => {
    const network = networkWith(goalNotice, { [SIGN]: signed });
    await ask(network, {
      kind: 'goal',
      board: BOARD,
      square: 7,
      photo: true,
      owner: FRIEND,
      path: `${FRIEND}/${BOARD}/7.jpg`,
    });
    expect(network.calls.filter((call) => call.url.includes('/storage/'))).toHaveLength(1);
    expect(network.sent(SIGN)).toHaveLength(1);
  });

  it('does not look for a photo the app did not mention', async () => {
    const network = networkWith(goalNotice, { [SIGN]: signed });
    await ask(network, { kind: 'goal', board: BOARD, square: 7 });
    expect(network.sent(SIGN)).toHaveLength(0);
    expect(message(network)).not.toHaveProperty('richContent');
    expect(message(network)).not.toHaveProperty('mutableContent');
  });

  it('does not look when nobody is to be told, or there is nothing to say', async () => {
    const nobody = networkWith({ ...goalNotice, tokens: [] }, { [SIGN]: signed });
    await ask(nobody);
    expect(nobody.sent(SIGN)).toHaveLength(0);
    const nothing = networkWith(null, { [SIGN]: signed });
    await ask(nothing);
    expect(nothing.sent(SIGN)).toHaveLength(0);
  });

  it('waits for a photo that is still on its way up', async () => {
    let asked = 0;
    const waits: number[] = [];
    const network = networkWith(goalNotice, {
      [SIGN]: () => ((asked += 1) < PICTURE_TRIES ? missing() : signed()),
    });
    await ask(network, undefined, async (ms) => {
      waits.push(ms);
    });

    expect(network.sent(SIGN)).toHaveLength(PICTURE_TRIES);
    expect(waits).toEqual(Array(PICTURE_TRIES - 1).fill(PICTURE_WAIT_MS));
    expect(message(network).richContent).toEqual({ image: `${SUPABASE}/storage/v1${SIGNED}` });
  });

  it('sends the words alone when the photo never turns up', async () => {
    const waits: number[] = [];
    const network = networkWith(goalNotice, { [SIGN]: missing });
    const response = await ask(network, undefined, async (ms) => {
      waits.push(ms);
    });

    expect(await response.json()).toEqual({ told: 2 });
    expect(network.sent(SIGN)).toHaveLength(PICTURE_TRIES);
    // No wait after the last look.
    expect(waits).toHaveLength(PICTURE_TRIES - 1);
    expect(message(network)).toMatchObject({ title: 'Pat finished a goal, with a photo!' });
    expect(message(network)).not.toHaveProperty('richContent');
    expect(message(network)).not.toHaveProperty('mutableContent');
    expect(noted).toHaveBeenCalledWith('Told: goal to 2 of 2 phones, photo not found');
  });

  it.each([
    ['Storage is broken', () => new Response(null, { status: 500 })],
    ['Storage answers something else', () => Response.json({ signedURL: 42 })],
    [
      'the address is not a path',
      () => Response.json({ signedURL: 'https://elsewhere.example/x' }),
    ],
    [
      'Storage cannot be reached',
      () => {
        throw new Error('offline');
      },
    ],
  ])('sends the words alone, without waiting, when %s', async (_why, answer) => {
    const waits: number[] = [];
    const network = networkWith(goalNotice, { [SIGN]: answer });
    const response = await ask(network, undefined, async (ms) => {
      waits.push(ms);
    });

    expect(await response.json()).toEqual({ told: 2 });
    expect(network.sent(SIGN)).toHaveLength(1);
    expect(waits).toEqual([]);
    expect(message(network)).not.toHaveProperty('richContent');
  });

  it('never sends an address that is not https', async () => {
    const network = networkWith(goalNotice, { [SIGN]: signed });
    await handle(
      request({ kind: 'goal', board: BOARD, square: 7, photo: true }),
      env({ SUPABASE_URL: 'http://project.example', SUPABASE_SERVICE_ROLE_KEY: SERVER_KEY }),
      network.fetcher,
      noWait,
    );
    expect(network.sent('/push/send')).toHaveLength(1);
    expect(message(network)).not.toHaveProperty('richContent');
  });

  it('keeps a bingo or a blackout to words', async () => {
    for (const kind of ['bingo', 'blackout'] as const) {
      const network = networkWith({ ...goalNotice, kind }, { [SIGN]: signed });
      await ask(network);
      expect(network.sent(SIGN)).toHaveLength(0);
      expect(message(network)).not.toHaveProperty('richContent');
    }
  });

  it('keeps the address out of the logs', async () => {
    const network = networkWith(goalNotice, { [SIGN]: signed });
    await ask(network);
    const lines = [...noted.mock.calls, ...logged.mock.calls].flat().join(' ');
    expect(lines).not.toContain('token=');
    expect(lines).not.toContain('user-1');
  });
});

describe('readAsked', () => {
  it('reads each kind', () => {
    expect(readAsked({ kind: 'cheer', board: BOARD, square: 0 })).toEqual({
      kind: 'cheer',
      board: BOARD,
      square: 0,
    });
    expect(readAsked({ kind: 'friend', other: FRIEND })).toEqual({
      kind: 'friend',
      other: FRIEND,
    });
    expect(readAsked({ kind: 'goal', board: BOARD, square: 24 })).toEqual({
      kind: 'goal',
      board: BOARD,
      square: 24,
      photo: false,
    });
    expect(readAsked({ kind: 'goal', board: BOARD, square: 24, photo: true })).toMatchObject({
      photo: true,
    });
    // Anything but a plain yes is a no; a cheer has no such thing.
    expect(readAsked({ kind: 'goal', board: BOARD, square: 24, photo: 'yes' })).toMatchObject({
      photo: false,
    });
    expect(readAsked({ kind: 'cheer', board: BOARD, square: 0, photo: true })).not.toHaveProperty(
      'photo',
    );
    expect(readAsked({ kind: 'goal', board: BOARD })).toBeNull();
    expect(readAsked({ kind: 'goal', board: BOARD, square: 25 })).toBeNull();
    expect(readAsked({ kind: 'bingo', board: BOARD })).toEqual({
      kind: 'bingo',
      board: BOARD,
    });
    expect(readAsked(null)).toBeNull();
  });
});

describe('wordsFor', () => {
  it('celebrates each thing in its own words', () => {
    expect(wordsFor({ kind: 'friend', name: 'Pat', friend: FRIEND, tokens: [] })).toEqual({
      title: 'Pat is now your friend',
      body: 'Have a look at their card.',
      data: { kind: 'friend', friend: FRIEND },
    });
    expect(
      wordsFor({ kind: 'goal', name: 'Pat', goal: 'Fly a kite', friend: FRIEND, tokens: [] }),
    ).toEqual({
      title: 'Pat finished a goal!',
      body: 'Fly a kite',
      data: { kind: 'goal', friend: FRIEND },
    });
    expect(
      wordsFor({ kind: 'goal', name: 'Pat', goal: 'Fly a kite', friend: FRIEND, tokens: [] }, true)
        .title,
    ).toBe('Pat finished a goal, with a photo!');
    // A photo is only ever said of a goal.
    expect(wordsFor({ kind: 'bingo', name: 'Pat', friend: FRIEND, tokens: [] }, true).title).toBe(
      'Pat got a BINGO!',
    );
    expect(wordsFor({ kind: 'bingo', name: 'Pat', friend: FRIEND, tokens: [] })).toEqual({
      title: 'Pat got a BINGO!',
      body: 'Go and cheer them on.',
      data: { kind: 'bingo', friend: FRIEND },
    });
    expect(wordsFor({ kind: 'blackout', name: 'Pat', friend: FRIEND, tokens: [] })).toEqual({
      title: 'Pat filled the whole card. BLACKOUT!',
      body: 'Go and cheer them on.',
      data: { kind: 'bingo', friend: FRIEND },
    });
  });

  it('has something to call a person with no name', () => {
    expect(wordsFor({ ...cheerNotice, name: '  ' }).title).toBe('A friend cheered you on 🔥');
  });
});
