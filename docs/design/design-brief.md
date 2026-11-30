# Design handoff: visual style for Resolution Bingo

For: Claude Design. From: the engineering side of this repo.
Goal of this round: a visual style for the app — not final screens for every
feature. We want a direction we can put in front of testers quickly.

## The product in one paragraph

A mobile app where you fill a 5x5 bingo board with fun things you'd like to do
this year ("try a pottery class", "see a comet", "karaoke night") and mark
them off as you do them. Completing a row, column or diagonal is a bingo.
Friends can see your board and cheer you on. People usually set it up around
New Year, resolution-style, but the items are treats, not chores.
"Resolution Bingo" is a working name and may change.

## Feeling

- **Playful and warm.** A game with friends, not a productivity tool.
- **Celebratory.** Finishing a square should feel good; a bingo should feel great.
- **Never guilt.** No streaks lost, no red overdue states, no nagging. An
  untouched board in March is fine.
- **Personal.** The board is yours; it should feel like something you'd show a friend.

Avoid: habit-tracker and to-do-app conventions (checklists, progress rings,
corporate blues), casino/gambling bingo imagery, and anything childish enough
that an adult wouldn't share it.

## Audience

Adults who like the idea of resolutions but not the pressure. Used in short
bursts: a longer session to set up the board, then a few seconds at a time to
mark something done or cheer a friend.

## What exists today

One screen, built with placeholder styling: [`current-board.png`](current-board.png).
The palette in it (cream background, yellow "done", pink "bingo") was picked
by an engineer in five minutes. Treat it as a wireframe, not a starting point.

Interactions today: tap an empty square to add a goal, tap a goal to mark it
done, hold to edit.

## What we need from you

1. **Colour palette**, light and dark, as named tokens (see "How it lands in
   code"). The app follows the system light/dark setting.
2. **Typography**: typeface(s) and a small scale. System fonts are free to
   ship; a custom display face is fine if it earns its place.
3. **The board square in every state** — this is the heart of the app:
   - empty (invites you to add a goal)
   - has a goal, not done
   - done
   - done and part of a bingo line
   - pressed
   - a friend's square (read-only), done and not done
4. **The board as a whole**: spacing, corner radius, how a completed line
   reads as a line, what a blackout (all 25 done) looks like.
5. **Celebration moments**: completing a square, getting a bingo, getting a
   blackout. Describe motion in words or frames; we'll implement it.
6. **Cheers**: how a friend's reaction (emoji-style) shows up on a square and
   in a simple activity list.
7. **App icon and wordmark** directions (two or three options).
8. **Supporting screens, lightly**: goal editor sheet, empty first-launch
   state, sign-in, a friend's board, a list of friends' recent completions.
   Rough direction is enough; the board comes first.

## Hard constraints

- **iOS first**, iPhone portrait only. Smallest target is 375pt wide.
- **The grid is always 5x5.** At 375pt wide a square is roughly 62pt across.
- **Goal text is user-written, up to 60 characters**, and has to be readable
  inside that square — expect 2 to 4 lines of small text. The design must work
  with "Nap" and with "Learn three chords on the ukulele". A style that only
  works with short labels won't survive real use.
- **State can't rely on colour alone.** Done vs not done vs bingo needs a
  second cue (icon, texture, weight) for colour-blind users.
- **Contrast**: text at WCAG AA (4.5:1) against its square in every state,
  light and dark.
- **Touch targets**: squares are the tap targets; nothing smaller than 44pt.
- **Dynamic Type**: headings and body text scale with the user's text size;
  say how square text should behave when it does.
- **Motion**: provide a reduced-motion alternative for celebrations.
- Built in React Native. Flat colours, borders, shadows, gradients, rounded
  corners and spring/timing animations are cheap. Confetti and Lottie-style
  animations are possible. Heavy blur and complex masks are costly — use sparingly.

## How it lands in code

Colours live in one file, `src/theme.ts`, as a light and a dark palette with
the same keys. Deliver tokens in this shape and we can drop them straight in.
Rename or add keys freely; just keep light and dark in step.

| Token | Used for |
|---|---|
| `background` | Screen background |
| `text` | Primary text |
| `textMuted` | Secondary text, hints |
| `square` | Square fill: empty or not done |
| `squareBorder` | Square outline |
| `squareEmptyText` | The "+" on an empty square, placeholders |
| `done` / `doneText` | Completed square fill and its text |
| `bingo` / `bingoText` | Square in a completed line and its text |
| `accent` | Primary buttons, the "Bingo!" message |
| `overlay` | Scrim behind the goal editor |

Also useful: spacing and corner-radius values, font sizes and weights by role
(screen title, square text, body, caption), and any icons as SVG.

## Still undecided (design may have an opinion)

- The app's name.
- Whether the centre square is a free space or a 25th goal.
- Whether completing a square can carry a photo or note (later feature).
- Whether cheers are emoji only or include short comments.
- Whether boards can have themes the user picks, or one house style.

## Out of scope for this round

Android, tablet and landscape layouts; marketing site; onboarding
illustrations; notification design.
