import type { SupabaseClient } from '@supabase/supabase-js';

import { resetApp } from '@/reset';

/**
 * Deletes the signed-in person's account for good: the server removes the
 * account and everything that belongs to it (`delete_my_account`), and only
 * then is this phone cleared and the app started over.
 *
 * Throws if the server did not delete the account; nothing on the phone has
 * been touched in that case, so it is safe to try again.
 */
export async function deleteAccount(client: SupabaseClient): Promise<void> {
  const { error } = await client.rpc('delete_my_account');
  if (error) throw error;
  await resetApp(client);
}
