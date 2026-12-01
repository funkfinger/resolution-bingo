# Growing board

Status: built, looked at in a browser at three phone sizes in light and dark,
not yet on a device.

## User stories

- As someone with a tall phone, my card uses the screen instead of leaving a
  blank strip under it.
- As someone reading my card, I can read my goals: words are not broken in
  the middle, and a goal is only cut off when it truly cannot fit.

## What done looks like

- In the grid view the card fills the space between the header (banner, title,
  count line) and the hint above the bottom menu. Squares may be taller than
  they are wide.
- A square is never taller than 1.5 times its width. On a window taller than
  that allows, the card stops growing and sits under the header; the space
  left over is below it.
- A square is never shorter than 0.75 times its width. On a window shorter
  than that allows (wide and short), the card gets narrower and is centred,
  so it never runs under the hint.
- The goal's type size comes from the square's real size and the goal's own
  words: the largest of 18 to 12pt at which every word fits across the square
  and the lines fit down it. Only when a single word is too wide at 12pt does
  it go smaller, down to 9pt. A goal that still does not fit is set at 12pt
  and cut off with an ellipsis after as many lines as the square holds.
- A goal's lines take no more than nine tenths of the blot's height, so it
  looks the same before and after it is daubed.
- The dauber blot stays close to round: it grows with the square but is never
  more than 1.25 times as tall as it is wide, centred on the square.
- Empty, free, done, a completed line and the BINGO! / BLACKOUT! sign all
  work as before. The sign is centred on the card, not on the space around it.
- The list view is unchanged.
- The introduction's pictures keep square squares. The shape belongs to
  whoever draws the card: the board screen measures its space, `CardPiece`
  stays square.

## How it is built

- `src/components/card-layout.ts` (`cardLayout`): from the space available, the
  card's size and one square's size. Pure, tested.
- `src/components/square-text.ts` (`squareTextFit`): from a goal and a
  square's size, the type size and line count. Pure, tested. Widths are
  estimated from the letters, since text cannot be measured before it is
  drawn; the estimate leans about 3% wide so a word is not broken.
- `BoardGrid` measures the space it is given and draws the card at the size
  `cardLayout` returns. Until it has been measured it draws nothing visible.

## Not done

- Not seen on a device. Letter widths come from the Barlow Condensed font
  file and were checked in a desktop browser; iOS may set the type a little
  differently.
- A word longer than about 14 letters still breaks on a narrow phone.
- The room was measured in a browser with the viewport shortened by an
  iPhone's safe areas; a real phone may differ by a few points.
- If iOS draws percentage corner radii differently on a blot that is not
  round, the blot's outline will differ from the browser's.
- Square text still does not follow Dynamic Type.
