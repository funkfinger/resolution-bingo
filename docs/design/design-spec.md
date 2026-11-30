# Resolution Bingo: visual style spec ("Vintage card")

Response to `docs/design/design-brief.md`. Created with Claude Duet AI, 2026-11-30.

Design canvas (private to Jay, live artboards): https://claude.ai/artifact/URi8ts1gYD33rpvQfVAFEv

Status: the board, square states, both themes, text sizing, free squares and celebration motion are decided. Cheers, app icon, wordmark and supporting screens are **not designed yet** (see the last section). Contrast pairs were chosen to clear WCAG AA by estimate; they have not been run through a checker.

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
- On a friend's board the rules use `friendInk`; goal text uses `friendInk` in light and `squareText` in dark; the blot uses `friendDone` with `doneText`.

## Typography

| Role | Face | Size / weight |
|---|---|---|
| Banner letters "BINGO" | Alfa Slab One | 76pt |
| Bingo / blackout message | Alfa Slab One | 34pt, rotated -3° |
| Banner sub-line | Barlow Condensed 700 | 13pt, caps, tracking 0.14em |
| Square goal text | Barlow Condensed 600 (700 on a bingo line) | 12 to 18pt by length, line height 1.05 |
| Hint / body | Barlow Condensed 500 | 15pt |
| "FREE" label | Barlow Condensed 700 italic | 11pt, tracking 0.12em |

Both faces are on Google Fonts. A full type scale for supporting screens is not defined yet.

### Square text sizing and truncation

Size is picked from the goal's character count; longer goals are cut off with a tail ellipsis.

| Goal length | Size | Max lines |
|---|---|---|
| Up to 12 | 18pt | 2 |
| 13 to 28 | 15.5pt | 3 |
| 29 to 44 | 13.5pt | 3 |
| 45 to 60 | 12pt | 4 |

In React Native: `numberOfLines` + `ellipsizeMode="tail"`. A truncated goal must be readable in full elsewhere: hold-to-edit on your own board, tap or hold on a friend's board (not designed yet).

Dynamic Type recommendation (not yet reviewed with Jay): square text stays on this table because the box is fixed; the full-goal view, headings and body scale normally.

## The card

- Screen side margin 21pt. At 390pt wide the card is 348pt; at 375pt it is 333pt.
- The grid is drawn as squares on a `squareBorder`-coloured backing: 4pt outer rule, 3pt rules between squares. Square corners are not rounded.
- Squares are about 65.6pt at 390pt wide and 62.6pt at 375pt, with 5pt inner padding. Text is centred both ways.
- Banner above the card: horizontal stripes 2pt `squareBorder` / 2pt `background`; five letters in a 5-column grid aligned to the board's columns.
  - Light: paper-coloured letters, red 4pt offset shadow plus 2pt outline.
  - Dark: green (`background`) letters, cream offset shadow and outline.
- Sub-line under the banner, e.g. `MY YEAR • 2027 • 7 DONE • 1 BINGO`. The done count excludes free squares.
- Below the card: the bingo message when there is at least one line ("That's a bingo!", or "N bingos!"), then the hint "Tap a goal to daub it done. Hold to edit."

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
| Friend's square | As above in the friend ink; read-only |

Dauber blot: inset 2pt from the square's edges, corner radii 46% / 42% / 47% / 41%, rotated per square by index mod 4 through -8°, 5°, 12°, -4°.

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
3. Three or four ink specks flick outward and fade over 300 ms.

Reduced motion: blot cross-fades in over 150 ms. Haptic stays.

**Bingo**

1. The fifth dauber lands as above; the line starts 200 ms after it settles.
2. `bingo` fills in behind the daubers one square at a time along the line, 60 ms apart.
3. Each dauber bounces to 108% as the sweep passes. The message stamps in from 130%. Confetti burst, 600 ms. Medium haptic.

Reduced motion: all five squares fade to `bingo` together over 200 ms; message fades in.

**Blackout**

1. The last dauber lands.
2. `bingo` floods every remaining square row by row from the top, 80 ms per row.
3. The five banner letters hop in turn, left to right. Full-screen confetti for 1.5 s. Success haptic.
4. Rest state: the whole card stays `bingo` behind its daubers, with "Blackout!" below the board.

Reduced motion: the card fades to `bingo` in 300 ms and the message appears.

## Not designed yet

- Cheers: the canvas shows a provisional heart-and-count pill on a square's bottom-left corner. Emoji-style reactions and the activity list are still to do.
- App icon and wordmark options.
- Supporting screens: goal editor sheet, first launch, sign-in, friend's board, friends' recent completions.
- Type scale for those screens; spacing and radius tokens beyond the card.
- Dark-theme frames of the celebrations (motion is the same; colours follow the tokens).

## Superseded

Directions A (Stamp card), B (Sticker night) and C (Block party) on the canvas were not chosen. The cocoa dark background was replaced by bottle green.
