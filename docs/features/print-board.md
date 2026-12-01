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
