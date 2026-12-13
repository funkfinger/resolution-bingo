# Open questions

Move each to `decisions.md` when answered.

## Product
- The app is named "Funkfinger Bingo" (see decisions). Still carrying the old name: the slug and EAS project (`resolution-bingo`), the URL scheme (`resolutionbingo`), and the repo. (The App Store Connect listing has been renamed.) Rename which, and when? The first TestFlight build shows "Resolution Bingo" on the home screen; the new name appears from the next build.
- Can squares be edited after the board starts? Any limit?
- Board visibility: a "friends can see it" / private switch per board is decided, not built. Which way does a new board start? Assumed: friends can see it.
- Archiving a board (decided, not built): what starts it (a button, the new year)? Can an archived board be brought back or looked at again by its owner? What happens to the cheers on it?
- A second active board: what is it for? Parked until there is an answer; a board filled in together is one idea.
- A board in use during November moves to next year's board on the server (see decisions). What should the person see then: a fresh board, or last year's carried over?
- Should unfriending remove the cheers that person left?
- Completion on the honour system, or optional photo/note?

## New-board onboarding
Stories are in `features/new-board-onboarding.md`.
- Free squares were built with first answers to these (see decisions); say if any should change: any square, no limit on how many, the total shrinks ("4 of 24 done").
- Can friends cheer a free square? Jay: probably not. Nothing stops it in the database today; the cheers screen should not offer it.
- List view: for setup only, or a permanent second way to see the board all year? It was built as always available (see decisions); if it should be setup-only, the switch needs a rule for when to hide.
- The splash reads "Funkfinger's Resolution" over "BINGO"; the app's name is "Funkfinger Bingo". Should they match?
- Someone who already has a board sees the introduction once after updating, like a new person. Fine, or skip it for a board that already has goals?
- The introduction can only be seen again by resetting the app, which also deletes the board on the phone. Enough, or add a plain "Show the introduction"?
- The introduction's copy has not been read line by line by Jay. Should screens 2 and 3 merge? Dark versions follow the tokens and have no artboards.
- Sample goals: the first list (about 135) was drafted by Claude and needs a read by a person for tone and for anything that doesn't travel (seasons, places, drinking). Add, cut, group by theme?
- Asking for an idea replaces whatever is in the box, including a goal being edited (Cancel still keeps the old one). Fine, or should it ask first?
- Does a new year's board get the same walkthrough, or a shorter one? Today it gets none: the introduction is once per device.
- Still to design: the Friends screen and first launch.

## Tapping a square
- Decided 2026-12-06: the hold is gone (see decisions). Finishing a goal is a tap, then "Mark done" in its details, which stay open with the photo offered; the BINGO! sign waits until they close. Built for 1.1 only: builds on 1.0 (`release/1.0`) keep the hold until 1.1 replaces them, assumed. Merged and published to build 17 on 2026-12-06, and seen in a browser; not yet seen on a phone. Since the dauber drop (2026-12-06, `docs/features/haptics.md`) the card behind the open details shows the goal not done, and the daub lands when they close. To look at: "Not done yet" is the first button once a goal is done, where "Close" might read better.
- Words that still teach the hold, to change before 1.1 is submitted: the review notes (`docs/app-store/review-notes.md`, three places, written for 1.0.1 where the hold still works), the App Store screenshots (the hint under the card is in them) and the support page on funkfinger.com.
- The App Store description, screenshots' captions and the support page may still say a tap marks a goal done. Check them before the next submission.

## Invite-code privacy (pull request 42)
Merged, and its migration (`20261203030000`) applied, on 2026-12-03. It closes two gaps: friends could read each other's invite code, and nothing limited guessing codes. Read back from the database afterwards: the app can call `my_friend_code` and `enter_invite_code`, someone not signed in cannot, the app can no longer read `friend_code` from `profiles`, and `accept_invite` is gone.
- Not yet tried from a phone: my code showing on Friends, entering a code, and the "too many tries" message.
- The migration removed what build 10's built-in code calls (`accept_invite`, and reading `friend_code` from `profiles`). A first launch runs a build's built-in code, so Friends fails on a fresh install of build 10 until the over-the-air code arrives (the second launch). Build 10 will never be the store's build (Apple sent 1.0 back on 2026-12-03); build 13 has the new code built in.
- The privacy policy needs a line: the times of wrong codes are kept for an hour.

