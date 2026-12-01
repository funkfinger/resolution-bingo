import type { SupabaseClient } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

export const MAX_DISPLAY_NAME_LENGTH = 40;

function isCancel(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'ERR_REQUEST_CANCELED'
  );
}

/**
 * Shows Apple's sign-in sheet and exchanges the result for a Supabase session.
 * Resolves 'cancelled' if the person closes the sheet; throws on real failures.
 */
export async function signInWithApple(client: SupabaseClient): Promise<'signed-in' | 'cancelled'> {
  // Apple gets the hash, Supabase gets the original and checks they match.
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME],
      nonce: hashedNonce,
    });
  } catch (error) {
    if (isCancel(error)) return 'cancelled';
    throw error;
  }
  if (!credential.identityToken) throw new Error('Apple returned no identity token');

  const { data, error } = await client.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error) throw error;

  // Apple only shares the name on the very first sign-in, so keep it now.
  const name = [credential.fullName?.givenName, credential.fullName?.familyName]
    .filter(Boolean)
    .join(' ')
    .slice(0, MAX_DISPLAY_NAME_LENGTH);
  if (name !== '' && data.user) {
    // A missing name is not worth failing the sign-in over.
    await client.from('profiles').update({ display_name: name }).eq('id', data.user.id);
  }
  return 'signed-in';
}

/**
 * Asks the person to confirm with Apple before their account is deleted, and
 * returns the one-time code that lets the server tell Apple to forget the app
 * for them (`supabase/functions/delete-account`).
 *
 * Closing the sheet means "not now". Anything else that goes wrong only means
 * there is no code: the account can still be deleted, just without Apple
 * being told. `why` then says what happened, for the server's log: Apple's
 * error code, never anything about the person.
 */
export async function confirmWithApple(): Promise<
  { cancelled: true } | { code: string } | { code: null; why: string }
> {
  try {
    const credential = await AppleAuthentication.signInAsync({ requestedScopes: [] });
    if (credential.authorizationCode) return { code: credential.authorizationCode };
    return { code: null, why: 'NO_CODE_IN_ANSWER' };
  } catch (error) {
    if (isCancel(error)) return { cancelled: true };
    const code = (error as { code?: unknown } | null)?.code;
    return { code: null, why: typeof code === 'string' ? code : 'UNKNOWN_ERROR' };
  }
}
