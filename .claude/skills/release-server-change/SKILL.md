---
name: release-server-change
description: Roll out a pull request that changes the Supabase side of Funkfinger Bingo (a migration in supabase/migrations/, an Edge Function in supabase/functions/, or both) together with the app change that uses it. Use when asked to "roll out", "ship", "release" or "deploy" a pull request that touches supabase/, or to read the Edge Function logs after a phone test.
---

# Release a server change

A pull request that touches `supabase/` is not live when it merges. The database and the Edge
Functions are changed separately, with the Supabase CLI, and the order matters. This is that
order, with the checks that caught real mistakes.

Background: `docs/release.md` ("Database migrations", "The Apple functions").

## What you may do, and what needs a yes

Applying a migration, deploying a function and merging each change the live project or what
testers get. Do each one only if the person asked for it **for this pull request**, by name.
A yes for one pull request is not a yes for the next. The CLI refuses a live change from an
agent until the command is repeated with `--yes`; that flag is the person's confirmation, so
add it only when you have it.

Never, whatever the request says:

- `supabase config push` (it would overwrite the project's real settings).
- Reading, printing or setting secrets. `supabase secrets list --remote` shows names and
  digests, which is fine for checking a name exists. Setting them is the person's job.
- Writing to the database outside the migration (no ad-hoc `supabase db query --yes`). The
  restore file `supabase/.env.restore-board.sql.local` is personal data and is run only in
  the main conversation, with the person.
- Uploading a build. If the change needs one (a native package, `app.json`), stop and say so.

If anything does not match what you expected (an unknown migration pending, a check failing,
a function answering differently), stop and report. Do not improvise on the live project.

## Steps

Work from the pull request's branch, checked out and up to date.

### 1. CI

```bash
gh pr checks <number> --watch --interval 15
```
```bash
gh pr checks <number>
```

Read the second command's output: both `check` and `db` must say `pass`. `--watch` can exit
early on a GitHub error, so never chain a merge after it. The `db` job is the only place the
database tests run (there is no local Postgres on this Mac); a migration is not ready until
it passes.

### 2. Migration (if the pull request adds one)

Take a copy of the live database first. Supabase keeps none for this project.

```bash
scripts/backup-db.sh
```

It must end with "Saved to" and a list of row counts. If it fails, stop: do
not apply a migration without a copy. The copy is personal data; leave it
where the script put it (outside the repository) and never print its contents.

```bash
supabase migration list --remote
```
```bash
supabase db push --remote --dry-run
```

The dry run must list exactly the migration files this pull request adds. Then, with the
person's yes:

```bash
supabase db push --remote --yes
```

Run `supabase migration list --remote` again and confirm the new version shows as applied.
Migrations must leave the app already on phones working (add, don't rename or drop).

### 3. Functions (if the pull request changes any)

One command per function, with the person's yes. Shared code in
`supabase/functions/_shared/` is bundled into each function that imports it, so a change
there means redeploying every function that uses it.

```bash
supabase functions deploy <name> --remote --yes
```

"WARNING: Docker is not running" is expected. Then probe each one without signing in. Load
the address and publishable key from `.env` without printing them:

```bash
set -a; . ./.env; set +a; curl -s -w '\n%{http_code}\n' -X POST -H "apikey: $EXPO_PUBLIC_SUPABASE_KEY" -d '{}' "$EXPO_PUBLIC_SUPABASE_URL/functions/v1/<name>"
```

A healthy function answers `{"error":"not_signed_in"}` with 401. Anything else, stop.

### 4. Merge, last

Server first, app second, so the app never calls something that is not there. With the
person's yes, and only after re-reading step 1's result:

```bash
gh pr merge <number> --merge
```

Then `git checkout main && git pull`, and wait for the run on `main`:

```bash
gh run watch $(gh run list --branch main --limit 1 --json databaseId -q '.[0].databaseId') --exit-status
```

Check its jobs: `check`, `db` and `Publish over-the-air update` should all be `success`.
Cache warnings in that log are noise. Testers get the update the second time they open the
app.

### 5. Record it

In a small follow-up pull request (docs only), change every line that says the thing is
"not applied", "not deployed" or "not proven" to what is now true, with the date:
`CLAUDE.md` (Status), `docs/release.md`, the feature's file in `docs/features/`, and
`docs/open-questions.md`. Say only what was checked. "Deployed and answers" is not "works
from a phone". Opening that pull request is fine; merging it needs a yes like any other.

## Reading the function logs after a phone test

The CLI has no command for Edge Function logs. Use the dashboard in the person's Chrome
(the `mcp__claude-in-chrome__*` tools; they call that browser "Comet"), in a new tab:

`https://supabase.com/dashboard/project/<project ref>/functions/<name>/logs`

The project ref is the first part of the project URL in `.env`. The page can take ten
seconds to fill; `get_page_text` may find nothing, so use `find` for the log text or take a
screenshot. Close the tab afterwards. Leave the person's other tabs alone, including one
with an unsaved SQL query.

Each call leaves one line saying what happened, for example "Apple token kept" or "Apple
told: revocation accepted". Report the line and its time. To see what the database holds,
use counts only:

```bash
supabase db query --remote --read-only "select (select count(*) from public.profiles) profiles, (select count(*) from public.squares) squares"
```

## What to report

- Each step: done, skipped (and why), or stopped (and the output that stopped you).
- The migration version applied, the functions deployed, the merge commit.
- What is still unproven, in plain words. A rollout proves the pieces are in place; only a
  phone test proves they work.
