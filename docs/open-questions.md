# Open questions

Move each to `decisions.md` when answered.

## Product
- App name? ("Resolution Bingo" is a placeholder.)
- Does the 5x5 board have a free centre square, or 25 goals?
- Can squares be edited after the board starts? Any limit?
- Board visibility: private by default, friends-only, or public link?
- A board in use during November moves to next year's board on the server (see decisions). What should the person see then: a fresh board, or last year's carried over?
- Should unfriending remove the cheers that person left?
- Completion on the honour system, or optional photo/note?

## Technology
- E2E tests on a simulator: Maestro (assumed) — add once there is a second screen.
- Analytics and crash reporting for the feedback loop (Sentry? PostHog?).
- Sign in with Apple has never run for real. The Supabase project is ready (migration applied, Apple enabled with the bundle identifier as client ID); what is missing is a real device or TestFlight build.
- Account deletion in the app (Apple requires it for apps with sign-in before App Store release; not needed for TestFlight).
- No visible sign that a change is still waiting to be sent. Needed?
