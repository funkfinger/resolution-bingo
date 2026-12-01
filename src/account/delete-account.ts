import type { SupabaseClient } from '@supabase/supabase-js';

import { resetApp } from '@/reset';

/**
 * Asks the server function that also tells Apple (`delete-account`). False if
 * it isn't there, can't be reached or didn't delete, so the caller can fall
 * back to deleting directly.
 */
async function deletedWithApple(
  client: SupabaseClient,
  authorizationCode: string | null,
): Promise<boolean> {
  try {
    const { data, error } = await client.functions.invoke('delete-account', {
      body: authorizationCode === null ? {} : { authorizationCode },
    });
    return !error && (data as { deleted?: unknown } | null)?.deleted === true;
  } catch {
    return false;
  }
}

/**
 * Deletes the signed-in person's account for good: the server removes the
 * account and everything that belongs to it, and only then is this phone
 * cleared and the app started over.
 *
 * With a code from `confirmWithApple` the server also tells Apple to forget
 * the app for this person. Deleting never depends on that: if the server
 * function fails for any reason, the account is deleted directly
 * (`delete_my_account`), as it was before the function existed.
 *
 * Throws if the server did not delete the account; nothing on the phone has
 * been touched in that case, so it is safe to try again.
 */
export async function deleteAccount(
  client: SupabaseClient,
  authorizationCode: string | null = null,
): Promise<void> {
  if (!(await deletedWithApple(client, authorizationCode))) {
    const { error } = await client.rpc('delete_my_account');
    if (error) throw error;
  }
  await resetApp(client);
}
