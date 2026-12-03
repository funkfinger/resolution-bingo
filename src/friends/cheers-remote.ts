import type { SupabaseClient } from '@supabase/supabase-js';

import { isFree, type Board } from '@/board/board';

/** The cheers a friend can leave, in the order they are offered. The database allows only these. */
export const CHEER_EMOJI = ['🎉', '👏', '❤️', '🔥', '💪'] as const;
export type CheerEmoji = (typeof CHEER_EMOJI)[number];

/** One friend's cheer on one square. A friend has at most one per square. */
export type Cheer = {
  /** Which square, from 0. */
  position: number;
  /** The id of the person who left it. */
  from: string;
  emoji: CheerEmoji;
};

type CheerRow = { position: number; from_user: string; emoji: string };

function isCheerEmoji(emoji: string): emoji is CheerEmoji {
  return (CHEER_EMOJI as readonly string[]).includes(emoji);
}

/** Every cheer on a board. The database only hands over boards you can see. */
export async function loadCheers(client: SupabaseClient, boardId: string): Promise<Cheer[]> {
  const rows = await client
    .from('cheers')
    .select('position, from_user, emoji')
    .eq('board_id', boardId);
  if (rows.error) throw rows.error;
  const cheers: Cheer[] = [];
  for (const row of rows.data as CheerRow[]) {
    if (isCheerEmoji(row.emoji)) {
      cheers.push({ position: row.position, from: row.from_user, emoji: row.emoji });
    }
  }
  return cheers;
}

/**
 * Leaves my cheer on a friend's square, or changes it. Update first, insert
 * if there was nothing to update: only the emoji of a cheer may be changed,
 * so an upsert, which writes every column, is refused.
 */
export async function sendCheer(
  client: SupabaseClient,
  boardId: string,
  position: number,
  userId: string,
  emoji: CheerEmoji,
): Promise<void> {
  const updated = await client
    .from('cheers')
    .update({ emoji })
    .eq('board_id', boardId)
    .eq('position', position)
    .eq('from_user', userId)
    .select('position');
  if (updated.error) throw updated.error;
  if (updated.data.length > 0) return;

  const inserted = await client.from('cheers').insert({ board_id: boardId, position, emoji });
  if (inserted.error) throw inserted.error;
}

/** Takes my cheer back. Fine if there was none. */
export async function removeCheer(
  client: SupabaseClient,
  boardId: string,
  position: number,
  userId: string,
): Promise<void> {
  const removed = await client
    .from('cheers')
    .delete()
    .eq('board_id', boardId)
    .eq('position', position)
    .eq('from_user', userId);
  if (removed.error) throw removed.error;
}

/** My board's cheers and the names of the friends who left them. */
export type MyCheers = {
  cheers: Cheer[];
  /** Names by person id. A friend with no name yet, or someone no longer a friend, is missing. */
  names: ReadonlyMap<string, string>;
};

export const NO_CHEERS: MyCheers = { cheers: [], names: new Map() };

/** The cheers friends left on my board for the year. None when I have no board there yet. */
export async function loadMyCheers(
  client: SupabaseClient,
  userId: string,
  year: number,
): Promise<MyCheers> {
  const board = await client
    .from('boards')
    .select('id')
    .eq('owner_id', userId)
    .eq('year', year)
    .maybeSingle();
  if (board.error) throw board.error;
  if (!board.data) return NO_CHEERS;

  const cheers = await loadCheers(client, (board.data as { id: string }).id);
  if (cheers.length === 0) return NO_CHEERS;

  // The database shows me my own profile and my friends', which is everyone who can cheer.
  const profiles = await client.from('profiles').select('id, display_name');
  if (profiles.error) throw profiles.error;
  const names = new Map<string, string>();
  for (const row of profiles.data as { id: string; display_name: string }[]) {
    const name = row.display_name.trim();
    if (name !== '') names.set(row.id, name);
  }
  return { cheers, names };
}

/** The cheers on one square. */
export function cheersAt(cheers: readonly Cheer[], position: number): Cheer[] {
  return cheers.filter((cheer) => cheer.position === position);
}

/** How many of each emoji, in the order they are offered, leaving out those with none. */
export function tally(cheers: readonly Cheer[]): { emoji: CheerEmoji; count: number }[] {
  return CHEER_EMOJI.map((emoji) => ({
    emoji,
    count: cheers.filter((cheer) => cheer.emoji === emoji).length,
  })).filter((entry) => entry.count > 0);
}

/** The cheers as they are once this person's cheer on a square is set, changed or (null) taken back. */
export function withCheer(
  cheers: readonly Cheer[],
  position: number,
  from: string,
  emoji: CheerEmoji | null,
): Cheer[] {
  const others = cheers.filter((cheer) => cheer.position !== position || cheer.from !== from);
  return emoji === null ? others : [...others, { position, from, emoji }];
}

/**
 * How many cheers each square has, for squares that can be cheered: ones with
 * a goal. A cheer left on a goal that was later cleared or made free is not counted.
 */
export function cheerCounts(cheers: readonly Cheer[], board: Board): Map<number, number> {
  const counts = new Map<number, number>();
  for (const cheer of cheers) {
    const square = board.squares[cheer.position];
    if (square === undefined || square.title === '' || isFree(square)) continue;
    counts.set(cheer.position, (counts.get(cheer.position) ?? 0) + 1);
  }
  return counts;
}
