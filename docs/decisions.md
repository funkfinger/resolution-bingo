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

## 2026-11-30 — Signing in is optional; the device copy of the board is the working copy
**Decision:** The board works without an account, exactly as before. Signing in
(Sign in with Apple, exchanged for a Supabase session) adds a server copy. The
app always reads and writes the device copy first and sends each changed square
to the server afterwards; squares that could not be sent are remembered and
retried the next time the board opens. With no Supabase URL and key configured
(`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`) the app shows no
sign-in at all.
**Why:** Nobody is forced through a login before seeing their board, the app
keeps working offline, and `main` stays releasable before a Supabase project
exists. Rejected: sign-in wall on launch (more friction, and Apple review
dislikes it when the core feature needs no account); server as the only copy
(a tap on a train would fail).

## 2026-11-30 — What happens to the board when you sign in
**Decision:** First sign-in on a device: goals already on the device are kept
and uploaded wherever the account has no goal in that square; where both have
one, the account's wins. Later launches with the same account: the server wins
except for changes not yet sent. Signing in with a different account replaces
the device board with that account's board and uploads nothing.
**Why:** A board made before signing in must not be lost, and one person's
goals must never be uploaded into someone else's account. Per-square
"server wins unless unsent" is the simplest rule that survives two devices;
there is no per-field merge or conflict screen.

## 2026-11-30 — Board year: November and December start next year's board
**Decision:** A board belongs to the current year, except from 1 November,
when it belongs to the next year (`boardYear` in `src/board/board.ts`).
**Why:** People set resolutions up late in the year for the year ahead. This
was the working assumption; the server needs a year for every board, so it is
now in code. It also means a board still in use in November moves to a fresh
year on the server — revisit before the first November with real users.

## 2026-11-30 — Session is stored in AsyncStorage
**Decision:** The Supabase session is persisted with AsyncStorage, not the keychain.
**Why:** It is what Supabase documents for Expo and needs no extra native
module. A session can exceed SecureStore's size limit. Revisit (encrypted
storage) before a public release.

## 2026-11-30 — Bundle identifier is com.funkfinger.resolutionbingo
**Decision:** `com.funkfinger.resolutionbingo` is the real bundle identifier, no
longer a placeholder.
**Why:** It is now registered as the Apple client ID in the Supabase project,
and Sign in with Apple tokens are issued to it. The app's display name can
still change; the identifier should not.

## 2026-11-30 — Squares are saved with update-then-insert, not upsert
**Decision:** `board-remote.ts` updates a square and inserts only if nothing
was updated.
**Why:** Confirmed on the real project: an upsert is refused with "permission
denied for table squares", because the table only grants updates to `title`
and `completed_at` and an upsert also writes the key columns. Keeping the
narrow grant is worth the extra round trip on a square's first save.

## 2026-11-30 — Free squares are the person's choice
**Decision:** A board does not need 25 goals. The person can make squares free
instead; a free square counts as done for bingos. Not built yet; how many and
where are still open (see `open-questions.md`).
**Why:** Inventing 25 goals is the hardest part of starting a board. Nobody
should be stuck on setup or pad a board with goals they don't care about.

## 2026-11-30 — Feature descriptions live in `docs/features/`
**Decision:** One short file per feature holds its user stories, what done
looks like and what is out, with a status line (idea, ready, building, shipped).
`product.md` stays the overview.
**Why:** Stories in the repo are read at the start of every working session
and travel with the branch that builds them; an issue tracker is neither.

## 2026-11-30 — Sample goals ship inside the app
**Decision:** The list of sample goals is a file in the app
(`src/board/sample-goals.ts`), not fetched from the server.
**Why:** It works offline and with no account, needs no schema or API, and
was the smallest way to get ideas in front of people. An over-the-air update
can change the list without a new build. Revisit if the list should grow or
change faster than releases do.

## 2026-11-30 — How free squares work
**Decision:** Any square can be free, with no limit on how many. Free is a
choice made in the square editor; an empty square is not free. A free square
has no goal, can't be marked done, and fills its place in a line. A line or
board made only of free squares is not a bingo or a blackout: at least one
goal in it must be done. Progress counts goals only, so the total shrinks
("4 of 24 done"). Making a square free drops the goal it had.
**Why:** No limit and no fixed position is the least the app has to explain
or enforce, and it lets someone start with five goals if that's what they
have. Requiring one done goal keeps celebrations for things people did.
Counting goals only keeps "done" honest. These are first answers, chosen to
get the feature in front of people; cheap to change.

## 2026-11-30 — Free squares are a column on `squares`
**Decision:** `squares.is_free` (default false), with a check that a free
square has no title and no completion. On the device a square carries
`free: true`, left out otherwise.
**Why:** Friends need to see which squares are free, so it has to be on the
server. Leaving the field out on ordinary squares means boards saved before
this still load unchanged.

## 2026-11-30 — The list view is a column of wide squares, not a checklist
**Decision:** The board can be shown as a grid or a list, switched with a
"Board / List" control in the header. A list row is a small number tile
(1 to 25) and the goal, in the grid's colours, with a small gap after every
fifth row. Done is shown by colour plus the word "Done!", never a checkbox or
strike-through. Rows behave exactly like grid squares.
**Why:** The design brief rules out to-do-app conventions, and state must not
rely on colour alone. The gaps keep the list reading as five board rows.

## 2026-11-30 — The chosen board view is remembered on the device
**Decision:** Grid or list is saved in device storage (`board.view.v1`), not
on the account. The screen waits for it before first render.
**Why:** It is a display preference, and waiting avoids a flash of the grid
for someone who uses the list.

## 2026-11-30 — The friends list is read from `profiles`
**Decision:** The app lists friends as "every profile I can see that isn't
mine", not by reading `friendships`.
**Why:** Row-level security shows a person only their own profile and their
friends', so this is one table and no join. If profile visibility ever
widens, this must change to read `friendships`.

## 2026-11-30 — Invite codes are shown in two groups of five and tidied before sending
**Decision:** A code is displayed as `AB12C D34EF`. Before calling
`accept_invite` the app strips everything but letters and digits and
upper-cases.
**Why:** Groups are easier to read aloud and type. The database only trims
the ends, so a code typed with a space or dash would otherwise be rejected.

## 2026-11-30 — Friends screen: one failure message, unnamed friends, where it lives
**Decision:** Offline and every other unexpected failure show the same "try
again in a moment" message. A friend with no display name is listed as "A
friend (no name yet)", after the named ones. The screen is a pushed stack
screen with its own "‹ My board" link, reached from a "Friends" link in
`AccountBar`.
**Why:** The app can't reliably tell offline from other failures and the
advice is the same. `AccountBar` already knows whether there is a backend and
a signed-in user, so the link only shows when the screen can work. The stack
header is hidden app-wide, so the screen needs its own way back.

## 2026-11-30 — The visual style is the "Vintage card"
**Decision:** The app looks like a vintage printed bingo card: one ink colour
on aged paper (bottle green in dark mode), a striped "BINGO" banner, a tight
ruled grid, a dauber blot on a done goal, mustard behind a completed line.
The spec is `docs/design/design-spec.md`; colours and font names are in
`src/theme.ts`. Built so far: the board screen's banner, card and square
states. Not yet: the list view, the editor, the Friends screen, celebrations.
**Why:** It is the direction chosen from the design round. It marks state by
shape and weight as well as colour, and looks nothing like a to-do list.

## 2026-11-30 — Fonts come from npm packages and load when the app starts
**Decision:** Alfa Slab One and Barlow Condensed come from the
`@expo-google-fonts` packages and are loaded with `useFonts` in
`src/app/_layout.tsx`; the splash screen stays up until they are in. Each
weight is its own font family (`fonts` in `src/theme.ts`), so code picks a
family and never sets `fontWeight` beside it.
**Why:** Loading at start needs no native configuration, so a font change can
go out over the air. If loading fails the app carries on in the system font.

## 2026-11-30 — `react-native-svg` for the free square's star
**Decision:** The nautical star is drawn with `react-native-svg`. Everything
else on the card (blot, plus, stripes, banner letters) is plain views and text.
**Why:** The star's half-filled points can't be drawn any other way. It is a
native package, so it changes the runtime fingerprint; no TestFlight build
existed yet, so nobody had to reinstall.

## 2026-11-30 — Where the built card differs from the spec
**Decision:** Four things, each seen on a simulator first:
- A done goal is printed twice: in ink on the square, and in the blot's text
  colour clipped to the blot. The blot is rounder than a three- or four-line
  goal, and text past its edge was invisible (paper on paper).
- A goal of 29 to 44 characters gets four lines, not three, and the square's
  padding is 4pt, not 5pt. "Make a loaf of sourdough bread" was cut to
  "sourdoug…" on three lines.
- A goal drops a size when its longest word would not fit across the square,
  so words are never broken mid-word.
- The line under the banner says "5 of 24 done", not "5 done", keeping the
  earlier decision that the total is shown and shrinks with free squares.
The banner letters' outline is the letter repeated around itself, because
React Native text has no stroke.
**Why:** Each keeps a goal readable, which the spec asks for; none changes
the look. Design should say if any of them is wrong.

## 2026-11-30 — A bottom menu; signing in lives behind "Connect!"
**Decision:** The app has a bottom menu. Signed out it shows Board and
Connect!; signed in it shows Board, Friends and Account; with no backend
there is no menu. Connect! is a screen that says what an account gets you and
how signing in goes, with Apple's button on it. The board screen no longer
mentions accounts at all. Sign-in will also be offered, skippably, in the
onboarding introduction when that is built.
**Why:** Someone working on their goals shouldn't be asked to sign in. The
board works fully on the phone, so an account is an extra to go and find, not
a step in the way. Friends is hidden when signed out because it does nothing
without an account; Connect! is where its benefit is explained. Apple's
button has to stay Apple's, and on its own screen it no longer sits against
the card.

## 2026-11-30 — The header follows the list view artboard
**Decision:** Both views share one header: a smaller "BINGO" banner (44pt
letters), then "5 of 24 done • 1 bingo" on the left with a square-cornered
Board / List switch on its right. No title and no year. This replaces the
spec's 76pt banner with a centred "My year • 2027 • …" line.
**Why:** Jay preferred the artboard's header. It gives the switch a home,
leaves more room for the card and the menu, and keeps the header the same
when switching views.

## 2026-11-30 — Bundle identifier changes to com.funkfinger.bingo
**Decision:** The bundle identifier is `com.funkfinger.bingo`, replacing
`com.funkfinger.resolutionbingo` (decided earlier the same day). The Apple
client ID in the Supabase project was changed to match the same day; without
that, Sign in with Apple tokens would be refused. The slug (`resolution-bingo`) and URL scheme
(`resolutionbingo`) are unchanged for now.
**Why:** The app's name is not settled ("Funkfinger Bingo" is the lean) and
the identifier is permanent once a build is uploaded, so it should not carry
a name that may go. No build had been uploaded, so the change cost nothing
beyond the Supabase setting.

