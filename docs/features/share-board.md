# Share my board as a web page

**Status:** building. Jay agreed the shape on 2026-12-05 ("Yes, start
server"), with the answers marked "assumed" standing until he says
otherwise. The server piece is written (migration `20261205000000`, tests in
`supabase/tests/share-board.dbtest.mjs`) and was applied to the real project
on 2026-12-05. Read back from it: `shared_board` is the only function someone
not signed in can call, an unknown id gets nothing, and a call from the
page's address is allowed. No link has been made on it yet, so no real card
has come back through one. The web page (`bingo-share/` in `funkfinger-site`)
was published at `https://bingo.funkfinger.com` on 2026-12-05, with the
privacy policy and terms changed to match. Seen there in a browser: a made-up
link says "This card isn't being shared", after one call to the real server.
A real card has only been seen against a stand-in for the server. The app's
button is built (`src/share/`, `src/components/share-button.tsx`) and tested
against fakes only; nobody has made a link from a phone.

## Who and why

Someone who wants to show their card to a person who doesn't have the app:
a link in a message, opened in any browser, no account. Jay, 2026-12-05:
"share the board as a webpage. bingo.funkfinger.com/unique_share_id", and
"the web app should only be a shared view, nothing more. Much simpler and
its own thing. One API call populates the page, no interaction beyond that."
The page is plain HTML and JavaScript, kept outside this repository.

## Stories

### In the app (signed in)
- I can make a link to my card and send it with the share sheet.
- The app tells me plainly, before the link exists, that anyone who has it
  can see my card as it is from then on, goals I add later included.
- I can see that my card is shared, and send the same link again.
- I can stop sharing. The link stops working at once.
- I can make a new link. The old one stops working at once.
- If I'm not signed in, I'm told kindly that sharing needs my card on the
  server, and pointed at Connect!.

### On the web (anyone with the link)
- I open the link and see the card: the banner, its title, the grid, each
  goal, what is done, free squares, finished lines, and the count.
- I can't change anything, tap anything open, sign in or cheer. It is a
  picture of the card that happens to be up to date.
- A link that was turned off, replaced or never existed shows one kind page
  ("This card isn't being shared"), the same for all three.

## What done looks like

- The page gets everything in **one call**: `shared_board(share_id)`,
  answered to someone not signed in, returning only what the page draws.
- Nothing else about anyone is readable without signing in. A database test
  proves it and fails without the migration's grants.
- The share id can't be guessed (122 random bits) and appears nowhere but in
  its owner's app and the links they send.
- The page loads no trackers, no outside fonts and no outside scripts, sends
  no referrer, and asks search engines to stay out.
- Deleting the account removes the link with everything else.
- The `/bingo/` pages on funkfinger.com are untouched.

## What the page shows and hides

| Shown | Hidden |
|---|---|
| Board title (or "Goals 2027" until named) | The person's name, unless they put it in the title (assumed) |
| Each goal's words, free squares | When a goal was done (the call returns done or not, no dates) |
| Done or not, finished lines, the count | Cheers, who cheered, friends |
| | Anything about the account |

Under the card (assumed): one line, "Made with Funkfinger Bingo", linking to
`funkfinger.com/bingo/`, and a small "Report this card" mail link to
`info@funkfinger.com` carrying the share id. Those two links are the only
things on the page that can be pressed.

## How it is built

Three pieces. The first two can ship without the third being public.

### 1. Server (one additive migration)
- `private.board_shares`: `board_id` (primary key, cascades from `boards`),
  `share_id` (unique, 22 URL-safe characters from a random uuid), and
  `created_at`. Readable by nobody directly.
- `share_my_board(board)`: makes or replaces that board's link, returns its
  id. Only for a board of mine.
- `my_board_share(board)`: my link's id, or nothing.
- `stop_sharing_my_board(board)`: removes it.
- `shared_board(share_id)`: `security definer`, granted to `anon` and
  `authenticated`. Returns `{ title, year, squares: [{ position, title,
  done, is_free }] }` for squares with a goal or free, or nothing for an
  unknown id. The only thing in the database someone not signed in can call;
  a test reads the catalogue to prove it.
- Tests in `supabase/tests/share-board.dbtest.mjs`: a stranger with the id
  gets the card; without it, nothing; an old id after "new link" or "stop"
  gets nothing; nobody but the owner can make, read or remove a link; the
  answer carries no dates, names or ids; an account deletion removes it.
- Additive, so 1.0 (build 13) is unaffected.

### 2. The web page: one plain page
Jay, 2026-12-05: not React Native ("native" was a slip), and then not React
either: plain JavaScript. It lives in `funkfinger/funkfinger-site` for now,
and is expected to move to a repository of its own (`funkfinger-bingo-site`,
say) that would also take the marketing and compliance pages. So it is
built to be lifted out.

- One folder in the site's repository (`bingo-share/`, say): `index.html`,
  one stylesheet, one or two scripts, the two typefaces as files, a README
  and a deploy script. It uses nothing outside the folder. Moving it later
  is moving the folder.
- **No build step and nothing installed** (assumed): plain JavaScript
  modules served as written, which is that repository's rule already. Types
  are written as JSDoc comments, so an editor still checks them. TypeScript
  proper would need a build; it can come with the move if wanted.
- The page reads the id from the address, makes the one call with `fetch`
  and the publishable key, and draws: loading, the card, or the "isn't
  being shared" page. Nothing is kept on the visitor's device. No fonts or
  scripts from other hosts.
- The card is HTML and CSS, started from `src/board/board-print.ts`, which
  already draws it that way for paper. That makes three places that draw
  the card (the app, the printed page, this page): a change to the card's
  look has to be made in all three. `CLAUDE.md` here gets a line saying so.
- What can be wrong is in pure functions (id from the address, the answer
  into a card, finished lines, the count, escaping what people wrote),
  tested with Node's own test runner: nothing to install.
- Every goal is shown in full, as on the printed card, since there is
  nothing to tap.
- That repository has no CI. Until the page has its own repository, the
  deploy script runs the tests first.

### 3. The app
- A share button beside the print button under the card opens a sheet:
  what a link shows and hides, then "Make a link"; once shared, the link,
  "Send link", "Make a new link" and "Stop sharing". The last two ask first,
  in the sheet itself.
- Not signed in, the sheet says to tap Connect! in the menu; it has no
  button that goes there. A card that hasn't reached the server yet says so.
- The share sheet is React Native's own `Share`, as invite codes use.
- Logic in `src/share/` (remote calls, link building), tested against fakes;
  the sheet in `src/components/`.
- **JavaScript only.** No native package, no `app.json` change: it reaches
  builds 13 and 15 over the air.

## Hosting (each step needs Jay's yes)

- Its own AWS Amplify app at `bingo.funkfinger.com`, called `funkfinger-bingo`
  (Jay: the address may one day carry more than shared cards), beside
  `funkfinger-site` and `xmas-cards`, with the record added in Route 53 by
  Amplify as for the other two. Its own app from the first day, so the
  address never depends on which repository the source is in, and a deploy
  of the share page cannot touch `/bingo/`.
- One rewrite rule: every path that is not a file answers with `index.html`,
  so `/<share id>` loads the page.
- Headers set in Amplify: `Referrer-Policy: no-referrer`,
  `X-Robots-Tag: noindex`, and a content security policy allowing only the
  page's own files and the Supabase project's address.
- Published by the folder's own `deploy.sh`, run from Jay's Mac with the
  existing `aws-cli` user: test, then upload, as the site's script does.
- If the marketing and compliance pages move to `bingo.funkfinger.com` one
  day, the four `www.funkfinger.com/bingo/...` addresses on the App Store
  listing must keep answering (`docs/website-handoff.md`). Not part of this.
- The page changes rarely: its contract with the server is one function.

## Privacy policy and terms

This is the first thing the server shows to someone who isn't signed in, so
the policy on funkfinger.com changes before the first link works
(`docs/website-handoff.md`): what a share link shows, that anyone with it
can see it, that it is off until made and how to turn it off. The terms may
want a line that a shared card is public and can be reported. The App
Privacy answers probably don't change (nothing new is collected); to check.

## Beside the friends switch and archiving

The decided, unbuilt "friends can see it / private" switch
(`docs/decisions.md`, 2026-12-03) is about friends. A link is a separate
door (assumed): a card can be private to friends and shared by link, or the
other way round. A link belongs to one board; archiving that board ends it.

## Photos on a shared card (2026-12-06)

Decided on 2026-12-05 (`square-details.md`): on a share link, photos show
only when the card's owner turns them on for that link. Off to start.

Changed on 2026-12-08 (Jay, `docs/decisions.md`): a new link starts with photos
**on**, and the switch reads "Share my photos". The sheet says so before the
link is made. The privacy policy and terms were published first and the
change merged, all on 2026-12-08; not seen on a phone. The server still starts a link
without photos (so a copy of the app that doesn't know better never shares them
unasked); the app turns them on straight after making a first link, and if
that doesn't get through the link is there without photos and the switch says
off. A link that already exists keeps what it had.

### Stories
- Before I make a link the sheet tells me it shows the photos on goals I've
  done, and that I can switch them off. Once a link exists, a switch reads
  "Share my photos" and is on.
- Under it, plainly, who that is: anyone who has the link.
- Turning it off takes the photos off the page at once.
- "Stop sharing" ends the link and the switch with it: a link made later
  starts with photos on again. "Make a new link" keeps my choice, since it
  is the same card shown the same way.
- On the page, a done goal with a photo is drawn as on the printed card: the
  photo fills the square, the goal on a band under it. Nothing opens.
- A photo kept for a goal that is not done is never shown (the same rule as
  everywhere else).

### How the photo reaches someone not signed in
The photos bucket is private and stays private. Nothing in Storage is opened
to someone not signed in, and the page never learns a file's name (which
would give away the owner's and the board's ids).

