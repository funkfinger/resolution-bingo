# Releasing

Two ways a change reaches testers:

| Change | How it ships | Trigger |
|---|---|---|
| JavaScript/TypeScript only | Over-the-air update (EAS Update), minutes | Automatic on every push to `main`, after checks pass |
| Native: new native package, `app.json`, Expo SDK upgrade, app version | New build on EAS, submitted to TestFlight | Run the **Release to TestFlight** workflow by hand (Actions tab) |

The app's runtime version uses the `fingerprint` policy: a hash of everything
that affects native code. An update only reaches builds with the same
fingerprint, so a JS update that needs native code the installed build lacks is
never delivered to it — testers just stay on what they have until the next
TestFlight build. The app's version number (`expo.version`) is not in the
fingerprint: a new version needs a new build for the store, but builds of the old
and new version share updates while nothing native differs. The third number is
for such a build (1.0.1); the second (1.1) is kept for a build with new native code
(`docs/decisions.md`, 2026-12-05). If an update doesn't show up on a phone, that is the first
thing to check: run a release.

Testers get an over-the-air update the second time they open the app after it
is published (downloaded on first launch, applied on the next).

## Versions, tags and release branches

Decided 2026-12-05 (`docs/decisions.md`): the version's third number is for a
build with the same native side; the second goes up for new native code or a
database change older code cannot live with. Two lines are kept up, the
current one and the one before.

**The fingerprint is written down.** `native-fingerprint.txt` holds the runtime
fingerprint. CI runs `node scripts/native-line.mjs` on every pull request (the
rules are in `src/release/native-line.ts`) and fails when:

- the code's fingerprint is not what the file says (something native changed
  without anyone meaning it to);
- the file changes on the way into main and the version's second number does
  not go up in the same pull request, unless main's version has not been
  released on the App Store (no `v<version>` tag on GitHub; Jay, 2026-12-10):
  then more native code may join it under the same number, even after
  TestFlight builds of it;
- the file changes at all on the way into a `release/x.y` branch.

After a native change that is meant: `node scripts/native-line.mjs --write`,
commit the file, and raise the second number in `app.json`.

Things that move the fingerprint and are easy to miss: the `scripts` in
`package.json` (found on 2026-12-05, when adding one would have cut builds 13
and 15 off from updates; that is why the check is run with `node`, not as an
npm script), any native package, and most of `app.json`. The version number
itself does not.

**A tag for every store build**, on the commit it was built from (the check above relies on it):
`v<version>-build<number>`, for example `v1.0.1-build15`. After a build:

```bash
git tag -a v1.0.1-build15 <commit> -m "1.0.1, build 15" && git push origin v1.0.1-build15
```

**A tag for every App Store release** (the check above relies on it): `v<version>`, on the
same commit as the build that was released, once Jay has released it:

```bash
git tag -a v1.2.0 v1.2.0-build19^{} -m "1.2.0 on the App Store" && git push origin v1.2.0
```

**A branch for the line before.** When the first native change for the next
version is ready to merge, cut `release/<x.y>` from main just before it and
push it:

```bash
git branch release/1.0 <the last commit on main with the old fingerprint> && git push origin release/1.0
```

From then on CI publishes over the air from both: a push to main reaches
builds of the new version, a push to `release/1.0` reaches 1.0.x builds. Both
go to the `production` channel; the fingerprint sorts out who gets which. A
change wanted on both lines merges to main first, then goes to the release
branch as a second pull request with the same commit (`git cherry-pick`). Only
JavaScript can go there. When the version after next ships, the branch is
retired: no more pull requests into it. The ruleset that protects main covers
`release/**` too (since 2026-12-05; a repository setting, changed with Jay's yes).

`release/1.0` exists (cut 2026-12-05 from `2d30b61`, before the 1.1 native
change). Its first push published to the 1.0 runtime, the one builds 13 and 16
share. No fix has been carried onto it yet.

`release/1.3` exists (cut 2026-12-15 from `d0b2aae`, before the 1.4.0 launch screen
change, fingerprint `3397ef9e`). It carries fixes to 1.3.0 builds.

**Which code a phone is running** is at the foot of Account and Connect!
(`src/components/app-version.tsx`): the version, then the update's number (the
count of commits on its branch), the day it was published and its commit. CI
puts the number and commit into the code when it publishes
(`EXPO_PUBLIC_UPDATE_NUMBER`, `EXPO_PUBLIC_COMMIT`). A store build running the
code it came with says "As installed".

