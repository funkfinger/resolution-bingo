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
| `docs/status.md` | What is built, released and checked on a device (a running log) | Something ships, is applied to the server, or is checked on a device |
| `docs/release.md` | How changes reach testers; one-time EAS/Apple setup; applying database migrations | The pipeline or release steps change |
| `docs/app-store/product-page.md` | Apple's rules for each product page field, how this app applies them, and a checklist for each version | Apple's page or App Store Connect shows different limits or rules |
| `docs/app-store/search.md` | How App Store search finds the app, why the name is what it is, and what can move it (Apple Ads too). Daily rankings are kept outside this repository | The name, keywords or ads change |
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

What is built, released and checked on a device is in `docs/status.md`: read it before
saying what state something is in, and add to it when that changes. Standing rules from it:

- "Pat Pretend (test)" (`aaaaaaaa-0000-4000-8000-000000000001`, `throwaway` in its app metadata) is a
  test friend kept at Jay's request. Delete it (one row in `auth.users`) only with Jay's yes.
- Supabase keeps no backups: `scripts/backup-db.sh` takes a copy before every migration (`docs/release.md`, "Backups").
- Server changes are rolled out with the `release-server-change` skill; pull requests are merged with `merge-pull-request`.
- Downloads, rankings, ads and accounts are checked with the `check-analytics` skill (`scripts/analytics.mjs`). Its history stays on Jay's Mac, never in this public repository.
- A fix for 1.0.x goes to main first, then to `release/1.0` (`docs/release.md`).
- Only a release to the App Store moves the version number; a `v<version>` tag marks one. A version not yet on the
  store can take more native changes.
