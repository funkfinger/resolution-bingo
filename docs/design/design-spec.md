# Resolution Bingo: visual style spec ("Vintage card")

Response to `docs/design/design-brief.md`. Created with Claude Duet AI, 2026-11-30; updated the same day and on 2026-12-01 (splash and onboarding) with the list view, goal editor, bottom menu, the bingo sign, the board title and the board screen's darker background.

Design canvas (live artboards; build from the ones titled "D ·", the rest are rejected directions and experiments): https://claude.ai/artifact/URi8ts1gYD33rpvQfVAFEv

Status: the board, square states, both themes, text sizing, free squares, celebration motion, the list view and the goal editor are decided. Cheers, app icon, wordmark and the remaining screens are **not designed yet** (see the last section). The list view, goal editor and bingo sign are drawn in the light theme only. Contrast pairs were chosen to clear WCAG AA by estimate; they have not been run through a checker.

## Direction

A vintage printed bingo card: one ink colour on aged paper, a striped banner with slab letters, a tight ruled grid. Marking a goal done drops a bingo dauber blot on it. A completed line turns mustard behind the daubers.

## Colour tokens (`src/theme.ts`)

Keys added to the brief's list: `squareText`, `squarePressed`, `accentText`, `friendInk`, `friendDone`.

```ts
export const light = {
  background: '#F3E9D2',
  text: '#2A1A14',
  textMuted: '#6B4A3F',
  square: '#F3E9D2',
  squareBorder: '#B3261E',
  squareText: '#B3261E',
  squareEmptyText: '#A14A40',
  squarePressed: '#E6D9BC',
  done: '#B3261E',
  doneText: '#F3E9D2',
  bingo: '#E9B44C',
  bingoText: '#2A1A14',
  accent: '#B3261E',
  accentText: '#F3E9D2',
  friendInk: '#1F4E79',
  friendDone: '#1F4E79',
  overlay: 'rgba(42, 26, 20, 0.5)',
};

export const dark = {
  background: '#12332B',
  text: '#F0E2C4',
  textMuted: '#C4CDB4',
  square: '#12332B',
  squareBorder: '#F0E2C4',
  squareText: '#F0E2C4',
  squareEmptyText: '#C4CDB4',
  squarePressed: '#1B4439',
  done: '#FF6A4D',
  doneText: '#0B241E',
  bingo: '#E9B44C',
  bingoText: '#2A1A14',
  accent: '#FF6A4D',
  accentText: '#0B241E',
  friendInk: '#6FA8DC',
  friendDone: '#6FA8DC',
  overlay: 'rgba(0, 0, 0, 0.6)',
};
```

Notes:

- `done` is the dauber blot colour, not a square fill. `doneText` is the goal text sitting on the blot.
- `bingo` is the square background behind the blot on a completed line. `bingoText` is only used on free squares in a completed line (they have no blot).
- Dark `done` (tomato) is the current default, not final. Hot pink `#FF6FA3` and turquoise `#3FD9C4` are the alternatives under consideration; all three take `doneText` `#0B241E`.
- On a friend's board only the blot differs: `friendDone` (`#1F4E79` in both themes) with `friendDoneText` (`#F3E9D2`). Rules and goal text are the card's own. Changed by Jay on 2026-12-03 (see decisions); `friendInk` below is no longer in the app.

## Typography

| Role | Face | Size / weight |
|---|---|---|
| Banner letters "BINGO" | Alfa Slab One | 76pt |
| Bingo / blackout sign | Alfa Slab One | 54pt ("BINGO!"), 34pt ("BLACKOUT!"): about 220pt wide each, so stripes show either side in the 300pt sign. A phone draws the face about a tenth wider than a browser; at 64pt "BINGO!" lost its "!" on a phone (2026-12-13) |
| Banner sub-line | Barlow Condensed 700 | 13pt, caps, tracking 0.14em |
| Square goal text | Barlow Condensed 600 (700 on a bingo line) | 12 to 18pt, fitted to the square; line height 1.05 |
| Hint / body | Barlow Condensed 500 | 15pt |
| "FREE" label | Barlow Condensed 700 italic | 11pt, tracking 0.12em |

