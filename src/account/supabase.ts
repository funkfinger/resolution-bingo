import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { renewalFetch } from './renewal-fetch';

/**
 * Returns a client, or null when no Supabase project is configured. With null
 * the app stays a local, single-device board and shows no sign-in.
 */
export function createSupabase(
  url: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_KEY,
): SupabaseClient | null {
  if (!url || !key) return null;
  return createClient(url, key, {
    global: { fetch: renewalFetch() },
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

export const supabase = createSupabase();
