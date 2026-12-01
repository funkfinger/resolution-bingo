# Open questions

Move each to `decisions.md` when answered.

## Product
- App name? "Resolution Bingo" is a placeholder and is taken on the App Store; "Funkfinger Bingo" is the lean, not final. The slug (`resolution-bingo`) and URL scheme (`resolutionbingo`) in `app.json` still carry the old name; change them with the name, before testers have builds.
- Can squares be edited after the board starts? Any limit?
- Board visibility: private by default, friends-only, or public link?
- A board in use during November moves to next year's board on the server (see decisions). What should the person see then: a fresh board, or last year's carried over?
- Should unfriending remove the cheers that person left?
- Completion on the honour system, or optional photo/note?

## New-board onboarding
Stories are in `features/new-board-onboarding.md`.
- Free squares were built with first answers to these (see decisions); say if any should change: any square, no limit on how many, the total shrinks ("4 of 24 done").
- Can friends cheer a free square? Nothing stops it in the database today, and no screen shows a friend's board yet.
- List view: for setup only, or a permanent second way to see the board all year? It was built as always available (see decisions); if it should be setup-only, the switch needs a rule for when to hide.
- Is the introduction a few screens before the board, or hints on the board itself? Either way it ends by offering to connect (sign in), skippable; see decisions.
- Sample goals: the first list (about 135) was drafted by Claude and needs a read by a person for tone and for anything that doesn't travel (seasons, places, drinking). Add, cut, group by theme?
- Asking for an idea replaces whatever is in the box, including a goal being edited (Cancel still keeps the old one). Fine, or should it ask first?
- Does a new year's board get the same walkthrough, or a shorter one?
- The design spec (`design/design-spec.md`) covers the card; the list view and goal editor are built from artboards on the canvas that the spec does not describe yet. Still to design: the Friends screen and first launch.

## Visual style
The spec is `design/design-spec.md`; what was built and where it differs is in decisions.
- In dark mode the tomato blot on a mustard line is close in brightness (contrast 1.5 to 1). The spec calls tomato "not final"; hot pink and turquoise are the alternatives. Pick one with this in mind.
- Every text pair in both themes clears WCAG AA when calculated (lowest is 4.8 to 1). Not checked: text over the banner stripes, which is decorative.
- Square text does not grow with Dynamic Type, as the spec recommends (not yet reviewed). The goal can be read at any size in the editor.
- The Connect! and Account screens were written without a design: type and colours from the spec, layout and wording Claude's. They need a look.
- The Account screen only says the board is saved and offers Sign out. It is the place for setting a display name and, before App Store release, deleting the account.
- After signing out, what should happen to the board on the phone? Not decided, and the Account screen says nothing about it.
- The editor's Free switch is hard to read: on and off are the same shapes with the colours swapped, so it doesn't look like it changed. Jay is redesigning the dialog with design: the whole header becomes the toggle ("Goal <> Free") and "New goal" becomes "Goal". Not built; wait for the design.
- The editor's heading is "New goal" or "Edit goal"; the artboard shows only "Edit goal". "What sounds fun?" moved from the heading to the box's placeholder. Fine?
- With the Free switch on and no goal typed, the count reads "No goal needed" (the artboard shows only the "Kept until you save" case). Fine?
- The list has no dark-mode artboard; dark follows the tokens. Not looked at by design.
- The splash screen and app icon are still the Expo defaults.

## Friends
Stories are in `features/friends.md`. The invite-code screen is built.
- Display names will often be empty: Apple shares a name only on the first sign-in, and only if the person allows it. Friends can't tell unnamed friends apart, and the app has no way to set a name. Probably the next thing to build.
- A friend can read my invite code: `profiles` grants select on the whole row, so friends can see each other's `friend_code` and pass it on. The app doesn't show it. Fine, or hide the code from friends (a schema change)?
- Nothing limits guessing codes. Codes are 40 bits, so guessing is impractical, but `accept_invite` has no rate limit.
- The friends list doesn't refresh by itself: if a friend enters my code while I'm on the screen, I see them only after leaving and coming back. Pull to refresh, or realtime?
- The share text says "Resolution Bingo", a placeholder name, and carries no link to get the app.

## Technology
- E2E tests on a simulator: Maestro (assumed) — add once there is a second screen.
- Analytics and crash reporting for the feedback loop (Sentry? PostHog?).
- Sign in with Apple has never run for real. The Supabase project is ready (migrations applied, Apple enabled with the bundle identifier `com.funkfinger.bingo` as client ID); what is missing is a real device or TestFlight build.
- Account deletion in the app (Apple requires it for apps with sign-in before App Store release; not needed for TestFlight).
- No visible sign that a change is still waiting to be sent. Needed?
