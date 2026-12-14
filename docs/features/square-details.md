# Square details

Status: building. The details page is built and on phones. The photo's first
slice (take or choose one, made small, kept on the phone) works on Jay's
phone on build 17 (2026-12-06; the layout is still to be looked at). Keeping
it in the account (slice 2) is rolled out: Jay's photo reached the account
from his phone and was removed again (2026-12-06). Friends seeing it, with
Report covering it (slice 3), is rolled out and worked from Jay's phone with
Pat, the test friend (2026-12-06).

Asked for by Jay on 2026-12-01.

**Order, set by Jay on 2026-12-03:** emoji cheers first (`friends.md`), then
push notifications, which cheers bring in, then the photo. Written comments
are dropped (see decisions), so "comment" below no longer applies.

## User stories

- **A details page for each square.** When I tap a square I see its details, not
  the editor. From the details I can edit the goal (the editor as it is
  today). "Mark done" is in the details; a tap on the card never marks
  anything by itself, and there is no hold (2026-12-06, see decisions; from
  2026-12-03 a hold daubed, and before that a tap did).
- **A photo as proof.** When I've done a goal I can add a photo from the
  camera to show it. It is on the square's details. Nobody has to add one.
- **Friends on the details page.** My friends can like a square and leave a
  comment there. I can see who said what.

## The photo: what is known (2026-12-03)

A photo is evidence that a goal was done: added on the square's details page
once the goal is marked done. Nobody has to add one. The details page already
has the place for it (`SquareDetails` draws its `children` between the status
and the buttons; cheers use the same place).

What it costs, so the slices can be chosen with open eyes:

- **A new build.** The camera or the photo picker is a native package
  (`expo-image-picker` or `expo-camera`; check the SDK 58 docs), so nothing
  reaches testers over the air. `app.json` also needs the permission wording
  Apple shows ("... would like to access the camera").
- **Phone only is cheap.** A photo kept in the app's own folder on the phone
  needs no server, no rules and no policy change. It is lost with the phone
  or when the account is deleted (add its storage to `DEVICE_KEYS` in `src/reset.ts`, and
  delete the files).
- **In the account is the expensive part.** Supabase Storage, access rules
  ("you and your friends", with database tests that fail without them), a
  size limit and resizing before upload, and deleting the files when the
  account is deleted (`delete_my_account` removes rows, not stored files).
- **The privacy policy and App Privacy answers change** as soon as a photo
  leaves the phone: photos are a new kind of data kept about a person
  (`docs/website-handoff.md` has the steps; "Photos or Videos" in App Store
  Connect).
- **A photo friends can see is content people show each other.** Apple
  expects a way to report it and to block the person, and someone to act on
  reports. This is the burden avoided by choosing emoji over comments; a
  phone-only photo does not have it.

## The photo: decided (2026-12-05)

From planning version 1.1 (`version-1.1.md`, `../decisions.md`):

- The photo is kept in the account, in Supabase Storage. Friends see it on
  the card. Phone-only is skipped as a stopping place.
