# Product brief

## Idea

A bingo board of things you'd like to do this year. Each square is one goal.
Mark squares off as you do them; complete a line to get a bingo. Friends see
your progress and cheer you on.

## Principles

- Items are **fun and enjoyable** — "try a pottery class", not "lose 10 lbs".
- Progress is visual and satisfying: the board is the home screen.
- Social is **encouragement and celebration**, not competition or shaming.
- Usually created at the start of the year, but nothing should prevent
  starting any time.

## Core concepts

- **Board** — a grid of squares owned by one user, for a period (default: a year).
- **Square** — one goal; has a title and a completed state. A square can be
  a **free square** instead, which needs no goal and fills its place in a bingo.
- **Bingo** — a row, column or diagonal where every square is done or free,
  with at least one done. Full board = blackout.
- **Friend / follower** — someone who can see a board and react to it.
- **Cheer** — a reaction or comment on a completed square or a bingo.

## MVP (proposed, not yet agreed)

1. Sign in.
2. Create a board and fill in squares.
3. Mark a square complete; detect and celebrate bingos.
4. Share a board with friends via invite link.
5. Friends see completions and can react.

## Explicitly later

Push notifications, personalised item suggestions, shared/group boards, yearly
recap. (Photos as proof and comments moved to the backlog on 2026-12-01; see
Square details below.)

## Features

Stories for each feature are in `features/`.

- [New-board onboarding](features/new-board-onboarding.md): an introduction,
  grid and list views, free squares, and sample goals for ideas. Status: built.
- [Friends](features/friends.md): become friends by invite code, see a
  friend's board, cheer their squares. Status: building (invite codes and a
  read-only friend's board and emoji cheers done).
- [Board title](features/board-title.md): name your board. Status: built.
- [Square details](features/square-details.md): tap a square to see its
  goal in full and when it was done, and edit it from there. Status: building
  (the details page is done; the rest is in the backlog below).
- [Print your board](features/print-board.md): print the card, or save it as
  a PDF, daubed or clean. Status: building (first slice built; needs a new
  TestFlight build; not yet seen on a device).
- [Growing board](features/growing-board.md): the card fills the screen and
  goal text is fitted to its square. Status: built.
- [Share my board](features/share-board.md): a link that shows my card to
  anyone, in a browser, with no account. Status: building (server piece,
  the page live at `bingo.funkfinger.com`; the app's button not yet tried
  from a phone).
- [The card as a picture](features/card-picture.md): send a picture of my
  card with the phone's share sheet, no account needed. Status: building
  (first slice built; it worked on Jay's phone, 2026-12-06).
- [Delete my account](features/delete-account.md): remove the account and
  everything in it, for good. Status: built; worked on a TestFlight build (2026-12-01).

- [Links that open the app](features/links.md): an invite link that fills in
  the friend's code. Status: app half built (2026-12-06); web half not published.

### Backlog

Proposed, not designed or started. In no agreed order.

- [Version 1.1](features/version-1.1.md): the next native build, planned
  2026-12-05: the photo, haptics, a rating prompt, sharing the card as a
  picture, sound, links that open the app, and crash reporting.
- Order set on 2026-12-03: emoji cheers, then push notifications for them
  ([Friends](features/friends.md)), then the photo.
- [Square details](features/square-details.md), the rest: a photo as proof of
  a done goal. (Friends' likes are the emoji cheers; comments are dropped.)
- [iPad](features/ipad.md): run as a real iPad app, with the card kept a
  comfortable size. First slice built (portrait; a phone-wide column, wider for the board);
  landscape, multitasking and a wide-screen layout are not designed.
- Ban an Apple ID for bad content (Jay, 2026-12-06): when a report shows
  someone has put up something that shouldn't be there, a way for Jay to
  shut that person out for good, so deleting the account and signing in
  again with the same Apple ID doesn't let them straight back in. Not
  designed: what is kept to recognise them (it would outlive a deleted
  account, so the privacy policy changes), and what the person is told.
- "Square", not "goal" (Jay, 2026-12-08): he prefers "square" as the word for
  the thing you finish, across the app. Only the notification checkboxes on
  Friends say it so far ("Alert me when my friend completes a: Square"); the
  board still says "goal". Renaming everywhere is for later.
- A bingo that feels bigger (Jay, 2026-12-06): the daub's tap and drop
  feel good on a phone, but a bingo should be more prominent than its one
  medium tap, and a blackout more again (not yet felt on a phone). Not
  designed: a pattern of taps, timing with the sign, or the rest of the
  celebration (`docs/features/haptics.md`).
- Pick a name (Jay, 2026-12-06): choose or change the name friends see,
  on Account. Apple hands over a name only on the first sign-in, and only if
  the person allows it, so many accounts have none: a friend then shows as
  "A friend", and Jay can't tell who has joined either. Not designed: whether
  it is asked for at sign-in or only offered on Account, what a name may be,
  and whether the report email and notifications use it at once
  ([Friends](features/friends.md), "Tidying up").
- Print looks (Jay, 2026-12-10): other ways to print the card, beside daubed and clean:
  high contrast, black and white (ink-saving: outlines, a hatched blot or a stamped X), and
  more fun (a confetti border, BINGO! stamped across finished lines, photos as Polaroids).
  JavaScript only (`board-print.ts`), so it can come over the air at any time.
- Colour themes (Jay, 2026-12-10): card colours beyond light and dark, perhaps chosen with
  an app icon (`docs/features/app-icons.md`). JavaScript only.
- Seal the card (Jay, 2026-12-12, to be talked through): once the goals are in, the card is
  locked, and only then can goals be daubed. That would settle whether done goals should move
  ([Move squares](features/move-squares.md): for now anything moves, and a move celebrates
  nothing). Open: must every square be filled first, can goals still be edited or the card
  unsealed, what happens to cards already daubed, and whether sealing is a celebrated moment
  (a stamp, friends told).
- Moving squares on the card itself (drag on the grid), not only in the list.
- Goal text inside the daub: when a square is daubed, give its text enough
  padding that the words sit inside the blot instead of running past its edges.
- Shake the board on a bingo (Jay, 2026-12-13): the card gives a small shake as the daub that
  finishes a line lands with its thump, before the mustard sweep. Not designed: how far and for
  how long, whether a blackout shakes more, and none with reduced motion
  (`docs/features/animation.md`). JavaScript only.
