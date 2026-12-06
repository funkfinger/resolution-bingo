/**
 * One photo on a shared card, for the web page that shows the card
 * (`docs/features/share-board.md`, "Photos on a shared card").
 *
 * The only function that answers someone who isn't signed in. A share id is
 * the whole of what it trusts: it asks the database which file, if any, that
 * id and a square stand for (`shared_photo`, which answers only for a live
 * link whose owner turned photos on, and a goal that is done), then reads the
 * file from the private bucket and passes the picture on. The file's name,
 * which holds the owner's and the board's ids, never leaves here.
 *
 * Every refusal looks the same from outside: 404, whatever the reason.
 *
 * `index.ts` is the three lines that plug this into the Edge runtime.
 */
import { type Env, type Fetch, json, reason, rpc } from '../_shared/apple.ts';

/** How long a browser may keep a picture. Turning photos off takes this long to reach it. */
export const KEEP_SECONDS = 300;

const SHARE_ID = /^[A-Za-z0-9_-]{22}$/;
const SQUARES = 25;

/** The page is on another address, and the share id is the secret, so any page may ask. */
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-max-age': '86400',
};

const answer = (status: number, body: unknown) => {
  const response = json(status, body);
  for (const [name, value] of Object.entries(CORS)) response.headers.set(name, value);
  return response;
};
const notFound = () => answer(404, { error: 'not_found' });

/** What was asked for, or null when it isn't a share id and a place on a card. */
export function readAsked(body: unknown): { shareId: string; square: number } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { share_id: shareId, square } = body as { share_id?: unknown; square?: unknown };
  if (typeof shareId !== 'string' || !SHARE_ID.test(shareId)) return null;
  if (typeof square !== 'number' || !Number.isInteger(square)) return null;
  if (square < 0 || square >= SQUARES) return null;
  return { shareId, square };
}

/** The file's name as a path: each part escaped, the slashes kept. */
const pathOf = (name: string) => name.split('/').map(encodeURIComponent).join('/');

export async function handle(request: Request, env: Env, fetcher: Fetch): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return answer(405, { error: 'method_not_allowed' });

  const asked = readAsked(await request.json().catch(() => null));
  if (!asked) return notFound();

  // The server's own key: the Edge runtime sets it. It never leaves here.
  const url = env('SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    console.error('No photo shown: the server key is not set');
    return answer(500, { error: 'not_configured' });
  }
  const server = { url, headers: { authorization: `Bearer ${key}`, apikey: key } };

  try {
    const found = await rpc(
      server,
      'shared_photo',
      { share_id: asked.shareId, square: asked.square },
      fetcher,
    );
    if (!found.ok) throw new Error(`The database answered ${found.status}`);
    const name: unknown = await found.json();
    if (typeof name !== 'string' || name === '') return notFound();

    const file = await fetcher(`${url}/storage/v1/object/photos/${pathOf(name)}`, {
      headers: server.headers,
    });
    if (file.status === 404 || file.status === 400) return notFound();
    if (!file.ok) throw new Error(`Storage answered ${file.status}`);

    return new Response(file.body, {
      status: 200,
      headers: {
        ...CORS,
        'content-type': 'image/jpeg',
        'cache-control': `private, max-age=${KEEP_SECONDS}`,
        'x-content-type-options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('No photo shown:', reason(error));
    return answer(500, { error: 'failed' });
  }
}
