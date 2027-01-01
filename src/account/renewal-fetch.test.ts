import AsyncStorage from '@react-native-async-storage/async-storage';

import { createSupabase } from './supabase';
import { RENEWAL_WAITS_MS, renewalFetch } from './renewal-fetch';

const RENEW = 'https://example.supabase.co/auth/v1/token?grant_type=refresh_token';
const cutOff = () => Promise.reject(new TypeError('Network request failed'));
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('renewalFetch', () => {
  it('asks again at once when a renewal was cut off', async () => {
    const send = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      answer(200, { access_token: 'new' }),
    );
    send.mockImplementationOnce(cutOff);
    const init = { method: 'POST', body: '{"refresh_token":"r"}' };
    const asked = renewalFetch(send)(RENEW, init);
    await jest.advanceTimersByTimeAsync(0);
    const got = await asked;
    expect(await got.json()).toEqual({ access_token: 'new' });
    expect(got.status).toBe(200);
    expect(send.mock.calls).toEqual([
      [RENEW, init],
      [RENEW, init],
    ]);
  });

  it('asks again when the answer was cut off halfway', async () => {
    const half = { status: 200, text: cutOff } as unknown as Response;
    const send = jest.fn(async () => answer(200, { access_token: 'new' }));
    send.mockResolvedValueOnce(half);
    const asked = renewalFetch(send)(RENEW);
    await jest.advanceTimersByTimeAsync(0);
    expect(await (await asked).json()).toEqual({ access_token: 'new' });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('gives up after a few tries, with the error the library knows', async () => {
    const send = jest.fn(cutOff);
    const asked = renewalFetch(send)(RENEW);
    const failed = expect(asked).rejects.toThrow('Network request failed');
    await jest.runAllTimersAsync();
    await failed;
    expect(send).toHaveBeenCalledTimes(RENEWAL_WAITS_MS.length + 1);
  });

  it('takes a no for an answer', async () => {
    const send = jest.fn(async () => answer(400, { error_code: 'refresh_token_not_found' }));
    const got = await renewalFetch(send)(RENEW);
    expect(got.status).toBe(400);
    expect(got.headers.get('content-type')).toBe('application/json');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    'https://example.supabase.co/rest/v1/rpc/enter_invite_code',
    'https://example.supabase.co/auth/v1/token?grant_type=id_token',
  ])('leaves every other request alone: %s', async (address) => {
    const send = jest.fn(cutOff);
    await expect(renewalFetch(send)(address)).rejects.toThrow('Network request failed');
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('a renewal cut off while the phone was away', () => {
  it('keeps the person signed in, so the next request carries their sign-in', async () => {
    jest.useRealTimers();
    const sent: [string, string | null][] = [];
    let renewals = 0;
    let away = 0;
    const clock = Date.now.bind(Date);
    const now = jest.spyOn(Date, 'now').mockImplementation(() => clock() + away);
    const phone = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const address = String(input);
      sent.push([address, new Headers(init?.headers).get('authorization')]);
      if (!address.includes('/auth/v1/token')) return answer(200, 'AB12CD34EF');
      renewals += 1;
      if (renewals === 1) {
        // Put away for a quarter of an hour: too long for the library's own second try.
        away = 15 * 60_000;
        return cutOff();
      }
      return answer(200, {
        access_token: 'new',
        refresh_token: 'r2',
        token_type: 'bearer',
        expires_in: 3600,
        user: { id: 'me' },
      });
    });
    // What the phone kept from hours ago.
    const stored = {
      access_token: 'old',
      refresh_token: 'r1',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) - 60,
      user: { id: 'me' },
    };
    await AsyncStorage.setItem('sb-example-auth-token', JSON.stringify(stored));
    const client = createSupabase('https://example.supabase.co', 'publishable-key')!;

    const { data } = await client.rpc('my_friend_code');
    expect(data).toBe('AB12CD34EF');
    expect(renewals).toBe(2);
    expect(sent.at(-1)).toEqual([
      'https://example.supabase.co/rest/v1/rpc/my_friend_code',
      'Bearer new',
    ]);
    void client.auth.stopAutoRefresh();
    phone.mockRestore();
    now.mockRestore();
  });
});
