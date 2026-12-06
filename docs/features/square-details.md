# Square details

Status: building. The details page is built and on phones. The photo's first
slice (take or choose one, made small, kept on the phone) is built and has
not been tried on a phone. Keeping it in the account is next.

Asked for by Jay on 2026-12-01.

**Order, set by Jay on 2026-12-03:** emoji cheers first (`friends.md`), then
push notifications, which cheers bring in, then the photo. Written comments
are dropped (see decisions), so "comment" below no longer applies.

## User stories

- **A details page for each square.** When I tap a square I see its details, not
  the editor. From the details I can edit the goal (the editor as it is
  today). Holding a goal marks it done; a tap never does (2026-12-03, see
  decisions; until then a tap daubed and a hold showed details).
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

Slices, in order: take and shrink a photo; keep it in the account (a bucket,
"you and your friends" rules with tests, a size limit); show it on a friend's
card; Report covers a photo; deleting the account removes the files; the
printed card; the share page with its switch. The privacy policy and the App
Privacy answers change with the second slice.

## The photo, slice 1: take and shrink (built 2026-12-05)

What done looks like:

- On my own goal that is done, its details show "Take a photo" and "Choose a
  photo" between the done line and any cheers. Not on a goal that isn't done,
  a free square, or a friend's card.
- "Take a photo" asks Apple's camera question the first time, then opens the
  camera. "Choose a photo" opens the library's own picker, which needs no
  permission.
- The picture is made no longer than 1,600 pixels on its longer side and
  written out again as a JPEG (quality 0.7) before anything keeps it. Still
  pictures only; the app does not ask for where it was taken.
- The photo then shows on the details, with "Remove photo" under it. One per
  goal: to change it, remove it and add another.
- Backing out says nothing. If the camera isn't allowed, one sentence says so
  and points at Settings or "Choose a photo". If a picture fails, one kind
  sentence, and the buttons are still there.
- The photo goes when the goal is marked not done, emptied or made free.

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
  - "Mark done" / "Not done yet" does what holding the square does,
    celebration included, and goes back to the board so the daub and any
    BINGO! sign are seen.
  - "Edit" opens the goal editor as it is today. Save or Cancel there goes
    back to the board.
- Holding a goal daubs it done, or takes the daub back.
- Tapping or holding an empty square opens the editor: there is nothing to show.
- Tapping or holding a free square opens details that say what a free square
  is, with "Edit" and "Close" and no "Mark done".
- The hint under the board reads "Tap a goal for details. Hold to daub it
  done." Screen-reader hints say the same.
- The page has one place for what comes later (the photo, friends' likes and
  comments): `SquareDetails` draws its `children` between the status and the
  actions. The board passes nothing, so nothing shows and nothing is promised.

## Not done

- Slices 2 to 4.
- No design: the layout and wording are Claude's, from the goal editor's
  ruled card and the spec's type and colours. It needs a look.
- Not seen on a device, in either theme.
