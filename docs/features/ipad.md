# iPad

Status: first slice built (portrait; a phone-wide column, wider for the board).
In the build started 2026-12-01; seen in an iPad simulator, not on a real iPad. Asked for by Jay on 2026-12-01.

## Who it is for and why

Someone who opens the app on an iPad: at home on the sofa, or because the iPad
is the device they plan their year on. Until now the app was iPhone-only, so an
iPad ran it as a small phone app scaled up, with soft type and black bars. The
card is the whole product; it should look as crisp there as on a phone.

## User stories

- As someone with an iPad, the app runs as a real iPad app, sharp and using
  the whole screen, not a scaled phone app.
- As someone looking at my card on a big screen, the card stays a comfortable
  size; it does not grow to fill a 13-inch screen.
- As someone using any screen of the app in portrait, I can do everything I
  can on a phone: the introduction, the board and the list, editing a goal,
  Connect!, Friends and Account.
- As someone on any iPad, nothing is cut off, stretched or left stranded at
  one edge.

## What done looks like

- The App Store offers the app for iPad, and it opens full screen at the
  iPad's own resolution.
- On a window wider than the biggest phone (440pt), every screen lays out as
  it would on that phone and sits in the middle. The card is at most 398pt
  wide, so squares and their text are the sizes the design was drawn for.
  The background colour and the bottom menu's bar still run edge to edge.
- On a phone nothing changes.
- Each screen has been looked at on an iPad in portrait, light and dark.

## Built so far (slice 1)

- `ios.supportsTablet` is on in `app.json`. This needs a new TestFlight build.
- `src/layout.ts`: `PHONE_WIDTH`, `wideMargin` and `useWideMargin`. Each screen
  adds the wide margin to its own side padding: the board, the introduction
  (splash and pages), Connect!, Account, Friends, the goal editor, and the
  items of the bottom menu.
- The board is the exception: `boardColumn` / `useBoardMargin` give it a column
  half as wide as the window is high (590pt on an 11-inch iPad in portrait), so
  the growing card reaches the bottom of the screen. Its squares are then wider
  than on a phone; the goal text keeps its phone sizes.
- Tests: `src/layout.test.tsx` and `src/components/wide-screen.test.tsx`.

## Seen and not seen

Seen on 2026-12-01, in the web build only, in headless Chrome at 834x1194
(an 11-inch iPad in portrait) and 1133x744 (an iPad mini on its side), dark
theme: the splash, the four introduction pages, the empty board, the goal
editor, a row of goals, the BINGO! sign, the list, and Connect! signed out.
Everything sat in a 440pt column in the middle; the card measured 390pt
across with squares about 76pt; square text, the banner, the title, the count
line and the sign looked as they do on a phone. On the tall screen the board
and Connect! sit at the top with empty paper below. At 1133x744 the board,
hint and menu all fitted, with about 40pt to spare before the status bar and
home indicator are counted.

Not seen: anything in an iPad simulator or on an iPad (the simulator could
not be opened in the session that built this); a real build, which is the
only place `supportsTablet` takes effect; the light theme; Friends and
Account (they need a signed-in person); the keyboard over the goal editor;
rotation, Split View and Slide Over.

## Not decided

See `../open-questions.md`, "iPad".

- **Landscape.** An iPad build can be turned on its side whatever `app.json`
  says about orientation (see decisions). The column still centres, but on the
  shortest iPads the card, banner and menu may not all fit the height.
- **Split View, Slide Over and resizable windows.** The app does not opt out,
  and from iOS 27 it could not. Narrow windows get the phone layout; very
  short ones have not been designed.
- **A bigger card.** A phone-sized card on a 13-inch screen leaves a lot of
  empty paper around it. Scaling the card up needs square text that scales
  with it (`src/components/square-text.ts`) and a look from design.
- **Board and list side by side** on a wide screen, instead of the switch.
- **iPad screenshots for the App Store.** Apple asks for 13-inch iPad
  screenshots once the app supports iPad.
- The design spec has no tablet artboards.

## Suggested slices

1. (Done) Tablet support on, everything in a phone-wide column.
2. Look at it on a real iPad from a TestFlight build; fix what that shows.
   Make the board fit short windows (landscape on a small iPad), by capping
   the card to the height left over.
3. iPad App Store screenshots.
4. With design: a larger card with scaled square text, and whether a wide
   screen shows the board and the list together.