- `shared_board` gains one key, `photos`: the positions of the done goals
  that have a photo, and only when the switch is on. Otherwise `[]`.
- A new Edge Function, `shared-photo`, takes a share id and a position and
  answers with the picture itself, or 404. It asks the database
  (`shared_photo`, callable by the server's role only) for the file behind
  that pair, which answers only for a live link with photos on and a done
  goal, then reads the file with the server's role and passes it on. It is
  the third function to use the server's role (`notify`, `report-email`).
  It is the only one that answers someone not signed in, and the share id
  is the whole of what it trusts.
- Turning the switch off, stopping the link or replacing it stops the
  function answering at once. A browser may keep a picture it already has
  for up to five minutes.
- So the page makes one call for the card and one for each photo. "One call
  populates the page" (2026-12-05) still holds for a card without photos.

### Server (one additive migration, `20261206020000`)
- `private.board_shares.photos boolean not null default false`.
- `set_my_share_photos(board, shown)`: mine only; returns what it now is, or
  null when the board isn't shared.
- `my_board_link(board)`: `{ share_id, photos }` or null. `my_board_share`
  stays for code already on phones.
- `shared_board` adds `photos`; `shared_photo(share_id, square)` for the
  server's role only. The catalogue test still finds `shared_board` as the
  only thing `anon` can call.

### Where it stands (2026-12-06)
Rolled out: the policy, terms and the page were published first, then
migration `20261206020000` applied, `shared-photo` deployed, and the app's
switch merged (it reaches build 17 over the air). Read back from the real
project: no links exist, `shared_board` is the only function someone not
signed in can call, nobody signed in can call `shared_photo`, and the
function answers 404 to a made-up link. Not shown: a photo on a real shared
card, the switch on a phone, and turning it off again. The page with photos
has only been seen against a stand-in server.

### Privacy policy and terms
Photos become visible to people without an account, when the owner chooses.
The policy's share-link paragraph and its photos paragraph both change, and
"Report this card" covers a photo. Jay approved the wording and it was published on 2026-12-06, before the
switch reached phones.

### To decide
1. The switch's words: "Show my photos" with "Anyone who has the link will
   see the photos on goals you've done." (assumed).
2. "Make a new link" keeps the choice (assumed), or starts with photos off?
3. Five minutes of browser keeping (assumed), or none?

## Order of work

1. This file agreed.
2. Server pull request: migration and database tests. Rolled out with the
   `release-server-change` skill.
3. The web page, in `funkfinger-site`, seen locally against the real server
   with a throwaway link.
4. The app's "Share my card", over the air.
5. Privacy policy published; then the Amplify app and DNS; then a real link
   opened on a phone that doesn't have the app.

## To decide

1. **The name.** Hidden unless the person puts it in the title (assumed), or
   shown as "Ada's card"?
2. **Where the button lives.** Beside print under the card (assumed), or on
   Account?
3. **Report link and "Made with" line** under the card (assumed yes to
   both), or a bare card?
4. **Link and friends switch independent** (assumed)?
5. **Plain JavaScript with no build step** (assumed), or TypeScript with a
   small build in that folder?
6. **Light and dark by the browser's setting** (assumed), or always light,
   like the printed card?
7. **Link previews in messages.** A one-page site can only give every link
   the same preview ("A bingo card", the app's icon). A preview with the
   card's own title needs a server answering each link; assumed out.

## Out for now

- Cheering, signing in, or anything else to press on the page.
- Opening the link in the app when it is installed (universal links are
  native: a new build).
- A link that expires by itself, or a count of how often it was opened.
- A picture of the card for message previews.
