# New-board onboarding

**Status:** built, not yet on a device. The ideas button, free squares, the
list view and the introduction (a splash and five screens) are all built.

## Who and why

Someone opening the app for the first time, or starting a new year's board.
They may not know what a resolution bingo board is, and 25 blank squares is a
lot to face cold. Setup should feel like the fun part: by the end they have a
board they're excited about, without having had to invent 25 goals from nothing.

## Stories

### Learn what it is
- When I open the app for the first time, I'm shown briefly what a bingo board
  of goals is and how it works (fill squares with things I'd enjoy, mark them
  off, a full line is a bingo), so I know what I'm making before I start.
- I can skip the introduction and go straight to my board.
- At the end of the introduction I'm offered the chance to connect my board
  to an account (the same screen as Connect! in the menu). Saying "not now"
  is as easy as saying yes, and I'm not asked again while I work on my goals.

### Fill it in, as a board or as a list
- When I'm filling in my board, I can switch between the bingo grid and a list
  of the same 25 squares, so I can use whichever is easier. The list is for
  entering and scanning goals; the grid shows what the board will look like.
- Both views show the same board. A change in one is there in the other.

### Free squares
- When I don't have 25 goals, I can make a square a free square instead, so my
  board is ready to use without filling every one.
- A free square counts as done for bingos.
- I can turn a free square back into a goal later.

### Ideas when I'm stuck
- When I'm stuck on a square, I can ask for an idea and get a sample goal.
- If it isn't for me, I tap again for another one, as many times as I like.
- When I like one, I take it, and I can reword it to make it mine.
- Ideas come from a long list of fun, enjoyable goals in the app's tone
  ("try a pottery class", not "lose 10 lbs").

## Done looks like

- A first-time user reaches a usable board without being told how by anyone
  outside the app.
- A board can be started with fewer than 25 goals written.
- Every goal can be entered from either view.
- Nobody is blocked or nagged for leaving squares empty or for skipping.

## Out for now

- Ideas tailored to the person (interests, location, past boards).
- Sharing or copying goals from a friend's board.
- Whole-board templates ("fill my board for me").

## Undecided

See "New-board onboarding" in `../open-questions.md`.

## Smallest first slices (suggestion)

Each is useful alone and can ship separately, in roughly this order:

1. **Ideas button** in the square editor: a bundled list and "another one".
   No schema change, no new screen. **Built:** the list is
   `src/board/sample-goals.ts`. Ideas skip goals already on the board and
   don't repeat until the list runs out.
2. **Free squares.** Needs a board-rules change and a database change, since
   friends must see a free square as free. **Built:** any square can be made
   free by choosing Free in the editor's header, and back again. The migration
   `20261130000100_free_squares.sql` is applied to the Supabase project.
3. **List view** of the board, switchable with the grid. **Built:** a
   Board / List switch in the board screen's header swaps the grid for
   `src/components/board-list.tsx`, a scrolling list of the same 25 squares in
   board order. Rows act like squares (tap an empty one to open the
   editor, tap a goal or a free one for its details, where a goal is marked done) and use the same
   labels and colours. No checkboxes or strike-through: a row is a wide square with a
   number tile, and a done goal says "Done!". The chosen view is remembered on
   the device (`src/board/board-view.ts`); it starts as the grid. The list is
   always available, not only during setup; whether it should be is the
   owner's call and still open.
4. **Introduction** shown on first open, once the pieces it describes exist.
   **Built:** a splash ("Funkfinger's Resolution" over floating BINGO letters)
   and four screens, from the "Splash and onboarding" section of the design
   spec. Skip is on the first three; the last ends on "Not now" and
   "Connect!" side by side, and Connect! opens the existing Connect! screen.
   Shown once per device (`intro.v1`, `src/intro/`); the app sits underneath
   it, out of reach, until it is done. The last screen is left out when there
   is no backend or the person is already signed in, and the third then ends
   on "Start my card". Every picture is made from the board's own components
   (`SquareTile` and `CardPiece`, `BannerLetters`, `SignFace`,
   `ActionButton`), so a change to the board's look changes them too.
   **Sealing added (Jay, 2026-12-14):** a screen between "Fill your card" and the daub, "All set?
   Seal it.", with the fill screen's card sealed (its empty square now free) under the board's
   own SEALED! sign: hold the stamp to seal, empty squares become free, unseal from the pencil
   by the name (`seal-the-card.md`). Five screens with Connect!, four without.
   **Swipe (Jay, 2026-12-15):** a swipe to the left goes on, as Next does, from the splash and
   every screen but the last (where the choice is the person's to tap); a swipe to the right
   goes back a screen, down to the splash. The buttons stay. A swipe is a mostly sideways drag
   of at least 50pt; anything shorter, or more up and down, is a tap or a scroll of the words.