## Notifications
Decided 2026-12-03 (see decisions); detail in `features/notifications.md`. The server half (migration `20261203040000`, the `notify` function) was applied and deployed on 2026-12-03; it has sent nothing yet. The app half is built and tested against fakes; it has not run on a phone.
- The words are drafted in `supabase/functions/notify/handler.ts` (`wordsFor`); Design has not seen them.
- Worked on Jay's phone with build 13 (2026-12-03): allowing push (a token reached the server), `notify` claiming his cheer and seven bingo lines (so the server's key is set), a cheer notification arriving, and a tap on it opening that goal's details. That cheer was added by hand as Pat and sent through Expo by a script, because Pat cannot sign in.
- A finished goal's notification waits for its details to close and says "with a photo!" (2026-12-06, see decisions). Merged, published to build 17 and `notify` deployed the same day; none has been sent or received. The words are Claude's. The picture itself in the notification is for a native build, if wanted.
- Not shown yet: `notify` itself sending to a phone (it needs a second real person), a tap opening a friend's card, a bingo and a new-friend notification, and the switch on Account turning them off.
- While the app is open a notification shows as a quiet banner. Should a cheer also refresh the counts at once?
- Does a person with several friends want every friend's every bingo?
- The privacy policy says a push token is kept per phone (published 2026-12-04). The App Privacy answers in App Store Connect still need the Device ID line (`app-store/README.md`).

## Square details
Stories and slices are in `features/square-details.md`. The details page (tap a square) is built; the photo and friends' likes and comments are not.
- The details page was built without a design: layout and wording are Claude's, on the goal editor's ruled card. It needs a look, in both themes.
- Guessed for the first slice (see decisions); say if any should change: holding an empty square opens the editor; a free square gets details with Edit and no "Mark done"; marking done from the details keeps them open for the photo (2026-12-06; until then it closed them); Save or Cancel in the editor goes back to the board, not to the details; a goal not done reads "Not done yet".
- The date follows the phone's language and region ("December 3" or "3 December"), with no time of day. Fine?
- Should tapping outside the page close it? Today only "Close" does (and the back button on Android).
- When a photo can be added, marking done from the details should probably stay on the page so the photo can go on next. Then where does the BINGO! sign show? Jay, 2026-12-06: once the details are closed (see "Tapping a square").
- The photo comes after cheers and notifications (Jay, 2026-12-03). What it costs is written up in `features/square-details.md`, "The photo: what is known".
- Photo: camera or library, either (assumed 2026-12-05, see decisions). A native package, so it comes with 1.1.
- A photo friends can see needs a way to report it and block the person (Apple), like comments would have. Phone-only photos don't. Which first?
- Photos are kept in the account, in Supabase Storage, seen by the owner and their friends (decided 2026-12-05; written 2026-12-06, not rolled out: `features/square-details.md`, slice 2). Open: the privacy policy wording and the App Privacy answer, which go first.
- Un-daubing a goal that has a photo keeps the photo, hidden (2026-12-06). Should it ask instead whether to delete the photo? Jay: "we may go with asking".
- One photo per square, or several? Can it be replaced or removed? What happens to it when the goal is marked not done or reworded?
- Are likes the existing cheers (one of five emoji per friend per square, already in the database) or something new?
- Comments: length limit, can the writer edit or delete, can the board's owner remove one? Apple expects reporting and blocking for anything people write to each other before App Store release.
- Likes and comments need a friend's board first: today a friend cannot reach a square.
- Do friends see the details of a square that is not done yet, or only done ones?

