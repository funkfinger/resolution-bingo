/**
 * "Delete my account", with Apple told about it.
 *
 * When the person signed in, the `apple-token` function kept Apple's refresh
 * token for their account. This reads it back, revokes it (so Apple forgets
 * the app for that person), and then deletes the account with the same
 * `delete_my_account` function the app used before. Nothing is asked of the
 * person: no second trip through Apple's sheet.
 *
 * Telling Apple is best effort: if there is no token, if Apple refuses, or
 * the Apple key is not set up, the account is deleted anyway. Deleting never
 * waits on Apple.
 *
 * `index.ts` is the three lines that plug this into the Edge runtime.
 */
import {
  type Caller,
  type Env,
  type Fetch,
  exchangeCode,
  json,
  readAppleConfig,
  reason,
  revokeToken,
  rpc,
  signedInCaller,
} from '../_shared/apple.ts';

/** The token kept at sign-in, or null if this account has none. */
async function keptToken(caller: Caller, fetcher: Fetch): Promise<string | null> {
  const kept = await rpc(caller, 'my_apple_refresh_token', {}, fetcher);
  if (!kept.ok) throw new Error(`Could not read the kept token (${kept.status})`);
  const token: unknown = await kept.json();
  return typeof token === 'string' && token !== '' ? token : null;
}

export async function handle(request: Request, env: Env, fetcher: Fetch): Promise<Response> {
  const caller = await signedInCaller(request, env, fetcher);
  if (caller instanceof Response) return caller;

  // Older versions of the app asked Apple again at deletion and sent that code.
  const body = (await request.json().catch(() => ({}))) as { authorizationCode?: unknown };
  const code = typeof body.authorizationCode === 'string' ? body.authorizationCode : '';

  // Every deletion leaves one line in the logs saying whether Apple was told, and if not, why.
  let revoked = false;
  const apple = readAppleConfig(env);
  if (!apple) {
    console.log('Apple not told: the Apple key is not set up');
  } else {
    try {
      const token =
        code !== '' ? await exchangeCode(apple, code, fetcher) : await keptToken(caller, fetcher);
      if (token === null) {
        console.log('Apple not told: no token was kept for this account');
      } else {
        await revokeToken(apple, token, fetcher);
        revoked = true;
        console.log('Apple told: revocation accepted');
      }
    } catch (error) {
      console.error('Apple revocation failed:', reason(error));
    }
  }

  const deleted = await rpc(caller, 'delete_my_account', {}, fetcher);
  if (!deleted.ok) return json(500, { error: 'delete_failed', revoked });
  return json(200, { deleted: true, revoked });
}
