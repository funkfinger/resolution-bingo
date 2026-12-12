# My card on the Home and Lock Screens

Status: the native side is merged (2026-12-10, in trial build 20). The first slice is written
(2026-12-10): every size shows the card; a tap anywhere opens the app on the card. Tested
against a fake, and seen in the iPhone 17 simulator the same day (a Release build of this
branch, the sample card): small, medium and large in the gallery and on the Home Screen, light
and dark, and a tap on the large one opened the card. "next?" on the medium one was seen there on 2026-12-12. Not seen: the Lock Screen sizes, a
change on the card reaching the widget, a phone. A mock was drawn and shown to Jay on 2026-12-10 (three sizes and the Lock
Screen); he asked for it in 1.3.

## The first slice

- `src/widget/card-widget.ts` works out what the widget shows (`cardForWidget`): each square
  as empty, to do, done, free or on a finished line, the counts in words, and an open goal picked at random as "next?" (it stays until it is done).
- `src/widget/my-card.tsx` is the look: small (daubs and "10/24 · 1 bingo"), medium (the card
  beside the title, the counts and "next?"), large (the card with its goals), and the
  three Lock Screen sizes (a ring of done out of goals, the title and counts, one line). Light
  and dark follow the phone; colours are the card's, written out again inside the function.
- `src/widget/widget.ts` is the only file that touches it (`CardWidget`, `useCardWidget`): the
  board screen hands it the card when it loads and whenever what it shows changes.
- **The rule for `my-card.tsx`:** the widget runs the function as text on its own. It may use
  only its arguments, the `@expo/ui` pieces under their own names, and what it declares
  inside itself, with no comments inside (it is squashed onto one line). A constant from
  outside fails only on the phone, so tests can't catch it.
- Not yet: tapping a square in the large one to open that square (one `widgetURL` per widget;
  it needs `Link` per square), and a starting picture in the widget gallery.

## For the person

- **Small:** my card as daubs only (squares, blots, the free star, the bingo line in
  mustard) and "10 of 24 · 1 bingo".
- **Medium:** the same card beside "10 of 24 done", the bingo count and "next?": an open goal picked at random (Jay, 2026-12-12, in place of the latest daub).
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

- Whether the medium one later shows friends' news instead of "next?" (it would be as old
  as the last time the app was open, unless a push refreshes it).
- Whether the large one is worth having.
- A friend's card as a widget.
