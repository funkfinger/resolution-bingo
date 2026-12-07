/**
 * Tells people's phones about something a friend just did.
 *
 * The app calls this after a cheer is sent, a code is accepted or a goal is
 * done, saying what happened: `cheer` (board, square), `friend` (the other
 * person), `goal` (my board, square, and whether it has a photo) or `bingo` (my board). This checks who is calling, then asks the
 * database (`claim_notice`) whether it is true and whether it has been said
 * before. The database answers with the facts for the words and the push
 * tokens of the phones to tell, and this sends through Expo's push service.
 *
 * `claim_notice` hands out push tokens, so only the server's own role may
 * call it; this is the one function here that uses that role, and it uses it
 * for nothing else. A token never goes back to the app or into the logs.
 *
 * Best effort: the cheer, the friendship and the bingo have already
 * happened. If this fails, nobody is told and nothing retries.
 *
 * `index.ts` is the three lines that plug this into the Edge runtime.
 */
import { type Env, type Fetch, json, reason, rpc, signedInCaller } from '../_shared/apple.ts';

export const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';
/** The most messages Expo takes in one request. */
const BATCH = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (value: unknown) => (typeof value === 'string' && UUID.test(value) ? value : null);

type Asked =
  | { kind: 'cheer'; board: string; square: number }
  | { kind: 'friend'; other: string }
  | { kind: 'goal'; board: string; square: number; photo: boolean }
  | { kind: 'bingo'; board: string };

/** What the app is saying happened, or null if it makes no sense. */
export function readAsked(body: unknown): Asked | null {
  const said = (body ?? {}) as Record<string, unknown>;
  const board = uuid(said.board);
  const other = uuid(said.other);
  if (said.kind === 'cheer' || said.kind === 'goal') {
    const square = said.square;
    if (!board || typeof square !== 'number' || !Number.isInteger(square)) return null;
    if (square < 0 || square > 24) return null;
    if (said.kind === 'cheer') return { kind: 'cheer', board, square };
    // Only the words change with this, so the app's word is taken for it.
    return { kind: 'goal', board, square, photo: said.photo === true };
  }
  if (said.kind === 'friend') return other ? { kind: 'friend', other } : null;
  if (said.kind === 'bingo') return board ? { kind: 'bingo', board } : null;
  return null;
}

/** What `claim_notice` answers when there is something to say. */
export type Notice = {
  kind: 'cheer' | 'friend' | 'goal' | 'bingo' | 'blackout';
  name: string;
  tokens: string[];
  goal?: string;
  emoji?: string;
  position?: number;
  friend?: string;
};

export type Words = {
  title: string;
  body: string;
  data: Record<string, unknown>;
};

/**
 * The words on the phone, and what the app needs to open the right place
 * when it is tapped. Celebrating, never nagging. `photo`: the goal has a
 * photo, as the app said when it asked.
 */
export function wordsFor(notice: Notice, photo = false): Words {
  const name = notice.name.trim() === '' ? 'A friend' : notice.name.trim();
  switch (notice.kind) {
    case 'cheer':
      return {
        title: `${name} cheered you on ${notice.emoji ?? '🎉'}`,
        body: notice.goal ?? '',
        data: { kind: 'cheer', position: notice.position },
      };
    case 'friend':
      return {
        title: `${name} is now your friend`,
        body: 'Have a look at their card.',
        data: { kind: 'friend', friend: notice.friend },
      };
    case 'goal':
      return {
        title: photo ? `${name} finished a goal, with a photo!` : `${name} finished a goal!`,
        body: notice.goal ?? '',
        data: { kind: 'goal', friend: notice.friend },
      };
    case 'blackout':
      return {
        title: `${name} filled the whole card. BLACKOUT!`,
        body: 'Go and cheer them on.',
        data: { kind: 'bingo', friend: notice.friend },
      };
    case 'bingo':
      return {
        title: `${name} got a BINGO!`,
        body: 'Go and cheer them on.',
        data: { kind: 'bingo', friend: notice.friend },
      };
  }
}

type Ticket = { status?: string; details?: { error?: string } };

/**
 * Sends the words to each phone. Answers how many Expo took, and the tokens
 * it says are no longer registered.
 */
async function send(tokens: string[], words: Words, fetcher: Fetch) {
  let taken = 0;
  const gone: string[] = [];
  for (let at = 0; at < tokens.length; at += BATCH) {
    const batch = tokens.slice(at, at + BATCH);
    const sent = await fetcher(EXPO_PUSH, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(batch.map((to) => ({ to, sound: 'default', ...words }))),
    });
    if (!sent.ok) throw new Error(`The push service refused (${sent.status})`);
    const { data } = (await sent.json()) as { data?: Ticket[] };
    (data ?? []).forEach((ticket, index) => {
      if (ticket.status === 'ok') taken += 1;
      else if (ticket.details?.error === 'DeviceNotRegistered') gone.push(batch[index]);
    });
  }
  return { taken, gone };
}

export async function handle(request: Request, env: Env, fetcher: Fetch): Promise<Response> {
  const caller = await signedInCaller(request, env, fetcher);
  if (caller instanceof Response) return caller;

  const asked = readAsked(await request.json().catch(() => null));
  if (!asked) return json(400, { error: 'not_understood' });

  // The server's own key: the Edge runtime sets it. It never leaves here.
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) {
    console.error('Nobody told: the server key is not set');
    return json(500, { error: 'not_configured' });
  }
  const server = {
    url: caller.url,
    headers: { authorization: `Bearer ${key}`, apikey: key },
  };

  // Every call leaves one line in the logs saying what happened.
  try {
    const claimed = await rpc(
      server,
      'claim_notice',
      {
        sender: caller.id,
        kind: asked.kind,
        board: 'board' in asked ? asked.board : null,
        square: 'square' in asked ? asked.square : null,
        other: asked.kind === 'friend' ? asked.other : null,
      },
      fetcher,
    );
    if (!claimed.ok) throw new Error(`Could not ask the database (${claimed.status})`);
    const notice = (await claimed.json()) as Notice | null;
    if (!notice) {
      console.log(`Nothing to say: ${asked.kind}`);
      return json(200, { told: 0 });
    }
    if (notice.tokens.length === 0) {
      console.log(`Nobody to tell: ${notice.kind}`);
      return json(200, { told: 0 });
    }

    const photo = asked.kind === 'goal' && asked.photo;
    const { taken, gone } = await send(notice.tokens, wordsFor(notice, photo), fetcher);
    for (const token of gone) {
      await rpc(server, 'forget_push_token', { token }, fetcher).catch(() => {});
    }
    console.log(
      `Told: ${notice.kind} to ${taken} of ${notice.tokens.length} phones` +
        (gone.length > 0 ? `, ${gone.length} forgotten` : ''),
    );
    return json(200, { told: taken });
  } catch (error) {
    console.error(`Nobody told (${asked.kind}):`, reason(error));
    return json(200, { told: 0 });
  }
}
