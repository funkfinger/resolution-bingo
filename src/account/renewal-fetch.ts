/**
 * The requests supabase-js makes, with one of them made sturdier: renewing the sign-in.
 *
 * Put the phone away while a renewal is on its way and iOS cuts it off. When the app comes back
 * the library calls that a failure, and for a minute it neither tries again nor sends the
 * sign-in with anything: the server refuses it all, and the person reads that it couldn't be
 * reached (seen on 2026-12-31). So a renewal that got no answer is asked again here, before the
 * library hears of it. Asking twice is safe: the server takes the same renewal again when the
 * answer to the first never arrived.
 */

/** The waits before asking again. The first is at once: the phone is awake now. */
export const RENEWAL_WAITS_MS = [0, 1000, 3000];

const isRenewal = (input: RequestInfo | URL) => {
  const address = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return /\/auth\/v1\/token\?(?:.*&)?grant_type=refresh_token(?:&|$)/.test(address);
};

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** `send` is the phone's own fetch; tests pass a fake. */
export function renewalFetch(
  send: typeof fetch = (input, init) => globalThis.fetch(input, init),
): typeof fetch {
  /** The whole answer, body too: a request can be cut off halfway through one. */
  const whole = async (input: RequestInfo | URL, init?: RequestInit) => {
    const answer = await send(input, init);
    const body = await answer.text();
    return new Response(body, {
      status: answer.status,
      statusText: answer.statusText,
      headers: answer.headers,
    });
  };
  return async (input, init) => {
    if (!isRenewal(input)) return send(input, init);
    for (const ms of RENEWAL_WAITS_MS) {
      try {
        return await whole(input, init);
      } catch {
        // No answer. One that says no is an answer, and is handed on as it is.
        await wait(ms);
      }
    }
    return whole(input, init);
  };
}
