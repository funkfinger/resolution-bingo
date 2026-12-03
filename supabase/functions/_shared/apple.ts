/**
 * Talking to Apple about Sign in with Apple, and the few things every
 * function here needs: who is calling, and a JSON answer.
 *
 * Nothing here is Deno-specific, so it runs under the project's tests.
 * Never log a code, a token or the key: only what happened.
 */

export type Env = (name: string) => string | undefined;
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export type AppleConfig = {
  teamId: string;
  keyId: string;
  privateKey: string;
  clientId: string;
};

const APPLE = "https://appleid.apple.com";
/** The app's bundle id, which is its client id for Sign in with Apple. */
const DEFAULT_CLIENT_ID = "com.funkfinger.bingo";

/** The Apple key's details, or null when they have not been set as secrets. */
export function readAppleConfig(env: Env): AppleConfig | null {
  const teamId = env("APPLE_TEAM_ID");
  const keyId = env("APPLE_KEY_ID");
  const privateKey = env("APPLE_PRIVATE_KEY");
  if (!teamId || !keyId || !privateKey) return null;
  return {
    teamId,
    keyId,
    privateKey,
    clientId: env("APPLE_CLIENT_ID") ?? DEFAULT_CLIENT_ID,
  };
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const encode = (value: unknown) =>
  base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The bytes inside a PEM file. Secrets often arrive with "\n" written out, so both work. */
function pemBytes(pem: string): ArrayBuffer {
  const body = pem
    .replace(/\\n/g, "\n")
    .replace(/-----[A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const decoded = atob(body);
  const exact = new Uint8Array(new ArrayBuffer(decoded.length));
  for (let at = 0; at < decoded.length; at += 1)
    exact[at] = decoded.charCodeAt(at);
  return exact.buffer;
}

/**
 * The "client secret" Apple asks for: a short-lived token signed with the
 * Sign in with Apple key (ES256), saying which team and app is calling.
 */
export async function makeClientSecret(
  config: AppleConfig,
  now = Date.now(),
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemBytes(config.privateKey),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const issued = Math.floor(now / 1000);
  const unsigned = `${encode({ alg: "ES256", kid: config.keyId })}.${encode({
    iss: config.teamId,
    iat: issued,
    exp: issued + 300,
    aud: APPLE,
    sub: config.clientId,
  })}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${base64url(new Uint8Array(signature))}`;
}

const form = (fields: Record<string, string>) => ({
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(fields).toString(),
});

/**
 * Swaps the one-time code from Apple's sign-in sheet for a refresh token.
 * Throws if Apple refuses or sends none.
 */
export async function exchangeCode(
  config: AppleConfig,
  authorizationCode: string,
  fetcher: Fetch,
): Promise<string> {
  const exchanged = await fetcher(
    `${APPLE}/auth/token`,
    form({
      client_id: config.clientId,
      client_secret: await makeClientSecret(config),
      code: authorizationCode,
      grant_type: "authorization_code",
    }),
  );
  if (!exchanged.ok)
    throw new Error(
      `Apple refused the authorization code (${exchanged.status})`,
    );
  const { refresh_token: refreshToken } = (await exchanged.json()) as {
    refresh_token?: string;
  };
  if (!refreshToken) throw new Error("Apple returned no refresh token");
  return refreshToken;
}

/**
 * Revokes a refresh token, which makes Apple forget the app for that person.
 * Throws if Apple refuses.
 */
export async function revokeToken(
  config: AppleConfig,
  refreshToken: string,
  fetcher: Fetch,
): Promise<void> {
  const revoked = await fetcher(
    `${APPLE}/auth/revoke`,
    form({
      client_id: config.clientId,
      client_secret: await makeClientSecret(config),
      token: refreshToken,
      token_type_hint: "refresh_token",
    }),
  );
  if (!revoked.ok)
    throw new Error(`Apple refused the revocation (${revoked.status})`);
}

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** The project's address, the headers that make a request as the caller, and who they are. */
export type Caller = {
  url: string;
  headers: { authorization: string; apikey: string };
  id: string;
};

/**
 * Who is calling: a signed-in person, checked with Supabase, or the answer
 * that turns the request away. Everything a function then does for them is
 * done with their own sign-in, so only ever as themself.
 */
export async function signedInCaller(
  request: Request,
  env: Env,
  fetcher: Fetch,
): Promise<Caller | Response> {
  if (request.method !== "POST")
    return json(405, { error: "method_not_allowed" });

  const url = env("SUPABASE_URL");
  const authorization = request.headers.get("authorization");
  // The app's own publishable key, passed along as it came.
  const apikey = request.headers.get("apikey") ?? env("SUPABASE_ANON_KEY");
  if (!url || !apikey) return json(500, { error: "not_configured" });
  if (!authorization) return json(401, { error: "not_signed_in" });

  const headers = { authorization, apikey };
  const who = await fetcher(`${url}/auth/v1/user`, { headers });
  if (!who.ok) return json(401, { error: "not_signed_in" });
  const { id } = (await who.json().catch(() => ({}))) as { id?: unknown };
  if (typeof id !== "string" || id === "")
    return json(401, { error: "not_signed_in" });
  return { url, headers, id };
}

/** Calls one of the database's functions as the caller (or as the server: see `notify`). */
export const rpc = (
  caller: Pick<Caller, "url" | "headers">,
  name: string,
  args: unknown,
  fetcher: Fetch,
) =>
  fetcher(`${caller.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { ...caller.headers, "content-type": "application/json" },
    body: JSON.stringify(args),
  });

/** The text of whatever went wrong, for the logs. */
export const reason = (error: unknown) =>
  error instanceof Error ? error.message : "unknown";
