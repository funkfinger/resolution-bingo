# bingo-share: a shared Funkfinger Bingo card

The page behind a share link, `https://bingo.funkfinger.com/<share id>`. It
shows one bingo card, read-only, to anyone who has the link, with the photos
on its done goals when the card's owner turned those on for the link. There
is nothing on it to sign in to, change or press, beyond two links under the
card.

What it is for, and what it shows and hides, is written up in
`../../docs/features/share-board.md`.

Published on 2026-12-05 to the AWS Amplify app `funkfinger-bingo`
(`d56ooqottr7t2`). The app is named for what the address may grow into, not
only this page.

## This folder stands alone

It came here with the rest of the website on 2026-12-12 by moving the folder,
which worked because it uses nothing outside this folder and nothing outside
this folder uses it. Keep it that way.

It is served by its own AWS Amplify app, not the one that serves
`funkfinger.com`. The site's `deploy.sh` leaves this folder out.

| File | What it is |
|---|---|
| `index.html` | The page: a shell that says "Fetching the card" until the script draws |
| `main.js` | Reads the id from the address, asks for the card, draws it, then fetches any photos and puts each in its square |
| `card.js` | Everything that needs no browser: the id, the answer as a card, finished lines, the count, which squares have a photo, the card's HTML |
| `config.js` | The server's address and its publishable key |
| `share.css` | The card's look, light and dark |
| `fonts/` | The card's two typefaces and their licences (SIL Open Font License) |
| `card.test.mjs` | Tests |
| `.well-known/apple-app-site-association` | Tells iOS that the app opens `/invite` links (and no others), and names the App Clip (`docs/features/app-clip.md`) |
| `deploy.sh` | Tests, then publishes |

## Rules

- Plain HTML, CSS and JavaScript modules, served as written. No build step,
  no packages, nothing to install. Types are JSDoc comments.
- One call to the server draws the card: `shared_board(share_id)`. A card
  whose owner shows photos costs one more call per photo, to the
  `shared-photo` function, after the card is drawn. The page asks for nothing
  else and keeps nothing on the visitor's device.
- A photo is asked for by share id and square, never by a file's name or
  address, and shown from memory (an object URL). The answer's `photos` list
  says which squares; a missing list means none, and only a done goal ever
  gets one. A photo that doesn't arrive leaves its square as it was drawn,
  quietly.
- No analytics, trackers, or scripts, fonts or images from another site. The
  page's content security policy forbids them, and inline scripts and styles
  too, so sizes and turns are classes, never `style="..."`. Pictures may come
  from this folder or from memory (`img-src 'self' blob:`), nowhere else.
- Every word a person wrote goes through `escapeHtml` before it reaches the
  page.
- `config.js` holds the **publishable** key only. It is public by design (the
  app carries the same one). A secret key must never be put here; a test
  fails if the key isn't a publishable one.
- The server's address is in two places, `config.js` and the policy in
  `index.html`. A test checks they agree.
- The card is drawn in three places: the app, the app's printed page
  (`src/board/board-print.ts`), and here. A change to the card's look has to
  be made in each. Colours are from `../../src/theme.ts`.

## Invite links

`https://bingo.funkfinger.com/invite#AB12CD34EF` is what the app sends a
friend (`../../docs/features/links.md`). With the
app installed, iOS opens the app, because
`.well-known/apple-app-site-association` says it may for `/invite` and
`/invite/*`. Share links are not listed there and keep opening in the
browser. Without the app, the link opens this page, which shows the invite
page: what the link is, the code, the steps and the App Store.

- The code is after the `#`, which a browser never sends, so it stays out of
  the host's logs. A code in the path (`/invite/AB12CD34EF`) is read too.
- The page writes the code on the page and nothing more: on `/invite` it
  makes no request to the server at all.
- Apple fetches the association file through its own servers and wants it
  answered with 200, as JSON, with no redirect. The host needs a rule and a
  header for that ("How the host is set up").

## Tests

```bash
node --test
```

Run in this folder. Needs Node 20 or later and nothing else.

## Looking at it

The page needs a host that answers every path with `index.html`, and a
server that answers the call, so opening the file or `python3 -m http.server`
is not enough. It is looked at with a small stand-in server that does both,
and plays the photo function with made-up pictures; nothing for that is kept
here.

## How the host is set up

Done once, on 2026-12-05, on the Amplify app. A new app would need the same.

1. `bingo.funkfinger.com` is the app's domain (Amplify keeps the Route 53
   record).
2. One rewrite, so every path that is not a file answers with the page
   (source, target, type):

   ```text
   </^[^.]+$|\.(?!(css|js|png|ttf|txt|ico)$)([^.]+$)/>   /index.html   200 (Rewrite)
   ```

3. These headers for every path. The page sets the same things in `<meta>`
   tags; headers also cover the files beside it.

   ```text
   Referrer-Policy: no-referrer
   X-Robots-Tag: noindex, nofollow
   X-Content-Type-Options: nosniff
   ```

The page calls `shared_board` on the Supabase project, added by the
migration `20261205000000_board_shares.sql` in `../../supabase/`,
and the Edge Function `shared-photo` there for each photo.
What a share link shows is in the privacy policy (`../src/bingo/privacy.md`);
change the two together.

## Publishing

```bash
./deploy.sh
```

It runs the tests, then uploads the page's files (not the tests, this file
or the script) to the Amplify app named in it, and waits until they are
live.
