# Links that open the app

**Status:** building (2026-12-06). The first slice, an invite link, is built
in the app and tested against fakes. Nothing has opened the app from a link
yet: the web half (a file and a page on `bingo.funkfinger.com`) is drafted in
the site's repository and not published.

## Who and why

Someone who wants a friend on their card. Today they send a ten-letter code
and the friend types it in. A link the friend taps, with nothing to type, is
the same thing made easy. Planned for 1.1 (`version-1.1.md`): "links that
open the app, including an invite link that adds the friend with no code to
type".

## Stories

- "Share my code" sends a message with a link as well as the code.
- My friend taps the link. If they have the app, it opens on Friends with my
  code already in the box and a line saying so. They tap "Add friend".
- If they aren't connected yet, Friends says the code is waiting, and it is
  filled in once they've connected (while the app stays open).
- If they don't have the app, the link opens a page that says what it is,
  shows the code, and links to the App Store. After installing, tapping the
  link again opens the app with the code in.
- Tapping the same link twice does no harm: the code is in the box again.

## What done looks like (first slice)

- The link is `https://bingo.funkfinger.com/invite#AB12CD34EF`. The code is
  after the `#`, the part of an address a browser never sends to a server,
  so it stays out of the web host's logs. A code in the path
  (`/invite/AB12CD34EF`) is read too.
- The app's own scheme works the same way without the web:
  `resolutionbingo://invite#AB12CD34EF`. Useful for trying it on a phone
  before the web half is live.
- The link never adds a friend by itself. It fills the box; the person taps.
- The code is held in memory until the Friends screen has taken it, and
  nowhere else (`src/friends/invited.ts`).
- Any other address on `bingo.funkfinger.com` that reaches the app goes to
  the board, not to a "page not found" screen.
- JavaScript only in the app. The native half (`associatedDomains` with
  `applinks:bingo.funkfinger.com`) has been in since build 17.

## How it is built

### The app
- `src/friends/invite-link.ts`: the link for a code, the code in an address,
  and where an incoming address leads (`systemPath`). Pure, tested.
- `src/app/+native-intent.ts`: Expo Router's hook for incoming addresses;
  one line that calls `systemPath`.
- `src/friends/invited.ts`: the code that is waiting.
- `src/components/friends-screen.tsx`: takes the waiting code into the box
  and says "Your friend's code is in. Tap Add friend and you're set!".

### The web (in `funkfinger-site`, `bingo-share/`)
- `/.well-known/apple-app-site-association`: tells iOS that
  `4C84FEF592.com.funkfinger.bingo` opens `/invite` and `/invite/*`. Served
  as JSON, without a redirect. The Amplify app's rewrite rule sends every
  path that is not a file to `index.html`, so it needs an exception for this
  file, and a header for its type: a change in AWS, which needs Jay's yes.
- Share links (`/<share id>`) are **not** claimed: they keep opening in the
  browser, where the page already shows the card. The app has no screen for
  someone else's shared card.
- The page at `/invite`: for someone without the app. What the link is, the
  code (read from after the `#` by the page's script, never sent anywhere),
  and the App Store link.

## Things to know

- iOS fetches the association file when the app is installed or updated,
  through Apple's servers, which keep their own copy for a while. A phone
  that already has build 17 may not open links in the app until the app is
  reinstalled or updated, or some days pass.
- A link typed into Safari's address bar never opens the app; iOS only
  hands over links that are tapped (in Messages, Notes, Mail).
- Builds 13 and 16 (1.0) don't carry the link entry: for them the link is
  always the web page.

## To decide

1. Fill the box and let the friend tap "Add friend" (assumed), or add the
   friend straight away?
2. Share links open in the browser even with the app installed (assumed), or
   should the app show a shared card?
3. The words of the share message: "Be my friend on Funkfinger Bingo! Tap
   <link> or type in my invite code: <code>" (assumed).
4. A waiting code is lost if the app is closed before connecting (assumed
   fine: the link can be tapped again).

## Not done

- A notification tap and a link are handled in two places
  (`src/notifications/opened.ts`, `src/friends/invited.ts`). Fine for two.
- Links to a goal, to a friend's card, or back into the app from the share
  page ("Open in the app").
