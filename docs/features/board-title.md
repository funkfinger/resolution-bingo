# Board title

Status: built, not yet on a device. The server half needs the
`20261201000000_board_titles` migration applied first (see below).

## User stories

- As someone with a board, I can give it a name ("Funkfinger's Goals 2027") so
  it feels like mine.
- As someone who hasn't bothered, my board still has a sensible name.
- As someone signed in, the name follows me to my other devices.

## What done looks like

- The header shows the title under the banner on both the board and the list:
  one line, cut off with an ellipsis if too long, with a pencil at its right.
- A new board is called "My Goals" and its year ("My Goals 2027").
- Tapping the line turns it into a text field in place, starting from the
  current title with it selected. Return or tapping away saves.
- Up to 30 characters. Emptying it, or typing the default, goes back to the
  default.
- No clear button in the field (removed 2026-12-13): iOS's circled X read as
  "close" and threw the name away. The keyboard's delete key does the job.
- The title is saved on the device with the board. Signed in, it syncs by the
  same rules as squares: a title chosen before signing in is kept unless the
  account already has one; after that the server wins except for a rename it
  hasn't confirmed.
- On the server it is `boards.title`. Only the owner can change it; friends
  can read it. Owner and year still can't be changed.

## Order of release

The app reads `boards.title` when it opens the server board. If the column is
missing, opening fails and sync stops (the device board keeps working). So the
migration goes to the live database **before** this code is merged, because a
merge publishes an over-the-air update. Older app versions ignore the column.

## Not done

- Not shown anywhere but the owner's own header; a friend's board is not built.
- No dark-theme artboard; colours follow the tokens.