## Visual style
The spec is `design/design-spec.md`; what was built and where it differs is in decisions.
- In dark mode the tomato blot on a mustard line is close in brightness (contrast 1.5 to 1). The spec calls tomato "not final"; hot pink and turquoise are the alternatives. Pick one with this in mind.
- Every text pair in both themes clears WCAG AA when calculated (lowest is 4.8 to 1). Not checked: text over the banner stripes, which is decorative.
- Square text does not grow with Dynamic Type, as the spec recommends (not yet reviewed). The goal can be read at any size in the editor.
- The Connect! and Account screens were written without a design: type and colours from the spec, layout and wording Claude's. They need a look.
- The Appearance setting lives on the Account screen, which only signed-in people can reach. Someone who never connects follows their phone's setting with no way to change it. Fine, or should it move somewhere everyone can get to?
- The Account screen says the board is saved, has the Appearance setting, and offers Sign out and Delete my account. It is the place for setting a display name and, before App Store release, deleting the account.
- "Reset app" was taken out on 2026-12-04 (see decisions). Starting a card over, for someone signed in or not, waits for archiving or deleting a board, which comes with more than one board per person. Until then there is no way to clear a card except deleting the account or the app.
- After signing out, what should happen to the board on the phone? Not decided, and the Account screen says nothing about it. (Nothing in the app clears it now.)
- The list has no dark-mode artboard; dark follows the tokens. Not looked at by design.
- The board screen's darker background (board and list views) in dark mode is `#0B241E`, Claude's stand-in; design has not chosen a value.
- The board title: is "My Goals 2027" the right default, and 30 characters the right limit? Both were Claude's suggestions. Should an empty Apple name ever be offered as "Jay's Goals"?
- Renaming the board happens in place in the header, with no Cancel: tapping away saves. Fine, or should it get its own small dialog?
- The launch image and app icon are still the Expo defaults. The introduction's splash is a screen inside the app, shown after launch.
- The BINGO! sign is built; the rest of the bingo and blackout celebration is not: the mustard sweep along the line, the daubers' bounce, the banner letters hopping and full-screen confetti for a blackout. Haptics (a light tap for a daub, medium for a bingo, success for a blackout) and the dauber drop were built on 2026-12-06 (`docs/features/haptics.md`), and the daub felt good on Jay's phone that day (build 17); the bingo should be more prominent (backlog) and a blackout has not been felt; ink specks around a new blot are not built.
- The BLACKOUT! sign has only been tested, never seen on a device. Its letters are 40pt to fit; the spec says only "smaller".
- The sign is drawn for the light theme only; dark follows the tokens.
- The growing board's limits are Claude's: squares at most 1.5 times as tall as wide, the blot at most 1.25, goal text down to 9pt to keep one long word whole. None has been seen on a device. Is an oval blot right, or should it stay a circle with the goal running past it?

## iPad
Stories are in `features/ipad.md`. The first slice (a phone-wide column in portrait) is built.
- Landscape: an iPad build rotates whatever `app.json` says (see decisions). Support it properly, or accept the centred column on its side? In the web build at an iPad mini's landscape size (1133x744) the board just fitted; with the status bar and home indicator it may not. Not designed, not seen on a device.
- Split View, Slide Over and resizable windows: the app does not opt out (and cannot from iOS 27). Narrow windows get the phone layout. Is that enough, and what should a very short window do?
- The card on an iPad is the size it is on the biggest phone (398pt), Claude's choice so square text needs no change. Should it be bigger on a big screen? That needs square text that scales and a look from design.
- Should a wide screen show the board and the list side by side instead of the switch?
- iPad screenshots for the App Store (13-inch) are needed once a build supports iPad. Who makes them, and of which screens?
- On a tall iPad the board and the text screens sit at the top of the column with empty paper below. Centre them, or fill the space with something?
- The column is 440pt for every screen, text screens included (Connect!, Account, Friends). Claude's guess; the design spec has no tablet artboards.
- Account's Appearance choice says "Match the phone", and Connect! says "this phone", on an iPad too. Change the wording per device?