## One-time setup

**Where this stands (2026-11-30):** steps 1 to 7 are done. The EAS project is
`@funkfinger/resolution-bingo`, `app.json` has its project ID and update URL,
and the Supabase URL and publishable key are set as `production` variables
(step 3 of "Accounts" below). The first build (1.0.0, build 2) was made and
submitted to TestFlight; the app exists in App Store Connect and its Apple ID
is in `eas.json`. Step 8 is done too: `EXPO_TOKEN` is set, and the Release to TestFlight
workflow ran once from CI and started build 3. Still to do: step 10 (testers
beyond the account owner). The over-the-air job has not published yet; the
first merge to `main` after the token was set is its first real run.

What differed from the steps as written: `eas submit` offered to generate the
App Store Connect API key itself, so step 5 was not needed as a separate
command. The app's name was taken on the App Store, so the listing was created
with a generated name; it has since been renamed in App Store Connect.

These steps need an interactive login to Expo and Apple, so a person has to do
them once, from any computer with Node (a Mac is not required). Until they are
done, the update job skips itself with a notice and the release workflow fails
with a message pointing here.

Before starting, settle the app name and bundle identifier in `app.json`
(`expo.name`, `expo.ios.bundleIdentifier`; the identifier is settled as
`com.funkfinger.bingo`). The bundle identifier is registered with
Apple in step 4 and is awkward to change afterwards.

1. Log in to Expo (create a free account at expo.dev first):
   ```bash
   npx eas-cli@latest login
   ```
2. Create the EAS project. This writes `extra.eas.projectId` into `app.json`:
   ```bash
   npx eas-cli@latest init
   ```
3. Configure updates. This adds `updates.url` to `app.json`. Afterwards check
   that `runtimeVersion` still says `{ "policy": "fingerprint" }` and that the
   `production` profile in `eas.json` still has `"channel": "production"`:
   ```bash
   npx eas-cli@latest update:configure
   ```
4. Make the first build interactively. Sign in with your Apple Developer
   account when asked and let EAS create the distribution certificate and
   provisioning profile:
   ```bash
   npx eas-cli@latest build --platform ios --profile production
   ```
5. Give EAS an App Store Connect API key so CI can submit without a login.
   Choose the `production` profile, then **App Store Connect: Manage your API
   Key**, then **Set up your project to use an API Key for Expo Submit**:
   ```bash
   npx eas-cli@latest credentials --platform ios
   ```
6. Submit that first build. This creates the app in App Store Connect if it
   doesn't exist:
   ```bash
   npx eas-cli@latest submit --platform ios --profile production
   ```
7. In App Store Connect, open the app, then **App Information**, and copy the
   **Apple ID** (a number). Put it in `eas.json`:
   ```json
   "submit": { "production": { "ios": { "ascAppId": "1234567890" } } }
   ```
8. Create an access token at https://expo.dev/settings/access-tokens and add it
   to the GitHub repo as an Actions secret named `EXPO_TOKEN`
   (Settings, Secrets and variables, Actions).
9. Commit the `app.json` and `eas.json` changes and push to `main`.
10. In App Store Connect, under TestFlight, add testers.

## Accounts (Supabase and Sign in with Apple)

Sign-in only appears in builds that know a Supabase project. To turn it on:

