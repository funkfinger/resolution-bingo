# Seal the card

Status: built and rolled out (2026-12-14, pull request 165). Jay set the rules and took the
proposed answers to the open questions the same day. Policy published, migration applied and the
app published over the air that day; seen in a browser, not yet tried on a phone.

## The story

As someone setting up my card, I want to fill it in, move things around and change my mind
freely, then seal it when I'm happy, and from then on daub squares as I do them. Setting up and
playing become two clear modes instead of one screen that does both.

## Decided (Jay, 2026-12-14)

1. **A card can be sealed at any time.** Empty squares become free squares when it is sealed.
   If there are any, the person is told before it happens.
2. **A sealed card can be unsealed at any time** to edit it. It is one extra step to edit, on
   purpose.
3. **A new card starts unsealed**: a new account's, and later any new board.
4. **Squares are marked done only on a sealed card.**
5. **The screens get simpler, not busier:** sealed and unsealed switch between editing and
   daubing, so a screen shows one or the other, never both.

## What changes on the screens (proposed, from the decisions above)

| | Unsealed (setting up) | Sealed (playing) |
|---|---|---|
| Tap a square | The goal editor: words, Free, Delete | Its details: the Done box, the photo and caption, cheers |
| Hold a square, the list's grip | Moves it | Nothing (no moves) |
| The pencil in the details | Not needed: tapping already edits | Gone |
| Done box, photos, captions | Not shown | As today |
| Under the card | "Seal my card" | "Unseal to edit" (the extra step) |
| Friends told | Nothing | Goals, bingos and blackouts, as today |

This takes out two things that exist only because one screen did both: the rule that a done
goal's words can't be changed until it is unticked, and moving a done goal (which celebrates
nothing, `move-squares.md`).

## Also decided (Jay took the proposals, 2026-12-14)

- **Unsealing a card with done squares** keeps the done marks, photos and captions, out of
  sight while editing and back on reseal. A goal reworded while unsealed keeps its mark; one
  emptied or made free loses it (and its photo), as today. Resealing celebrates nothing.
- **Cards that exist now:** one with any square done starts sealed; any other starts unsealed.
- **Sealing is a moment:** a SEALED! sign over the card with the thump. Friends are not told.
- **Friends see** the card as it is, with "Not sealed yet" while it is open, and no daubs
  until it's sealed.
- **Older builds:** phones on 1.2.0 can't get this over the air (1.3.0 can). The server keeps
  the sealed state but does not refuse a done mark on an unsealed card, so a 1.2.0 phone keeps
  working; a 1.3.0 phone hides such a mark until the card is sealed.
- **Free squares made at sealing** stay free after unsealing, editable like any other square.

## Claude's choices (open to change)

- The details no longer edit (no pencil, Make it free, Delete goal): on a sealed card nothing
  is edited, and an unsealed card's squares open the goal editor. A goal's details are the Done
  box, the photo drawer and the cheers.
- A sealed card that still has an empty square (a card sealed by the server because it had
  done squares) says "Unseal your card to fill this square" when one is tapped.
- The printed card and the widget show the card as the owner sees it: no daubs while unsealed.
  The share page (`site/bingo-share/`) is unchanged for now.

## What it needs (first look)

- Server: `sealed` on `public.boards` (a yes or no; no time is kept), written by the owner
  only, with a database test (migration `20261214000000`). JavaScript and a migration: no new build, so it reaches 1.3.0 phones
  over the air.
- App: the sealed state in the board and its sync, like the card's name; the board screen,
  list, details and editor switched by it; the seal and unseal step under the card; the
  printed card and the share page unchanged unless decided otherwise.
