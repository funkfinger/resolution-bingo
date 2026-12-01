/**
 * "Delete my account", with Apple told about it.
 *
 * The app sends the person's sign-in token and, when it has one, a fresh
 * authorization code from Apple. This exchanges the code for a refresh token,
 * revokes it (so Apple forgets the app for that person), and then deletes the
 * account with the same `delete_my_account` function the app used before.
 *
 * Telling Apple is best effort: if it fails, or the Apple key is not set up,
 * the account is deleted anyway. Deleting never waits on Apple.
 *
 * Nothing here is Deno-specific, so it runs under the project's tests;
 * `index.ts` is the three lines that plug it into the Edge runtime.
 */

export type Env = (name: string) => string | undefined;
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

type AppleConfig = { teamId: string; keyId: string; privateKey: string; clientId: string };

const APPLE = 'https://appleid.apple.com';
/** The app's bundle id, which is its client id for Sign in with Apple. */
const DEFAULT_CLIENT_ID = 'com.funkfinger.bingo';

/** The Apple key's details, or null when they have not been set as secrets. */
export function readAppleConfig(env: Env): AppleConfig | null {
  const teamId = env('APPLE_TEAM_ID');
  const keyId = env('APPLE_KEY_ID');
  const privateKey = env('APPLE_PRIVATE_KEY');
  if (!teamId || !keyId || !privateKey) return null;
  return { teamId, keyId, privateKey, clientId: env('APPLE_CLIENT_ID') ?? DEFAULT_CLIENT_ID };
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const encode = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The bytes inside a PEM file. Secrets often arrive with "\n" written out, so both work. */
function pemBytes(pem: string): ArrayBuffer {
  const body = pem
    .replace(/\\n/g, '\n')
    .replace(/-----[A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const decoded = atob(body);
  const exact = new Uint8Array(new ArrayBuffer(decoded.length));
  for (let at = 0; at < decoded.length; at += 1) exact[at] = decoded.charCodeAt(at);
  return exact.buffer;
}

/**
 * The "client secret" Apple asks for: a short-lived token signed with the
 * Sign in with Apple key (ES256), saying which team and app is calling.
 */
export async function makeClientSecret(config: AppleConfig, now = Date.now()): Promise<string> {
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemBytes(config.privateKey),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const issued = Math.floor(now / 1000);
  const unsigned = `${encode({ alg: 'ES256', kid: config.keyId })}.${encode({
    iss: config.teamId,
    iat: issued,
    exp: issued + 300,
    aud: APPLE,
    sub: config.clientId,
  })}`;
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${base64url(new Uint8Array(signature))}`;
}

const form = (fields: Record<string, string>) => ({
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(fields).toString(),
});

/**
 * Swaps the authorization code for a refresh token and revokes it. Throws if
 * Apple refuses either step.
 */
export async function revokeWithApple(
  config: AppleConfig,
  authorizationCode: string,
  fetcher: Fetch,
): Promise<void> {
  const identity = { client_id: config.clientId, client_secret: await makeClientSecret(config) };
  const exchanged = await fetcher(
    `${APPLE}/auth/token`,
    form({ ...identity, code: authorizationCode, grant_type: 'authorization_code' }),
  );
  if (!exchanged.ok) throw new Error(`Apple refused the authorization code (${exchanged.status})`);
  const { refresh_token: refreshToken } = (await exchanged.json()) as { refresh_token?: string };
  if (!refreshToken) throw new Error('Apple returned no refresh token');

  const revoked = await fetcher(
    `${APPLE}/auth/revoke`,
    form({ ...identity, token: refreshToken, token_type_hint: 'refresh_token' }),
  );
  if (!revoked.ok) throw new Error(`Apple refused the revocation (${revoked.status})`);
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

export async function handle(request: Request, env: Env, fetcher: Fetch): Promise<Response> {
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const url = env('SUPABASE_URL');
  const authorization = request.headers.get('authorization');
  // The app's own publishable key, passed along as it came.
  const apikey = request.headers.get('apikey') ?? env('SUPABASE_ANON_KEY');
  if (!url || !apikey) return json(500, { error: 'not_configured' });
  if (!authorization) return json(401, { error: 'not_signed_in' });
  const asCaller = { authorization, apikey };

  // Only a signed-in person gets any further, and only ever as themself.
  const who = await fetcher(`${url}/auth/v1/user`, { headers: asCaller });
  if (!who.ok) return json(401, { error: 'not_signed_in' });

  const body = (await request.json().catch(() => ({}))) as {
    authorizationCode?: unknown;
    noCodeBecause?: unknown;
  };
  const code = typeof body.authorizationCode === 'string' ? body.authorizationCode : '';
  // The app's reason for having no code is an error name such as ERR_REQUEST_UNKNOWN.
  // Anything that isn't shaped like one is not written to the logs.
  const why =
    typeof body.noCodeBecause === 'string' && /^[A-Z_]{1,40}$/.test(body.noCodeBecause)
      ? ` (${body.noCodeBecause})`
      : '';

  // Every deletion leaves one line in the logs saying whether Apple was told, and if not, why.
  // Never the code, the tokens or the key: only what happened.
  let revoked = false;
  const apple = readAppleConfig(env);
  if (!apple) {
    console.log('Apple not told: the Apple key is not set up');
  } else if (code === '') {
    console.log(`Apple not told: the app sent no authorization code${why}`);
  } else {
    try {
      await revokeWithApple(apple, code, fetcher);
      revoked = true;
      console.log('Apple told: revocation accepted');
    } catch (error) {
      console.error('Apple revocation failed:', error instanceof Error ? error.message : 'unknown');
    }
  }

  const deleted = await fetcher(`${url}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { ...asCaller, 'content-type': 'application/json' },
    body: '{}',
  });
  if (!deleted.ok) return json(500, { error: 'delete_failed', revoked });
  return json(200, { deleted: true, revoked });
}