## 2026-11-30 — The list view and goal editor follow their artboards
**Decision:** The list is ruled like the card: number tiles and goal tiles on
a backing in the rule colour. A done goal gets a dauber blot behind its
number and the word "Done"; a row in a completed line turns mustard with
heavier text; an empty row is a dashed "Add a goal". The gap after every
fifth row is gone. The goal editor is a bordered dialog with a striped
header, a "Free" switch, a character count, Cancel and Save, and "Give me an
idea" on a bar above the keyboard.
**Why:** Both now have designs on the canvas (D · List view, D · Goal editor).
The earlier list look and its five-row gaps were placeholders from before the
visual style existed.

## 2026-11-30 — A free square is chosen with a switch and applied on Save
**Decision:** The editor's "Free" switch replaces the "Or make this a free
square" link. Flipping it changes nothing until Save: the goal typed so far
stays in the box, greyed, with "Kept until you save", and flipping back gives
it back. Saving with the switch on makes the square free and drops the goal,
as before. Saving a free square with the switch off and no goal makes it an
empty square again. While the switch is on, the goal box and "Give me an
idea" are off.
**Why:** It follows the artboard, and it makes "free" undoable inside the
dialog: before, one tap made the square free and dropped its goal at once.

## 2026-11-30 — The editor's header is the Goal / Free choice
**Decision:** The goal editor has no title. Its header is two tiles, "GOAL"
(flag) and "FREE" (star); the chosen one is filled red. This replaces the
title with a small Free switch beside it. The choice still applies on Save.
Where the board allows no free squares, the header is a single "GOAL" tile.
**Why:** The switch's on and off states were the same shapes with the colours
swapped, so it did not look as if it had changed. Two named tiles say what
the square is, and what it would become. From the updated artboards (D · Goal
editor, D · Goal editor, free on).

## 2026-11-30 — The app is named "Funkfinger Bingo"
**Decision:** The app's name is "Funkfinger Bingo". It is in `app.json`
(`expo.name`, the home screen) and `src/app-name.ts` (anywhere the app says its
own name), with a test that keeps the two the same.
**Why:** Jay's choice: it is his own handle, so there are no collisions and no
trademark question, and it works as a house brand. "Resolution Bingo" is taken
on the App Store. The name can change with any app update; the bundle
identifier, `com.funkfinger.bingo`, does not depend on it.

## 2026-12-01 — A bingo is announced by a sign, and nothing stays under the board
**Decision:** When marking a goal done finishes a line, a striped "BINGO!"
sign pops over the board, rocks and fades in about 2.6 seconds while confetti
falls; finishing the last goal shows "BLACKOUT!" the same way. The message
that used to sit under the board is gone; the count in the header still says
how many bingos there are. With reduced motion the sign only fades and there
is no confetti. A screen reader is told "Bingo!" or "Blackout!".
A line finished by making a square free does not get the sign, and neither
does taking a goal back.
**Why:** From the updated design. A sign marks the moment; a permanent
message did not. Only something the person did is celebrated, which is the
rule free squares already follow.

## 2026-12-01 — The sign is animated with React Native's own Animated
**Decision:** The sign and confetti run off one `Animated` value on the native
driver, not Reanimated.
**Why:** It is one timeline with fixed keyframes, which `interpolate` does
directly, and it needs no test setup. The board screen's tests swap the sign
for a stand-in, because under jest the animation finishes at once.

## 2026-12-01 — Light, dark or system is a choice on the Account screen
**Decision:** The Account screen has an "Appearance" setting: System, Light or
Dark. It is saved on the device (`appearance.v1`), not on the account, and
applied at start before the first screen shows. It works by overriding the
app's colour scheme (`Appearance.setColorScheme`), so everything that follows
the scheme changes together: `usePalette`, the status bar, the keyboard and
Apple's sign-in button.
**Why:** Jay wanted to see both themes on his phone without changing the
phone's own setting. Overriding the scheme in one place means no screen can
be left behind in the wrong theme. It is how this phone should look, so it
stays on the phone, like the board / list choice.

