# Move squares

Status: first slice built (2026-12-12), in the list view; on the card the same night. Tested against fakes and seen in a
browser. Migration `20261212000000` was applied on 2026-12-12 and the app merged and published
straight after (read back: `swap_squares` is callable when signed in, not by anon). Nothing has
been tried on a phone.

## The story

As someone filling in my card, I want to drag a goal to another place, so I can put the ones
I'd like to do together in a line, or tidy the card the way I like it. At least in the list
view; the card itself can come later.

## What a move touches

A goal's place on the card (0 to 24, row by row) is more than its spot in a list:

- **Bingos.** A line counts when its five squares are done, so moving a done goal changes
  which lines are bingos.
- **Its photo.** The file is named after the place: on the phone (`src/photo/photo.ts`) and in
  the account's Storage folder (`<me>/<board>/<place>.jpg`, `src/photo/photo-store.ts`).
- **Friends' cheers.** Saved by place (`public.cheers`, keyed `board_id, position, from_user`),
  and the access rules let only the friend who cheered change one. The owner can't move them.
- **The server's copy of the board.** Squares are saved by place (`saveSquare(position, …)`),
  so a move saves both places it touched.
- **A share link and a friend looking at the card** see the new order on their next read.

So a move has to carry the photo and the cheers with the goal, or they land on whatever goal
takes its place.

## Decided (Jay, 2026-12-12)

Since sealing (2026-12-14, `seal-the-card.md`) squares move only while the card is unsealed, when
nothing on it shows as done; a sealed card's squares don't move.

1. Anything moves, done goals included. A move celebrates nothing and tells friends nothing,
   even one that lines up a bingo. Jay may seal the card once the goals are in (backlog, "Seal
   the card", `docs/product.md`), which would change this.
2. The free square moves like any other.
3. A drop swaps the two squares.
4. Photos and cheers move with the goal, with the server change below.

## As built

- `swapSquares` (`src/board/board.ts`) is the rule. `useBoard().move` swaps on the phone at
  once; signed in, the move waits in the sync state (`moves`, `board-sync.ts`) until the server
  has it, and a save to either place waits for it.
- `swap_squares` (migration `20261212000000`, `supabase/tests/swap-squares.dbtest.mjs`): the
  owner only, both squares and their cheers in one go. It is told what each place holds
  afterwards and does nothing if the server already holds that, so sending it twice is safe.
  What friends were already told about the goal or a cheer on it (`private.sent_notices`) moves
  with it, so it isn't news twice. Not open to someone signed out.
- Photos (`swapPhotos` in `photo-sync.ts`, `usePhotos().move`): each place's photo goes to the
  other. A photo only in the account is first copied to the phone (`Camera.copy`); then the
  new place sends it and the old one takes it off, through the photo sync that already exists.
  If the copy fails the move doesn't happen, and the list says why.
- The list (`board-list.tsx`): a grip at the start of every row, on the left (moved from the end, Jay, 2026-12-12). Hold and drag; the row follows
  the finger and the row it would land on is outlined. VoiceOver: "Move up" and "Move down" on
  the grip, one place at a time. No sign, sound or notice for a move.

## On the card (Jay, 2026-12-12)

Jay asked for the same move on the card: **hold a square and it is picked up; drop it and it
swaps with the square under where you let go.**

- Holding a square (about 0.4 s) lifts it, with a light tap: it grows a little and follows the
  finger, and the square it would land on is outlined, as in the list.
- Let go over another square and the two swap, with the same rule as the list (photos and
  cheers go along, nothing is celebrated). Let go over itself, or off the card's edge past the
  last square, and it lands on the nearest square or goes back.
- Holding and letting go without moving puts it back. Holding a square used to be the same as
  tapping it; now a tap still opens it, and a hold picks it up.
- A friend's card can't be rearranged.
- VoiceOver: "Move up", "Move down", "Move left" and "Move right" on each square, one place at a
  time.
- As built: `BoardGrid` (`board-grid.tsx`) takes `onMoveSquare` and `onLift`. A hold
  (`HOLD_MS`, 400 ms, on `SquareTile`) picks a square up; the card (`DragArea`) then takes the
  finger and the square follows it; `cardDropPlace` (`card-drag.ts`) says where it lands. A move
  that can't happen (a photo that can't be copied) says so in place of the hint under the card.

## Not yet seen

- On a phone: how the card's drag feels, and whether a hold is too slow or too quick.
- On a phone: whether the list scrolls instead of dragging when a grip is held (iOS's own
  scrolling may win; it didn't in a browser), and how the drag feels.
- The server half against the real project (the migration needs applying first, with
  `release-server-change`).
- A friend's cheers or a photo actually moving, between two real accounts.
