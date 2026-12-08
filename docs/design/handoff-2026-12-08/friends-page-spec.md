# Friends page: bring it onto the design

Created with Claude Duet AI, 2026-12-08. For Funkfinger Resolution Bingo, from `funkfinger/resolution-bingo` at `main@4c479e8`. A spec only: nothing in the app has been changed. Mock-up: `friends-proposed.png` (light theme, phone width, sample data).

## Why

The Friends page is the one screen that looks like a generic settings page. Its section boxes are soft-cornered and unruled, where everything else in the app is square corners and red rules. The design spec lists the friends screens as "not designed yet", so this fills that gap from the rules the rest of the app already follows.

The boxes themselves stay: paper boxes on the darker page were Jay's decision on 2026-12-04 (`docs/decisions.md`). Only their shape and edge change.

## Changes

| # | What | Today | Proposed | Where |
|---|---|---|---|---|
| 1 | Section box corners | `borderRadius: 6` | Square | `section-box.tsx` |
| 2 | Section box edge | None | 3pt `squareBorder` rule, the same rule as round every button | `section-box.tsx` |
| 3 | "Your friends" | A ruled table inside a paper box | The table stands on the page by itself, with the "YOUR FRIENDS" label above it. It already has the card's 4pt rule, so a box round it is a frame in a frame | `friends-screen.tsx` |
| 4 | "Hear the cheers?" heading | Barlow 700, 22pt, in `text` | The small caps `label` in `squareText`, as the other three sections | `notifications-card.tsx` |
| 5 | "Add friend" button | Filled | Outlined. "Share my code" stays the one filled button that is always on the page | `friends-screen.tsx` |
| 6 | Disabled button | Filled red at half opacity, which reads as salmon | Falls out of 5: an outlined button at half opacity is a pale rule and pale label on paper, which stays in the palette | none beyond 5 |
| 7 | Code field placeholder | "AB12C D34EF" in `squareEmptyText`, which looks like a typed code | Words, not an example code: "Type their code", in `textMuted` | `friends-screen.tsx` |

No new colours, fonts or sizes. Spacing is unchanged: boxes keep 16pt padding and 12pt between them.

## What else this touches

`SectionBox` is shared, so changes 1 and 2 also apply to Account (saved and sign out, appearance, notifications, delete my account). That is intended: the same boxes should look the same on both pages. Worth a look at Account after the change, since it has more boxes stacked and the rules add weight.

In dark, `squareBorder` is cream, so the boxes get a cream rule on the green page. Not drawn; follows the tokens.

## Left for Jay

- Change 4 drops the large heading on the notifications prompt. If the prompt should stand out from the standing sections, keep the 22pt title and only square and rule its box.
- Change 7's wording is a suggestion.
- The empty state ("Nobody here yet...") would then sit on the page with no box. Either keep a box for the empty state only, or let the sentence stand on the tan.

## Tests likely to need updating

`friends-screen.test.tsx`, `notifications-card.test.tsx` and `account-screen.test.tsx`, where they look for `section-friends` or assert on button kinds.
