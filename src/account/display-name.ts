import type { SupabaseClient } from '@supabase/supabase-js';

import { MAX_DISPLAY_NAME_LENGTH } from './apple-sign-in';

/**
 * A typed name as it is kept: runs of spaces and line breaks become one space,
 * none at either end, and no longer than the database allows.
 */
export function tidyName(typed: string): string {
  return typed.replace(/\s+/g, ' ').trim().slice(0, MAX_DISPLAY_NAME_LENGTH).trim();
}

/** The signed-in person's screen name, or '' when they have none yet. */
export async function loadDisplayName(client: SupabaseClient, userId: string): Promise<string> {
  const { data, error } = await client
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return ((data as { display_name: string } | null)?.display_name ?? '').trim();
}

/**
 * Keeps a new screen name and gives back what was kept. Friends see it the next
 * time their phone reads the friends list; nothing is announced.
 */
export async function saveDisplayName(
  client: SupabaseClient,
  userId: string,
  typed: string,
): Promise<string> {
  const name = tidyName(typed);
  if (name === '') throw new Error('A screen name needs at least one letter.');
  const { error } = await client.from('profiles').update({ display_name: name }).eq('id', userId);
  if (error) throw error;
  return name;
}
