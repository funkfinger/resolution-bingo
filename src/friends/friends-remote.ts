import type { SupabaseClient } from '@supabase/supabase-js';

export type Friend = {
  id: string;
  /** May be empty: Apple only shares a name on the first sign-in, and not always. */
  name: string;
};

export type MyFriends = {
  /** My own invite code, as stored: ten letters and digits, upper case. */
  code: string;
  friends: Friend[];
};

export type InviteResult =
  | { kind: 'friends'; friendId: string }
  /** Nobody has that code. */
  | { kind: 'unknown-code' }
  /** It is the person's own code. */
  | { kind: 'own-code' }
  /** Too many wrong codes in the last hour; the server looks nothing up until it has passed. */
  | { kind: 'too-many' };

/** What `enter_invite_code` answers with (the invite-code-privacy migration). */
type InviteAnswer = { result?: unknown; friend_id?: unknown } | null;

/** What a person typed, as the server stores codes: no spaces or dashes, upper case. */
export function normalizeInviteCode(typed: string): string {
  return typed.replace(/[^a-z0-9]/gi, '').toUpperCase();
}

/** A code split into groups of five, easier to read out: "AB12C D34EF". */
export function formatInviteCode(code: string): string {
  return (code.match(/.{1,5}/g) ?? []).join(' ');
}

/** Named friends first, A to Z; friends with no name yet last. */
function byName(a: Friend, b: Friend): number {
  if ((a.name === '') !== (b.name === '')) return a.name === '' ? 1 : -1;
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

/** Loads the signed-in user's invite code and their friends. */
export async function loadMyFriends(client: SupabaseClient, userId: string): Promise<MyFriends> {
  // A code can't be read from `profiles`, not even your own: the server hands
  // each person theirs and nobody else's.
  const mine = await client.rpc('my_friend_code');
  if (mine.error) throw mine.error;
  if (typeof mine.data !== 'string') throw new Error('No profile for this account');

  // The database only shows a person their own profile and their friends',
  // so every other profile that comes back is a friend.
  const others = await client.from('profiles').select('id, display_name').neq('id', userId);
  if (others.error) throw others.error;

  const friends = (others.data as { id: string; display_name: string }[])
    .map((row) => ({ id: row.id, name: row.display_name.trim() }))
    .sort(byName);
  return { code: mine.data, friends };
}

/**
 * Makes the signed-in user and the owner of the code friends. Entering a code
 * twice is fine: the answer is 'friends' again. Throws when the server can't
 * be reached or fails for any other reason.
 */
export async function acceptInvite(client: SupabaseClient, typed: string): Promise<InviteResult> {
  const { data, error } = await client.rpc('enter_invite_code', {
    code: normalizeInviteCode(typed),
  });
  if (error) throw error;
  const answer = data as InviteAnswer;
  if (answer?.result === 'unknown-code') return { kind: 'unknown-code' };
  if (answer?.result === 'own-code') return { kind: 'own-code' };
  if (answer?.result === 'too-many') return { kind: 'too-many' };
  if (answer?.result === 'friends' && typeof answer.friend_id === 'string') {
    return { kind: 'friends', friendId: answer.friend_id };
  }
  throw new Error('The server gave an answer this version does not know');
}

/** Why a friend is being reported: what is on their card, a photo, their name, or something else. */
export type ReportReason = 'card' | 'photo' | 'name' | 'other';

/**
 * Ends the friendship for good: neither sees the other's card any more, the
 * cheers between them go, and the person gets a new invite code so the old
 * one can't be used to come back. Answers with the new code.
 */
export async function removeFriend(client: SupabaseClient, friendId: string): Promise<string> {
  const { data, error } = await client.rpc('remove_friend', { other: friendId });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('The server sent no invite code');
  return data;
}

/**
 * Tells us a friend's card or name is not okay. The friend is not told. Once
 * the report is kept, the server is asked to email it to whoever runs the
 * app (`report-email`); if that fails the report is still kept, and goes
 * with the next one.
 */
export async function reportFriend(
  client: SupabaseClient,
  friendId: string,
  reason: ReportReason,
): Promise<void> {
  const { error } = await client.rpc('report_friend', { other: friendId, reason });
  if (error) throw error;
  try {
    await client.functions.invoke('report-email', { body: {} });
  } catch {
    // Kept on the server either way.
  }
}
