# Links that open the app

**Status:** building (2026-12-06). The first slice, an invite link, is merged
and published to build 17, and the web half (the association file and the
`/invite` page on `bingo.funkfinger.com`) is live; Apple's servers hold the
file. On Jay's phone that day the app's own scheme
(`resolutionbingo://invite#<code>`) opened Friends with the code in the box:
the part after the `#` does reach the app. Jay's notes from that test were
built and merged the same day: the code comes up in a dialog of its own, and
an address with no screen never shows "Unmatched Route". With that on his
phone Jay tried again and said both links work: the web link
(`https://bingo.funkfinger.com/invite#<code>`) opens the app, and so does the
app's own scheme. Not yet shown: the `/invite` page in a browser (a phone
without the app), "Share my code" sending the link, and two real people.

## Who and why

Someone who wants a friend on their card. Today they send a ten-letter code
and the friend types it in. A link the friend taps, with nothing to type, is
the same thing made easy. Planned for 1.1 (`version-1.1.md`): "links that
open the app, including an invite link that adds the friend with no code to
type".

## Stories

- "Share my code" sends a message with a link as well as the code.
- My friend taps the link. If they have the app, it opens on Friends with a
  dialog over it: "A friend invited you!", my code, and "Add friend" or "Not
  now". (First built as the code filled into the box; Jay, 2026-12-06: that
  is too far down the page, and a direct link should be its own dialog.)
- A new friend shuts the dialog and is celebrated as any new friend is.
  Anything else (a code that matches nobody, a friend already, my own link,
  no connection) is said in the dialog, with "Close".
- If they aren't connected yet, Friends says the invite is waiting, and the
  dialog comes up once they've connected (while the app stays open).
- If they don't have the app, the link opens a page that says what it is,
  shows the code, and links to the App Store. After installing, tapping the
  link again opens the app with the code in. From 1.5.0 an App Clip shows the
  invite instead, and hands the code to the app once it is installed
  (`app-clip.md`).
- Tapping the same link twice does no harm: the dialog opens again.
- An address the app has no screen for never shows the router's "Unmatched
  Route" page (Jay saw it on 2026-12-06, on a copy of the app from before
  links): an invite link goes to Friends, anything else to the board.

## What done looks like (first slice)

- The link is `https://bingo.funkfinger.com/invite#AB12CD34EF`. The code is
  after the `#`, the part of an address a browser never sends to a server,
  so it stays out of the web host's logs. A code in the path
  (`/invite/AB12CD34EF`) is read too.
- The app's own scheme works the same way without the web:
  `resolutionbingo://invite#AB12CD34EF`. Useful for trying it on a phone
  before the web half is live.
- The link never adds a friend by itself. It opens the dialog; the person taps.
- The code is held in memory until the Friends screen has taken it, and
  nowhere else (`src/friends/invited.ts`). The one exception is a code the
  App Clip left in the App Group for the app to take once (`app-clip.md`).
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
- `src/components/friends-screen.tsx`: takes the waiting code and opens
  `src/components/invite-dialog.tsx` with it.
- `src/app/+not-found.tsx`: where the router sends an address with no
  screen; it asks `placeFor` and goes there.

### The web (`site/bingo-share/`)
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

1. A dialog with "Add friend" (Jay, 2026-12-06, in place of filling the
   box). Still assumed: the link never adds the friend straight away.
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
