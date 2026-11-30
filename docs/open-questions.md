# Open questions

Move each to `decisions.md` when answered.

## Product
- App name? ("Resolution Bingo" is a placeholder.)
- Can squares be edited after the board starts? Any limit?
- Board visibility: private by default, friends-only, or public link?
- A board in use during November moves to next year's board on the server (see decisions). What should the person see then: a fresh board, or last year's carried over?
- Should unfriending remove the cheers that person left?
- Completion on the honour system, or optional photo/note?

## New-board onboarding
Stories are in `features/new-board-onboarding.md`.
- Free squares: how many may a board have (any number, or a cap so a board isn't mostly free)? Can any square be free, or only the centre?
- Is a square left empty the same as a free square, or does it simply not count until it has a goal? (The stories assume free is a deliberate choice.)
- Do free squares count in "N of 25 done", or does the total shrink to the number of goals?
- What do friends see on a free square, and can they cheer it?
- List view: for setup only, or a permanent second way to see the board all year? The design brief says to avoid checklist and to-do conventions, so a year-round list needs a look that isn't one.
- Is the introduction a few screens before the board, or hints on the board itself?
- Sample goals: the first list (about 135) was drafted by Claude and needs a read by a person for tone and for anything that doesn't travel (seasons, places, drinking). Add, cut, group by theme?
- Asking for an idea replaces whatever is in the box, including a goal being edited (Cancel still keeps the old one). Fine, or should it ask first?
- Does a new year's board get the same walkthrough, or a shorter one?
- The design brief is already out and predates all of this: it lists the free square as undecided and onboarding as out of scope. Send design an update?

## Technology
- E2E tests on a simulator: Maestro (assumed) — add once there is a second screen.
- Analytics and crash reporting for the feedback loop (Sentry? PostHog?).
- Sign in with Apple has never run for real. The Supabase project is ready (migration applied, Apple enabled with the bundle identifier as client ID); what is missing is a real device or TestFlight build.
- Account deletion in the app (Apple requires it for apps with sign-in before App Store release; not needed for TestFlight).
- No visible sign that a change is still waiting to be sent. Needed?
