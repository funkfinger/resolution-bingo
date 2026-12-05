import type { SupabaseClient } from '@supabase/supabase-js';

/** The kinds of news about a friend that can be turned off, one friend at a time. */
export const NEWS = ['goals', 'bingos', 'blackouts'] as const;
export type News = (typeof NEWS)[number];

/** What I want to hear about one friend. */
export type NoticeChoice = Record<News, boolean>;

/** Until someone says otherwise they hear everything. */
export const EVERYTHING: NoticeChoice = { goals: true, bingos: true, blackouts: true };

/** My choices by friend. A friend who is not here gets `EVERYTHING`. */
export type NoticeChoices = ReadonlyMap<string, NoticeChoice>;

export function choiceFor(choices: NoticeChoices, friendId: string): NoticeChoice {
  return choices.get(friendId) ?? EVERYTHING;
}

/** The same choices with one kind of news about one friend changed. */
export function withChoice(
  choices: NoticeChoices,
  friendId: string,
  news: News,
  wanted: boolean,
): NoticeChoices {
  return new Map(choices).set(friendId, { ...choiceFor(choices, friendId), [news]: wanted });
}

/**
 * Loads what the signed-in person has chosen (`my_notice_choices`). The
 * server only keeps the friends something was changed for.
 */
export async function loadNoticeChoices(client: SupabaseClient): Promise<NoticeChoices> {
  const { data, error } = await client.rpc('my_notice_choices');
  if (error) throw error;
  const choices = new Map<string, NoticeChoice>();
  for (const row of Array.isArray(data) ? (data as Record<string, unknown>[]) : []) {
    if (typeof row?.friend !== 'string') continue;
    choices.set(row.friend, {
      goals: row.goals !== false,
      bingos: row.bingos !== false,
      blackouts: row.blackouts !== false,
    });
  }
  return choices;
}

/** Turns one kind of news about one friend on or off, on the server. Throws if it can't. */
export async function saveNoticeChoice(
  client: SupabaseClient,
  friendId: string,
  news: News,
  wanted: boolean,
): Promise<void> {
  const { error } = await client.rpc('set_notice_choice', { friend: friendId, news, wanted });
  if (error) throw error;
}