- It is on the printed card (`src/board/board-print.ts`) and on the share
  page (the site's repository).
- On a share link, photos show only when the owner turns them on for that
  link. Off to start.
- Assumed, open to change: one photo per goal, replaceable and removable;
  camera or library; removed if the goal is marked not done; where it was
  taken stripped before sending.

The printed card was built on 2026-12-06 (`print-board.md`, "Photos on the
printed card"). The share page with its switch was rolled out the same day
(`share-board.md`, "Photos on a shared card"); it has not been tried from a
phone. That is the last of the photo's slices.

Slices, in order: take and shrink a photo; keep it in the account (a bucket,
"you and your friends" rules with tests, a size limit); show it on a friend's
card; Report covers a photo; deleting the account removes the files; the
printed card; the share page with its switch. The privacy policy and the App
Privacy answers change with the second slice.

## The photo, slice 1: take and shrink (built 2026-12-05)

What done looks like:

- On my own goal that is done, its details show "Take photo" and "Choose a
  photo" between the done line and any cheers. Not on a goal that isn't done,
  a free square, or a friend's card.
- "Take photo" asks Apple's camera question the first time, then opens the
  camera. "Choose photo" opens the library's own picker, which needs no
  permission.
- The picture is made no longer than 1,600 pixels on its longer side and
  written out again as a JPEG (quality 0.7) before anything keeps it. Still
  pictures only; the app does not ask for where it was taken.
- The photo then shows on the details, with "Remove photo" under it. One per
  goal: to change it, remove it and add another.
- Backing out says nothing. If the camera isn't allowed, one sentence says so
  and points at Settings or "Choose photo". If a picture fails, one kind
  sentence, and the buttons are still there.
- The photo goes when the goal is emptied or made free. (Until 2026-12-06 it
  also went when the goal was marked not done; see "Un-daubing keeps the
  photo" below.)

As built: `src/photo/photo.ts` (rules, words, what the phone remembers),
`src/photo/camera.ts` (the only file that talks to the camera, the library
and the shrinking; everything else takes a `Camera`, so tests pass a fake),
`src/photo/use-photos.ts`, `src/components/square-photo.tsx`.

Where it is kept, for now: the small JPEG stays where the phone wrote it (its
cache), and `photos.v1` on the device remembers which square it belongs to.
iOS may clear that folder when the phone is short of space, and deleting the
account clears the list. This is a step, not a stopping place: slice 2 moves
it to the account.

Not checked: any of it on a phone (the camera, Apple's question, the picker,
how long shrinking takes); that writing the JPEG out again really drops the
place it was taken (Expo's page says so; nobody has looked at a file); how
the page looks, since the browser preview would not draw the details page
when this was built. The layout and words are Claude's.

Layout, from Jay's phone on build 17 (2026-12-06, a 320-point-wide screen):
an upright photo sat at the left and pushed "Edit" and "Close" off the bottom.
Now the photo sits in the middle, and the details are never taller than the
screen: the goal, the done line, the photo and the cheers scroll, and the
buttons stay under them (`SquareDetails`). Seen in a browser, where a photo
is drawn full width and cropped rather than narrowed, so the centring itself
has not been seen; not yet on a phone.

Left for later: replacing in one step; staying on the details after "Mark
done" so the photo can go on next; a goal undone on another device leaves its
photo on this phone's list, hidden.

## The photo, slice 2: kept in the account (written 2026-12-06)

What done looks like:

- Signed in, a photo I add is sent to my account by itself. Nothing new to
  press and nothing new on the screen.
- On another phone or iPad signed in to my account, the photo shows on the
  goal's details. So it does after a new phone or a reinstall.
- "Remove photo", emptying the goal or making it free
  takes the photo out of the account too.
- Not signed in, nothing changes: the photo stays on the phone. Signing in
  later sends the photos already taken.
- Offline, the photo still shows from the phone. What has to go up or come
  off waits, and is tried again when the card opens or the app comes back to
  the front. Nothing is said about it.
- Only I and my friends can open my photos. Only I can add, replace or
  remove them. Someone not signed in can open none.
- "Delete my account" removes my photos first, then the account. If the
  photos can't be removed, nothing is deleted and the usual "try again"
  shows.

As built:

- **Server** (`supabase/migrations/20261206000000_photos.sql`): a private
  bucket `photos`, JPEG only, 2 MB a file. A photo's name is
  `<owner>/<board>/<square>.jpg`, so a goal has one and a new one replaces
  it. No new table or column: which squares have a photo is read from the
  names. Rules on Storage's own table: see your own and your friends'; add
  and replace only on a board you own; remove only your own.
  `supabase/tests/photos.dbtest.mjs` proves each one, against a stand-in for
  Storage's tables in `shim.sql`.
- **App**: `src/photo/photo-store.ts` is the only file that knows where the
  account's photos live (everything else takes a `PhotoStore`, so tests pass
  a fake). `photo-sync.ts` is the rules: what waits to go up or come off
  (`photo-sync.v1` on the phone), whose photos these are when someone signs
  in, and what to draw. `use-photos.ts` does the sending. The phone's copy is
  the working copy, as with the board.
- A photo from the account is shown through a link that works for an hour; a
  new one is made each time the card meets the account. If iOS has cleared
  the phone's own copy, the account's is drawn in its place.
- A different account signing in on the phone makes it forget the photos
  that were there, as the board does. None of them go to the new account.

Not rolled out: the migration is not applied, so nothing is kept in any
account yet. Before it is:

- **The privacy policy says it** (published 2026-12-06, with Jay's yes): a
  photo you add to a goal is kept with your board, seen by you and your
  friends, removed when you remove it, when the goal is no longer done, or
  when you delete your account. The terms gained photos too: keep them kind,
  and other people in them. The policy says a share link doesn't show
  photos, which changes with that slice; it makes no promise about where a
  photo was taken, since nobody has looked at a file.
- **App Store Connect's App Privacy** still has to gain "Photos or Videos"
  (linked to the person, app functionality, not tracking). Jay's yes.
- Friends can't see a photo in the app yet (slice 3), so nothing needs
  reporting yet. The rule already lets a friend's phone open it, so slice 3
  and "Report covers a photo" should go out together.

Not checked: anything against the real Storage. The database tests run on
stand-in tables, so they prove the rules, not that Storage asks the
questions the way the tests assume (an upload that replaces needs the see,
add and replace rules together; a list shows only what the see rule allows).
Reading the phone's file to send it (`fetch` of a `file://` address) has
never run on a phone. Neither has the 2 MB limit, a photo arriving on a
second device, or deleting an account that has photos.

Known gaps:

- A goal marked not done on a device that is offline keeps its photo in the
  account until that device is back. Other devices and friends go by the
  goal: a photo is only drawn on a goal that is done.
- Deleting the account from a 1.0 build (13 or 16) removes no photos; those
  builds can't add one either. It matters only for someone who used both.
  Moving the removal into the `delete-account` function would close it.
- Supabase's free plan holds 1 GB of files. At about 400 KB a photo and 24
  goals a card, that is roughly 100 full cards.

## Un-daubing keeps the photo (2026-12-06)

Jay un-daubed a goal by accident on build 17 and its photo was gone for
good, from the phone and the account. Changed the same day:

- Marking a goal not done keeps its photo, on the phone and in the account.
  It is not drawn, and there is no way to add or remove one, while the goal
  is not done. Marking it done again brings it back.
- A photo goes only on "Remove photo", or when the goal is emptied or made
  free.

What follows from it:

- The account can now hold a photo for a goal that is not done. Nothing
  draws it, but the access rule still lets a friend's phone open it by name.
  The slice that shows photos on a friend's card must draw them on done
  goals only; tightening the rule to done goals is possible and not done.
- The privacy policy said a photo is removed "when you mark the goal not
  done". Corrected and published the same day, with Jay's yes: kept but not
  shown.
- Jay may still prefer a question when un-daubing a goal that has a photo
  ("do you want it deleted?"). Not built; in `../open-questions.md`.

## The photo, slice 3: friends see it, and can report it (written 2026-12-06)

What done looks like:

- On a friend's card, a done goal's details show its photo above the cheers,
  if it has one. To look at only.
- A goal that is not done shows no photo, even if the account still has one
  (un-daubing keeps it, hidden).
- No photo, or the photos can't be fetched: the details are as before.
- "Report" under a friend's card has a new reason, "A photo".
- Every report now keeps, with the name and goals, which goals had a photo
  and where each file is, hidden ones included. The email to Jay lists them
  and says how to look at one and how to remove it.

As built: `friend-board.tsx` asks `photoStore(...).kept()` for the friend's
card (the server's rule is what lets a friend list and open them);
`SquarePhoto` has a `friend` way of drawing, the picture alone. Migration
`20261206010000_report_photos.sql` adds the reason and the list to
`report_friend`; `report-email` words it.

Limits, known:

- A report keeps where the photo is, not the photo. If the person replaces
  it or takes it off before Jay looks, what was reported is gone. Copying
  the file at report time needs an Edge Function; not built.
- Nothing on the card says which goals have a photo; a friend finds one by
  opening a done goal. A small mark on the square is a design question.
- Looking at a reported photo is by hand, in the Supabase dashboard.

Rolled out 2026-12-06: migration applied, `report-email` deployed, merged,
published to build 17.

Seen the same day, from Jay's phone on build 17: a drawn kite put in Pat's
folder by hand (as the server, with the Supabase CLI) showed on Pat's done
goal "Fly a kite on a windy beach"; Jay reported Pat with "A photo", and the
email came two seconds later saying "Why: A photo" and listing square 0, its
goal and the file. Read back: one report, reason `photo`, marked as emailed.
The kite is still in Pat's folder, for testers.

Not checked: two real people; a photo on a goal that is not done staying
hidden on a friend's card (tested against fakes only); looking at or
removing a reported photo in the dashboard.

## Edit in place, a done checkbox, Cancel and Save (designed 2026-12-13)

Since sealing (2026-12-14, `seal-the-card.md`) the details no longer edit: the pencil, "Make it a
free square" and "Delete goal" are gone, because a sealed card isn't edited and an unsealed card's
squares open the goal editor. What follows about them is history.

Jay, from his phone: after "Mark done" the details stayed open with the photo
buttons and "Close", and Close looked like the step that would really mark it
done. Worked through in mocks the same day; these are his calls.

What I see when I tap a square:

- **An empty square** opens the goal editor, as before (Goal / Free, Cancel, Save).
- **A goal** opens its details. The header says "Square 25" on one line, with
  "Row 5, column 5" under it. The goal has a pencil beside it. Under the goal
  is a full-width **Done** checkbox row, then **Cancel** and **Save**. There
  is no "Not done yet" line: the checkbox says it.
- **The pencil** turns the goal into a text field (with its count, "18 of 60").
  Under the field: **Make it a free square** and **Delete goal**. "Give me an
  idea" sits on the bar above the keyboard, as in the editor, and shaking the
  phone asks for one too.
- **The Done checkbox** is an empty square box. Ticked, the box is daubed with
  a tomato blot on the green paper, as a done square is on the card (Jay, after
  trying it on a phone: at first the row turned tomato and the box filled with a
  black square). Never an X, which would read as crossed out. The row says when it was done ("Done today"), and a drawer opens under
  it, ruled in cream: "Add photographic evidence?" (Jay's words) over Take photo and Choose photo,
  or the photo with Remove photo. Unticked, the drawer folds away.
- **A goal that is already done** opens with the box ticked and the drawer open.
- **A done goal's words can't be changed** (Jay, the same day): while the box is
  ticked there is no pencil. Untick it to edit the goal; ticking it closes the field.
- **Friends' cheers** stay where they were, under the goal.

Nothing changes until **Save**: the words, free, delete, and done or not done
are a draft, and **Cancel** puts the square back as it was when it was opened.
Save goes back to the card, where a new daub drops and any line it finished is
swept and celebrated, as before. Friends hear of a goal done when it is saved.

- Choosing "Make it a free square" shows the free square's words in place of
  the goal, with "Make it a goal again"; Save makes it free (its photo goes, as
  in the editor). Choosing "Delete goal" says the square will be empty, with
  "Keep the goal"; Save empties it (its photo goes).
- Saving with the goal's words all rubbed out keeps the old words: a goal with
  no words is never wanted, and Delete goal is there for emptying it.
- A free square's details show what a free square is, with the pencil: typing a
  goal there makes it a goal on Save.
- Photos are not part of the draft (Claude's choice, open to change): a photo
  is kept the moment it is taken, as before. If Cancel leaves the goal not
  done, the photo is hidden, as when a goal is marked not done.
- A friend's square is only looked at: no pencil, no checkbox, just Close.

Noted by Jay the same day: the X in the board name's editor was confusing and
destructive. It is gone (`docs/features/board-title.md`).

Also after trying it on a phone: Take photo and Choose photo have room either
side of their words, and may take two lines.

## A caption on the photo (designed 2026-12-13)

Jay, from the mock of a finished goal shared to Instagram: the photo there carries a short
handwritten-looking line under it ("still warm!"), and the board should have that too.

What done looks like:

- Under a photo in my goal's details, in the photo's cream frame like the strip under a
  Polaroid, a line to write on: "Add a caption". Up to 80 characters, one line, nothing
  required.
- It is part of the details' draft, like the goal's words: Cancel throws a change away, Save
  keeps it.
- The caption belongs to the photo. Remove photo takes it away too, and so do emptying the
  square and making it free. Marking the goal not done keeps both, hidden, as the photo is
  kept now.
- It moves with its square (Move squares) and is kept in the account with the board, by the
  same rules as the goal's words: the phone's copy is the working copy.
- My friends see it under the photo on my card's details, in their ink. Not signed in, it
  stays on the phone.
- A report of a friend copies the captions with the list of photos, and the email to Jay
  shows them.

Not in this slice: the share link's page (it shows photos, not yet captions), the printed card
(a photo fills its square, with no room under it), a friend's notification, and the card as a
picture.

As built:

- **Server** (`supabase/migrations/20261213000000_photo_captions.sql`): `squares.photo_caption`,
  text, empty when there is none, 80 characters at most. Additive: a build without captions
  leaves it as it is when it saves a square. `swap_squares` moves captions with their squares
  on the server, so a swap from an older build moves them too. `report_friend` copies them.
- **App**: `Square.caption` (left out when empty, so cards saved before keep loading);
  `setSquareCaption` in `board.ts`; the details' draft carries it; `SquarePhoto` draws it, or
  the field for it.
- **Report email** (`supabase/functions/report-email`): each photo's line gains its caption.

Rolled out 2026-12-13, in this order, on Jay's yes ("do all 4"): the database backed up, the
migration applied (read back from the migration list), `report-email` deployed (answers 401 to
someone not signed in), the privacy policy published (the live page mentions captions), then
pull request 161 merged and published over the air. App Privacy's answers already have "Other
User Content", which covers it. Seen in a browser (write, Save, reopen, light and dark); not yet
on a phone, and no caption has yet travelled to a friend or into a report email.

Claude's choices, open to change: 80 characters; one line; nothing shown when it is empty; the
words "Add a caption".

## Not decided

Also in `../open-questions.md`, under "Square details".

- The photo: taken there and then, picked from the library, or either.
- Where photos are stored and who sees them: phone only first, or straight to
  the account so friends see it?
- One photo per square or several; whether it can be replaced or removed.
- What happens to the photo when the goal is marked not done, or reworded.
- Marking done from the details page goes back to the board today. With a
  photo it should probably stay, so the photo can go on next; then where does
  the BINGO! sign show?
- Do friends see the photo at all, and how is one reported?
- Whether likes are the existing cheers (one of five emoji per friend per
  square) or something new.
- Comments need a way to be removed and reported before App Store release.
- What the details show for an empty or a free square. Slice 1 took a first
  answer (see below).

## Suggested slices

1. **The details page with Edit on it.** No server change, JavaScript only.
   **Built**, see below.
2. **A photo on a done square, kept on the device only.** The camera is a
   native package, so testers need a new build.
3. **Photos in the account, visible to friends.** Needs storage on the
   server and rules for who can see a photo.
4. **Likes and comments.** Likes are the emoji cheers, built in the Friends
   feature (`friends.md`); comments are dropped.

## Slice 1: what done looks like

- Tapping a goal, on the board or in the list, opens its details
  (`src/components/square-details.tsx`): a picture of the square as it is on
  the card, which square it is ("Square 7", "Row 2, column 2"), the goal in
  full at a size that follows the phone's text size, and whether it is done
  and when ("Done today", "Done yesterday", "Done on December 3"; the date is
  written the way the phone writes dates).
- Three actions: "Mark done" or "Not done yet", "Edit" and "Close".
  - "Mark done" daubs the goal and stays in the details, where a photo of it
    is offered straight away. A BINGO! sign it earned waits until the details
    close, so it is seen over the card. "Not done yet" takes the daub back and
    goes back to the board; a sign earned and taken back in one visit is
    never shown.
  - "Edit" opens the goal editor as it is today. Save or Cancel there goes
    back to the board.
- There is no hold (2026-12-06): holding a square did what a tap does. Since 2026-12-12 holding a
  square on the card picks it up to move it (`docs/features/move-squares.md`); a tap still opens it.
- Tapping an empty square opens the editor: there is nothing to show.
- Tapping a free square opens details that say what a free square
  is, with "Edit" and "Close" and no "Mark done".
- The hint under the board reads "Tap a goal to see it, and to daub it
  done." Screen-reader hints say the same.
- The page has one place for what comes later (the photo, friends' likes and
  comments): `SquareDetails` draws its `children` between the status and the
  actions. The board passes nothing, so nothing shows and nothing is promised.

## Not done

- Slices 2 to 4.
- No design: the layout and wording are Claude's, from the goal editor's
  ruled card and the spec's type and colours. It needs a look.
- Not seen on a device, in either theme.
