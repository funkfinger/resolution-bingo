# Open questions

Move each to `decisions.md` when answered.

## Product
- App name? ("Resolution Bingo" is a placeholder.)
- Does the 5x5 board have a free centre square, or 25 goals?
- Can squares be edited after the board starts? Any limit?
- Social model: mutual friends, one-way followers, or private groups?
- Board visibility: private by default, friends-only, or public link?
- What counts as a cheer in v1: emoji reactions only, or comments too?
- Completion on the honour system, or optional photo/note?

## Technology
- Auth: Sign in with Apple only, or also email magic link / Google?
- Confirm the bundle identifier (`com.funkfinger.resolutionbingo` is a placeholder) before the first EAS build.
- E2E tests on a simulator: Maestro (assumed) — add once there is a second screen.
- Analytics and crash reporting for the feedback loop (Sentry? PostHog?).
- How does a local-only board move to an account when sign-in arrives?
