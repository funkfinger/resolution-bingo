# The card as a picture

Status: first slice built, merged and published to build 17 (2026-12-06).
Jay tried it on his phone that day: "seems to work well". Not looked at: an
iPad, and the app in dark.

## Who and why

Someone who wants to show their card off in a message or a post. A link
(`share-board.md`) needs the other person to open a page; a picture is just
there in the conversation. It also needs no account and no server.

## User stories

- I can send a picture of my card from the app, to wherever the phone's share
  sheet goes: Messages, Photos, a post.
- The picture looks like my card: the banner, its name, how far I've got, my
  goals with their daubs, and my finished lines.
- It works whether or not I'm signed in.

## What done looks like (first slice)

- The share button under the card asks which: "A picture" or "A link". The
  link is what the button did before. With no server set up there is no link
  to offer, so the button goes straight to the picture.
- "A picture" opens the phone's share sheet with a PNG of the card.
- The picture: the striped BINGO banner, the board's name, the count
  ("7 of 24 done • 1 bingo"), the whole 5x5 card with square squares, and
  under it the app's name and `funkfinger.com/bingo`.
- It is the same size and shape on every phone and iPad, and in the grid or
  the list view: the card is drawn again for the picture, out of sight, from
  the board's own pieces (`CardPicture`, made of `BoardBanner` and
  `CardPiece`). It is not a screenshot.
- Done goals have their blot and finished lines are mustard, as on the phone.
  A free square has its star. An empty square is left blank, with no plus.
- The colours are the ones the app is showing: a dark card if the app is dark.
- Larger text sizes don't change it.
- If the picture can't be made, the app says so. Closing the share sheet
  without sending says nothing.
- In a browser there is no picture; the button opens the link's sheet.

## What is kept

Nothing new. The picture is a file made on the phone, in a temporary place
the phone clears, and handed to the share sheet. It goes only where the person
sends it. Nothing is sent to the server, so the privacy policy does not change.

## Needs

`react-native-view-shot` and `expo-sharing`, both in build 17. No native
change: it reaches build 17 over the air.

## How it is built

- `src/share/picture.ts` is the only file that talks to the two packages;
  everything else takes a `Picture`, so tests pass a fake.
- `src/components/card-picture.tsx` draws the card for the picture.
- `src/components/share-button.tsx` asks which, draws the card off the side of
  the screen while its picture is taken, and puts it away again.

## Not in this slice, and open

- Photos. The card on the phone doesn't draw them on its squares, so the
  picture doesn't either. Should a done goal with a photo show it, as the
  printed card does?
- Always light, like the printed card, instead of following the app?
- The words under the card: the app's name and `funkfinger.com/bingo` now.
  Something warmer, or an App Store address?
- A picture when a bingo happens ("Share it?" on the sign).
- The file's name in the share sheet is a string of letters and numbers.
  Something like "My bingo card" would be kinder.
- The share sheet's place on an iPad has not been looked at.