## 2026-12-01 — Boards have a title, "My Goals" and the year until named
**Decision:** The shared header shows an editable board title under the
banner, as in the updated design spec. This replaces "No title and no year" in
"The header follows the list view artboard". Until the owner names the board
it is called "My Goals 2027" (the board's year); that default is worked out
when shown, not stored. A title is at most 30 characters. It is edited in
place: tap the line, type, Return or tap away. It is saved with the board on
the device and, signed in, in a new `boards.title` column that only the owner
can change. Sync treats it like a square: a title from before signing in is
kept unless the account has one; after that the server wins except for an
unsent rename.
**Why:** Jay asked for it after seeing the app on his phone. The spec left the
default, the limit and the storage open; Jay said to go with Claude's
suggestions. Not storing the default means a board nobody named picks up the
right year by itself and nothing has to be synced for it. Editing in place is
the smallest thing that works and needs no second dialog.

## 2026-12-01 — The list view sits on a darker background
**Decision:** In the list view only, the screen behind the list is
`backgroundDeep` (`#E4D5B5` in light). Rows, the banner, the switch and the
menu keep their colours. The count line is 15pt, up from 13pt, and the switch
drops below it if they don't fit side by side. In dark, `backgroundDeep` is
`#0B241E`, a deeper bottle green picked by Claude as a stand-in.
**Why:** From the updated design spec, so rows read as lighter paper on a
card. The spec has not chosen the dark value.

## 2026-12-01 — An introduction on first open, built from the board's own parts
**Decision:** The first time the app is opened it shows a splash and four
screens, as in the design spec's "Splash and onboarding". It is shown once per
device (`intro.v1`), drawn over the app, which is mounted underneath but takes
no touches and is hidden from screen readers. The fourth screen ("Better with
friends") appears only when there is a backend and nobody is signed in;
otherwise the third is the last and ends on "Start my card". To follow the
spec's rule (reuse, do not redraw), the board's square, the banner's letters,
the sign's face and the buttons were pulled out as `SquareTile` / `CardPiece`,
`BannerLetters`, `SignFace` and `ActionButton`, and the board, the goal editor
and the Account screen now use those same components.
**Why:** From the design. Keeping the app mounted means the board is already
loaded when the introduction ends and "Connect!" can navigate at once. One
set of components means the pictures cannot drift from the real board.
The splash is a screen in the app, not the launch image: changing the launch
image is an `app.json` change and needs a new build.

## 2026-12-01 — The count and the Board / List switch stay on one line
**Decision:** The count line shrinks (down to 70%) to share a line with the
switch, instead of the switch dropping below it. This replaces the wrapping
added with the 15pt count.
**Why:** On Jay's phone "11 OF 17 DONE • 4 BINGOS" pushed the switch onto its
own line, which he did not want.

## 2026-12-01 — "Reset app" clears this phone and nothing else
**Decision:** Account (signed in) and Connect! (signed out) each end with a
"Start over" section and a "Reset app" button. After a confirmation it deletes
everything the app keeps on the device, signs this phone out if signed in, and
starts the app again at the introduction. It never deletes anything on the
server: a signed-in person's board is still in their account and comes back
when they sign in. The app restarts by being drawn again under a new key
(`useResetEpoch`), not by reloading.
**Why:** Jay asked for a reset / delete data feature on both screens. Clearing
the device is safe to offer anyone and is what testing the first-open
experience needs. Deleting server data is not reversible and needs a server
function (the app cannot delete an account with its publishable key), so it is
left as its own decision. Only the keys the app owns are removed, by name, so
a new stored thing has to be added to `DEVICE_KEYS`; a test fails if one is
missed.

## 2026-12-01 — The board view sits on the darker background too
**Decision:** The board screen uses `backgroundDeep` behind the card in both
views, grid and list. This replaces "in the list view only" in "The list view
sits on a darker background". The design spec is corrected to match.
**Why:** Jay: the two views should have the same background. The list-only
wording was a miscommunication in the handoff from design.

## 2026-12-01 — Holding a square shows its details; editing moves onto that page
**Decision:** Holding a goal, on the board or in the list, opens the square's
details (`SquareDetails`) instead of the editor: a picture of the square,
which square it is, the goal in full, whether it is done and when, and three
actions, "Mark done" / "Not done yet", "Edit" and "Close". Tapping is
unchanged. Holding an empty square opens the editor, as a tap does. Holding a
free square opens details that say what a free square is, with "Edit" and
"Close" but no "Mark done". Marking done (or not done) from the details goes
back to the board; so do Save and Cancel in an editor opened from the
details. The done date is written the way the phone writes dates ("Done
today", "Done yesterday", "Done on December 3"). The hint under the board is
now "Tap a goal to daub it done. Hold for details."
**Why:** Jay asked for details on hold, with editing reached from there, as
the home for a photo and friends' likes and comments later
(`features/square-details.md`). An empty square has nothing to show, so
sending a hold to the editor saves a dead-end page. A free square gets
details so that every square with something on it answers a hold the same
way, and because friends may be able to cheer one later. Going back to the
board after marking done lets the daub and any BINGO! sign be seen; the sign
is drawn on the board, under the page. Going back to the board after an edit
is the smallest thing that works. The page has no design: it borrows the goal
editor's ruled card. This is JavaScript only, with no database change.

## 2026-12-01 — With Free chosen, the goal editor shows a star, not a greyed box
**Decision:** When Free is chosen in the goal editor, the "Goal" label, the
count ("No goal needed" / "Kept until you save") and the text box are not
drawn. A single nautical star stands in their place, in the same height. The
goal typed so far is still kept and comes back on choosing Goal; nothing
changes until Save. "Give me an idea" goes too: it sits on the keyboard, and
a free square has neither.
**Why:** Jay, seeing it in the simulator: a greyed box still looks like
somewhere to type, and the idea bar should only be there with the keyboard. This replaces the greyed-box part of the 2026-11-30 entry.

## 2026-12-01 — Printing: a printer button in the board's header, and the card drawn again in HTML
**Decision:** A printer button sits in the board's header, right of the Board /
List switch, in both views. It opens the phone's print dialog (which on iOS
also saves a PDF) with the board as one page. If any goal is done it first
asks "With my daubs" or "Clean card"; with nothing done it prints at once.
Printing uses `expo-print`, a native package, so it needs a new build. The
page is HTML built by a pure module, `src/board/board-print.ts`: the one place
the card is drawn outside the shared components, because a print dialog takes
HTML, not React Native views. The button is not shown on the web version,
where the same call prints the screen instead of the card.
**Why:** The header already holds the board's other control, costs no height
in either view, and keeps printing next to the thing being printed; Account
is only reachable signed in, and printing needs no account. One icon button
was also the smallest change to the board screen. Asking only when there is
something to choose keeps a new board's print to one tap. Rejected: rendering
the real components to an image and printing that (needs another native
package, and a phone-sized picture prints soft and cuts long goals off).

## 2026-12-01 — What the printed card looks like
**Decision:** One page, always in the light theme's colours. The card is 7
inches wide (the phone card scaled by about 1.45), which fits both Letter and
A4 with margins, so there is no page-size setting. Top to bottom: the striped
BINGO banner, the board's title, the ruled 5x5 grid. The card is printed in
its paper colour on the white sheet. Every goal is printed in full, at 24 to
13pt by length, never cut off. A free square has "FREE" and the star; an empty
square is blank. Daubed: a done goal gets the blot and a finished line is
mustard, as on the phone. Clean: neither. No count line, no hint, no app name.
The page asks Google Fonts for the card's two faces and falls back to faces
the phone has (Rockwell, Avenir Next Condensed) when it can't get them. A
print dialog closed without printing is not treated as an error.
**Why:** First answers, chosen to get a card onto paper. Paper has room the
phone doesn't, so nothing needs an ellipsis. One width for both paper sizes
avoids a setting and a guess about where the person lives. Each is listed in
`open-questions.md` for Jay.

## 2026-12-01 — iPad: tablet support on, every screen in a phone-wide column
**Decision:** `ios.supportsTablet` is `true`. On a window wider than 440pt (the
biggest phone) each screen keeps the layout it has at 440pt and sits in the
middle; the background and the menu's bar run edge to edge. One place decides
this: `wideMargin` / `useWideMargin` in `src/layout.ts`, which each screen adds
to its own side padding. The card is therefore never wider than 398pt, and
square text sizes are unchanged. `ios.requireFullScreen` is left unset and
`"orientation": "portrait"` is kept.
**Why:** Jay asked for iPad compatibility. Without tablet support an iPad runs
the phone app scaled up. A column is the smallest change that stops things
stretching, needs no new design, and keeps squares at the size their text was
tuned for. Adding to padding, not wrapping screens in a new view, keeps each
screen's background full width and the change to each file a few lines.
**What turning it on implies (Expo SDK 58 docs and `@expo/config-plugins`):**
- With tablet support on and `requireFullScreen` not set, Expo writes all four
  orientations for iPad (`UISupportedInterfaceOrientations~ipad`), whatever
  `orientation` says, because Apple rejects a multitasking iPad app without
  them (ITMS-90474). So `"orientation": "portrait"` holds on iPhone only; an
  iPad can turn the app on its side and put it in Split View or Slide Over.
- `ios.requireFullScreen: true` was the opt-out. Expo's docs say that from
  iOS 27 it "no longer opts your app out of being resized", so orientation
  locks cannot be relied on, and Apple has deprecated the key. Their advice is
  to lay out for the space available. We did not set it: it would buy a
  portrait lock only on older iPads and is going away.
- So the layout has to cope with any window. Width is handled by the column.
  Height is not: a short window (landscape on a small iPad) is an open question.
- `app.json` changed, so the runtime fingerprint changes: testers need a new
  TestFlight build, and over-the-air updates published after this do not reach
  the old build.

## 2026-12-01 — Squares need not be square: the card grows to fit the screen
**Decision:** Jay decided the board's squares do not have to be square. In the
grid view the card fills the space between the header and the hint above the
menu, so squares are taller than wide on most phones. Limits, which are
Claude's: a square is at most 1.5 times as tall as wide, and where there is
too little height for 0.75 the card narrows instead of squashing or running
off the screen. The goal's type size is now fitted to the square as drawn
(largest of 18 to 12pt with no broken word; down to 9pt only for one long
word) and replaces the table of sizes by character count. The blot is at most
1.25 times as tall as wide. The shape is the caller's choice: the board
screen measures its room, and `CardPiece` (the introduction's pictures) keeps
square squares. Detail in `docs/features/growing-board.md`.
**Why:** On Jay's phone the square card left empty space under it while goals
were broken mid-word ("Visit a lighthouse") or cut off ("Throw a par…"). 1.5
because the tallest iPhone gives about 1.4, so every phone fills, while an
iPad column or a tall browser window does not stretch squares into strips.
Widths are estimated from the font's letter widths because React Native
cannot measure text before drawing it; the estimate leans a few percent wide,
so the cost of being wrong is a size smaller, not a broken word.

## 2026-12-01 — On an iPad the board gets a wider column than the other screens
**Decision:** The board screen's column is half as wide as the window is high
(590pt on an 11-inch iPad in portrait), never narrower than the phone column
and never wider than the window: `boardColumn` / `useBoardMargin` in
`src/layout.ts`. Every phone is unchanged. The other screens, the goal editor
and the square's details stay phone-wide.
**Why:** Jay, seeing the iPad and the growing board together: with a
phone-wide column the card stopped two thirds of the way down, because a
square is at most 1.5 times as tall as wide, and the hint was left alone at
the bottom. Half the height is about the width at which the card reaches the
bottom. This replaces "every screen in a phone-wide column" for the board only.

## 2026-12-01 — Deleting an account is one database function
**Decision:** "Delete my account" on the Account screen calls
`public.delete_my_account()`, a `security definer` function that deletes the
caller's own row in `auth.users`. It takes no argument, so there is nobody
else it can delete. Every table already hangs off `auth.users` with
`on delete cascade` (profile, boards, squares, friendships, cheers given and
received), so that one delete removes everything; no table needed changing.
Only after the server says yes does the app clear the phone, with the same
reset "Reset app" uses. A failed call clears nothing.
**Why:** The app holds only the publishable key, which cannot delete an auth
user, and Apple requires in-app deletion for apps with sign-in. A database
function needs no secret key anywhere and no new service to deploy, and it is
tested with the rest of the access rules. Rejected: an Edge Function calling
`auth.admin.deleteUser` (needs the secret key and a deploy step this project
doesn't have yet); marking accounts deleted and cleaning up later (the data
would still be there, which is not what the button says). Known limits:
an access token already issued keeps working for up to an hour, though there
is nothing left for it to read; and Supabase refuses to delete a user who
owns Storage objects, which matters once photos exist.

## 2026-12-01 — Account deletion ships without revoking Apple's tokens
**Decision:** Deleting an account does not call Apple's token revocation
endpoint. The screen tells the person where to remove the app from Sign in
with Apple in the phone's Settings instead.
**Why:** Revocation (`POST https://appleid.apple.com/auth/revoke`) needs a
client secret signed with a Sign in with Apple private key, and a refresh or
access token that only exists if a server exchanged the sign-in's
authorization code using that same secret. The app has neither, and no key
may live in the app. Apple's guidance says apps "should" revoke; its technote
TN3194 says that without tokens you must still delete the account and direct
the person to revoke access by hand, which is what this does. What it would
take to do properly is in `open-questions.md`.

## 2026-12-01 — Account deletion confirmed on the real project
**Decision:** None changed; this records an answer. On the real Supabase
project `delete_my_account` is allowed to delete from `auth.users`, and the
person's Apple sign-in link goes with the account. Signing in with Apple
afterwards makes a new account, and Apple does not send the name again, so the
display name starts blank.
**Why:** It was an open question, since the migration had only been tested on
plain Postgres. Jay deleted his own account from a TestFlight build and the
tables were read back before and after.

## 2026-12-01 — No deletion route outside the app is needed for the App Store
**Decision:** Account deletion stays in the app only: no web page or email
address for requesting it.
**Why:** Apple's guidance for guideline 5.1.1(v), read on 2026-12-01
(https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion),
asks that people can start deletion inside the app, that it is easy to find,
and that it deletes the whole account rather than deactivating it. It asks for
a web link only when deletion has to be finished on a website, and says apps
should not make people email or call. Ours is found in Account, deletes
everything at once, and confirms first, which the guidance allows. The same
page says apps using Sign in with Apple "should" revoke the person's tokens;
that is still open (`open-questions.md`, "Account deletion"). A web deletion
link is a Google Play requirement, so it comes back if the app goes to Android.

## 2026-12-01 — Deleting an account tells Apple, by asking the person to confirm with Apple
**Decision:** Before an account is deleted the person confirms with Apple's
sign-in sheet. The app sends the sheet's one-time code to a Supabase Edge
Function, `delete-account`, which exchanges it for a refresh token, revokes
that token with Apple, and then deletes the account with the existing
`delete_my_account` database function, called as the person. Nothing about
Apple is stored. Closing Apple's sheet cancels the deletion. Every other
failure on the Apple side (no code, Apple refusing, the key not set up, the
function missing) still deletes the account, with the Settings directions as
the fallback. The Apple key lives only in the function's secrets.
**Why:** Apple's guidance says Sign in with Apple apps should revoke tokens on
deletion, and Jay chose to build it before submitting. Asking at deletion,
rather than keeping a refresh token from sign-in, means no table of tokens to
protect, it works for people who signed in before this existed, and Apple
explicitly allows a confirmation step. Calling `delete_my_account` as the
person keeps the rule that nobody can delete anyone but themself, and means
the function needs no service key. Falling back to the direct delete lets the
app change ship before the function is deployed, and means a problem at Apple
can never stop someone leaving. This replaces "the app sends the code at
sign-in to be stored" in the open question it answers.

## 2026-12-02 — Apple's token is kept at sign-in; deleting shows no Apple sheet
**Decision:** Sign-in sends Apple's one-time code to a new `apple-token` Edge
Function, which swaps it for a refresh token and keeps it in
`private.apple_tokens`. "Delete my account" no longer shows Apple's sheet:
the `delete-account` function reads the kept token, revokes it, and deletes
the account. The table is reachable only through two functions that act on
the caller's own row. This reverses the 2026-12-01 decision to ask at
deletion.
**Why:** Asking at deletion worked technically (Jay's phone, 2026-12-02) but
not for a person. Apple's sheet says "Sign in with Apple"; shown straight
after "Delete" it reads as "log in again", and Jay, who knew what was being
built, closed it repeatedly and thought deleting was broken. A step people
abandon at the moment they are trying to leave is worse than a table of
tokens to protect. The costs accepted: a token per account on the server
(useless without the Apple key, and never readable by anyone but its owner),
and accounts from before this are not covered until they sign in again, of
which there is one. The functions still use the caller's own sign-in rather
than a service key, so "nobody can act on anyone but themself" still holds
everywhere.

## 2026-12-02 — The code is open source, under Apache 2.0
**Decision:** The repository carries the Apache License 2.0 (`LICENSE`, with
the copyright line in `NOTICE`). The privacy policy page's footer links to
the repository and calls it open source.
**Why:** Jay asked for the app to be labelled open source with a common
permissive licence, and suggested Apache. The repository was already public,
but public without a licence is not open source: nobody may reuse the code.
Apache 2.0 over MIT because it says outright that it grants no right to the
name or icon, which matters for an app on the App Store, and it includes a
patent grant. It also lets a privacy policy say "read the code and check".
The cost accepted: anyone may ship their own version of the app under
another name.

## 2026-12-03 — The privacy policy has one copy, in the site's repository
**Decision:** `bingo/privacy/index.html` in `funkfinger/funkfinger-site` is
the privacy policy. The two copies in this repository
(`docs/app-store/privacy-policy.html` and `.md`) are removed.
`docs/website-handoff.md` says when the policy has to change and how.
**Why:** Jay asked for a single source and chose the site. Within a day of
publishing there were three copies (two here, one served) and they had
already drifted: the site's page was being edited directly. The page that
people read is the one that has to be right, so it is the source. The cost
accepted: the policy no longer sits next to the code it describes, and the
site's repository is private, so a change to what the app keeps will not
show the policy in the same pull request. The pointer in `CLAUDE.md` and the
steps in the website file are there to make up for that.

## 2026-12-03 — One active board at a time; older boards get archived
**Decision:** A person has one active board. Later they can archive it and
start another; an archived board is put away and friends no longer see it.
Several active boards at once are not being built.
**Why:** Jay pictured one or more active boards and some archived ones, but
had no good answer to what a second active board is for, so it waits. A
board people fill in together may come one day and would be a reason for
two at a time. Nothing is built for archiving yet; it is recorded so the
friends work does not assume a board lasts for ever.

## 2026-12-03 — Friends react with emoji; written comments stay out
**Decision:** Friends react to a square with one of a few standard emoji
(the cheers already in the database). Comments on boards and squares, asked
for the same day, are dropped for now. Free squares probably take no reaction.
**Why:** Jay agreed the simpler reactions are enough. Anything people write
to each other needs reporting, blocking and someone to act on reports before
Apple will accept it, and a change to the privacy policy. A fixed set of
emoji needs none of that.

## 2026-12-03 — A board will have a "friends can see it" / private switch
**Decision:** Each board gets a switch: friends can see it, or it is private.
Not built. Until it is, every friend can see a friend's board, which is what
the Friends screen has said since invite codes were built.
**Why:** Jay's answer to "do friends see every board". The default (visible
to friends) is Claude's reading of it and is in the open questions.

## 2026-12-03 — A friend's card opens inside the Friends screen, to look at
**Decision:** Tapping a friend in the list shows their card for the current
board year in place of the list, with "‹ Friends" to go back
(`src/components/friend-board.tsx`, loaded by `src/friends/friend-board.ts`).
It is the board's own grid and details page with a `friend` switch: no plus
on empty squares, and a tap or a hold on a goal shows it in full with only
"Close". Grid only, no list view. The only colour that differs from your own
card is the daub: blue (`friendDone`, `#1F4E79` in both themes) with cream
words on it (`friendDoneText`). Rules and goals keep the card's own colours.
Jay chose this on 2026-12-03 after seeing the spec's version (rules and
goals in blue too, a lighter blue in dark) and the dark card with dark blue
rules, which were faint. It replaces the spec's `friendInk`, which is gone;
the introduction's small friend card follows. The browser build also
stopped failing at start (`applyAppearance` now does nothing where the colour
scheme cannot be set), which was needed to look at any of this.
**Why:** The smallest slice of "see a friend's board". No new route, so the
bottom menu and the route types are untouched and it reaches phones over the
air. Reusing the grid keeps one drawing of the card. Tap opens details
because a friend can do nothing else with a square and small text needs a
way to be read. No schema change: the database already shows friends each
other's boards and squares, and `supabase/tests/access.dbtest.mjs` proves it.

## 2026-12-03 — Invite codes are private to their owner, and wrong codes are limited
**Decision:** The app's database role can no longer read `profiles.friend_code`,
only a profile's id, name and creation date. A person gets their own code from
`my_friend_code()`. `accept_invite` is replaced by `enter_invite_code`, which
answers with a result (`friends`, `unknown-code`, `own-code`, `too-many`)
instead of raising an error, and stops looking codes up for a person after ten
wrong ones in an hour. Each wrong code leaves a row saying who and when (never
the code typed) in `private.invite_attempts`; rows are removed once an hour
old and go with the account. Migration `20261203030000_invite_code_privacy.sql`.
**Why:** A security review of the open-source code (2026-12-03) found two gaps.
A friend's profile row is visible, and the whole row was readable, so every
friend could read your code: they could pass it on, and someone removed could
use it to come back. And nothing limited guessing: codes are 40 bits, which
is only safe while guesses are slow. The function answers instead of raising
because a wrong guess has to be recorded, and an error undoes the write. The
limit is per account, so it is only as strong as accounts are hard to make:
the Email sign-in provider, which the app never uses, should be off in the
Supabase project (it was on when reviewed).
**Rolling out:** apply the migration, then merge straight away. Between the
two, a phone still on the old JavaScript cannot load the Friends screen or
enter a code, because what it calls is gone.

## 2026-12-03 — Cheers: five emoji on a friend's goal, counted on the square
**Decision:** On a friend's card, a goal's details page offers the five
emoji the database allows (🎉 👏 ❤️ 🔥 💪). Tapping one sends it, tapping
another changes it, tapping mine again takes it back; under each is how many
friends chose it. One per friend per square, on goals done or not, never on
a free or empty square (the app does not offer it; the database would still
take it). A square with cheers shows the count in the heart pill at its
bottom-left corner, on a friend's card and on my own. On my own board the
details page lists who cheered and with what.
**Why:** Jay chose emoji over comments and asked for "multiple standard
options"; the five were already in the schema, so there is no migration and
it reaches phones over the air. The cheer shows at once and goes back if the
server refuses, so it feels like a tap, not a form. A friend's card shows
counts and not names because the database lets me see cheers from people who
are that friend's friends but not mine, and I may not know them.
My own cheers are read when the board opens, when the app comes back to the
front and when a square's details open (`src/friends/use-my-cheers.ts`); not
live, and not in the list view. Code: `src/friends/cheers-remote.ts`,
`src/components/cheers.tsx`.

## 2026-12-03 — The switch and print button sit under the card; friends come first on Friends
**Decision:** On the board screen the Board / List switch and the print
button move from the count's line to a row under the card and its hint. The
count gets its own line directly under the board's name, at 20pt (was 15pt
and shrunk to fit beside the buttons). A friend's card has the same heading.
On the Friends screen "Your friends" is first, above the invite code and the
box for a friend's code. The list view shows a goal's cheer count, as the
card does.
**Why:** Jay marked these up on screenshots from his phone: with a long
count ("17 OF 17 DONE • 11 BINGOS") the count had shrunk to a few points
beside the buttons, and on Friends the list of friends, the thing you come
for once you have one, was at the bottom under the code. This replaces "The
count and the Board / List switch stay on one line" (2026-12-01) and the
header placement of the print button.

## 2026-12-03 — A tap shows a square's details; holding daubs it
**Decision:** On my own board a tap never changes anything. Tapping a goal
or a free square opens its details, where "Mark done" / "Not done yet" and
"Edit" are; tapping an empty square opens the editor to add a goal. Holding
a goal daubs it, or takes the daub back, with the celebration as before.
Holding a free square opens its details and holding an empty one opens the
editor. The hint reads "Tap a goal for details. Hold to daub it done." and
the introduction says "Hold a square when you've done it."
**Why:** Jay found goals were being marked done by accident and proposed
that every action be a long press. Claude suggested keeping the tap for
details, because a tap that does nothing looks broken to someone new and is
awkward with a screen reader; Jay agreed. It also makes my board answer a
tap the way a friend's card does. The cost is one more step, or a hold, to
mark a goal done. This reverses "Holding a square shows its details"
(2026-12-01), where tap daubed and hold showed details.

## 2026-12-03 — A new card starts with the middle square free
**Decision:** The card a person starts with has its middle square (square
13) free, as a bingo card does: 24 squares for goals. It is an ordinary free
square, so "Edit" on it can give it a goal, and any other square can still
be made free. Only new cards get it: a first open, "Reset app", and an
account's first card. Cards people already have are not changed. On signing
in, a card nobody has touched gives the account nothing, so its free middle
square never lands on a card the account already has; once the person has
added anything, the usual rule applies (what is on the phone fills the
account's empty squares, the free middle one included).
**Why:** Jay asked for it. It is what a bingo card looks like, it shows what
a free square is before anyone has to find it in the editor, and it makes a
first line one goal shorter. This narrows "Free squares are the person's
choice" (2026-11-30): still their choice, but one is offered to begin with.

## 2026-12-03 — Remove a friend and report a friend, before the App Store
**Decision:** A friend's card has two quiet links under it, "Remove friend"
and "Report". Both ask first.
- Removing ends the friendship for both, takes away the cheers the two left
  each other, and gives the person a new invite code, so the old one can't be
  used to come back. That makes removing a friend the app's "block".
- Reporting asks what is wrong (their card, their name, something else),
  keeps the report with a copy of the reported person's name and goals as
  they were, and then offers to remove them. The reported person is not told.
  Nobody the app signs in can read a report.
**Why:** Apple sent 1.0 back on 2026-12-03 asking, among other things, for a
recording that shows "user-generated content, including the required content
reporting and blocking mechanisms". Friends see each other's goals, card name
and display name, and the app had neither. A report is kept on the server
and not sent by email because a reviewer's phone, and many people's, has no
mail account set up. The copy is kept because a card can be changed after it
is reported. A new invite code on removal costs anyone holding the old code
their way in; that is the point.
**Not decided:** how Jay hears of a report (today: a query on
`private.reports`), and how long reports are kept.

## 2026-12-03 — Words to agree to before connecting
**Decision:** Above the Sign in with Apple button the Connect! screen says:
"Friends see your name and your card, so keep it kind: nothing hurtful,
hateful or explicit. Signing in means you agree to the terms." "terms" opens
`https://www.funkfinger.com/bingo/terms/` (`src/links.ts`). There is no box
to tick: signing in is the agreement.
**Why:** Apple asks apps where people see what others wrote to have them
accept terms that rule out objectionable content, alongside reporting and
blocking. Jay agreed on 2026-12-03. It sits on Connect! because nothing is
shared until someone signs in, so nobody using the app alone is asked.
The page itself is in the site's repository (`docs/website-handoff.md`).

## 2026-12-03 — Jay hears of a report by email, sent through Amazon SES; later
**Decision:** When a friend is reported, a server function will email Jay:
who reported whom, why, the reported person's name and goals as they were,
and the one step to take. It will send through Amazon SES. Not built, and
not part of the resubmission.
**Why:** Jay wants as little to look after as possible. SES is in the AWS
account that already holds the site and its DNS, so there is no other
company's account to keep alive; Resend and a Telegram message were the
alternatives. It waits because Apple cannot see how a report reaches the
developer, only that the app can report and remove, and because it is
server-side only and needs no build. Until it exists, reports are found by a
query on `private.reports`; Apple expects them acted on within a day.
It needs funkfinger.com verified for sending in SES and an access key that
can only send email, set as a Supabase secret (both Jay's to do).

## 2026-12-03 — Notifications: three events, asked from Friends, checked by the server
A phone is told about three things: a friend cheered one of my goals, a
friend got a bingo (or a blackout), and someone became my friend. One
notification per cheer, never bundled, and changing a cheer's emoji sends
nothing. Permission is asked from a card on the Friends screen once I have a
friend, never on first open. Tapping a cheer opens that goal's details.
There are no reminders to do a goal, ever.

The phone that did the thing asks the `notify` Edge Function to say so. The
function checks who is calling and asks the database (`claim_notice`), which
decides whether it is true and whether it has been said before, and hands
back the push tokens to send to. Each event is said once, for good.
**Why:** Jay chose the events and the asking (question card, 2026-12-03).
The phone asks, and not a database trigger, because a trigger would have to
call out over HTTP with a secret kept in the database; this way adds no
moving part and the server still decides what is true. The cost is that an
old or offline app sends nothing, which is acceptable for something that
only celebrates. Push tokens sit in the private schema and only the
server's own role can read them, because a token is all it takes to send to
a phone; `notify` is the one function that uses that role. Detail:
`docs/features/notifications.md`.

## 2026-12-03 — Notifications in the app: asked once, a bingo announced when it reaches the server
The card on Friends is answered once: "Yes, tell me" or "Not now", and
after either the switch on Account is the only way to change it. A token is
taken back from the server on "off", sign out and "Reset app", and handed
over again when the app opens signed in with notifications on. A bingo is
announced when the goal that finished it has been saved to the server and
nothing else is waiting to be sent. While the app is open a notification is
a quiet banner, with no sound and no badge.
**Why:** asking twice would be nagging, which this app never does. The
token follows the sign-in so a phone handed to someone else, or signed out,
stops hearing about the old account. The bingo waits for the server because
the server works the lines out from what it holds; asking earlier would
find no line. A banner while open, and not silence, because a cheer is good
news whenever it comes; sound and a badge would be more than it needs.

## 2026-12-04 — The notifications question comes with adding a friend
When a code goes through and makes a new friend, a dialog comes up over
Friends with "You and Pat are friends now!" and the "Hear the cheers?"
question: "Yes, tell me" or "Not now". It is the same question as the card,
still answered once; someone who has a friend and has not been asked (their
code was entered by the other person) still finds the card under their
friends.
**Why:** Jay asked for the two to go together, as something you do at the
same time as adding a friend and not an option found afterwards (2026-12-04).
Adding a friend is the moment the question makes sense. A first try put the
card under the news in the list; Jay chose a dialog instead. Apple's own
question still comes only after "Yes, tell me", and "Not now" is taken at
once, so it stays an invitation and not a gate.

## 2026-12-04 — After "Not now", a quiet "Hear the cheers" beside "Your friends"
Someone who said "Not now" sees a small "Hear the cheers" button on the
right of the "Your friends" heading. Tapping it turns notifications on
(Apple's question comes then); it goes once they are on. The news of a new
friend is said in the dialog only, not again in the list behind it. Every
place that shows the setting (dialog, card, button, the switch on Account)
now hears an answer given in any other.
**Why:** Jay wanted a logical place on Friends to turn them on after a "Not
now" (2026-12-04); the switch on Account alone was too far from where the
cheers are. It replaces "the switch on Account is the only way" from
2026-12-03. It is still not asking twice: the button waits to be tapped and
says nothing on its own.

## 2026-12-04 — "Reset app" is taken out
The "Start over" section and its "Reset app" button are gone from Account
and Connect!. `resetApp` stays, because deleting an account clears the phone
with it. This replaces the 2026-12-01 decision that put the button there.
**Why:** Jay, after using build 13 on his iPad (2026-12-04): the button is
not needed, and a reset that clears the phone but leaves the card on the
server is not what "start over" should mean. Starting a card over belongs
with archiving or deleting a board, when a person can have more than one
(decided 2026-12-03, not built). Until then nothing in the app clears a
card short of deleting the account, and someone not signed in has to delete
the app to start again.

## 2026-12-04 — Friends are a ruled table; "Hear the cheers" is a button
"Your friends" is a table ruled like the card (4pt around, 3pt between rows)
with a filled heading row, "Friend" and "Card". "Hear the cheers" beside the
heading is the app's outlined button, 36pt tall, not coloured text.
**Why:** Jay's notes on build 13 from his iPad (2026-12-04): the list should
be a table with a header and rows, and the coloured words did not read as
something to press. The rest of Friends still has the old type.

## 2026-12-04 — A friend's finished goal is news, and you choose what to hear per friend
A goal daubed done tells the owner's friends ("Pat finished a goal!" and the
goal), once per square and only if it was done in the last hour. A goal that
makes a bingo or fills the card is announced as that, not twice. Each person
chooses, for each friend, whether to hear their goals, their bingos and
their blackouts: three switches under the friend's name in the friends
table, all on to start with, kept on the server
(`private.notice_choices`, migration `20261204000000`).
**Why:** Jay asked for notifications on a finished square as well as bingos
and blackouts, with switches on Friends (2026-12-04). Asked whether the
switches were for all friends or each one, he chose each one, and chose
goals on to start with; he then asked for them in the table under the name.
The choices are on the server because the server picks who is told. The
one-hour rule is Claude's: without it, signing in with a card already
filled in would send a notification per goal.

## 2026-12-04 — The list shows where each square sits on the card
Each row of the list has a tiny 5 by 5 grid between its number and its goal,
with that square's cell filled in.
**Why:** Jay's note on build 13 (2026-12-04): in the list the card's shape is
lost, and a picture of the square's place helps. He drew it beside the
number.

## 2026-12-04 — The report email goes over SMTP; which mail service is a setting
The `report-email` function sends over SMTP with a mail library (nodemailer),
as in Supabase's own example
(`examples/edge-functions/supabase/functions/send-email-smtp`). The host,
port, user name, password and the two addresses are Supabase secrets. Amazon
SES is still the plan (2026-12-03): it has an SMTP door (port 465 or 2587).
**Why:** Jay pointed at the example on 2026-12-04. The first draft called
SES's own web address and signed each call by hand; that was ninety lines of
signing nobody could prove right before the first real email. Over SMTP there
is none of that to own, and moving to another mail service is a change of
secrets, not code. The cost: the mail library runs only in the Edge runtime,
so the one line that hands it an email is not covered by the tests; everything
around it is.
The app asks for the email straight after a report is kept, but chooses
nothing in it: the function asks the database for every report not yet
emailed (`emailed_at`), sends each, and marks it. A report whose email failed
goes with the next one. Nothing about a report goes back to the app or into
the logs.

## 2026-12-04 — Account's sections are boxes on the darker page
Account's page is `backgroundDeep`, the colour behind the card, and each
section (saved and Sign out, Appearance, Notifications, Delete my account) is
a box in `background` (`src/components/section-box.tsx`).
**Why:** Jay asked for it on 2026-12-04, with those two colours.

## 2026-12-05 — The next version is 1.1
`expo.version` in `app.json` is 1.1.0. Version 1.0 (build 13) was released on
the App Store on 2026-12-05, and Apple takes no more builds under a released
version.
**Why:** Jay chose 1.1 over 1.0.1 on 2026-12-05: what has been added since
build 13 includes new things (a friend's finished goal as a notification, the
friends table), not only fixes.
No cost to people on 1.0: the version number is not part of the runtime
fingerprint. Computed on 2026-12-05 with `npx expo-updates
fingerprint:generate --platform ios`, 1.0.0 and 1.1.0 give the same hash,
which is also the runtime the updates on the production branch carry. So
merges to main keep reaching 1.0 (build 13) and will reach a 1.1 build as
well, until a native change (a native package, another part of `app.json`)
moves the fingerprint.

## 2026-12-05 — What the version numbers mean; the next version is 1.0.1, not 1.1
Replaces the entry above on the number only.
- The third number goes up (1.0.1) for a store build whose native side is the
  same as the build before it. Everything in it also reaches the earlier build
  over the air.
- The second number goes up (1.1) for a build with new native code (a native
  package, a change to `app.json` that moves the runtime fingerprint). People
  need that build from the store to get what follows.
So the release after 1.0 is 1.0.1: nothing native has changed since build 13.
**Why:** Jay, 2026-12-05: the number should say whether a build is only what
phones already have over the air, or something they have to download. It also
gives a later feature its signal: an app that checks the store for a newer
build only needs to speak up when the second number is ahead.
Build 14 had been made as 1.1.0 an hour earlier and was not uploaded; it is
not used. A phone on the 1.0 download keeps reporting 1.0 whatever it has
received over the air; only the new download says 1.0.1.

## 2026-12-05 — The board is read from the server again each time the app comes back
`useBoard` reads the account's board when the board opens and every time the
app comes back to the front, and settles the device's copy with it by the same
rule as before (`planSync`: the server wins, except for changes here that have
not been sent). Changes that could not be sent are tried again at the same
moment.
**Why:** Jay saw his iPad and iPhone disagree (2026-12-05). The board was read
once, when the app started, and iOS keeps an app alive for days, so a goal
daubed on one device did not show on the other until the app was closed.
The read waits in the same line as the sends, one at a time. So it is never
older than a change this device has already sent, and a change made while the
answer is on its way is still marked unsent and is kept. Without that, a slow
answer could put an old goal back over a new one.
Not done: two devices open side by side do not update each other; that needs
a live connection to the server. And two devices changing the same square
while one is offline: the last one to reach the server wins.

## 2026-12-05 — Two versions are kept up; the second number also counts database breaks
Adds to "What the version numbers mean" above.
- The second number (x.**y**.z) goes up when a build older than it cannot be
  brought fully up to date over the air: new native code, or a database change
  its code cannot live with. The third number goes back to 0.
- Two lines are kept up: the current one (y) and the one before (y-1). When
  1.2 ships, 1.0 is retired.
- The database stays compatible with y-1. A change that would break y-1 waits,
  or is made in two steps (add now, remove when that line retires). What only a
  retired line still calls may be removed.
- A phone one step behind gets a gentle note that a new version is in the App
  Store. A phone two or more behind is told its version is no longer kept up
  and that it needs the new one, on a screen at every open: basically
  required, with a quiet way through to the card, which still works
  (`docs/features/new-build-note.md`).
- Over-the-air updates for the line before come from a branch cut from main
  just before the native change (`release/1.0`), published by the same
  workflow; each store build is tagged on the commit it was built from. Not
  set up yet.
**Why:** Jay, 2026-12-05. More than two lines is more to carry than it is
worth, and a phone left behind should be told, not left to fail quietly. He
knows this is more than the app needs today: he is using the app to learn how
apps are shipped, and wants it built the way that lasts.
The cost: a change wanted on both lines is two pull requests, and database
changes sometimes take two steps instead of one.

## 2026-12-05 — The fingerprint is recorded in the repository, and the app says which code it runs
- `native-fingerprint.txt` holds the runtime fingerprint, and CI refuses a
  pull request where the code's fingerprint differs from it, where it changes
  without the version's second number going up, or where it changes on the way
  into a `release/x.y` branch (`scripts/native-line.mjs`,
  `src/release/native-line.ts`).
- CI publishes over the air from `release/**` as well as main.
- Store builds are tagged `v<version>-build<number>`.
- The foot of Account and Connect! shows the version and the update: its
  number, day and commit.
**Why:** Jay asked for tags and release-branch publishing, and for a version
on the JavaScript releases shown somewhere deeper than the board
(2026-12-05). The recorded fingerprint is there because the native side can
change without anyone meaning it to: while this was being built, adding a line
to `package.json`'s `scripts` changed it, which would have stopped updates to
every build on phones with nothing to say so. A file that has to be changed on
purpose turns that into a failed check.
The update's number is the count of commits on its branch: it only goes up,
and needs nothing kept anywhere. Two branches can reach the same count, so
the commit is shown beside it.

## 2026-12-05 — A board can be shared as a web page, through one door in the database
**Decision:** A board's owner can make a link, `bingo.funkfinger.com/<share id>`,
that shows the board to anyone, signed in or not (`docs/features/share-board.md`).
- The database gets one function someone not signed in may call,
  `shared_board(share_id)`. It returns the title, the year and each square's
  place, words, done or not, and free or not. No name, no dates, no cheers, no
  ids. Nothing else is opened; a test lists what `anon` can call and expects
  that one name.
- The share id is a random uuid written as 22 URL-safe characters, kept in
  `private.board_shares`, one per board. A new link replaces the old; stopping
  removes it; both take effect at once. Only the owner can make, read or
  remove it.
- The link shows the board as it is when opened, not a copy from when it was
  shared.
- The page is plain HTML and JavaScript, no framework and no build step, in
  its own folder of `funkfinger/funkfinger-site`, served by its own Amplify
  app. The folder uses nothing outside itself, so it can move to a repository
  of its own.
- The link is separate from the "friends can see it" switch: either can be on
  without the other.
**Why:** Jay asked for it on 2026-12-05: a page for people without the app,
one call to fill it, nothing to press. He first said "react native page",
then that "native" was a slip, then that React was too much for one page that
only shows a card. A function rather than a policy for `anon` on the tables,
so what the public can read is one short list of fields in one place, and the
rule for everything else ("yours and your friends', nothing else") stays as
it was. Its own Amplify app so a deploy of the page cannot touch the App
Store's `/bingo/` addresses, and so the address does not depend on which
repository holds the page.
The cost: the card is now drawn in three places (the app, the printed page,
the web page), and a change to its look has to be made in each.

## 2026-12-05 — A copy of the database is taken before every migration
`scripts/backup-db.sh` dumps roles, schema and data to a folder outside the
repository, and the `release-server-change` steps begin with it.
**Why:** Jay asked how the database could be restored (2026-12-05), and the
answer was that it could not: the free plan keeps no backups, and nothing
else did. The schema lives in the migrations; the data lived nowhere else.
Outside the repository because the repository is public and the copy holds
everyone's data and sign-in tokens.
Still open: rehearsing a restore, and copies on a schedule (Supabase's paid
plan, or a dump to a private bucket). `docs/open-questions.md`.

## 2026-12-05 — A restore will be rehearsed; it waits its turn
Rehearsing a restore from a backup copy is work that will be done, not a
question. It is listed under "Backups" in `docs/open-questions.md` until it is.
**Why:** Jay, 2026-12-05: there are no users or real data yet, so nothing is
at risk today and it does not jump the queue, but a copy nobody has restored
from is not a backup, and "we need to make that a thing".

## 2026-12-05 — What goes into version 1.1, and how it is built
**Decision:** 1.1 is the next native build (`docs/features/version-1.1.md`). In it:
the camera and photo library for a photo on a done goal, haptics, Apple's
rating prompt, sharing the card as a picture, sound, links that open the app,
and crash reporting. The native side goes in as one pull request and one
build; the features that use it follow over the air.
**Why:** Jay named camera, image upload and haptics as what comes next, and
chose every extra offered (2026-12-05). A native change costs a build, a trip
through App Review and a cut-off for phones on the build before, so what is
wanted soon goes in together. Features after, because only the packages need
the build, and small pull requests are easier to check than one large one.
Crash reporting sends details of a person's phone to another company, so the
privacy policy changes before it is switched on.

## 2026-12-05 — A photo is seen by friends, printed, and shared only if the owner says so
**Decision:** A photo on a done goal is kept in the account. Friends see it
on the card. It is on the printed card. On a share link it shows only when
the owner turns photos on for that link; off to start.
**Why:** Jay, 2026-12-05: "Friends see it, and it is available on the print
and web share", then "owner turns them on" for the share link. A share link
is public to anyone who has it, and the page shows no name, dates or cheers
by design; photos often have faces and places in them, other people's too.
Assumed by Claude and not objected to, so open to change: one photo per goal,
replaceable and removable; from the camera or the library; removed if the
goal is marked not done; where it was taken is stripped before it is sent.

## 2026-12-05 — Photos go in Supabase Storage; the database stays where it is
**Decision:** Photos are kept in Supabase Storage, behind one module in the
app so nothing else knows where the files live. The database is not moved to
AWS.
**Why:** Jay asked whether to bring everything onto AWS, since AWS would grow
with photos (2026-12-05). Supabase's storage uses the same sign-in and the
same kind of access rule as the tables, so "you and your friends can see this
photo" is one more rule with one more test. On AWS every photo view would
need new code in between to check friendship. Moving the database would mean
rebuilding sign-in, the access rules and the five functions, not only the
data. AWS today holds the website, the share page and the report email, none
of it people's data. If photos outgrow Supabase, the one module is what
changes.


## 2026-12-05 — The photo comes first in 1.1
**Decision:** The 1.1 features are built in this order: the photo, links that
open the app, the card as a picture, haptics with the dauber drop, sound, the
rating prompt, crash reporting.
**Why:** Jay's order, given once build 17 was made (2026-12-05). It replaces
"smallest first", which had the photo last. The photo is what 1.1 waits on
to be submitted, so starting it first shortens the wait.

## 2026-12-05 — A build goes to review looking the way people will get it
**Decision:** A build is not sent to App Review with a feature switched off
that we mean to turn on afterwards. Build 17 carries native code nothing uses
yet; it stays in TestFlight while the features arrive over the air, and 1.1
is submitted once the photo works. After a version is approved, fixes and
small improvements go over the air; a whole new feature waits for the next
version's review.
**Why:** Apple reviews what a build does when they look at it, and its
guidelines forbid hidden or dormant features. Being able to change the app
over the air makes the shortcut possible, so it is written down (Jay asked
whether an all-native build was "a flag to Apple", 2026-12-05). Unused
permission sentences and packages in a TestFlight build are not the problem;
switching features on for store users after approval would be.

## 2026-12-05 — Sentry is set up by hand, for crashes and errors only
**Decision:** Sentry's package, its `app.json` plugin and its bundler
settings go in by hand in the 1.1 native pull request. Sentry's wizard is not
run. When Sentry is started (a later pull request, with the privacy policy
change), it reports crashes and errors only: no session recordings, no
tracing, no feedback widget, no `sendDefaultPii`, and breadcrumbs trimmed so
request addresses and console logs do not go along.
**Why:** The wizard writes an access token into the project, which is a
public repository; pastes in an example that records sessions and sends IP
addresses; and expects an `ios/` folder this project does not have. The
privacy policy says no trackers, and crash reporting was agreed as crash
reporting (Jay, 2026-12-05). By hand the version also matches SDK 58's list.

## 2026-12-06 — A photo's name is its record; no table for photos
**Decision:** A photo in the account is a file named
`<owner>/<board>/<square>.jpg` in a private bucket, and nothing else. Which
squares have a photo is read from the names in the board's folder. The access
rules read the owner and the board from the name, and refuse any other name.
**Why:** One name per square makes "one photo per goal" and "a new one
replaces it" true without code. A column on the square would be a second
place saying the same thing, to be kept in step with the file on every add,
replace and remove, across devices. Friends and the owner's other devices can
already list a folder. Cost: the photo's size in pixels is not known until it
has loaded, and the share page (which reads through a function, not as a
person) will need its own way in when that slice comes.

## 2026-12-06 — Deleting an account removes its photos first, from the app
**Decision:** "Delete my account" takes the person's photos out of Storage
before it deletes the account, from the app, while still signed in. If the
photos cannot be removed, nothing is deleted. This ships with the slice that
first keeps a photo in the account, not later as first listed.
**Why:** Deleting the account removes rows; Storage does not let SQL remove a
file, so `delete_my_account` cannot. Without this, a deleted account would
leave its photos behind with nobody able to remove them, which is not what
the button or the privacy policy says. Doing it in the app needs no server
secret and no deploy. Rejected for now: the `delete-account` function doing
it with the server's role (the better home, since it also covers builds that
don't have this code; a later change). Stopping when photos can't be removed
makes deleting depend on Storage being up, which is the price of never
leaving photos behind.

## 2026-12-06 — The phone's copy of a photo is the working copy
**Decision:** A photo taken on a phone is shown from the phone at once and
sent to the account when it can be; removals wait the same way. The account's
copy is drawn only where the phone has none, or has lost its own. A
different account signing in makes the phone forget the photos it had.
**Why:** The same rule as the board (`board-sync.ts`), so adding a photo
never waits on the network and never fails for being offline. Rejected:
uploading before showing (a spinner and an error message for something that
is a nice extra).

## 2026-12-06 — Marking a goal not done keeps its photo
**Decision:** A goal's photo stays when the goal is marked not done, hidden
until the goal is done again. It is removed only by "Remove photo", or when
the goal is emptied or made free. This replaces "removed if the goal is
marked not done" (assumed 2026-12-05).
**Why:** Jay un-daubed a goal by accident on his phone and lost its photo for
good, with no warning (2026-12-06). Holding a square is easy to do by
mistake and easy to undo; losing a photo is not. Still open: asking, when a
goal with a photo is un-daubed, whether to delete the photo (Jay: "we may go
with asking").


## 2026-12-06 — Photos on a share link come through a function, not Storage
**Decision:** A share link shows photos only when its owner turns on "Show my
photos" for it (off to start, decided 2026-12-05). The pictures reach the
page through a new Edge Function, `shared-photo`, which uses the server's own
role: it asks the database which file a share id and a square stand for,
then passes the picture on. `shared_board` says only which squares have one.
The photos bucket stays private, with nothing opened to someone not signed
in. "Make a new link" keeps the choice; a link made after "Stop sharing"
starts with photos off. Jay agreed the design on 2026-12-06.
**Why:** Opening Storage to people not signed in would have meant handing
the page each file's name, which holds the owner's and the board's ids (a
share link hides both), and a rule that could not be tied to the link: a
name once learned would keep working after a new link was made. A function
can check the link on every request, so turning the switch off, stopping the
link or replacing it takes effect at once. The cost: a third function with
the server's role, the first that answers someone not signed in, and one
request per photo on top of the page's single call. Nothing of ours limits
how often it is asked.

## 2026-12-06: No hold. A goal is marked done from its details

Holding a goal no longer daubs it. A tap opens the goal's details, "Mark
done" is there, and the details stay open afterwards with the photo offered.
A BINGO! or BLACKOUT! sign earned there plays when the details close. "Not
done yet" goes back to the board as before. Holding a square now does what a
tap does. Jay, 2026-12-06: the hold "is nice, but it's not great with the
photo evidence part". Replaces the 2026-12-03 decision (a tap shows details,
a hold daubs).
**Why:** The hold finished a goal without ever showing the details, which is
the only place a photo can be added, so the moment someone is proudest of a
goal was the moment the photo was furthest away. One way to finish a goal is
also less to teach: the introduction and the hint each lose a gesture. The
cost: daubing is two taps and a close where it was one hold. Only on 1.1;
builds on 1.0 keep the hold until they are replaced.

## 2026-12-06: Friends hear of a finished goal when its details close, photo in words

The notification for a finished goal (and a bingo it made) is asked for when
the goal's details close, not when "Mark done" is pressed, and says "with a
photo!" if one was added. The picture itself is not in the notification.
Jay chose both on 2026-12-06 ("the goal one waits until the details close",
"text now").
**Why:** The news went out the moment a goal was daubed, before a photo could
exist, so it could never mention one. Waiting for the close costs a few
seconds and makes one notification say everything. The picture inside the
notification needs native code and a link to a private photo passing through
Expo and Apple; the words need neither, and reach build 17 over the air. The
app says whether there is a photo and the server believes it: it changes only
the sender's own words. The cost: a goal whose details are never closed
(the app is killed first) is not announced.

## 2026-12-06: A rating is asked for when a bingo's sign has finished, at most every 120 days

**Decision:** The app asks for Apple's rating prompt when a BINGO! or BLACKOUT!
sign has finished playing, and a phone asks at most once every 120 days. No
screen of our own first ("Are you enjoying it?"), and no asking at any other moment.

**Why:** Jay put the rating prompt "after a bingo" in the 1.1 order. A bingo is
the app's happiest moment and nothing is in progress once the sign has gone.
Apple shows the prompt at most three times a year and may ignore any ask; 120
days apart keeps those three for three different good moments. A screen of our
own in front of it would be a nag, and Apple's guidelines discourage it. The
120 days is Claude's choice, not something Jay picked.

## 2026-12-06: Sounds follow the silent switch and mix with other audio

**Decision:** The app's sounds are not heard on a silent phone, and they play
over music or a podcast without stopping it. There is no switch in the app.

**Why:** Jay's answer when asked (2026-12-06). A thump from a phone set to
silent would be a surprise in the wrong room, and a bingo card is no reason to
stop someone's music. The phone's own switch is the one people already know.

## 2026-12-06 — Crash reports are sent whether or not someone is signed in, with no switch

**Decision:** Crash reporting starts when the app does, for everyone, and there
is no setting to turn it off. A report carries nothing that says who the
person is (`docs/features/crash-reporting.md`). The privacy policy's "nothing
leaves your phone" without an account becomes "your card stays on your phone".

**Why:** Jay asked for crash reporting and the policy change together
(2026-12-06). A crash before or without sign-in is as much worth fixing as any
other, and most of the app works signed out. With nothing personal in a
report, a switch would protect little and is one more thing on Account. The
"for everyone" and "no switch" are Claude's choices in carrying that out; Jay
sees them in the policy wording before it is published.

## 2026-12-06: The notification picture's native half goes in before the feature, as 1.2.0

**Decision:** The next store build carries a notification service extension
that can put a picture on a notification, although nothing sends a picture
yet. It is build 19, version 1.2.0; 1.1.0 (builds 17 and 18) is not submitted.

**Why:** Jay, after seeing a mock-up: "let's build it in and then I can release
it knowing that we'll be adding this in the near future." The extension is
native code, so adding it later would cost another build and another App
Review for this alone. It is plumbing, like the eight packages that went into
build 17 before their features: it does nothing until the server sends a
picture's address, and that waits for its own design and a privacy policy
change (`docs/features/notifications.md`, "A picture in the notification").
This is not a feature switched off for review: there is nothing to show a
reviewer until the server's half exists. The version is 1.2.0 because the
rule is that the second number goes up whenever the native side changes
(2026-12-05), and 1.1.0 already names builds 17 and 18. `@bacons/apple-targets`
and the choice to count `targets/` in the fingerprint are Claude's.


## 2026-12-07: A finished goal's photo goes on the notification by a one-day link

Jay: "Yes, publish it", to the privacy policy wording with a one-day address
and no new switch. `notify` puts an address for the goal's photo on the
notification, made on the server for the caller's own file. It works for one
day: long enough for a phone that was off overnight, short enough that a link
sitting in Expo's or Apple's systems soon opens nothing. It goes to the friends
who have that friend's goals switched on, who can see the photo on the card
anyway, so there is no switch of its own. Only a goal's own news carries it; a
bingo or blackout stays words. The policy was published first, the same day.
The three choices were Claude's, put to Jay with the wording.

## 2026-12-08: A share link shares photos unless they are switched off

Jay: "let's make share photos default to on (and change 'Show' to 'Share')".
This reverses 2026-12-05's "off to start". A link is for showing the card off,
and the photos are the best of it; someone who doesn't want them shown has
the switch. Because it is now the default, the sheet says it before the link
is made, not only after. How it is done is Claude's: the database default
stays off and the app turns photos on straight after making a first link, so
older copies of the app (which say "off" for a new link) and a failed second
call both err towards not sharing. Existing links keep their setting. The
privacy policy and terms change before it ships.

## 2026-12-08: Notifications are asked for from the checkboxes, not a card

Jay, in a design session: the "Hear the cheers" section can go, since once
notifications are on they can be turned off per person, and the app can ask
for permission when someone picks squares, bingos or blackouts for a friend.
So the three checkboxes under each friend always show, empty until this phone
has notifications on, and a tap on one asks. His answers the same day: after
a first yes everything is on for every friend ("we default on them getting
the alerts, and the user can turn them off as needed"), and cheers and
new-friend notifications come on with it; the switch on Account still turns
everything off. Claude's, left to it by the handoff: after a "no" to Apple a
tap says where to turn them on, with a link to Settings, as Account does; the
quiet "Hear the cheers" button is removed, since the checkboxes do its job;
the dialog that comes with a new friend's news stays, as the one moment the
app offers; and a tap while notifications are switched off on Account turns
them back on. Nothing new is kept or sent, so the privacy policy stands.

The words on the checkboxes are "Square", "Bingo" and "Blackout" under "Alert
me when my friend completes a:", so each reads "…completes a square". Jay
prefers "square" to "goal" across the app; renaming the rest is backlog
(`docs/product.md`).

## 2026-12-08: A screen name you can edit, on Account

Jay, while making screenshots with the design agent: "we need to … have a
screen name that you can edit". It answers an open question: Apple shares a
name only at the first sign-in and only if allowed, so names were often empty
and friends couldn't tell each other apart. Claude's choices: it lives on
Account, second, as a box called "Screen name" (Jay's words); it can be
changed but not emptied; no server change, since a person could always update
their own `display_name`; nothing is announced to friends. Asking for a name
at sign-in when Apple gave none is left for later. The privacy policy's "if
Apple shares it" was changed and published the same day, before the merge
(`docs/features/screen-name.md`).

## 2026-12-09: Tap to copy is built, as the next native change

Jay asked for the clipboard's native code to be in the version he had created
in App Store Connect ("1.2.1 should have the clipboard native code"). Built
as `docs/features/tap-to-copy.md`: `expo-clipboard`, write only, on the invite
code and the share link. By the rule of 2026-12-05 a native change raises the
second number, and CI refuses it otherwise, so the pull request says 1.3.0.
Jay, the same day: "you're right about 1.3.0, if we include the new copy
native code, it should be that". So the next build is 1.3.0 and the rule
stands. The store version he created as 1.2.1 was renamed to 1.3.0 the same day,
through Apple's API, on his yes.

## 2026-12-10: Version 1.3 carries four more native packages

Jay asked for all four in 1.3: a Home and Lock Screen widget (`expo-widgets`), an animation
package (Skia), shake for an idea (`expo-sensors`) and alternate app icons
(`expo-alternate-app-icons`). Plan: `docs/features/version-1.3.md`.

The version rule of 2026-12-05 would have made this 1.4.0, since main was already 1.3.0 with
a different native side. Claude's change, with Jay's 1.3.0 decision behind it: a version that
has never been built may take more native changes under the same number, since no phone has
its native side. Jay widened it the same day: "I don't care if more goes into 1.3.0 as it's
not released. If it's already in people's phone (for real, not test flight), then I care if
the versions get incremented." So the line is the App Store release, not the build: a
`v<version>` tag, put on when Jay releases a version (`docs/release.md`), which CI asks the
remote about. TestFlight builds of an unreleased version may be cut off from over-the-air
updates by a later native change under the same number; that is accepted.

Claude's choices: `expo-widgets` pinned to exactly 58.0.30 (a later one needs a newer
`@expo/ui`); Skia over Lottie (it draws, Lottie plays an animator's files); the motion
permission sentence turned off, since shake needs no permission; the widget without a
built-in starting layout, because of an open Expo issue.

Later the same day Jay backlogged alternate app icons ("I can't think of compelling reasons to
change it"), and at his yes `expo-alternate-app-icons` came out again: with no icons built in it
did nothing, and icons need a build of their own anyway. So 1.3 carries three, not four.

## 2026-12-12: Squares can be moved, by swapping

Jay asked to move squares around, at least in the list view (`docs/features/move-squares.md`).
His answers that day:

- Anything moves, done goals and the free square included. A move celebrates nothing and tells
  friends nothing, even one that lines up a bingo. Jay first said a move that finishes a line
  should play the sign, then, the same day: "not worry if the new placement caused a bingo or
  not". He is thinking about sealing the card once the goals are in, with daubing only after
  that (backlog, "Seal the card").
- A drop swaps the two squares; nothing else on the card moves.
- A goal's photo and friends' cheers go with it.

Claude's choices: the server is told what each place holds after the swap, not "swap", and does
nothing if it already holds that (`swap_squares`, migration `20261212000000`), so a move sent
twice after a lost answer doesn't swap back. Moves wait in the sync state like unsent edits, and
a save to a place a move will set waits for the move. A photo only in the account is copied to
the phone first and then sent to its new place, so photos use the sync that exists; if it can't
be copied, the move doesn't happen and the list says so. Dragging is a grip at the end of each
row (React Native's own `PanResponder`, no new package), with "Move up" and "Move down" for
VoiceOver. What friends were already told about a goal or a cheer on it (`private.sent_notices`)
moves with the square, so a moved goal isn't news twice. A friend's open card and a share link show the new order the next time they read it.

## 2026-12-12: The website moves into this repository

**Decision:** funkfinger.com and the share page live in `site/` here, and the
private repository `funkfinger/funkfinger-site` is retired. The files came
across as they were on 2026-12-12, without that repository's history. The
privacy policy, terms and support page are markdown (`site/src/bingo/`), built
into the pages by Eleventy. This replaces where the policy lives in the
decision of 2026-12-03; that it has one copy stands.

**Why:** Jay, 2026-12-12: the app is open source, he wants "a single source of
information, and having two repos seems awkward", and then "we should move the
whole site and retire the funkfinger-site repo". The policy can now be read
beside the code it describes, and a change to what the app keeps can change
the policy in the same pull request.

Claude's choices: `site/` is a package of its own, so the app's `package.json`
(part of the native fingerprint) is untouched and the app's jest, lint and
typecheck leave the folder alone; CI gains a job that builds the site and runs
its tests and the share page's; publishing stays by hand (`site/deploy.sh`,
`site/bingo-share/deploy.sh`), with Jay's yes. The cost accepted: the front
page and `/apps/`, which are about more than Bingo, sit in Bingo's repository.

## 2026-12-12 — Holding a square on the card picks it up to move it

Jay asked for the list's move on the card too: hold a square and it is picked up, drop it and it
swaps with the square under where it is let go. Holding a square had done what a tap does
(2026-12-06); now a tap still opens a square, and a hold lifts it. On a friend's card a hold does
nothing. Same rule as the list (a swap; photos and cheers go along; nothing celebrated), and
VoiceOver gets "Move up / down / left / right" on each square. `docs/features/move-squares.md`.

## 2026-12-13 — A goal's details: edit in place, a Done checkbox, Cancel and Save

After "Mark done" the details stayed open for a photo, with "Close", and Jay found Close read as
the step that would really mark it done. His design, from three rounds of mocks: the goal is edited
in place behind a pencil (free square and delete under the field, the idea on the keyboard); done
is a checkbox that fills with a solid square and opens a drawer with the photo; Cancel and Save
replace Close, and nothing changes until Save. An empty square still opens the editor. Claude's
choices: photos are kept when taken rather than drafted, and rubbing out a goal's words keeps the
old ones (Delete goal empties a square). `docs/features/square-details.md`.

## 2026-12-13 — The Done box is daubed; no clear button on the board's name

Jay, after trying the new details on his phone. A ticked Done box keeps the green paper and gets a
tomato blot in the box, in the board's own colours, instead of turning the row tomato with a black
square in it. The board name's field loses iOS's clear button: the circled X read as "close" and threw
the name away, and the keyboard's delete key already empties it.

## 2026-12-14 — Seal the card: set up unsealed, daub only once sealed

Jay's rules: a card can be sealed at any time, and its empty squares become free squares (he is
told first if there are any); it can be unsealed at any time to edit, as one extra step; a new card
starts unsealed; squares are marked done only on a sealed card; and the screens get simpler, since
sealed and unsealed switch between editing and daubing. He took Claude's proposals for the rest:
unsealing keeps done marks, photos and captions out of sight until the card is sealed again; cards
with a done square start sealed, others unsealed; sealing plays a SEALED! sign with the thump and
tells friends nothing; friends see "Not sealed yet" and no daubs on an unsealed card; the server
keeps the state but refuses nothing, so 1.2.0 phones keep working; free squares made by sealing
stay free. Claude's choices: the details no longer edit (the editor does that while unsealed), and
print and the widget show the card as its owner sees it. `docs/features/seal-the-card.md`.

## 2026-12-15 — Unsealing gives back the empty squares; sealing asks first

Jay: sealing a card with empty squares asks first, with a way to back out ("Keep filling"). And
squares that sealing made free go back to empty on unsealing, so a card being filled in again
doesn't keep free squares where the empty ones were. This replaces "free squares made by sealing
stay free" above. Jay chose a flag on the server (`squares.free_by_seal`) over a magic word in the
title, which every place that shows a title would have had to hide. `docs/features/seal-the-card.md`.

## 2026-12-15 — The store listing aims at "resolution bingo" and "New Year bingo"

Jay: the searches to win are "resolution bingo", "new year bingo" and "new years resolution
bingo". Apple's search treats "year", "years" and "year's" as different words, and words in the
name and subtitle count for more than keywords. So for 1.4.0 the subtitle becomes "New Year's
goals with friends" and the keywords carry "year" and "years" (Jay's pick of two drafts).
`docs/app-store/README.md`, "The store name".

## 2026-12-14 — The launch screen: the app icon on the page colour

Jay noticed a flash of blue with a white mark when the app starts: the launch screen was still
Expo's template (`#208AEF` and Expo's logo). He chose the app icon in the middle. It is the icon
with rounded corners (`assets/images/splash-icon.png`, made from `icon.png`), 160pt wide, on the
page colour: `#F3E9D2` in light, `#12332B` in dark, so the flash blends into the first screen. It
is native (`app.json`), so it needs a build and starts 1.4.0.

## 2026-12-15 — No App Clip for now

An App Clip for invite links was built (pull request 187) and then set aside. It could not do the
app's real job (making and filling a card needs the app), so it was a nicer landing page plus
carrying the invite code across the install, for the few people who arrive through an invite link
without the app. Against that: a second native target, Apple setup, more for App Review, and a
new native version. Jay: not necessary. The pull request is closed; its branch keeps the work if
invites turn out to get lost between the link and the app. The product page guide
(`docs/app-store/product-page.md`) and the header and search results videos
(`store-creative-assets`) came out of the same work and were kept.

## 2026-12-21 — Store name: "New Year Resolution Bingo 2027"

The next version's App Store name becomes `New Year Resolution Bingo 2027` (30 characters, the
limit), in place of "Funkfinger Resolution Bingo". Outside "resolution bingo" (second), the app
ranked 124th or lower for the New Year searches and not at all for "2027 bingo"
(notes since moved out of this repository), while apps whose names hold those words came first with no ratings.
The name is the field search weighs most, and "Funkfinger" in it found nobody but us. Jay chose it
over "2027 Bingo: New Year's Goals"; "New Year's Resolution Bingo 2027" is two characters too long,
and the apostrophe makes little difference to search. "funkfinger" moves to the keywords. The
subtitle stays. The year in the name means a new version each autumn.


## 2026-12-21 — Ask for a rating after sealing, too

Apple's rating prompt now may appear after the SEALED! sign, not only after a BINGO! or BLACKOUT!.
A first bingo can take weeks, and ratings were coming slowly; sealing a full card is effort just
finished and a good feeling, and it comes first. The 120-day wait on a phone stays, so most people
are asked at sealing and again after a later bingo at the earliest four months on. Apple's own
limit (three a year, and never if turned off) is unchanged. Jay's call.

## 2027-01-01 — Four gaps from the security check, closed on the server

A security check on 2026-12-13 found four; Jay asked for all four to be fixed. None had been used:
on 2027-01-01 the live project had no reports, no cheers left by ex-friends and no photos without an
account. Migration `20270101000000`; every call the app on phones already makes keeps its name and answer.

- **Report emails.** Reporting again always made the report unsent, and several calls at once could
  each send it. Now one email a day for a pair, five a day from one reporter, and a report handed
  over is set aside for ten minutes. The cost: a second, different report about the same person from
  the same friend within a day is kept but not emailed until a later call. The email says so.
- **Ex-friends.** Ending a friendship by deleting its row (the app never does) left the cheers, and
  `claim_notice` didn't ask whether the two were still friends. A trigger now removes the cheers
  however it ends, and it asks.
- **Photos.** Only the app removed the files before an account was deleted. Now `delete-account`
  does too, and `delete_my_account` refuses while any are left. Deleting an account by hand in the
  dashboard still leaves its files, so the report email now says to remove that folder first.
- **Push tokens.** Whoever called with a token got it. They could not read the other person's news;
  they could silence it, and send their own there. Now a token carries a mark of its phone and moves
  only with it. Considered: letting two accounts share a token (the last person's news would keep
  arriving on a phone they signed out of) and a silent push to prove the phone (much more to go
  wrong). Left open: a token nobody has marked yet can still be taken, until its phone opens the new
  version; and a copy of the app older than this, freshly installed on a marked phone by someone
  else, can't turn notifications on until it has updated itself (the second time it opens).

## 2027-01-01 — A sign-in renewal that is cut off is asked again at once

On New Year's Eve someone tapped an invite link and read "We couldn't reach the server" for a
minute on a good connection. The server's log shows why: the phone had asked to renew its sign-in
18 minutes earlier, and the app went quiet before the answer arrived. Back in the app, the sign-in
library (auth-js 2.119) took the renewal for failed, waited a minute before trying again, and
meanwhile sent every request without a sign-in, which the server refuses (401). `renewalFetch`
(`src/account/renewal-fetch.ts`) asks again at once, then after one and three seconds, before the
library hears of it. That the phone was put away mid-renewal is inferred from the log and the
library's code, and a test plays it through. Checked in the same log: the server accepted the same
renewal again 20 minutes after the first. A phone with no connection for longer than that still gets the minute.

## 2027-01-01 — A full phone is said, not hidden

Sentry's first report (RESOLUTION-BINGO-1) was a card that could not be saved because the phone had
no space left (iOS error 640 on the `board.v1` file). Nothing told the person, and the failed save
also stopped every later change from being sent to the account until the app was opened again. Now a
failed save never stops a send, and the card says so in place of its hint until a save works: on the
next change, or on coming back from making room (`src/board/save-problem.ts`). A full phone is no
longer reported to Sentry, since there is nothing to fix; any other failure to save is, once.
