# Square details

Status: building. Slice 1 (the details page, with Edit on it) is built, not
yet on a device. The photo and the friends' part are not designed or started.

Asked for by Jay on 2026-12-01.

## User stories

- **A details page for each square.** When I press and hold a square I see
  its details, not the editor. From the details I can edit the goal (the
  editor as it is today). Tapping a square still marks it done.
- **A photo as proof.** When I've done a goal I can add a photo from the
  camera to show it. It is on the square's details. Nobody has to add one.
- **Friends on the details page.** My friends can like a square and leave a
  comment there. I can see who said what.

## Not decided

Also in `../open-questions.md`, under "Square details".

- The photo: taken there and then, picked from the library, or either.
- Where photos are stored and who sees them.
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
4. **Likes and comments.** Needs a friend's board first: today a friend has
   no way to reach a square.

## Slice 1: what done looks like

- Holding a goal, on the board or in the list, opens its details
  (`src/components/square-details.tsx`): a picture of the square as it is on
  the card, which square it is ("Square 7", "Row 2, column 2"), the goal in
  full at a size that follows the phone's text size, and whether it is done
  and when ("Done today", "Done yesterday", "Done on December 3"; the date is
  written the way the phone writes dates).
- Three actions: "Mark done" or "Not done yet", "Edit" and "Close".
  - "Mark done" / "Not done yet" does what a tap on the square does,
    celebration included, and goes back to the board so the daub and any
    BINGO! sign are seen.
  - "Edit" opens the goal editor as it is today. Save or Cancel there goes
    back to the board.
- Tapping is unchanged: a goal is marked done, an empty or free square opens
  the editor.
- Holding an empty square opens the editor: there is nothing to show.
- Holding a free square opens details that say what a free square is, with
  "Edit" and "Close" and no "Mark done".
- The hint under the board reads "Tap a goal to daub it done. Hold for
  details." Screen-reader hints say the same.
- The page has one place for what comes later (the photo, friends' likes and
  comments): `SquareDetails` draws its `children` between the status and the
  actions. The board passes nothing, so nothing shows and nothing is promised.

## Not done

- Slices 2 to 4.
- No design: the layout and wording are Claude's, from the goal editor's
  ruled card and the spec's type and colours. It needs a look.
- Not seen on a device, in either theme.