Both faces are on Google Fonts. A full type scale for supporting screens is not defined yet.

### Square text sizing and truncation

Changed 2026-12-01 with the growing board (`docs/features/growing-board.md`); the table of sizes by character count that stood here is gone.

The size is fitted to the square as it is drawn, not looked up from the goal's length: the largest whole size from 18 down to 12pt at which no word is wider than the square and the lines fit down it. Rules:

- A word is never broken to make a goal fit. If one word is too wide at 12pt the goal goes smaller, to 11, 10 or 9pt, and no further.
- A goal that fits at no size is set at 12pt and cut off with a tail ellipsis after as many lines as the square holds. On an iPhone 17 that is five lines of 12pt, about 60 characters, which is the editor's limit, so truncation is now rare there; an iPhone SE still holds four.
- The lines take no more than nine tenths of the dauber blot's height, so a goal looks the same before and after it is daubed.
- Widths are estimated from Barlow Condensed Bold's letter widths (bold, so a goal does not re-wrap when its line completes). The arithmetic is `squareTextFit` in `src/components/square-text.ts`.

In React Native: `numberOfLines` + `ellipsizeMode="tail"`. A truncated goal must be readable in full elsewhere: the square's details on your own board (tap the square; built without a design, see `docs/features/square-details.md`), tap or hold on a friend's board (not designed yet).

Dynamic Type recommendation (not yet reviewed with Jay): square text stays fitted to the box; the full-goal view, headings and body scale normally.

## The card

- Screen side margin 21pt. At 390pt wide the card is 348pt; at 375pt it is 333pt.
- **The card grows to fit the screen; squares need not be square** (Jay, 2026-12-01). In the board view the card is as tall as the space between the count line and the hint. A square is at most 1.5 times as tall as it is wide: the tallest iPhone gives about 1.4, so every phone's card fills its space, and anything taller (an iPad column, a browser window) stops there with the spare space below the card. Where there is too little height for squares three quarters as tall as wide, the card gets narrower and is centred. Pictures of a card (the introduction) keep square squares. The arithmetic is `cardLayout` in `src/components/card-layout.ts`.
- The grid is drawn as squares on a `squareBorder`-coloured backing: 4pt outer rule, 3pt rules between squares. Square corners are not rounded.
- Squares are about 65.6pt wide at 390pt and 62.6pt at 375pt, with 4pt inner padding (5pt was specified; 4pt is what was built). Their height is about 67pt on an iPhone SE, 92pt on an iPhone 17 and 107pt on an iPhone 17 Pro Max, as measured in a browser at those sizes. Text is centred both ways.
- Banner above the card: horizontal stripes 2pt `squareBorder` / 2pt `background`; five letters in a 5-column grid aligned to the board's columns.
  - Light: paper-coloured letters, red 4pt offset shadow plus 2pt outline.
  - Dark: green (`background`) letters, cream offset shadow and outline.
- Sub-line under the banner, e.g. `MY YEAR • 2027 • 7 DONE • 1 BINGO`. The done count excludes free squares.
- Below the card: the hint "Tap a goal to see it, and to daub it done." (2026-12-06, when the hold went; from 2026-12-03 "Tap a goal for details. Hold to daub it done.", when a tap stopped daubing; before that "Tap a goal to daub it done. Hold for details."), then the Board / List switch and the print button. There is no bingo message under the board; a bingo is announced by a sign over the board (see Celebrations) and counted in the sub-line.

## Square states

