# Funkfinger Bingo

The repo, the EAS project and the URL scheme still say "resolution bingo", the
working name. The app's name is in `app.json` and `src/app-name.ts`.

Mobile app for tracking fun things you want to accomplish, laid out as a bingo
board. Typically set up at the start of a year, resolution-style. Friends can
encourage and celebrate each other's progress.

This file is the entry point for AI context. Keep it short; put detail in `docs/`.

## Where context lives

| File | Holds | Update when |
|---|---|---|
| `docs/product.md` | What we are building and for whom; MVP scope | Scope or product intent changes |
| `docs/features/` | One file per feature: user stories, what done looks like, status | A feature is proposed, changes shape, or ships |
| `docs/decisions.md` | Decisions made, with the reason (append-only) | Any tech or product decision is settled |
| `docs/open-questions.md` | Undecided things blocking or shaping work | A question appears or gets answered |
| `CHANGELOG.md` | What changed for the people using the app, by build | A change people will notice: add a line under "Not yet in a build" in the same PR |
| `docs/release.md` | How changes reach testers; one-time EAS/Apple setup; applying database migrations | The pipeline or release steps change |
| `docs/website-handoff.md` | The public pages on funkfinger.com (privacy policy, support), where they live (`site/`) and how they are published | The hosting or the addresses change. **Also read it when a change alters what the app or server keeps about a person: the privacy policy must change too** |
| `docs/design/design-brief.md` | Handoff brief for the visual style | Design constraints change |
| `docs/design/design-spec.md` | The visual style ("Vintage card"): colours, type, the card, square states, motion | Design decides or changes something |

Read `docs/product.md` and `docs/decisions.md` before proposing features or
architecture. Before building a feature, read its file in `docs/features/`;
if it has none, write one first. When a question in `open-questions.md` is answered, move it to
`decisions.md` with the reasoning.

## Working principles

- **Ship fast, iterate on real feedback.** Prefer the smallest slice that can
  reach users. Don't build for hypothetical needs.
- **Heavy test coverage.** Every change ships with tests. Logic that can be
  tested without a device (board state, bingo detection) lives in pure modules.
- **The pipeline is the gate.** Lint, typecheck and tests run in CI on every
  PR; main is always releasable.
- **Tone: fun.** Board items are things people enjoy doing, not chores. Copy
  and UX should celebrate, never nag or guilt.

## Stack

Expo SDK 58 (React Native, Expo Router, TypeScript strict, React Compiler on).
iOS first. Supabase is the backend; the app runs without it (local board, no
sign-in) when `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY` are unset
(see `.env.example`).

- `src/board/` — pure board rules (`board.ts`), device storage, server sync
  (`board-sync.ts` decides, `board-remote.ts` talks to Supabase), `useBoard` hook.
  The device copy is the working copy; the server follows it. The server's board is read when the
  board opens and each time the app comes back to the front (another device may have changed it).
- `src/account/` — Supabase client, session (`useUserId`, `useAccount`), Sign in with Apple.
  `delete-account.ts` deletes the account on the server, then resets the phone.
- `src/friends/` — server access for friends and invite codes. `invite-link.ts` is the link that carries a
  code and where an incoming address leads (called from `src/app/+native-intent.ts`); `invited.ts` holds
  the code until the Friends screen takes it (`docs/features/links.md`).
- `src/share/` — the share link to my card as a web page: finding, making and stopping it. The page itself
  is `site/bingo-share/` (`docs/features/share-board.md`); the card's look is drawn there by hand too.
  `picture.ts` is the card as a picture: the only file that talks to `react-native-view-shot` and
  `expo-sharing` (everything else takes a `Picture`, so tests pass a fake; `docs/features/card-picture.md`).
- `src/theme.ts` — colours (light and dark) and font family names. `src/appearance.ts`
  holds the person's light / dark / system choice, applied app-wide at start. Fonts load
  in `src/app/_layout.tsx`; pick a family from `fonts`, never set `fontWeight`.
- `src/layout.ts` — the widest a screen's content gets (`PHONE_WIDTH`). A new screen adds
  `useWideMargin()` to its side padding so it stays a phone-wide column on an iPad. The board screen
  uses `useBoardMargin()`, a wider column on a tall window, so the growing card reaches the bottom.
- `src/release/` — which copy of the app this is (`release-info.ts`, shown by `src/components/app-version.tsx` at the foot of
  Account and Connect!), telling someone the App Store has a newer build (`build-note.ts`, `use-build-note.ts`), and the rules tying the version number to the native side (`native-line.ts`, run in CI by
  `scripts/native-line.mjs` against `native-fingerprint.txt`). Never add to `package.json`'s `scripts`: they are part of the
  fingerprint. Versions, tags and release branches: `docs/release.md`.
- `src/reset.ts` — clearing the phone when an account is deleted: the list of everything kept on the device (`DEVICE_KEYS`; add new
  storage keys to it) and the restart.