## Share my board
Stories are in `features/share-board.md`; its "To decide" list has the answers assumed so far (name hidden, button beside print, a report link and a "Made with" line under the card, light or dark by the browser, one preview for every link).
- A shared card is public and shows what a person wrote. Who can switch a link off if one is reported? For now: Jay, by deleting its row by hand. The terms say a shared card is public and can be reported (2026-12-05).
- Nobody has made a link from a phone yet, so no real card has been opened at `bingo.funkfinger.com`.
- The page's fonts are about 400 KB, served as they come from the font packages. Convert them to the smaller web format?
- Photos on a shared card (2026-12-06, `features/share-board.md`): the switch's words; whether "Make a new link" keeps the choice (assumed yes); whether a browser may keep a picture for five minutes after the switch goes off (assumed yes). The `shared-photo` function is the first that answers someone not signed in: nothing limits how often it is asked, beyond what Supabase does itself.

## Links that open the app (2026-12-06)
Stories are in `features/links.md`; its "To decide" list has what is assumed (fill the box, don't add the friend by itself; share links stay in the browser; the share message's words). Answered on Jay's phone, 2026-12-06: the part after the `#` does reach the app. Not known yet: how long a phone that already has build 17 takes to learn the association file. The invite dialog's words are Claude's.

## Friends
- Reports (`private.reports`): Jay hears of one by email (`report-email`, see decisions): live since 2026-12-04 through Amazon SES, which the privacy policy names. Apple expects reports acted on within a day. SES is in its sandbox, which is enough while the one recipient is a verified address; changing `REPORT_EMAIL_TO` means verifying the new address first. How long are they kept? The privacy policy (2026-12-04) says a report's copy of someone's name and goals is kept "until we have dealt with it", so a handled report has to be deleted, by hand for now.
Stories are in `features/friends.md`. The invite-code screen and a read-only friend's card are built.
- A friend's card was built without a design: the header ("‹ Friends", whose card it is), the wording and the empty and failed states are Claude's.
- A friend's card has no list view and does not refresh while open. Needed?
- A friend's untitled board is called "Ada's Goals 2027", and "Your friend's Goals 2027" when Apple shared no name. Fine?
- Cheers are built with the five emoji in the database (🎉 👏 ❤️ 🔥 💪), one per friend per square. Right set? Changing it is a migration.
- Cheers were built without a design: the picker, the wording ("Tap one to cheer Ada on.") and the list of who cheered are Claude's. The count on a square is the provisional heart pill at 70% size; it can sit over the end of a long goal.
- My own cheers are not live: they are read when the board opens, when the app comes to the front and when a square's details open. Enough until notifications?
- A friend's card shows how many cheered, not who. Show names of people who are my friends too?
- The database still accepts a cheer on a free or empty square; the app never offers one. Add a rule, or leave it?
- The friends list doesn't refresh by itself: if a friend enters my code while I'm on the screen, I see them only after leaving and coming back. Pull to refresh, or realtime?
- The share text carries no link to get the app.

## Technology
- E2E tests on a simulator: Maestro (assumed) — add once there is a second screen.
- Analytics and crash reporting for the feedback loop (Sentry? PostHog?).
- Sign in with Apple works on a TestFlight build (first tried 2026-11-30). The board reached the server too: goals, done times, a free square and the display name from Apple were read back from the database. The Friends screen was checked on Jay's phone on 2026-12-03 against two throwaway accounts made in the database (entering a code, a repeat, his own code, a wrong code, sharing). A friend's card and cheers were checked the same day, both ways, against a throwaway friend with a board ("Pat Pretend (test)", kept on the server for more testing; see `CLAUDE.md`). Not yet checked on a device: two real people trading codes, and signing out.
- No visible sign that a change is still waiting to be sent. Needed?
- Changes made offline, then a reconnect (Jay, 2026-12-13): which wins, the phone's or the
  server's? Today it is decided square by square without asking (`src/board/board-sync.ts`): a
  square changed on this phone and not yet sent keeps the phone's version and is sent; every
  other square takes the server's. So if two devices changed the same square, the last one to
  reconnect wins, silently. Jay thinks it is probably something to ask the person about.

