import type { SupabaseClient } from '@supabase/supabase-js';

import { removeAllPhotos } from '@/photo/photo-store';
import { resetApp } from '@/reset';

/**
 * Asks the server function that also tells Apple (`delete-account`). False if
 * it isn't there, can't be reached or didn't delete, so the caller can fall
 * back to deleting directly.
 */
async function deletedWithApple(client: SupabaseClient): Promise<boolean> {
  try {
    const { data, error } = await client.functions.invoke('delete-account', { body: {} });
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
 * The server also tells Apple to forget the app for this person, using the
 * token it kept when they signed in (`keepAppleToken`). Deleting never
 * depends on that: if the server function fails for any reason, the account
 * is deleted directly (`delete_my_account`), as it was before the function
 * existed.
 *
 * Photos go first. They are files, and deleting the account removes rows,
 * not files, so the app takes them out of the account itself while it is
 * still signed in. If that fails nothing is deleted: an account is never
 * deleted with its photos left behind.
 *
 * Throws if the photos could not be removed or the server did not delete the
 * account; nothing on the phone has been touched in that case, so it is safe
 * to try again.
 */
export async function deleteAccount(client: SupabaseClient): Promise<void> {
  const { data, error: noSession } = await client.auth.getSession();
  if (noSession) throw noSession;
  if (data.session === null) throw new Error('Nobody is signed in');
  await removeAllPhotos(client, data.session.user.id);
  if (!(await deletedWithApple(client))) {
    const { error } = await client.rpc('delete_my_account');
    if (error) throw error;
  }
  await resetApp(client);
}
