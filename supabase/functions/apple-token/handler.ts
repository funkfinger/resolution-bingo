/**
 * Keeps Apple's refresh token for the person who just signed in.
 *
 * The app sends the one-time code from Apple's sign-in sheet. This swaps it
 * for a refresh token and stores it against their account
 * (`save_apple_refresh_token`), where only they, through the `delete-account`
 * function, can get at it. That is what lets "Delete my account" tell Apple
 * later without showing Apple's sheet again.
 *
 * Best effort: signing in never depends on this. If it fails, the account
 * works as normal and deleting it simply does not tell Apple.
 *
 * `index.ts` is the three lines that plug this into the Edge runtime.
 */
import {
  type Env,
  type Fetch,
  exchangeCode,
  json,
  readAppleConfig,
  reason,
  rpc,
  signedInCaller,
} from '../_shared/apple.ts';

export async function handle(request: Request, env: Env, fetcher: Fetch): Promise<Response> {
  const caller = await signedInCaller(request, env, fetcher);
  if (caller instanceof Response) return caller;

  const body = (await request.json().catch(() => ({}))) as { authorizationCode?: unknown };
  const code = typeof body.authorizationCode === 'string' ? body.authorizationCode : '';
  if (code === '') return json(400, { error: 'no_code' });

  // Every sign-in leaves one line in the logs saying whether the token was kept.
  const apple = readAppleConfig(env);
  if (!apple) {
    console.log('Apple token not kept: the Apple key is not set up');
    return json(200, { kept: false });
  }
  try {
    const token = await exchangeCode(apple, code, fetcher);
    const saved = await rpc(caller, 'save_apple_refresh_token', { token }, fetcher);
    if (!saved.ok) throw new Error(`Could not save it (${saved.status})`);
    console.log('Apple token kept');
    return json(200, { kept: true });
  } catch (error) {
    console.error('Apple token not kept:', reason(error));
    return json(200, { kept: false });
  }
}