## Print your board
Stories are in `features/print-board.md`. The first slice is built; nothing has been seen on a device or on paper.
- Where the button lives: it was put in the board's header, right of the Board / List switch (see decisions). It takes 48pt plus a gap from the count line, which already shrinks to fit; a long count ("25 OF 25 DONE • 12 BINGOS") should still fit at its smallest, by arithmetic only. Keep it there, or move it (Account, or a line under the board)?
- The button is a printer icon with no word, drawn by Claude without a design.
- One page for both Letter and A4 (the card is 7 inches wide and centred). Enough, or does it need to fill each size?
- The card is printed in its paper colour (`#F3E9D2`) on the white sheet, which looks like the card but uses ink over the whole card. Print it, or leave the squares white?
- Long goals print in full, at 24 to 13pt by length. Sizes were judged from a PDF made in Chrome, not from the phone's print dialog.
- Fonts: the page loads Alfa Slab One and Barlow Condensed from Google Fonts when printing, so the phone asks Google for them, and offline (or if the dialog doesn't wait) the card prints in Rockwell and Avenir Next Condensed. Fine, or put the fonts inside the page (bigger, but no connection needed)?
- The question before printing ("With my daubs" / "Clean card" / "Not now") is the phone's plain alert, and its wording is Claude's. Fine, or a dialog in the card's style?
- An empty square prints blank, to write in by hand; the phone's plus sign is not printed. Fine?
- Nothing else is on the page: no count, no year beyond the title, no app name or link. Should a small "Funkfinger Bingo" line go at the foot?
- Not checked on iOS: page margins and centring in the print dialog, whether the banner letters' outline (made with text shadows) and the card's colours come out, and that closing the dialog is quiet. If something fails for real, the app says nothing; the dialog is trusted to.
- No Print button on the web version.
- Photos on the printed card (2026-12-06): a done goal's photo fills its square with the goal on a 10pt band under it, and that square has no blot. Fine, or keep a small blot too? A clean card has no photos. Should "With my daubs" ask about photos separately? Never seen from a phone's print dialog: whether twenty-five photos make the dialog slow to open is not known.

## Account deletion
See decisions and `features/delete-account.md`.
- Not yet seen with the sign-in version: that signing in again after a delete that told Apple gives the name again. (It did after the earlier, sheet-at-deletion version.)
- A person can read their own Apple refresh token through `my_apple_refresh_token` (it is how the function, acting as them, gets it). It is useless without the app's Apple key. Fine, or should the functions use a service key so no app role can read it at all?
- The wording on the Account screen, the confirmation, and the Settings directions ("open the Settings app, tap your name, then Sign in with Apple") are Claude's and have not been read by Jay or checked against a phone.

## Backups (2026-12-05)

- **To do, not started (Jay, 2026-12-05):** rehearse a restore. A restore from `scripts/backup-db.sh`'s copy has never been tried. Load one into a scratch Postgres, check it against the live row counts, and correct the steps in `docs/release.md` ("Backups") from what happened. Not urgent while there are no real users, but it has to be done before the copies are counted on. Still to settle: whether it becomes a regular rehearsal, and how often.
- Copies are only taken by hand, before a migration. Daily copies need either Supabase's paid plan or a scheduled dump to a private bucket in Jay's AWS account. Jay to choose.
- The copies on the Mac are not encrypted beyond the disk's own encryption.

## Version 1.1 (2026-12-05)

The plan is `features/version-1.1.md`.

- Sounds: made, bought or found, and their licence.
- Crash reporting (`docs/features/crash-reporting.md`, written 2026-12-06): which Sentry plan; whether a person should be able to turn it off (there is no switch); a way to send a test report from a phone. Source maps for over-the-air updates go up from CI; `SENTRY_AUTH_TOKEN` was set as a GitHub secret on 2026-12-06 and the step uploaded on its first run with it.
- What a friend's notification says when a goal is finished with a photo.
- Any words at the moment of adding a photo with other people in it.
- Supabase's free plan's storage limit against what photos need. The paid plan would also give daily backups (see "Backups").
- Whether "Associated Domains" needs the provisioning profile made again.
- The store name: "Funkfinger Resolution Bingo" or as it is (`app-store/README.md`, "The store name"). Jay to decide when he submits 1.0.1.
- The new-build note is built (`features/new-build-note.md`): where its card sits and its words are Claude's, for Jay to look at. Does the privacy policy's list say the app asks Apple what version the store has?

## Paying for the servers (Jay, 2026-12-13)

Jay is thinking about asking people, gently, to help pay for the cloud side. Four ways, which can go
together. What is said here about Apple's rules is Claude's reading as of December 2026; check the
current App Review Guidelines (3.1.1, 3.1.3, 5.6) before building any of it.

- **A tip jar in the app.** Has to be Apple's In-App Purchase: a few consumable tips (say $0.99,
  $2.99, $4.99) that unlock nothing. Apple keeps 15% (Small Business Program). The listing stays
  Free, marked "In-App Purchases", with each tip shown by name and price. Needs:
  - the Paid Applications agreement, banking and tax in App Store Connect (Jay's to do);
  - a native in-app purchase package, so a new build and fingerprint, not over the air;
  - a review screenshot for each tip, reviewed with a version;
  - a line in the privacy policy that tips go through Apple. App Privacy likely unchanged while
    nothing about a purchase reaches Supabase.
- **People sponsoring the project** (GitHub Sponsors through a `FUNDING.yml`, or Patreon / Ko-fi).
  Outside Apple entirely, no cut. Free to link from funkfinger.com and the support page (publishing
  needs Jay's yes, as always). Linking to it from inside the app is usually rejected as paying the
  developer outside Apple, except in the US storefront since the 2025 court ruling, a rule that has
  been moving.
- **A business sponsoring the app**: a labelled sponsor credit, or labelled sponsored ideas in
  "Give me an idea". Paid to Jay directly, no Apple cut. Only without tracking: no ad network or ad
  SDK, so App Privacy and the privacy policy's promises stay as they are.

- **Pay to unlock the shared side** (Jay, the same day). The card on its own stays free and costs
  next to nothing to run (it lives on the phone); what uses the servers is paid for. Unlocking a
  feature is digital content, so it is Apple's In-App Purchase whatever else is chosen, with the same
  15%, Paid Applications agreement and new build as a tip jar, plus:
  - **What sits behind it.** Signing in today brings more than friends: the board kept on the
    server and on a second device, photos in Storage (likely the biggest cost), the share link's web
    page, notifications. Friends only, or everything that needs an account?
  - **Once or monthly.** A one-time unlock is paid once while the servers cost every month; a
    subscription matches the cost but brings Apple's subscription rules, renewal and cancelling, and
    a harder sell for a fun app. A free allowance (say, up to three friends) is a softer middle.
  - **Both sides of a friendship.** Friends only work if people have them. Does each person pay, or
    does one paying person's friends get to join in free?
  - **People who already have friends** on 1.x: keep what they have free (grandfathered), so nothing
    they use is taken away.
  - **Checked on the server, not only in the app.** The code is public and anyone can call Supabase
    directly, so the server has to know who has paid: an Edge Function that checks the purchase with
    Apple's App Store Server API and records it, and the friends rules (row-level security) that
    read it. New server work, a new Apple key kept as a Supabase secret (Jay's to create), and
    purchase records on the server, which changes App Privacy ("Purchases") and the privacy policy.
  - **Restore purchases** must be offered (Apple requires it for a one-time unlock), and App Review
    needs a way to try the paid side (a sandbox purchase, said in the review notes).

**What it costs, and Jay's ceiling** (2026-12-13). Jay can carry Supabase Pro ($25 a month) if
needed, and doesn't want to go much past it. Claude's estimate from the live project that day (10
accounts, a 12 MB database that is nearly all Postgres's own overhead, 2 photos averaging 113 KB),
with Supabase's allowances as Claude knew them (check supabase.com/pricing):

- Already paid without Supabase: Apple's $99 a year (about $8 a month), the domain, Route 53 and
  Amplify (about $1-2). About $10 a month.
- The free plan should last to about 1,000-1,500 active signed-in people. Photos run out first:
  1 GB of storage (about 1 MB a person a year) and 5 GB sent out a month (about 3 MB a person: the
  board read on every open, friends' photos).
- Pro ($25) should last to about 50,000-80,000 active people (250 GB sent out, 100 GB of photos,
  100,000 monthly accounts, 8 GB of database). It would also give the daily backups (see "Backups").
- Photos have a ceiling: one per square, 25 a board, about 2.8 MB for a full year.
- Worst case, about $35 a month in all. About ten $2.99 tips a month cover Pro, after Apple's 15%.

So: Supabase Pro at most, with its **spend cap on** (on by default), which restricts the service
past an allowance instead of charging, plus a usage alert. The catch: at a limit something stops
working (photo uploads, loading) rather than costing more. If it gets tight, the cheapest fixes are
smaller photos and keeping friends' photos on the phone once loaded. On cost alone, paying to unlock
the shared side is hard to justify.

To decide:
- Which of these, if any.
- **EU trader status**: selling anything, tips or an unlock, probably makes Jay a trader under the
  Digital Services Act, which shows his address, phone and email on the EU product page. His call
  and a legal statement about him; decide before building a tip jar.
- The tip amounts and their names.
- Where it is asked. The app's tone rule is "celebrate, never nag or guilt", and Apple discourages
  pestering. Claude's suggestion: a tip jar always on Account, plus at most one gentle mention after
  a happy moment (a first bingo), dismissed for good, held to the same "ask once" rules as the rating
  prompt (`docs/features/rating-prompt.md`). The words: about keeping the lights on, never about cost
  or guilt.

## Sharing progress on social media (Jay, 2026-12-13)

Jay wants people to show their progress off on social media, which also spreads the word about the
app, and thinks it should be built soon. What is there already: the share button offers "A picture"
(a PNG of the card through the share sheet, no account needed; `features/card-picture.md`) and "A
link" (the card as a web page; `features/share-board.md`). So this is about the moments, the shapes
and the way back to the App Store. Claude's ideas, smallest first:

- **"Share it?" at the happy moments**, using the picture that exists: on the BINGO! and BLACKOUT!
  sign, on a goal just done with a photo, and when a new card is filled in. One quiet button, easy to
  pass by; never asked again if ignored (the tone rule: celebrate, never nag).
- **A caption filled in** with the picture ("3 bingos on my 2027 card! funkfinger.com/bingo"), which
  the share sheet passes to apps that take text. Some (Instagram) drop it.
- **Shapes for where it goes**: today's picture is the card's own shape. A tall 9:16 version for
  Instagram, TikTok and Snapchat stories, and a square one for feeds, each with the banner, the
  card, the count and a line inviting others ("Make your own card: Funkfinger Bingo").
- **A way back to the app** on every picture and page: the App Store address or a QR code on the
  picture; Apple's Smart App Banner on the share page (a meta tag, not a script, so the "no trackers"
  rule holds; publishing the site needs Jay's yes); App Store campaign links (`ct=`) so App Store
  Connect's own analytics say how many came from a shared card, with no tracker in the app.
- **Bigger, later**: a link preview showing the person's own card (each shared page would need its own
  picture made on the server, `share-board.md` "Link previews"); straight into Instagram Stories
  (needs a Facebook app ID and an `app.json` change, so a new build; the share sheet already reaches
  Instagram without it).

To decide:
- Which first. Claude's suggestion: "Share it?" on the sign, the tall picture with a line back to the
  app, and a kinder file name ("My bingo card"), all over the air with no new build.
- The words on the picture and in the caption.
- Whether a done goal's photo goes on the shared picture. The photo can show other people (see
  "Any words at the moment of adding a photo with other people in it" under Product).
- Light always, or the app's own colours (`card-picture.md` asks this too).