- `src/intro/` — the first-open introduction: its words and whether this device has seen it.
- `src/photo/` — a photo on a goal that is done. `camera.ts` is the only file that talks to
  `expo-image-picker` and `expo-image-manipulator` (everything else takes a `Camera`, so tests pass a
  fake); `photo.ts` is the rules, the words and what the phone remembers; `photo-store.ts` is the only
  file that knows where the account's photos live (a private Storage bucket; everything else takes a
  `PhotoStore`); `photo-sync.ts` decides what waits to go up or come off; `use-photos.ts` the hook.
  The phone's copy is the working copy (`docs/features/square-details.md`).
- `src/clipboard/` — copying text. `clipboard.ts` is the only file that talks to `expo-clipboard`
  (everything else takes a `Clipboard`); write only, the app never reads the clipboard (`docs/features/tap-to-copy.md`).
- `src/haptics/` — taps felt in the hand. `haptics.ts` is the only file that talks to `expo-haptics`
  (everything else takes a `Haptics`, so tests pass a fake; `docs/features/haptics.md`).
- `src/crash/` — crash reporting. `crash.ts` is the only file that talks to `@sentry/react-native`. Crashes and
  errors only, nothing about the person: its settings are what the privacy policy promises, so sending more
  means changing the policy first (`docs/features/crash-reporting.md`).
- `src/sound/` — sounds. `sounds.ts` is the only file that talks to `expo-audio` (everything else takes a
  `Sounds`). The files are in `assets/sounds/`; each one's source and licence goes in `docs/features/sound.md`
  before it is committed.
- `src/rating/` — asking for an App Store rating after a bingo. `reviews.ts` is the only file that talks to
  `expo-store-review` (everything else takes a `Reviews`); `rating.ts` is when to ask (`docs/features/rating-prompt.md`).
- `src/notifications/` — push notifications about friends. `push.ts` is the only file that talks to
  `expo-notifications` (everything else takes a `Push`, so tests pass a fake); `notifications.ts` is the
  choice kept on the phone, handing the token over and taking it back, `announce` (asks the `notify`
  function) and where a tapped one leads; `opened.ts` holds that place until its screen has shown it.
- `targets/notification-service/` — the notification service extension: Swift that iOS runs when a
  notification arrives, to put a picture on it. Native code, never over the air; `fingerprint.config.js`
  counts the folder in the fingerprint. Checked on a Mac with `scripts/notification-service-check.sh`
  (`docs/features/notifications.md`, "A picture in the notification").
- `src/board/board-print.ts` — the board as one printed page of HTML (photos included), for the print dialog
  (`src/components/print-button.tsx`). The one place the card is drawn outside the shared
  components; a change to the card's look has to be made there too.
