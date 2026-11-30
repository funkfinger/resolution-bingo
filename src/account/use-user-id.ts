import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** The signed-in user's id, or null when signed out or when there is no backend. */
export function useUserId(client: SupabaseClient | null): string | null {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    if (client === null) return;
    // Fires once with the stored session, then on every sign-in and sign-out.
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    // Tokens only need refreshing while the app is in front.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      appState.remove();
    };
  }, [client]);

  return userId;
}
