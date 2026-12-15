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
| Under the card | "Seal my card" (until 2026-12-14's rework, below) | "Unseal to edit" (until the rework) |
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

## The seal, reworked (Jay, 2026-12-14)

Jay asked for a better seal button. Claude proposed four changes and drew them; Jay moved the
stamp into the toolbar and unsealing behind the pencil. Mockup: a drawing in the app's colours,
light and dark, shown in the conversation (not kept in the repo).

- **Hold to seal.** While the card is set up, the toolbar under the card is Board | List and a
  wax stamp with the B, "Hold to seal", in the place print and share take once sealed (nothing
  to print or share yet). Holding it fills a ring around the stamp over about a second; let go
  early and nothing happens. Then the thump and the SEALED! sign, as before. While it is held,
  the hint says what happens to empty squares ("Sealing: 2 empty squares will become free
  squares."). VoiceOver: a double tap seals, with the same words as its hint.
  **Changed 2026-12-15 (Jay):** a card with empty squares is asked about first, once the hold
  is done (or on VoiceOver's double tap): "Seal it with empty squares?", "Your card has 2 empty
  squares. Seal it now and they will turn into free squares. Do you want to go on?", with
  Keep filling (backs out, nothing changes) and Seal it. A full card seals with no question.
- **The stamp sits on the count's line.** A sealed card shows a small, tilted SEALED rubber
  stamp at the end of the line under its name ("1 of 24 done"). Nothing is under the card but
  the hint and the toolbar, now Board | List, print and share.
  **Changed 2026-12-14 (Jay):** it was first a large, faint stamp behind the name, which collided
  with a long name and was hard to read, in dark most of all. Four ways were mocked (a wax seal
  in place of the pencil, a word in the count, a postmark, a small stamp); Jay chose the small
  stamp. Beside the name it cut a 22-letter name short on an iPhone SE, so it went on the
  count's line, where the name keeps the whole width but the pencil's.
- **Unsealing gives back the empty squares** (Jay, 2026-12-15). Sealing remembers which free
  squares it made from empty ones. Unsealing turns those back to empty, so they don't stay
  free while the card is filled in again. The middle square, and any square made free by hand,
  stay free. The server keeps the mark (`squares.free_by_seal`), so another phone or a reinstall
  unseals the same way. A square that stops being free loses the mark (on the server too, so a
  phone on an older build can't leave it behind). Cards sealed before this have no marks: their
  free squares stay free on unsealing, as before.
- **Unsealing is behind the pencil.** On a sealed card, tapping the title opens a small card:
  Rename, Unseal to edit (saying the daubs, photos and captions are kept and come back on
  sealing again), and Not now. On an unsealed card the title renames straight away, as before.
- **The count says how far along setting up is:** "22 of 24 filled • 2 empty" while unsealed;
  "7 of 24 done • 1 bingo" once sealed.

- **The introduction tells it** (Jay, 2026-12-14): a screen after "Fill your card", "All set?
  Seal it.", with a sealed piece of card and the SEALED! sign (`new-board-onboarding.md`).

Not done from the proposals: a dashed outline on empty squares (they already show a plus).