1. Create a Supabase project and apply `supabase/migrations/` (see "Database
   migrations" below).
2. In Supabase, Authentication, Providers, enable **Apple** and add the bundle
   identifier from `app.json` as a client ID. Native sign-in needs nothing else.
3. Give EAS the project URL and publishable key as `production` environment
   variables, so both builds and over-the-air updates get them:
   ```bash
   npx eas-cli@latest env:set --environment production --name EXPO_PUBLIC_SUPABASE_URL --value <url> --visibility plaintext
   ```
   ```bash
   npx eas-cli@latest env:set --environment production --name EXPO_PUBLIC_SUPABASE_KEY --value <publishable key> --visibility plaintext
   ```
   Check them with `npx eas-cli@latest env:list --environment production`.
   For local runs, copy `.env.example` to `.env`.
4. Run **Release to TestFlight**. Adding Sign in with Apple changed the native
   app (a new capability), so builds made before it never receive these updates.

Sign in with Apple does not work in Expo Go against Supabase (the token is
issued to Expo Go, not this app) and is unreliable on the simulator; test it
from a TestFlight or development build on a phone.

## Database migrations

Schema changes are files in `supabase/migrations/`, applied to the Supabase
project with the Supabase CLI (checked against CLI 3.4.0; run any command with
`--help` if it has changed).

One-time setup on a machine:

```bash
brew install supabase/tap/supabase
```
```bash
supabase login
```
```bash
supabase link --project-ref <project ref>
```

`login` opens a browser. `link` asks for the database password (Supabase
dashboard, Database, Settings). The project ref is the first part of the
project URL in `.env`.

To apply new migrations:

```bash
supabase migration list --remote
```
```bash
supabase db push --remote --dry-run
```
```bash
supabase db push --remote
```

`list` shows which files the project has had; the dry run prints what would
be applied. Without `--remote` these commands target a local database, which
this project doesn't run.

Apply a migration before any build whose code needs it reaches people, and
only once the database tests for it pass in CI. Write migrations so the app
already in people's hands keeps working after they are applied (add columns
with defaults; don't rename or drop what old code reads).

Never run `supabase config push`. `supabase/config.jsonc` is the CLI's
untouched default, not a description of the real project, and pushing it would
overwrite the project's real settings (such as the Apple sign-in provider).

The first two migrations (`20261130000000`, `20261130000100`) were applied by
hand in the dashboard before the CLI was set up. They were then marked as applied
with `supabase migration repair --remote --status applied <version>`, so the
CLI doesn't run them again.

`20261201000000_board_titles` and `20261201010000_delete_account` (the function
behind "Delete my account") were applied with the CLI on 2026-12-01. The delete
function was first used on the real project that day, from a TestFlight build,
and removed the account and everything under it.

`20261202000000_apple_tokens` (where Apple's refresh token is kept) was
applied with the CLI on 2026-12-02.

Run from an agent, the CLI refuses to change the real project until the
command is repeated with `--yes`. That flag is the owner's confirmation: an
agent asks first, every time.

## Crash reports' source maps

CI's publish job sends each update's source maps to Sentry after `eas update`, so a crash
report can be read back to the code. It needs the GitHub repository secret
`SENTRY_AUTH_TOKEN` (Jay's to create and set; never in a file or a chat). Without it the
step says it was skipped and the publish still succeeds. The same token on the Mac that
makes a build (`~/.sentryclirc`) is what uploads a build's symbols.

## Backups

Supabase keeps no backups of this project (read with `supabase backups list
--remote` on 2026-12-05: none, and no point-in-time recovery; that is the free
plan). The schema can always be rebuilt from `supabase/migrations/`. The data
cannot: accounts, boards, squares, friends, cheers.

**Before every migration:**

```bash
scripts/backup-db.sh
```

It saves `roles.sql`, `schema.sql` and `data.sql` to
`~/Backups/funkfinger-bingo/<UTC time>/` and prints the row count of each
table that has any. Compare a few with the live database before going on. The
copy holds everyone's data and their sign-in tokens: it stays outside the
repository, readable only by you, and never goes anywhere public (not a GitHub
artifact: this repository is public).

It needs `pg_dump` (`brew install libpq`). The CLI's own `db dump` wants
Docker, which this Mac does not have, so the script runs the CLI's dump script
with the installed `pg_dump`.

First run 2026-12-05, after migration `20261205000000` had gone in: 4 users,
4 boards, 26 squares, matching the live counts.

Not done yet: nobody has restored from one of these copies. Until a copy has
been loaded into a scratch Postgres and looked at, it is a hope, not a
backup. Also not done: anything on a schedule. The copy is only as new as the
last time someone ran the script.

To put data back (never rehearsed; read it before trusting it): into an empty
project with the migrations applied, `psql "$DATABASE_URL" -f data.sql`, with
`set session_replication_role = replica;` first so rows go in without their
triggers firing. For one lost table or row, take the lines from `data.sql` by
hand.

### Resetting someone's progress

When the owner of an account asks for their card to start over (done marks, photos and
captions cleared, goals kept), with the account's id:

```bash
scripts/reset-progress.sh <user id>
```

That says what would go and changes nothing. With `--apply` it backs up, then clears done marks
and captions (`scripts/reset-progress.sql`), the account's photo files, and the record of which
goals, bingos and blackouts friends were told about, so they hear about them again. Goals, free
squares, the card's name, friends and cheers stay. It prints counts only. The phone takes the
cleared marks the next time the app comes to the front; a photo the phone still holds stays on
that phone until it is taken off there. First used 2026-12-14.

## Building on a Mac instead of on EAS

The free EAS plan has a monthly limit on cloud builds and a long queue for
submissions (about 80 minutes on 2026-12-01). The same build can run on a Mac
and be uploaded with Apple's Transporter app, which uses neither. First done
on 2026-12-01 (build 10).

```bash
PATH="/usr/bin:$PATH" LC_ALL=en_US.UTF-8 EAS_LOCAL_BUILD_ARTIFACTS_DIR="$PWD/dist" \
  npx eas-cli build --platform ios --profile production --local --non-interactive
```

It takes about seven minutes and leaves an `.ipa` in `dist/` (ignored by git).
Upload it with Transporter (Mac App Store), signed in with the Apple ID. The
build number still comes from EAS and goes up on every attempt, including
failed ones, so numbers can skip.

The Mac needs, once:

- Xcode, opened once so its first-launch setup is done.
- Node 22, CocoaPods and fastlane (`brew install node@22 cocoapods fastlane`).
- `npx eas-cli login`. Signing credentials are downloaded from EAS each time.
- Apple's current intermediate certificate in the login keychain. Without it
  the build stops with "Distribution certificate ... hasn't been imported
  successfully". Download `AppleWWDRCAG3.cer` from
  https://www.apple.com/certificateauthority/ and run
  `security add-certificates -k ~/Library/Keychains/login.keychain-db AppleWWDRCAG3.cer`.
- Apple's own `rsync` ahead of Homebrew's on the path (the `PATH=` above).
  With Homebrew's first, the last step fails with "exportArchive Copy failed".

### The notification service extension (from 1.2.0)

From build 19 the app has a second signed piece inside it, the notification
service extension (`targets/notification-service/`, bundle id
`com.funkfinger.bingo.notifications`). It needs its own App ID and provisioning
profile in the Apple account. EAS makes both, but only when asked by a person:
a `--non-interactive` build stops if they are missing. Jay set them up on
2026-12-06 with

```bash
npx eas-cli@latest credentials --platform ios
```

(production profile, "Build Credentials", "All"): the bundle id was registered,
the distribution certificate reused, and a profile made for the extension. The
first two tries failed at the Apple sign-in ("The first argument must be of
type string ... Received undefined"); it went through after removing the
expired saved session (`rm -rf ~/.app-store/auth`) and running with
`EXPO_NO_KEYCHAIN=1`. Build 19 was then built on `mac-ai.local` the same
night: the extension compiled and signed with its own profile.

### The widget extension and the App Group (from 1.3.0)

1.3.0 adds a third signed piece, the widget extension (`com.funkfinger.bingo.widgets`), and
an App Group (`group.com.funkfinger.bingo`) shared by the app and the widget. Jay set them up
on 2026-12-10 the same way, from an up-to-date main after `npm ci` (EAS reads `app.json`'s
plugins, so it fails with "config --json exited with non-zero code" when packages are
missing):

```bash
rm -rf ~/.app-store/auth
EXPO_NO_KEYCHAIN=1 npx eas-cli@latest credentials --platform ios
```

It asked for the Apple sign-in first, then "Build Credentials", "All". `credentials` did
create the App Group ("Synced capability identifiers: Created"), so no build was needed for
that. The app's old profile was no longer valid (it lacked App Groups) and a new one was
made; the widget got its own; the notification extension's was kept. All three active,
on the one distribution certificate.

`app.json` has no `ios.appleTeamId` (Jay, 2026-12-06: it does not belong in a
public repository). The targets plugin warns about that when the project is
generated; EAS sets each target's team and profile when it signs, and build 19
signed without it.

### The App Clip (from 1.5.0)

1.5.0 adds a fourth signed piece, the App Clip (`targets/clip/`, `com.funkfinger.bingo.clip`),
in the App Group with the app. It is an app of its own inside the app
(`FunkfingerBingo.app/AppClips/Clip.app`), not an extension, and needs its own App ID and
profile, made the same way as the widget's. The steps, and the App Store Connect side, are in
`docs/features/app-clip.md`, "Setup only Jay can do". When its Swift changes, run
`scripts/clip-check.sh` on a Mac.

When its Swift changes, run `scripts/notification-service-check.sh` on a Mac:
CI is on Linux and cannot. `fingerprint.config.js` counts `targets/` in the
fingerprint, so such a change also needs a new version and a new build.

The `local-build` skill (`.claude/skills/local-build/`) wraps all of this in one
script, `build.sh`: it checks the Mac, runs `npm ci` and `npm run check`, builds,
verifies the `.ipa`, and can build on another Mac over ssh
(`build.sh remote mac-ai.local`). Both this Mac and `mac-ai.local` built
successfully with it on 2026-12-01. Use the skill rather than the bare command.

## The Apple functions

Two Edge Functions tell Apple when an account is deleted
(`features/delete-account.md`): `supabase/functions/apple-token/` keeps
Apple's refresh token at sign-in, and `supabase/functions/delete-account/`
revokes it at deletion. They are deployed and given their secrets separately
from the app, and share the same secrets. The app works without them:
sign-in ignores a missing `apple-token`, and deletion falls back to the
database function.

One-time, by Jay, because it makes and handles a key:

1. In the Apple Developer account, Certificates, Identifiers & Profiles, Keys:
   add a key with "Sign in with Apple" ticked, configured for the
   `com.funkfinger.bingo` App ID. Download the `.p8` file (once only) and note
   its Key ID. The Team ID is on the Membership page.
2. Set the secrets on the project. The key file's contents never go in the
   repo, a chat, or `.env`:

   ```bash
   supabase secrets set --remote APPLE_TEAM_ID=<team id> APPLE_KEY_ID=<key id>
   supabase secrets set --remote APPLE_PRIVATE_KEY="$(cat /path/to/AuthKey_<key id>.p8)"
   ```

   `APPLE_CLIENT_ID` is optional and defaults to `com.funkfinger.bingo`.

Deploy, after asking, as it changes the live project:

```bash
supabase functions deploy apple-token --remote
```
```bash
supabase functions deploy delete-account --remote
```

`apple-token` needs the `20261202000000_apple_tokens` migration applied first
("Database migrations" above). Order for a change to these: migration,
functions, then merge the app change, so the app never calls something that
is not there.

The function checks the caller's sign-in itself. If calls from the app are
turned away before reaching it (a 401 that never shows in the function's
logs), deploy with `--no-verify-jwt`; the function's own check still applies.
Deployed on 2026-12-01 without that flag, after Jay set the three secrets in
the Supabase dashboard (Edge Functions, Secrets) from his phone. Run from an
agent, the deploy needs `--yes`, which is the owner's confirmation as with
migrations. First called from a phone that day: it answered 200 and the
account was deleted, but with no code from Apple's sheet, so Apple was not
told. It first told Apple on 2026-12-02 (Jay's phone; the app then left his
Sign in with Apple list).

Each call leaves one line in the function's logs (dashboard, Edge Functions,
the function, Logs). `delete-account`: "Apple told: revocation accepted",
"Apple not told: ..." with the reason, or "Apple revocation failed: ...".
`apple-token`: "Apple token kept" or "Apple token not kept: ...". The CLI
has no command for reading these; use the dashboard.

`apple-token` and the kept-token path in `delete-account` were deployed on
2026-12-02, after the `20261202000000_apple_tokens` migration, and worked from
Jay's phone that day ("Apple token kept", then "Apple told: revocation
accepted"). That rollout was done by an agent following the
`release-server-change` skill (`.claude/skills/release-server-change/`), which
is the way to roll out any pull request that touches `supabase/`.

### The notify function

`supabase/functions/notify/` sends push notifications through Expo's push
service (`features/notifications.md`). It needs the `20261203040000_notifications`
migration applied first, and no secret of ours: it uses the server's own key,
which the Edge runtime sets as `SUPABASE_SERVICE_ROLE_KEY`. Deployed on
2026-12-03, after its migration; it answers `not_signed_in` to someone not
signed in. The runtime does set that key on this project: build 13 called it
on 2026-12-03 and its events were claimed.
Its log lines: "Told: cheer to 1 of 1 phones", "Nothing to say: ...",
"Nobody to tell: ...", "Nobody told ...". It shares `_shared/apple.ts` with the
Apple functions; that file's change for it (the caller's id) does not alter
what they do, so they need no redeploy for it.

### The shared-photo function

`supabase/functions/shared-photo/` hands one photo of a shared card to the
web page (`features/share-board.md`, "Photos on a shared card"). It needs the
`20261206020000_share_photos` migration applied first and the server's own
key (set by the runtime, as for `notify`); no secret of ours. It is the only
function that answers someone not signed in, so its probe differs from the
others: `{}` gets `{"error":"not_found"}` with 404, not 401. Its only log
lines are failures ("No photo shown: ..."). Deployed on 2026-12-06, after
its migration; it answers 404 to `{}` and to a well-formed id that matches
no link, and its preflight allows any page to ask. It has not yet handed
anyone a photo.

### The report-email function

`supabase/functions/report-email/` emails Jay when a friend is reported
(`features/friends.md`). It needs the `20261204010000_report_email` migration
applied first, the server's own key (set by the runtime, as for `notify`),
and six secrets, which are Jay's to set:

```bash
supabase secrets set --remote SMTP_HOSTNAME=<host> SMTP_PORT=<port> SMTP_USERNAME=<user> REPORT_EMAIL_FROM=<from> REPORT_EMAIL_TO=<to>
```
```bash
supabase secrets set --remote SMTP_PASSWORD=<password>
```

- The port cannot be 25 or 587: the Edge runtime does not let those out. Use
  465 (TLS from the start) or, on Amazon SES, 2587.
- On Amazon SES: verify funkfinger.com for sending (it adds DKIM records to
  the DNS) and use `email-smtp.<region>.amazonaws.com`. A new SES account
  can send only to addresses it has verified, which is enough here: verify
  the address in `REPORT_EMAIL_TO`.
- The SMTP credentials come from the SES console, "SMTP settings", **"IAM
  SMTP credentials", "Create IAM credentials"**: a user that can only send,
  and a CSV headed `IAM user name,SMTP user name,SMTP password`. Not the
  button beside it, "Mail Manager SMTP", "Create SMTP credentials": that
  makes a Mail Manager ingress endpoint (a user name starting `inp-`, its
  own host, its own charges), and its credentials are refused by
  `email-smtp`. That mistake was made once, on 2026-12-04, and cleaned up.
- Without the secrets it answers `not_configured` and sends nothing; reports
  are kept all the same and go out once it is set up.

Its log lines: "Reports emailed: 1", or "Reports emailed: 0 of 1: <why>".
Applied, deployed and its secrets set on 2026-12-04, in us-east-1, port 465,
from `reports@funkfinger.com`; funkfinger.com and the recipient are verified
in SES, which is still in its sandbox. Proven that night: a report from
Jay's phone (build 13) was sent and marked as emailed. On the first try, with
the wrong credentials, the function answered 200 and left the report unsent
as designed, but its "Reports emailed: 0 of 1" line never showed in the
dashboard's logs; to see whether an email went, read `emailed_at`:

```bash
supabase db query --remote --read-only "select count(*) reports, count(emailed_at) emailed from private.reports"
```

### The rules on main

`main` has a GitHub ruleset, "Protect main" (2026-12-04): no force push, no
deletion, and the `check` and `db` jobs must pass. Nobody bypasses it, so
every change goes through a pull request.

## After setup

- Merge to `main`: checks run, then the JS is published to the `production`
  channel.
- Need a new binary: Actions, **Release to TestFlight**, **Run workflow**. It
  runs the checks, starts the EAS build and exits; EAS submits to TestFlight
  when the build finishes. Follow progress on expo.dev. Build numbers
  increment automatically. Bump `expo.version` in `app.json` by hand when
  starting a new user-facing version.

## Not verified yet

The workflows and config were written from the Expo docs and validated
locally (eas.json parses with the EAS CLI's own parser, the fingerprint
resolves, the YAML parses), but nothing has run against a real Expo or Apple
account. Expect to fix small things on the first real run and update this
file when you do. Run so far: `eas init`, `eas update:configure`, setting the environment
variables, `eas build` and `eas submit`, all of which worked as written (`eas env:create` is deprecated in
favour of `eas env:set`, which the steps above now use; `env:set` itself has
not been run). Sign in with Apple has since worked on that first TestFlight build.
