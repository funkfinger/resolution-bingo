# Print your board

Status: building. The first slice is built and tested, not yet seen on a
device or on paper. It needs a new TestFlight build (see Needs).

## Who and why

Someone who wants their card on the fridge, or to hand one to a friend. A
bingo card is a paper thing; this one should be able to be.

## User stories

- I can print my board, or save it as a PDF, from the app.
- The printed card looks like the card: the banner, my title, the ruled grid,
  my goals, free squares with their star.
- I can choose whether done goals are printed daubed or the card is printed
  clean, to daub by hand.

## What done looks like (first slice)

- A printer button sits in the board's header, right of the Board / List
  switch, in both views.
- Pressing it opens the phone's own print dialog with a one-page card. On iOS
  that dialog also saves a PDF (pinch the preview open, then share).
- If any goal is done, the app first asks: "With my daubs" or "Clean card".
  With nothing done yet there is nothing to ask.
- The page: the striped BINGO banner, the board's title, and a 5x5 ruled grid
  7 inches wide, which fits both Letter and A4 with margins.
- Every goal is printed in full; paper has the room the phone doesn't.
- A free square has "FREE" and the star. An empty square is left blank, to
  write in by hand.
- Daubed: a done goal has the dauber blot, and a finished line is mustard
  behind it, as on the phone. Clean: neither, so nothing says what is done.
- Always the light theme's colours, whatever the phone is set to.

## Photos on the printed card (built 2026-12-06)

A done goal with a photo prints as its photo (`square-details.md`).

- With my daubs: the photo fills the square, and the goal is on a band along
  the bottom, 10pt, in the daub's red, or mustard on a finished line. No blot
  on that square: the photo is what says it's done.
- Clean card: no photos, since a photo would say what is done.
- A goal that is not done never prints a photo, even when one is kept for it.
- Each photo is made 480 pixels wide and put inside the page itself, so the
  print dialog needs no connection for them. The phone's copy is used; if
  the phone has cleared it, the account's copy. A photo that can't be read is
  left out, and that square prints with its blot as before.
- Not asked: whether to print photos at all. Someone who wants none prints a
  clean card.

Tested against a fake picture maker; seen as a PDF made in Chrome with
made-up pictures. Merged and published on 2026-12-06; the photo showed in the
print dialog on Jay's phone that day (build 17). Not seen on paper.

## Colour or black and white (Jay, 2026-12-15)

Some people may use the app just to print their card. Five templates were mocked (today's,
an ink saver, a fridge sheet with dates and a seal to sign, two cards on one sheet, a blank card
to write by hand); Jay chose two, both with daubs and photos.

- **Colour:** the card as it prints today.
- **Black and white:** the same card in black on white, kind to a home printer. The banner keeps
  its stripes, in black. A done goal's blot is an outline with light grey hatching, the goal over it
  with the hatching showing through; a finished line is hatched light grey; a photo prints in grey with the goal on a
  white band. Free squares, the star and the title as in colour, in black.
- **Both** end with a foot under the card, all at the left (Jay, the same day): the Funkfinger
  logo and beside it a QR code, with a small "Generated with Funkfinger Bingo" on the line under
  them. The code opens the app's page,
  `https://www.funkfinger.com/bingo/`, which links to the App Store. The page, not the store
  itself: it lasts for good, and where it leads can change without reprinting. The code is a
  fixed drawing in the app (`src/board/print-qr.ts`), made once, so the app carries no encoder.
  Checked: both pages, printed to PDF, scan back to that address (macOS's own reader).
- **One page on an iPhone** (fixed 2026-12-15, after Jay's card printed on two pages with the
  foot on the second): iOS's print renderer does not treat a CSS page margin as a margin. It
  lays the page out narrower by the margin and then enlarges it to the paper's width, so a
  half-inch margin made the card about a sixth taller. On iOS the page has no CSS margin and the
  card 22pt of room at the top; a browser keeps the half inch. A title over 20 characters is set
  smaller (down to 20pt) so a long one stays on one line. Checked with expo-print's own renderer
  (WKWebView and `UIPrintPageRenderer`, Letter) in the simulator: Jay's card, black and white, a
  37-character title and a 30-wide-letter title each come out on one page, with the QR code scanning.
- **Photos** are not a choice: a card printed with its daubs has them, a clean card doesn't, as
  before.
- **The question** (Claude's pick; Jay didn't choose between one question and two): one question.
  With a goal done: Colour, with my daubs / Colour, clean / Black and white, with my daubs /
  Black and white, clean / Not now. With none done: Colour / Black and white / Not now.
- Not built: the blank card (Jay: other sites already offer one), the fridge sheet and two up.

JavaScript only: `expo-print` is already in the app.

## Needs

Printing is a native package (`expo-print`), so this reaches testers in a new
TestFlight build, not an over-the-air update.

## Not decided

See `docs/open-questions.md`, "Print your board". In short: where the button
lives (board header or Account); one page size or several (Letter and A4);
whether the card's paper colour should be printed or left white; how the
card's own fonts get onto the page without a connection.

## Not done

- Not seen on a device or printed on paper.
- No button on the web version (`npm run web`): there, the print call prints
  the page on screen, not the card.
- A friend's board can't be printed; there is no friend's board yet.
