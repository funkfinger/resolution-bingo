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
 * Once signed in, it also has the server keep Apple's token (`keepAppleToken`).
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
  await keepAppleToken(client, credential.authorizationCode);
  return 'signed-in';
}

/**
 * Hands the sheet's one-time code to the server (`supabase/functions/apple-token`),
 * which keeps what it needs to tell Apple if this account is ever deleted.
 * That is why "Delete my account" never has to show Apple's sheet again.
 *
 * Never worth failing the sign-in over: without it the account works as
 * normal, and deleting it just doesn't take the app off Apple's list.
 */
async function keepAppleToken(client: SupabaseClient, authorizationCode: string | null) {
  if (!authorizationCode) return;
  try {
    await client.functions.invoke('apple-token', { body: { authorizationCode } });
  } catch {
    // Offline, or the function isn't there.
  }
}
