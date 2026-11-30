# Decision log

Append-only. Newest at the bottom. Format:

## YYYY-MM-DD — Title
**Decision:** what was decided.
**Why:** the reasoning, and alternatives rejected.

---

## 2026-11-30 — Iterative delivery with tests and CI from day one
**Decision:** Get a minimal build to users quickly and iterate on feedback.
Heavy automated test coverage and a CI/CD pipeline are requirements from the
first feature, not a later hardening step.
**Why:** Rapid iteration is only safe when regressions are caught automatically.

## 2026-11-30 — AI context lives in the repo
**Decision:** `CLAUDE.md` is the entry point; detail goes in `docs/`.
**Why:** Context is versioned with the code and available to every session.

## 2026-11-30 — iOS first
**Decision:** The first testers get an iOS build. Android follows later.
**Why:** One platform keeps the first feedback loop short.

## 2026-11-30 — Boards are 5x5
**Decision:** Every board is a fixed 5x5 grid (25 squares).
**Why:** The classic bingo shape; one size keeps layout and bingo detection simple.

## 2026-11-30 — Expo (React Native, TypeScript) for the client
**Decision:** Build the app with Expo and Expo Router in TypeScript. Builds and
TestFlight submission go through EAS; JS-only fixes ship as over-the-air updates.
**Why:** Fastest loop from tester feedback to a fix on phones. Lint, typecheck
and tests run on Linux CI, with no Mac needed. The owner's background is
JavaScript. Android stays possible from the same code if iOS finds a following.
Rejected: SwiftUI (best polish, but every fix needs a TestFlight build, CI needs
macOS, Android would be a rewrite) and Flutter (no first-party OTA updates).

## 2026-11-30 — Supabase for the backend
**Decision:** Use Supabase (Postgres, auth, realtime) when accounts and social
features are built. Not added to the code yet.
**Why:** Friends, boards and cheers are relational; row-level security puts
visibility rules in the database where they can be tested; the stack runs
locally in Docker for CI. Rejected: Firebase (feed queries are awkward in
Firestore) and a custom API (slower to first feedback).

## 2026-11-30 — First slice is a local, single-user board
**Decision:** The first build has no accounts: one board saved on the device
with AsyncStorage. Tap an empty square to add a goal, tap to mark done, hold
to edit; completed lines are highlighted.
**Why:** It is the smallest thing testers can react to, and the board rules
(`src/board/board.ts`) carry over unchanged once the server exists.

## 2026-11-30 — CI gates on lint, typecheck, tests and coverage
**Decision:** GitHub Actions runs `npm run check` steps on every PR and push to
main. Jest fails below 90% statements/lines/functions or 80% branches.
**Why:** "Heavy test coverage" needs a number the pipeline enforces.

## 2026-11-30 — Release pipeline: OTA on every main push, TestFlight on demand
**Decision:** After checks pass on `main`, CI publishes an EAS Update to the
`production` channel. New binaries are built on EAS and auto-submitted to
TestFlight by a manually triggered GitHub workflow. Runtime version uses the
`fingerprint` policy; build numbers are managed remotely by EAS.
**Why:** Most changes are JS-only and should reach testers in minutes without
anyone doing anything. Fingerprinting means an update can never land on a
build whose native code doesn't match. Builds stay manual because they cost
build minutes and go through Apple processing; automating "build when the
fingerprint changes" is a possible later step. See `docs/release.md`.

## 2026-11-30 — Mutual friends, joined by invite code
**Decision:** Friendship is always mutual. Each person has an invite code;
entering a friend's code makes the two friends immediately, with no pending
request step. Codes can be regenerated, and either person can end a friendship.
Friends can see each other's boards and cheers; nobody else can.
**Why:** Sharing your code is your consent and entering it is theirs, so a
request/accept inbox adds a step without adding safety. Rejected: one-way
followers and private groups.

## 2026-11-30 — Sign in with Apple only, for now
**Decision:** The only sign-in method at launch is Sign in with Apple.
**Why:** iOS-only audience; one method keeps the first version small.

## 2026-11-30 — Cheers: one emoji per friend per square, before or after completion
**Decision:** A friend can leave one cheer from a fixed set of five emoji on
any square that has a goal, done or not. No free-text comments yet.
**Why:** "Encouraging or celebrating" covers both before and after. A fixed set
means nothing unpleasant can be written on someone's board.

## 2026-11-30 — Database rules are tested against plain Postgres
**Decision:** Migrations live in `supabase/migrations/`. Their tests run on
plain Postgres 16 with a small shim for Supabase's roles and `auth.uid()`,
using Node's built-in test runner.
**Why:** It runs anywhere Postgres does, including CI and Claude cloud
sessions where Supabase's Docker images can't be pulled. Trade-off: the shim
could drift from real Supabase, so the first apply to a real project needs a
manual check.
