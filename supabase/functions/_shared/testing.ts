/** Shared by the functions' tests: a throwaway Apple key, a fake network, fake settings. */

export const SUPABASE = 'https://project.example';
export const TEAM = 'TEAM123456';
export const KEY_ID = 'KEY1234567';

/** A throwaway key of the kind Apple issues (P-256). Make one in `beforeAll`. */
export async function makeAppleKey(): Promise<{ pem: string; publicKey: CryptoKey }> {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ]);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const lines = btoa(String.fromCharCode(...der)).match(/.{1,64}/g) as string[];
  const pem = `-----BEGIN PRIVATE KEY-----\n${lines.join('\n')}\n-----END PRIVATE KEY-----\n`;
  return { pem, publicKey: pair.publicKey };
}

/** The function's settings: the project's address plus whatever the test adds. */
export const env = (extra: Record<string, string | undefined> = {}) => {
  const all: Record<string, string | undefined> = { SUPABASE_URL: SUPABASE, ...extra };
  return (name: string) => all[name];
};
export const withApple = (pem: string) =>
  env({ APPLE_TEAM_ID: TEAM, APPLE_KEY_ID: KEY_ID, APPLE_PRIVATE_KEY: pem });

type Call = { url: string; init?: RequestInit };

/** Stands in for Supabase and Apple. Each entry is a path ending and what it answers. */
export function fakeNetwork(answers: Record<string, () => Response> = {}) {
  const calls: Call[] = [];
  const all: Record<string, () => Response> = {
    '/auth/v1/user': () => Response.json({ id: 'user-1' }),
    '/auth/token': () => Response.json({ refresh_token: 'refresh-abc' }),
    '/auth/revoke': () => new Response(null, { status: 200 }),
    '/storage/v1/object/list/photos': () => Response.json([]),
    '/rest/v1/rpc/delete_my_account': () => new Response(null, { status: 204 }),
    '/rest/v1/rpc/my_apple_refresh_token': () => Response.json('kept-token'),
    '/rest/v1/rpc/save_apple_refresh_token': () => new Response(null, { status: 204 }),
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

/** A request as the app sends it: signed in, with its publishable key. */
export const request = (body: unknown = {}, headers: Record<string, string> = {}) =>
  new Request('https://functions.example/a-function', {
    method: 'POST',
    headers: { authorization: 'Bearer user-jwt', apikey: 'publishable', ...headers },
    body: JSON.stringify(body),
  });