| State | Appearance |
|---|---|
| Empty | `square` fill, a 20pt plus icon (2pt stroke, round caps) in `squareEmptyText` |
| Goal, not done | `square` fill, text in `squareText` |
| Done | Dauber blot behind the text in `done`; text in `doneText` |
| Done, in a bingo line | Same blot and text; square background becomes `bingo`; text weight 700 |
| Free | "FREE" over a 32pt nautical star, in `squareText`; no blot |
| Free, in a bingo line | Background `bingo`, label and star in `bingoText` |
| Pressed | Scale 0.93, fill `squarePressed` |
| Friend's square | As above with a blue blot; read-only |

Dauber blot: inset 2pt from the square's sides, corner radii 46% / 42% / 47% / 41%, rotated per square by index mod 4 through -8°, 5°, 12°, -4°. On a tall square it is centred and at most 1.25 times as tall as it is wide, so it stays a blot and does not become a stripe; on a square square that is the old 2pt inset all round. The plus of an empty square and the free square's label and star keep their sizes and sit in the middle.

State never relies on colour alone: done adds a round blot shape, bingo adds heavier text and a background change, free has its own label and star.

There is no badge on bingo lines (a star and a ribbon were tried and removed).

### Nautical star (free square)

```svg
<svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32"><path d="M16.0 1.5L19.29 11.47L29.79 11.52L21.33 17.73L24.52 27.73L16.0 21.6L7.48 27.73L10.67 17.73L2.21 11.52L12.71 11.47Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"></path><path d="M16 16L16.0 1.5L19.29 11.47ZM16 16L29.79 11.52L21.33 17.73ZM16 16L24.52 27.73L16.0 21.6ZM16 16L7.48 27.73L10.67 17.73ZM16 16L2.21 11.52L12.71 11.47Z" fill="currentColor"></path></svg>
```

### Free squares: behaviour

Behaviour is already settled in `docs/decisions.md` (2026-11-30, "How free squares work") and built in `src/board/board.ts`; the design follows it:

- Any square can be free, with no limit on how many. It is a choice made in the square editor.
- A free square counts toward lines but cannot be completed, so it is not tappable as "done" in play.
- Free squares are not goals: the count shrinks ("4 of 24 done") and a blackout is every goal square done.
- A line of nothing but free squares is not a bingo, so no celebration fires for it.

This look answers the open question "Design should give it its own look". Whether friends can cheer a free square is still open.

## Celebrations

Mustard and the dauber do all three; a blackout is the bingo sweep applied to the whole card. Confetti uses card colours only (`done`, `bingo`, `background`).

**Square done**

1. Press: scale to 0.93 and `squarePressed`, about 80 ms.
2. On release the blot drops from 125% to 100% on a spring, fading in over 180 ms; text flips to `doneText` halfway. Light haptic.
3. Six ink specks (5 to 7pt) flick outward past the square's edge and fade over 420 ms. (First drawn as three or four over 300 ms; too hard to see on a phone, Jay, 2026-12-12.)

Reduced motion: blot cross-fades in over 150 ms. Haptic stays.

**Bingo**

