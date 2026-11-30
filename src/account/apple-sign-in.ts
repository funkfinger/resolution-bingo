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