- `src/components/` — UI. Anything that shows a piece of the board (the introduction's pictures)
  uses the board's own components: `SquareTile` / `CardPiece`, `BannerLetters`, `SignFace`,
  `ActionButton`. Don't draw copies. `src/app/` — routes only; keep logic out of it.
- Tests sit next to the code as `*.test.ts(x)`.
- `supabase/functions/` — Edge Functions. `apple-token` keeps Apple's refresh token when someone signs in;
  `delete-account` uses it to tell Apple when the account is deleted; `notify` tells friends' phones about a
  cheer, a new friend or a bingo; `report-email` emails Jay when a friend is reported (over SMTP; `index.ts` hands it the mail
  library); `shared-photo` hands one photo of a shared card to the web page, and is the only one that
  answers someone not signed in. Those three are the only ones that use the server's own role. Each one's logic is in `handler.ts`
  (plain TypeScript, tested by jest); `index.ts` is the Deno entry point and is left out of typechecking.
  What they share is in `_shared/apple.ts`. Imports between these files end in `.ts`, which Deno needs.
  Secrets and deploying: `docs/release.md`.
- `supabase/migrations/` — database schema and row-level security. Rule: you see
  your own data and your friends' data, nothing else. `supabase/tests/` proves it
  (`*.dbtest.mjs`, Node's test runner, plain Postgres plus `shim.sql` standing in
  for Supabase's auth). Every policy change needs a test that fails without it.
  Photos are files in Storage; their rules are on `storage.objects` and tested on a stand-in table.
  The one exception to the rule is a share link (`shared_board`, `docs/features/share-board.md`):
  the only thing someone not signed in can call. A new function must not be granted to `anon`.

## Commands

```bash
npm run check      # lint + typecheck + tests with coverage — run before every commit
npm test           # jest (add -- --watch while developing)
npm run test:db    # database tests; needs Postgres, set TEST_DATABASE_URL (see below)
npm run lint
npm run typecheck
npm run web        # run in a browser; quickest way to look at a change
npm run ios        # needs macOS + Xcode
```

Install with `npm ci`. To add a package on a machine with npm 11, use
`npx npm@10 install <pkg>` (CI is on Node 22 / npm 10; npm 11 rewrites
unrelated lines of `package-lock.json`).

## Database tests locally

`npm run test:db` needs a Postgres 16 it can create databases in; point
`TEST_DATABASE_URL` at its admin database (default
`postgres://postgres:postgres@127.0.0.1:5432/postgres`). In a Claude cloud
session Docker images can't be pulled, but Postgres 16 is installed: `initdb`
a cluster as the `postgres` user under `/var/lib/postgresql/` and start it on
a spare port. Test files run one at a time because the shim creates
cluster-wide roles.

## Expo notes

- Expo changes between SDKs. Check the versioned docs
  (https://docs.expo.dev/versions/v58.0.0/, index at https://docs.expo.dev/llms.txt)
  before using an Expo, EAS or React Native API from memory.
- Add packages with `npx expo install <pkg>` so versions match the SDK. If that
  can't reach Expo's servers (it can't from Claude cloud sessions), take the
  version from `node_modules/expo/bundledNativeModules.json` and `npm install` it.
- Never create `ios/` or `android/` by hand; configure native behavior in `app.json`.
- Adding a native package or editing `app.json` changes the runtime fingerprint:
  testers need a new TestFlight build before they see anything after it. Say so
  when a change does this.
- docs.expo.dev is blocked in Claude cloud sessions; the same pages are at
  `https://raw.githubusercontent.com/expo/expo/main/docs/pages/<path>.mdx`.
- Route types are generated into `.expo/types/` by `expo start`. After adding a
  route, `npm run typecheck` fails on links to it until the dev server has run
  once. CI doesn't generate them, so it won't catch a mistyped route.
- Testing Library v14 is async: `await render(...)`, `await user.press(...)`.

## Status

Done: a local single-user 5x5 board with bingo detection, sample-goal ideas,
free squares, a board title and a grid or list view, saved on the device;
CI on every PR; the database schema and access rules for accounts, server
boards, mutual friends (by invite code) and cheers, with tests; optional Sign
in with Apple (behind "Connect!" in the bottom menu), board sync to the server,
a Friends screen (invite codes) and an Account screen, tested against fakes only.
The EAS project exists (`@funkfinger/resolution-bingo`) with updates configured
and the Supabase variables set. A first build was made by hand and submitted
to TestFlight; the Release to TestFlight workflow has since run once from CI
(`EXPO_TOKEN` is set) and is how builds are made; merges to main publish over the air to builds with
the same runtime. A Supabase project exists with all five migrations applied and recorded in its
migration history, and Apple enabled; new migrations go through the Supabase CLI
(`docs/release.md`) (URL and publishable key go in `.env`, never a secret key). Board sync and the access rules were checked once by
hand against it with throwaway users; Sign in with Apple worked on the first
TestFlight build (Jay, on his phone, 2026-11-30); the board, free square and
display name reached the server (read back from the database). The Friends
screen worked on Jay's phone against the real server on 2026-12-03, with two
throwaway accounts standing in for friends: his code, entering a code, the
same code twice, his own code, a wrong code and the share sheet. Two real
people trading codes, and signing out, have not been checked on a device.
The visual style is built for the board (grid and list), the goal editor,
the bottom menu and the Connect! and Account screens; the Friends screen
followed on 2026-12-08 (laid out like Account; seen in a browser with made-up friends, not on a phone), and every button has the rule round it, the filled one too (`docs/design/design-spec.md`). Of the celebrations, the BINGO! / BLACKOUT! sign, the dauber drop and haptics are built; the mustard
sweep (with a bounce, then the sign and Skia-drawn paper confetti) was built on 2026-12-12 after Jay picked it from
three browser mock-ups (`docs/features/animation.md`); merged and published to build 21 that day, and Jay said it tested OK on his phone (his word; whether a blackout was tried is not recorded).
An introduction (a splash and four screens) shows on first open. "Reset app" (Account and
Connect!) was taken out on 2026-12-04; starting a card over waits for archiving or deleting a board.
Tapping a goal or a free square opens its details (`SquareDetails`: the goal in full, when it
was done, "Mark done" / "Not done yet", "Edit", "Close"); the editor is reached from there, or by
tapping an empty square. There is no hold (decided 2026-12-06, `docs/decisions.md`): "Mark done" keeps the details open with the
photo offered, and a sign it earned plays when they close. Merged and published to build 17 on 2026-12-06; seen in a browser, not yet on a phone. Friends are told about that goal when the details
close (`tellFriends` in `useBoard`), and `notify` says "with a photo!" when the app says there is one; merged and published 2026-12-06, with `notify`
redeployed that day (it answers 401 to someone not signed in). Tested against fakes only: no such notification has been sent or received (`docs/features/notifications.md`). A new card starts with its middle square free
(`createStarterBoard`; `createBoard` is the blank one for filling from the server). Seen in a simulator only, and not designed. Its photo and its friends' likes
and comments are not started (`docs/features/square-details.md`).
Print your board (`docs/features/print-board.md`): a printer button in the board's header opens
the print dialog with a one-page card, daubed or clean. It adds `expo-print`, a native package.
Jay approved it in a simulator (2026-12-01); it has not been seen on a device or on paper.
The card grows to fill the screen, with squares taller than wide and goal text fitted to its
square (`docs/features/growing-board.md`).
iPad: tablet support is on in `app.json`; every screen keeps to a phone-wide column in the
middle of a wide window, except the board, whose column is wider so the card reaches the bottom
(`src/layout.ts`). Seen in an iPad simulator in portrait only, not on a real iPad. Landscape, multitasking and a wider layout are not designed (`docs/features/ipad.md`).
"Delete my account" on Account removes the account and all its data on the server
(`delete_my_account`, migration `20261201010000`, applied 2026-12-01), then
resets the phone; it worked on a TestFlight build against the real server (Jay, 2026-12-01). Telling Apple on deletion
worked from Jay's phone on 2026-12-02 (Apple accepted the revocation and the app left his Sign in with Apple
list), but through Apple's sheet shown at deletion, which read as "sign in again". That sheet is now gone:
sign-in hands Apple's code to the `apple-token` function, which keeps a refresh token
(`private.apple_tokens`, migration `20261202000000`), and `delete-account` revokes with it. Applied, deployed
and proven on Jay's phone the same day: token kept at sign-in, "Delete" straight to the splash, revocation
accepted, app gone from his Sign in with Apple list. If any of it fails the app falls back to the direct delete.
Server changes like this are rolled out with the `release-server-change` skill.
Pull requests are merged with the `merge-pull-request` skill (2026-12-05), which checks CI, merges and confirms the over-the-air publish.
Supabase keeps no backups of the project; `scripts/backup-db.sh` takes a copy before every migration (`docs/release.md`, "Backups").
First run 2026-12-05. A restore has never been rehearsed.
A build with all of the above (print and iPad need it) was started from main on 2026-12-01.
Version 1.0 (build 10) was submitted to App Review on 2026-12-03: free, every country but China
mainland, manual release (`docs/app-store/README.md`, "Submission"). The public pages it points at are on
funkfinger.com, kept in `site/` since 2026-12-12 (`docs/website-handoff.md`).
A friend's board, read-only, opens from the Friends list (`src/components/friend-board.tsx`,
`docs/features/friends.md`). Decided 2026-12-03, not
built: one active board with older ones archived, emoji cheers and no written comments, and a
"friends can see it" / private switch per board (`docs/decisions.md`).
Emoji cheers are built (`src/friends/cheers-remote.ts`, `src/components/cheers.tsx`): five emoji on a
friend's goal, a count on the square, and who cheered on my own square's details. Both worked on Jay's
phone against the real server on 2026-12-03, with a throwaway friend. That friend is still there at
Jay's request, for testing until a real friend joins: "Pat Pretend (test)", account
`aaaaaaaa-0000-4000-8000-000000000001`, marked `throwaway` in its app metadata, with a 2027 board and
two cheers on Jay's board. It cannot sign in. Delete it (one row in `auth.users`) only with Jay's yes. A friend's card has "Remove friend" and "Report" under it (`src/components/friend-safety.tsx`,
`remove_friend` / `report_friend`, migration `20261203020000`, applied 2026-12-03, not yet tried from a phone); removing gives a new invite code. Built because
Apple sent 1.0 back on 2026-12-03 asking for information, a recording, and reporting and blocking; the plan is a new build.
Build 13 was sent back in with those, and Apple approved it for distribution on 2026-12-05. Jay released it that day: 1.0 is on the App Store.
The next version is 1.0.1 (`app.json`), decided 2026-12-05: the third number is for a build with the same native side as the one before
(everything in it also arrives over the air), the second for a build with new native code (`docs/decisions.md`). Build 14 was made as 1.1.0 before that was settled and never uploaded.
Build 15 (1.0.1) was built on `mac-ai.local` from `43662b1` and uploaded to TestFlight on 2026-12-05; it has not been submitted to App Review.
Build 16 (1.0.1) was built the same day from `cba6282`, with share my card, the version line and the board refresh built in, and uploaded to TestFlight; Apple accepted the upload, it has not been seen in TestFlight, and it has not been submitted to App Review. It is the one meant for the store; build 15 is superseded. Tagged `v1.0.1-build16`. Version 1.0.1 was prepared in App Store Connect on 2026-12-05 with the `prepare-store-version` skill (written that day): build 16, the store name "Funkfinger Resolution Bingo" (the app itself still says Funkfinger Bingo), new keywords, What's New, review notes framed as changes since 1.0, and retaken screenshots (`docs/app-store/README.md`). Not submitted: "Add for Review" is Jay's to press. The version number is not part of the runtime fingerprint
(computed both ways on 2026-12-05: the same hash), so merges to main keep reaching build 13 (1.0) over the air, and a 1.1 build too,
until something native changes.
The new-build note (`docs/features/new-build-note.md`, `src/release/build-note.ts`, `src/components/build-note-gate.tsx`) is built: one version behind the store shows a small card once, two or more a screen at every open with a way through. Tested against a fake App Store and seen in a browser with made-up versions; never on a phone, and never for real.
The 1.1 native side (2026-12-05): eight packages, `metro.config.js`, and `app.json` (camera and photo wording, the link entry for `bingo.funkfinger.com`, Sentry's plugin, version 1.1.0), fingerprint `ca862242…`. Nothing uses them yet and Sentry is not started. Once this is on main, merges stop reaching builds 13, 15 and 16; they need `release/1.0`. No 1.1 build has been made.
Version 1.1, the next native build, was planned on 2026-12-05 (`docs/features/version-1.1.md`): the photo (seen by friends, printed, and on a share link only if the owner turns it on), haptics, a rating prompt, the card as a picture, sound, links that open the app and crash reporting. One native pull request and build, then the features over the air. The native pull request was merged on 2026-12-05 (`1ecdafc`), and build 17 (1.1.0) was built from it on `mac-ai.local` and uploaded to TestFlight the same day, tagged `v1.1.0-build17`: it compiled, signed with a new provisioning profile and carries Associated Domains; Apple accepted the upload; it has not been opened on a phone, and nobody has checked that Sentry received its symbols. Merges to main now reach build 17 only; builds 13 and 16 are served from `release/1.0`. The photo's first slice is built (2026-12-05): on a done goal's details, take or choose a photo, made small, kept on the phone only; tested against a fake camera; it worked on Jay's phone on build 17 (2026-12-06), layout still to be looked at. The second slice, keeping it in the account, is written (2026-12-06): migration `20261206000000` (a private `photos` bucket, "you and your friends" rules, `supabase/tests/photos.dbtest.mjs`), upload and removal from the app, and "Delete my account" removing the photos first. Applied and merged on 2026-12-06: from Jay's phone on build 17 a photo reached the account (one 414 KB JPEG, read back as a row) and went again when he un-daubed the goal. Un-daubing now keeps the photo, hidden until the goal is done again (same day, `docs/decisions.md`). Not shown: a photo on a second device, deleting an account that has photos. The third slice was rolled out on 2026-12-06 (migration `20261206010000` applied, `report-email` deployed, merged): a friend's card shows the photo on a done goal, and Report has "A photo". Seen from Jay's phone that day with a drawn kite put in Pat's folder by hand: it showed on Pat's goal, and a report with "A photo" was emailed two seconds later, listing the file. The kite is still there. Not tried between two real people. The privacy policy and terms cover all of it (four changes published 2026-12-06); App Store Connect's App Privacy still needs "Photos or Videos". The printed card has the photo (2026-12-06, `docs/features/print-board.md`): a done goal prints as its photo with the goal on a band under it, daubed cards only; merged and published the same day, and the photo showed in the print dialog on Jay's phone (build 17); not seen on paper. The share page's photo switch is written (2026-12-06, `docs/features/share-board.md`, "Photos on a shared card"): migration `20261206020000` (off to start, `shared_board` says which squares have a photo), the `shared-photo` function, and "Show my photos" in the share sheet. Rolled out the same day: the policy, terms and the page (`bingo-share/`, which draws the photos) published first, then the migration applied, `shared-photo` deployed and the app merged. Read back: `shared_board` is still the only function someone not signed in can call, and `shared-photo` answers 404 to a made-up link. No link has been made from a phone, so no photo has been seen on a shared card, and nobody has looked at the new page in a browser against the real server. Nothing else of 1.1 is built. Jay's order for them (2026-12-05): the photo, links that open the app, the card as a picture, haptics, sound, the rating prompt, crash reporting.
Agreed order after this: push notifications for cheers, then a photo on a done goal
(`docs/features/friends.md`, `docs/features/square-details.md`). See `docs/open-questions.md`.
Invite codes are private to their owner and wrong codes are limited to ten an hour
(`my_friend_code`, `enter_invite_code`, migration `20261203030000`; `docs/decisions.md`). The
migration was applied on 2026-12-03 and the code merged straight after; read back from the database,
not yet tried from a phone. It removed what build 10's built-in code calls, so a first launch of
build 10 fails on Friends until the over-the-air code arrives; build 11 has the new code built in
(`docs/open-questions.md`, "Invite-code privacy").
Notifications (`docs/features/notifications.md`): the server half (migration `20261203040000`, the
`notify` function) was applied and deployed on 2026-12-03. Read back from the database, and the function
turns away someone not signed in; it has never sent anything, since no build calls it yet. The app half
(`expo-notifications`, a native package, so build 11) is built and tested against fakes only: the card on
Friends, the switch on Account, announcing a cheer, a new friend and a bingo, and opening the right place
on a tap. On Jay's phone with build 13 (2026-12-03): allowing push handed a token to the server, his cheer
and bingos reached `notify` (which claimed them, so the server's key is there), and a notification arrived
for a cheer added by hand as Pat (inserted in the database and sent through Expo by a script, since Pat
cannot sign in); tapping it opened that goal's details. Not shown: `notify` itself sending to a phone, a tap
opening a friend's card, a bingo or
new-friend notification, and turning them off. Jay put the Apple push key in EAS on 2026-12-03 and
regenerated the provisioning profile with Push Notifications. Build 13 (1.0.0), with all of the above, was
built on `mac-ai.local` and uploaded to TestFlight on 2026-12-03; build 10 gets no more over-the-air updates
(the runtime fingerprint changed), and merges to main now reach build 13.
From Jay's notes on build 13 (2026-12-04), built and seen in a simulator only: the banner and sign keep their
size at larger text sizes, the invite code stays on one line, "Your friends" is a table
(`src/components/friends-table.tsx`), and the list shows each square's place on the card (`PlaceMark`).
A friend's finished goal as a notification, with per-friend switches for goals, bingos and blackouts in that
table (`src/notifications/notice-choices.ts`, migration `20261204000000`, `notify`): applied, deployed and
merged on 2026-12-04, so it reaches build 13 over the air. Read back from the database, and `notify` turns away
someone not signed in; no goal notification has been sent or received, and no switch has been tried from a
phone (`docs/features/notifications.md`).
The report email (`report-email`, migration `20261204010000`, `docs/features/friends.md`): applied, deployed and
merged on 2026-12-04, sending through Amazon SES (us-east-1) from `reports@funkfinger.com`. Jay reported Pat from
his phone on build 13 that night: the function sent it and marked the report as emailed three seconds later.
It arrived (Gmail filed it under Forums until a filter was made). The privacy policy names Amazon.
Account's sections are boxes on the darker page (`src/components/section-box.tsx`), seen in a simulator only.
The board catches up with the server when the app comes back to the front (2026-12-05, `docs/decisions.md`), after Jay saw his
iPad and iPhone disagree. Tested against fakes only; not yet seen on two devices.
Share my board as a web page (`docs/features/share-board.md`), agreed 2026-12-05: the server piece is written
(migration `20261205000000`, `supabase/tests/share-board.dbtest.mjs`) and was applied to the real project on 2026-12-05. Read back: `shared_board` is the
only function someone not signed in can call, and it answers an unknown id with nothing; no link has been made yet. The page
(plain HTML and JavaScript, `site/bingo-share/`) was published at `https://bingo.funkfinger.com` on 2026-12-05
(Amplify app `funkfinger-bingo`), with the privacy policy and terms changed to match. A made-up link there says the card isn't
shared, after one call to the real server; a real card has been seen only against a stand-in server. The app's share button
(under the card, beside print) is built and tested against fakes only; nobody has made a link from a phone.
Links that open the app (`docs/features/links.md`), first slice, 2026-12-06: an invite link (`https://bingo.funkfinger.com/invite#<code>`, or `resolutionbingo://invite#<code>`) opens Friends with the code filled in, and "Share my code" sends it. Merged and published, with the web half live (the association file, answered from a `.json` twin, and the `/invite` page). On Jay's phone that day the app's own scheme opened Friends with the code in the box. Since then, merged and published the same day: the code comes up in its own dialog (`src/components/invite-dialog.tsx`), and an address with no screen goes to Friends or the board (`src/app/+not-found.tsx`), never "Unmatched Route". With that on his phone Jay said both links work: the web link opens the app, and so does the app's own scheme. Not shown: the `/invite` page on a phone without the app.
The card as a picture (`docs/features/card-picture.md`), first slice, 2026-12-06: the share button under the card asks "A picture" or "A link"; a picture is the card drawn again out of sight (`src/components/card-picture.tsx`, the board's own pieces) and handed to the phone's share sheet as a PNG (`src/share/picture.ts`). No sign-in, nothing sent to the server. Merged and published to build 17 that day, and it worked on Jay's phone. Not looked at: an iPad, dark. No photos in it, and it follows the app's light or dark.
Haptics and the dauber drop (`docs/features/haptics.md`), first slice, 2026-12-06: when a goal just marked done goes back to the card, its blot drops onto the square (`src/components/landing-blot.tsx`) with a light tap; a bingo adds a medium one and a blackout a success one. Until the details close, the card behind them shows the goal not done. Merged and published to build 17 that day, and the daub looked and felt good on Jay's phone; he wants the bingo to be more prominent (backlog, `docs/product.md`) and has not felt a blackout. Ink specks, the mustard sweep and the bounce are not built.
The rating prompt (`docs/features/rating-prompt.md`), 2026-12-06: when a BINGO! or BLACKOUT! sign has finished, the app asks for Apple's rating prompt, at most once every 120 days on a phone. Tested against a fake only. It cannot show in TestFlight, so it will first be seen when 1.1 is on the App Store.
Sound (`docs/features/sound.md`), first slice, 2026-12-06: the daub lands with a thump (`assets/sounds/daub.wav`, public domain, chosen by Jay), silent on a silent phone and mixed with whatever is playing. Tested against a fake; not heard on a phone. Applause for a bingo or blackout (`assets/sounds/yay.wav`, public domain, chosen by Jay) plays with the sign; written 2026-12-06. No switch in the app.
Crash reporting (`docs/features/crash-reporting.md`), 2026-12-06: Sentry is started at launch in a built copy (off in development and on the web), with breadcrumbs, sessions, tracing, screenshots and personal details all off, and a screen that breaks while drawing is reported. The privacy policy change was published on 2026-12-06 ("If the app crashes", Sentry named, "your card stays on your phone"). Merged and published to build 17 on 2026-12-06. Jay turned on Sentry's "Prevent Storing of IP Addresses" and set the `SENTRY_AUTH_TOKEN` secret in GitHub that night. Tested against a fake only: no report has been sent or seen, CI's source map step has not yet run with the token (without it, it skipped and the publish succeeded), and App Privacy needs "Crash Data" (Jay asked to be reminded when 1.1 is submitted).
Build 18 (1.1.0) was built on `mac-ai.local` from `939ff7f` on 2026-12-06 with all of 1.1 built in, and uploaded to TestFlight (Apple accepted the upload); it is the one meant for the store, and build 17 is superseded. Not yet opened on a phone, not submitted. Read from App Store Connect that day: 1.0 is live, 1.0.1 (build 16) is approved and "Pending Developer Release" (Jay's to release or cancel; a 1.1.0 version cannot be created until then), and there is no 1.1.0 store version yet. Before 1.1.0 is submitted: new screenshots, review notes and the support page without the hold, and App Privacy with "Crash Data" and "Photos or Videos".
A picture in the notification (`docs/features/notifications.md`), the phone's half, 2026-12-06: Jay asked for the native piece to go in ahead of the feature. A notification service extension (`targets/notification-service/`, added by `@bacons/apple-targets`) attaches a picture when a notification carries an https address of a JPEG or PNG; otherwise the notification is shown as it came. Version 1.2.0, fingerprint `9ea225db…`. Checked on a Mac (compiles for iOS, takes the right addresses). The server's half was written on 2026-12-07 (`notify` sends a one-day address for the goal's photo to the friends it tells; tested against a fake Storage only). The privacy policy change was published that day (a one-day private link to the photo passes through Expo and Apple). `notify` was deployed and the change merged the same day (it answers 401 to someone not signed in). No goal with a photo has been announced since, so no picture has been seen on a notification; a friend on a build before 19 gets the words alone. Merged 2026-12-06 (`c068068`): merges to main reach build 19 only, and builds 17 and 18 get nothing more (Jay: no `release/1.1`).
Build 19 (1.2.0) was built on `mac-ai.local` from `c068068` and uploaded to TestFlight on 2026-12-07 (Apple accepted the upload), after Jay set up the extension's signing in EAS (`docs/release.md`). Read from the `.ipa`: the extension is inside, signed with its own profile. It is the one meant for the store; builds 17 and 18 (1.1.0) are superseded and 1.1.0 will not be submitted. Not yet opened on a phone, not seen in TestFlight. Jay released 1.0.1 on 2026-12-06 and added "Crash Data" and "Photos or Videos" to App Privacy (his word, not read back). Version 1.2.0 was prepared in App Store Connect on 2026-12-07: build 19, What's New, review notes as changes since 1.0.1, and the 2026-12-06 screenshots (`docs/app-store/README.md`). Jay submitted it to App Review from his computer on 2026-12-07; App Store Connect showed "Waiting for Review" that day. Jay said on 2026-12-08 that 1.2 is live (his word, not read back).
A share link now shares the photos on goals that are done unless "Share my photos" is switched off (2026-12-08, `docs/decisions.md`): the app turns them on straight after making a first link and says so before; the database default is still off, and existing links keep their setting. The privacy policy and terms were published first, then the change merged, the same day. Tested against fakes only. Tap to copy a link is wanted and not started: it needs a clipboard package, which is native, and Jay said it waits for other native work (backlog, `docs/product.md`).
A real new-friend notification reached Jay's phone on 2026-12-08 and its tap opened Friends with nothing changed (the list was read before the friendship). Friends now reads its list again on a tapped notification and when the app comes back to the front, and a tap opens that friend's card over one already open (`src/components/friends-screen.tsx`). Tested against fakes only.
A design session of Jay's left a handoff on 2026-12-08 (GitHub issue 120): the name "Funkfinger Resolution Bingo" everywhere, shared style tokens in `src/theme.ts`, and the Friends page. The Friends page is built from it (`docs/features/friends.md`, "The look"): `SectionBox` square and ruled (Account too), the friends table on the page without a box, "Add friend" outlined. The name and the tokens are not started; the tokens wait on Jay's answers to the handoff's three questions.
Rounds 2 and 3 of that handoff (the same evening) are built for looks: boxes with a 2pt rule, outlined buttons and unselected switch halves on `backgroundDeep`, the friends table back in a box without a heading row, the per-friend switches as checkboxes ("Square", "Bingo", "Blackout"), the code centred, "Signed in" on Account. Seen in a browser only. "Square" for "goal" everywhere is backlog (`docs/product.md`).
The behaviour from those rounds is built too (`docs/decisions.md`, 2026-12-08): `NotificationsCard` and `NotificationsButton` are deleted, the checkboxes in `FriendsTable` show whether or not the phone has been asked, and a tap on one asks (or, if Settings say no, says where to turn them on). Tested against a fake phone only.
Tags and release branches (2026-12-05, `docs/release.md`): builds 13, 15, 16 and 17 are tagged, CI publishes from `release/**` as well as
main and checks the recorded fingerprint. `release/1.0` was cut from `2d30b61` on 2026-12-05 and its first push published to the 1.0
runtime; the ruleset covers `release/**`. A fix for 1.0.x goes to main first, then to `release/1.0`; that has not been done yet.
A screen name you can edit (`docs/features/screen-name.md`, `src/account/display-name.ts`, `src/components/screen-name.tsx`), 2026-12-08: a box on Account, second, showing the name friends see, with Save. No server change. Tested against a fake and seen in a browser; not tried from a phone. The privacy policy change was published first, the same day ("Your screen name", and a line under Changes).
Version 1.2.1 exists in App Store Connect (Jay created it, 2026-12-09). Its iPhone screenshots are the five captioned ones from the design session, placed through Apple's API (`.claude/skills/app-store-screenshots/store.sh`, first used that day) and read back from it; iPad still has the 2026-12-06 eight. No build chosen by Claude, nothing else entered, not submitted (`docs/app-store/README.md`).
Tap to copy (`docs/features/tap-to-copy.md`), 2026-12-09: tapping the invite code on Friends or the card's link in the share sheet copies it. It adds `expo-clipboard`, a native package: fingerprint `3da3d2dc…`, version 1.3.0 by the rule. Tested against a fake only. Once on main, merges stop reaching build 19 (1.2.0). Jay agreed on 2026-12-09 that the build with it is 1.3.0; the version he created in App Store Connect as 1.2.1 was renamed to 1.3.0 that day (read back). Where these notes say "version 1.2.1" in App Store Connect, it is that same version.
Version 1.3 (`docs/features/version-1.3.md`), planned 2026-12-10 with Jay: the native pull request adds a Home and Lock Screen widget (`expo-widgets`, `widget.md`), Skia (`animation.md`) and shake for an idea (`expo-sensors`); alternate app icons went in and came out again the same day, backlogged by Jay (`app-icons.md`); fingerprint `3397ef9e…`, still 1.3.0, because CI now lets a version not yet on the App Store take more native changes (Jay's rule: only a release to the store moves the number; a `v<version>` tag marks one). Nothing uses them yet. Merged 2026-12-10 (`578091b`; published on runtime `3397ef9e…`, which no build has). Jay's EAS credentials run set up the widget's signing and the App Group the same day. A trial build, build 20 (1.3.0, 34 MB), compiled on `mac-ai.local` the same day with the widget and notification extensions inside and signed, the App Group on the app and widget; not uploaded. Checked by a clean prebuild only.
The widget's first slice (`docs/features/widget.md`) merged 2026-12-12 (`2b578e8`): the card on the Home and Lock Screen, "next?" an open goal picked at random; seen in a simulator. Build 21 (1.3.0) was built on `mac-ai.local` from `be697a0` and uploaded to TestFlight on 2026-12-12 (Apple accepted the upload), tagged `v1.3.0-build21`, with the widget and notification extensions inside. Not yet opened on a phone; build 20 is superseded and was never uploaded.

Move squares (`docs/features/move-squares.md`), 2026-12-12: in the list, drag a row's grip onto another square and the two swap; photos and cheers go along (`swap_squares`, migration `20261212000000`, applied, merged and published 2026-12-12); a move celebrates nothing, even one that lines up a bingo. Sealing the card before daubing is backlog, to be talked through. Tested against fakes and seen in a browser; not on a phone. 