1. The fifth dauber lands as above; the line starts 200 ms after it settles.
2. `bingo` fills in behind the daubers one square at a time along the line, 60 ms apart.
3. Each dauber bounces to 108% as the sweep passes. A roll of five heavy taps, 80 ms apart, one for each square (2026-12-13; one medium tap was too light on Jay's phone).
4. A "BINGO!" sign pops in over the centre of the card, rocks side to side, and fades after about 2.6 s. Confetti falls across the board while it is up. Nothing is left under the board.

The sign: 300pt wide, striped like the banner (2pt `squareBorder` / 2pt `background`), 4pt `squareBorder` border, hard shadow 8pt below at 25% black, letters as on the banner. It does not take touches. Rocking, as keyframes over 2.6 s: in from 30% scale at -8°, overshoot to 112% at 7°, then -6°, 6°, -5°, 3°, settling to 0° while fading out over the last fifth. Confetti: about 20 small rectangles (6 to 9pt) in `done`, `bingo` and `text`, falling roughly 430pt over 1.7 s with staggered starts.

Reduced motion: all five squares fade to `bingo` together over 200 ms; the sign fades in and out without rocking; no confetti.

**Blackout**

1. The last dauber lands.
2. `bingo` floods every remaining square row by row from the top, 80 ms per row.
3. A "BLACKOUT!" sign pops over the board and rocks like the bingo sign while the five banner letters hop in turn, left to right. Full-screen confetti for 1.5 s. A roll of ten heavy taps, 80 ms apart, then the success haptic.
4. Rest state: the sign fades; the whole card stays `bingo` behind its daubers.

Reduced motion: the card fades to `bingo` in 300 ms; the sign fades in and out.

## Shared header (board and list views)

Both views share one header, as already decided in `docs/decisions.md` ("The header follows the list view artboard"). This adds a board title to it and enlarges the count line. It replaces that decision's "No title and no year".

From the top:

1. **Banner.** The smaller "BINGO" banner (44pt letters), unchanged.
2. **Board title**, new. One line, Barlow Condensed 700, 30pt, line height 1.05, left-aligned, in `squareText`. Example: "Funkfinger's Goals 2026". It is an editable field for the board: the whole line is the tap target (at least 44pt tall) with an 18pt pencil icon at its right end. Longer titles are cut off with a tail ellipsis; about 28 characters fit at 375 to 390pt wide, so a limit near 30 is suggested. What the title defaults to on a new board, and where it is stored, are not decided.
3. **Count line and switch.** The count on the left ("6 OF 24 DONE • 1 BINGO"), now caps 15pt 700 with 0.08em tracking (was 13pt), and the Board / List switch on the right. If the two do not fit on one line, the switch wraps below the count.

Board / List switch: two segments on a `squareBorder` backing with 2pt rules, 44pt tall, at least 56pt wide with 10pt side padding, caps 15pt 700. Selected is `accent` fill with `accentText`; the other is `background` with `squareText`. In dark that makes the selected half tomato with dark text; Jay has not reviewed the dark version.

The count is "N of M done", where M is the number of non-free squares, in both views.

On the canvas the two card artboards still show the larger 76pt banner. That is a leftover; the 44pt banner is the decided one.

## List view

The same card as a ruled list, one row per square, in board order.

- One continuous ruled block: `squareBorder` backing, 4pt outer rule, 3pt rules between rows. No gap every five rows.
- Each row is at least 48pt tall: a 48pt-wide number tile (Alfa Slab One 20pt), a 3pt rule, then the goal (Barlow Condensed 600, 18pt). Goal text wraps here and is never cut off, so this is where a shortened goal can be read in full.
- The header above the list is shared with the board view: see "Shared header" below.
- **Darker screen background.** The screen behind the card is a darker tan, `#E4D5B5` in light, in both the board view and the list view, so the squares and rows read as lighter paper on a darker card. (An earlier version of this spec said the list view only; that was a miscommunication, corrected by Jay on 2026-12-01.) Square and row fills do not change: they stay `square` and `bingo`. The banner's light stripes and letters, the unselected half of the switch and the bottom menu bar also stay `background`. Suggested token: `backgroundDeep`. The dark-theme value has not been chosen. The count line in `accent` is close to the AA minimum on this tan by estimate, so do not go darker without darkening that text.

| Row state | Appearance |
|---|---|
| Empty | Bold "Add a goal" in `accent`, a solid 22pt `accent` tile with a plus, and a 2pt dashed `accent` outline inset 6pt in the row |
| Goal | Text in `squareText` |
| Done | Dauber blot on the number tile (number in `doneText`), small caps "DONE" at the right |
| In a bingo line | Row background `bingo`, text `bingoText` at 700; blot stays |
| Free | Nautical star and italic "Free square"; `bingo` background when in a completed line |

## Goal editor

A ruled paper card over the `overlay` scrim: 4pt `squareBorder` border, square corners, 24pt from the screen edges, placed high enough to clear the keyboard.

- **Header is the Goal / Free choice.** Two equal halves, 60pt tall, Alfa Slab One 24pt: a pennant flag with "GOAL", the nautical star with "FREE". The selected half is `accent` fill with `accentText`; the other is `background` with `accent`. There is no separate title.
- **Goal line.** Small caps "GOAL" label with a character count at the right ("33 of 60"), then a write-in line: no box, a 3pt `squareBorder` rule under 22pt text in `text`.
- **With FREE selected** there is no field to type in: the label, the count and the box give way to a single nautical star, centred, in the same height so the card does not jump. A goal typed so far is kept out of sight; switching back to GOAL restores it. The goal is only dropped on Save.
- **Buttons.** Cancel and Save side by side, equal width, 48pt tall, caps 17pt 700. Cancel is outlined (3pt `accent` border, `accent` text); Save is `accent` fill with `accentText`. From 2026-12-08 (Jay) every button has the 3pt `squareBorder` rule round it, the filled one too, as round a chosen segment on Account: cream round coral in dark, and no change in light, where the rule and the fill are the same red. A section's box on Account and Friends (`SectionBox`) is square with a 2pt `squareBorder` rule; buttons and switches keep 3pt (Jay, 2026-12-08: sections 2pt, buttons 3pt). An outlined button, the unselected halves of a switch and an empty checkbox rest on `backgroundDeep`; a pressed outlined button lightens to `background`.
- **Give me an idea.** A bordered button with a light bulb, centred in a bar pinned above the system keyboard (52pt bar, 3pt `squareBorder` top rule). Not drawn while FREE is selected, when there is no keyboard. Not yet drawn: a fallback for when no on-screen keyboard is showing (e.g. `npm run web`); suggested is a light-bulb button at the end of the goal line.

## Bottom menu

The canvas list view shows a bottom bar with Board, Friends and Account. Those three items were a placeholder: the menu's items and the Connect! screen are as decided in `docs/decisions.md` ("A bottom menu; signing in lives behind Connect!"). Only the styling carries over: `background` bar with a 3pt `squareBorder` top rule, equal-width items 60pt tall with a 22pt line icon over a caps 13pt 700 label; the current item is `accent` with a 4pt `accent` bar along its top edge, the others `textMuted`. Sign in with Apple does not appear on the board or list screens.

## Splash and onboarding

A first pass, drawn in the light theme only. Artboards on the canvas: "D · Splash" and "D · Onboarding 1" to "4". Shown to someone opening the app for the first time, before the board. Stories are in `docs/features/new-board-onboarding.md`.

### Rule for building these: reuse, do not redraw

Everything on these screens that shows a board element must be drawn with the same components and styles the board itself uses: the striped banner and its outlined slab letters, squares in every state (goal, empty, free with the nautical star, done with the dauber, bingo), the ruled grid, the BINGO! sign, the cheer pill, and the outlined and filled buttons. Do not make onboarding-only copies with their own colours, sizes or shapes. The test: if the board's style changes later, the onboarding illustrations change with it and nobody has to edit them.

The artboards are a guide to layout and content, not to exact measurements. Where an artboard and the existing component disagree (letter spacing, outline width, square padding), the existing component wins. In particular the letters on the splash artboard are not spaced accurately; lay them out with the banner's own letter layout.

### Splash

- Full-screen stripes in `squareBorder` and `background`. The artboard uses 3pt stripes, slightly heavier than the banner's 2pt, because fine stripes over a whole screen can shimmer; adjust on a device if needed.
- Above it, the Funkfinger logo (`assets/images/funkfinger_logo.svg`, drawn by `FunkfingerLogo` in `squareText`), 96pt tall on its own ruled paper plate (4pt `squareBorder` border, 14pt padding). Added 2026-12-12 at Jay's request; it is the maker's mark, not the title. The same logo, 56pt in `textMuted`, sits over the version line at the foot of Account and Connect!.
- A ruled paper plate (4pt `squareBorder` border, `background` fill) reading "FUNKFINGER'S RESOLUTION" in caps, Barlow Condensed 700, about 24pt, 0.16em tracking, in `squareText`.
- Below it, the five letters B I N G O at large size (about 92pt on the artboard) in the banner's outlined style.
- Motion: each letter floats up and down about 12pt either side of its rest position, 1.4 s each way, easing in and out, forever; each letter starts 0.18 s after the one before it, so the word moves as a slow wave. Reduced motion: the letters stay still.
- A "Next" button pinned near the bottom: full width inside the 21pt margins, 56pt tall, `accent` fill with `accentText`, with a 4pt `background` border and a thin `squareBorder` line outside it so it reads against the stripes.
- The wording "Funkfinger's Resolution" over "BINGO" is Jay's. The app's name in `src/app-name.ts` is "Funkfinger Bingo"; whether the two should match is his call.

### Onboarding screens

Four screens with the same layout, top to bottom: "Skip" at the top right; a 300pt-tall striped panel holding a small illustration made of real board elements; a headline (Alfa Slab One, about 34pt, `accent`); body copy (Barlow Condensed 500, about 21pt, `text`); four progress squares (12pt, 2pt `accent` outline, the current one filled); a full-width "Next" button (52pt, `accent` fill).

| # | Headline | Body | Illustration |
|---|---|---|---|
| 1 | Fill your card | Twenty-five squares for things you'd enjoy this year. Big, small or silly. Stuck on one? Ask for an idea, or make it a free square. | A 3 by 2 piece of the grid: goals, one empty square, one free square |
| 2 | Did the thing? Daub it. | Tap a square and mark it done. There are no deadlines and nothing to keep up with. Your card waits for you. | Three squares in a row, the middle one daubed |
| 3 | Five in a row is a bingo | Across, down or corner to corner. Free squares count. Fill the whole card and that's a blackout. | A completed line of five with the BINGO! sign tilted over it |
| 4 | Better with friends | Connect to keep your card safe on all your devices, see friends' cards and cheer each other on. Or skip it. Your card works fine without. | Two small cards side by side, one in `friendInk`, with a cheer pill |

- Skip goes straight to the board from any of the first three screens.
- The last screen has no Skip. It ends on two equal-width buttons, "Not now" (outlined) and "Connect!" (filled), so declining is as easy as accepting. "Connect!" opens the existing Connect! screen.
- The copy was written by Claude to the brief's tone and has not been reviewed line by line by Jay.

Not decided: whether a new year's board shows the same screens or a shorter set; whether screens 2 and 3 should merge; dark-theme versions.

## Not designed yet

- Cheers: the canvas shows a provisional heart-and-count pill on a square's bottom-left corner. Emoji-style reactions and the activity list are still to do.
- App icon and wordmark options.
- Supporting screens: friend's board, friends' recent completions. (Connect! and Account are built in the app without artboards.)
- Dark-theme versions of the list view, goal editor, bottom menu and bingo sign (the canvas has the sign in dark on the dark card; the rest follow the tokens).
- The board card artboards with the bottom menu and the 44pt banner in place (they now have the title and switch, but predate the other two).
- The dark value for the board screen's darker background (both views).
- Type scale for those screens; spacing and radius tokens beyond the card.
- Dark-theme frames of the celebrations (motion is the same; colours follow the tokens).

## Superseded

Directions A (Stamp card), B (Sticker night) and C (Block party) on the canvas were not chosen. The cocoa dark background was replaced by bottle green. A bingo message under the board was replaced by the sign over it. Showing B-I-N-G-O letters inside the daubers of a completed line was tried and dropped: a square in two completed lines would need two letters.
