# My card on the Home and Lock Screens

Status: native side in the 1.3 pull request (2026-12-10); not built. A mock was drawn and
shown to Jay on 2026-12-10 (three sizes and the Lock Screen); he asked for it in 1.3.

## For the person

- **Small:** my card as daubs only (squares, blots, the free star, the bingo line in
  mustard) and "10 of 24 · 1 bingo".
- **Medium:** the same card beside "10 of 24 done", the bingo count and the latest daub.
- **Large:** the whole card with its words and the BINGO banner.
- **Lock Screen:** a ring (done of total), a small card with the counts, and a line over the
  clock.
- Light or dark with the phone. Tapping opens the app on the card; in the large one, tapping
  a square opens that square.
- Nothing to press in the widget: daubing stays in the app, where the photo, the sign and
  telling friends happen.

## How it works

- `expo-widgets`: one widget, `MyCard`, with all six sizes (`app.json`). Its look is a React
  component using `@expo/ui`'s SwiftUI pieces; it travels in the app's JavaScript, so it can
  change over the air. The sizes, the name and the App Group can't.
- The app hands the widget the card each time it changes (`updateSnapshot`), from `useBoard`.
  A widget shows what it was last given: nothing is fetched.
- What the widget keeps is a copy of the card in the App Group, on the phone. Nothing new
  leaves the phone. A card's words show on the Lock Screen if the person puts it there.

## Not decided

- Whether the medium one shows the latest daub or friends' news (friends' news would be as
  old as the last time the app was open, unless a push refreshes it).
- Whether the large one is worth having.
- A friend's card as a widget.
