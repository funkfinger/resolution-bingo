# Funkfinger Bingo: style consolidation map

Created with Claude Duet AI, 2026-12-08. Companion to `update-plan.md`, Phase 1. Read from `funkfinger/resolution-bingo` at `main@4c479e8`. A proposal only: nothing in the app has been changed.

How to read it: each table lists a proposed token, then every place in `src/components/` that would use it. **Shift** says what changes on screen if the merge is accepted; "none" means the value is already exactly that. Sizes are in points. Rows marked **look** are the ones worth checking by eye before agreeing.

Token names are suggestions.

## Summary

| | Today | Proposed | Places that shift |
|---|---|---|---|
| Text styles | 95 declarations, about 43 combinations | 32 named styles | 31 |
| Spacing | 19 distinct values | 9 steps plus the screen margin | 11 |
| Rule widths | 1, 2, 3, 4 | 4 named widths | 0 |
| Press and disabled opacity | 0.5, 0.6, 0.7, 0.8 | 2 values | 5 |

Every shift is 1 or 2 points of size, line height or spacing, or a small tracking change, except the few marked **look**.

## Text styles

### Display (Alfa Slab One)

| Token | Value | Used by | Shift |
|---|---|---|---|
| `sign` | 64 / 84 | `bingo-sign` letters | none |
| `signLong` | 40 / 84 | `bingo-sign` longLetters (BLACKOUT!) | none |
| `bannerLetter` | 44, scales with the card | `board-banner` letter | none |
| `headline` | 34 / 38 | `intro-screens` headline | none |
| | | `account-screen`, `connect-screen`, `friends-screen` title | line height set to 38 (was unset) |
| | | `build-note-gate` title | line height 40 to 38 |
| `code` | 34, tracking 2 | `invite-dialog` code, `friends-screen` code | none |
| `sheetTitle` | 26, tracking 1, caps | `share-button` title, `square-details` number | none |
| `editorKind` | 24, tracking 1 | `square-editor` kindText | none |
| `listNumber` | 20 | `board-list` numberText | none |

### Titles and labels (Barlow Condensed 700)

| Token | Value | Used by | Shift |
|---|---|---|---|
| `boardTitle` | 30 / 32 | `board-title` title, `card-picture` title | none |
| | | `friend-board` title | **look**: line height 44 to 32. The 44 is probably there to make a tap target; if so keep the height on the row, not the text |
| `dialogTitle` | 28 | `invite-dialog` title, `notifications-dialog` title | none |
| `cardTitle` | 22 | `notifications-card` title | none (single use; could fold into `dialogTitle` if you want one fewer) |
| `plate` | 24, tracking 3.8, caps | `intro-screens` plateText | none |
| `count` | 20 / 24, tracking 1.2, caps | `board-screen`, `card-picture`, `friend-board` progress | none |
| `button` | 17, tracking 1.7, caps | `action-button` label | none |
| | | `intro-screens` skipText | 16 to 17, tracking 1.6 to 1.7 |
| | | `card-picture` name | **look**: 18 to 17, tracking 1 to 1.7. This is on the shared picture of a card |
| `labelLg` | 15, tracking 1.5, caps | `segments` label | none |
| | | `square-details` status | tracking 1.4 to 1.5 |
| | | `invite-dialog` label | weight 600 to 700, tracking 1 to 1.5 |
| | | `share-button` chipText | weight 600 to 700, tracking 0 to 1.5 |
| `label` | 13, tracking 1.8, caps | `account-screen`, `connect-screen`, `delete-account`, `friends-screen`, `notifications-setting`, `square-details`, `square-editor`, `cheers` label; `friend-board` owner; `friends-table` column | none |
| | | `menu-bar` label | tracking 1.6 to 1.8 |
| | | `friends-table` chipText | **look**: tracking 0.5 to 1.8. A chip is narrow, so this may not fit |
| | | `board-list` cue ("DONE") | 12 to 13, tracking 1.4 to 1.8 |
| `link` | 17 | `friend-board` link, `friends-table` see, `notifications-setting` link, `square-editor` ideaText | none |
| | | `friend-board` back | 18 to 17 |
| `counter` | 16 | `cheer-pill` count | none |
| | | `cheers` count | **look**: 14 / 16 to 16. Check it still fits its pill |
| `freeLabel` | 11, tracking 1.3, italic | `square-tile` freeLabel | none |

Three places set weight 700 with no size of their own and stay as modifiers, not styles: `connect-screen` termsLink, `friend-safety` link (14 inside a 15pt note; drop the 14 so it inherits), and `board-list` heavy.

### Goals and emphasis (Barlow Condensed 600)

| Token | Value | Used by | Shift |
|---|---|---|---|
| `goalLarge` | 26 / 30 | `square-details` goal | none |
| `writeIn` | 22 | `square-editor` input | none |
| | | `friends-screen` input | none; its tracking of 2 stays as a local addition for typing a code |
| `emphasis` | 18 / 22 | `friends-screen` notice, `notifications-dialog` inList | none |
| | | `board-list` title (the goal on a list row) | line height 21 to 22 |
| | | `share-button` switchLabel | line height 23 to 22 |
| | | `friends-table` friend | line height set to 22 (was unset) |
| | | `cheers` who | **look**: 20 / 26 to 18 / 22 |
| `squareGoal` | 18 down to 12, line height 1.05, fitted | `square-tile` (via `square-text.ts`) | none |
| `quietLink` | 17 | `build-note-gate` quietLabel, `share-button` link | none |
| | | `square-photo` quietLabel | 16 to 17 |
| `meta` | 15, tracking 0.8 | `square-details` place | none |
| | | `card-picture` site | 16 to 15, tracking 0 to 0.8 |
| `metaSm` | 13, tracking 0.8 | `square-editor` count ("33 of 60") | none (single use) |

`board-list` free (700 italic, tracking 1.5, caps, no size) stays a modifier on `emphasis`.

### Copy (Barlow Condensed 500)

| Token | Value | Used by | Shift |
|---|---|---|---|
| `bodyLg` | 21 / 27 | `intro-screens` body | none |
| `body` | 19 / 24 | `account-screen`, `connect-screen`, `delete-account`, `friends-screen` body | none |
| `bodySm` | 18 / 22 | `invite-dialog` about, `notifications-card` about, `notifications-dialog` news and about | none |
| | | `build-note-gate` body, `share-button` words | line height 23 to 22 |
| | | `notifications-setting` about | 17 / 21 to 18 / 22 |
| | | `friend-board` note | 17 to 18 |
| `note` | 16 / 20 | `connect-screen` note | none |
| | | `square-photo` note | line height 21 to 20 |
| `hint` | 15 / 19 | `share-button` note | none |
| | | `board-screen` hint, `friend-board` hint, `friend-safety` note, `cheers` note, `friends-table` tell | line height set to 19 (was unset) |
| `fine` | 13 / 17 | `app-version` line | none |

### Left alone

- `cheers` emoji (26 / 32, no family): it sets emoji, not text.
- `friend-board` failed (size 15 only): a modifier on `note`; becomes `hint`'s size.

### If you would rather change nothing on screen

Keep every value and the list grows from 32 to about 43 styles, most of the extra ones used once. A middle path is to accept all the rows that are not marked **look** (26 small shifts) and keep the five **look** rows as their own styles for now.

## Spacing

Proposed steps, named by their value: `s2`, `s4`, `s6`, `s8`, `s10`, `s12`, `s16`, `s20`, `s24`, plus `screenMargin` (21).

This corrects the scale in the plan, which left out 6 and 10. Both are in real use.

| Today | Uses | Becomes | Shift |
|---|---|---|---|
| 0 | 6 | stays a literal 0 | none |
| 2 | 7 | `s2` | none |
| 4 | 17 | `s4` | none |
| 6 | 9 | `s6` | none |
| 8 | 14 | `s8` | none |
| 10 | 20 | `s10` | none |
| 12 | 34 | `s12` | none |
| 16 | 16 | `s16` | none |
| 20 | 6 | `s20` | none |
| 24 | 9 | `s24` | none |
| 21 | 4 | `screenMargin` (side padding on Account, Connect!, Friends and the intro) | none |
| 3 | 3 | `rule.inner`: these are gaps that draw the card's 3pt rules (`board-banner`, `board-list`) | none |
| 1 | 1 | stays a literal (`square-tile`, between FREE and the star) | none |
| 0.5 | 1 | stays a literal (print margin in `board-print.ts`, in inches) | none |
| 5 | 1 | `s4` (`intro-screens` splash button margin) | minus 1 |
| 9 | 1 | `s8` (`intro-screens` plate vertical padding) | minus 1 |
| 14 | 4 | `s12` (`invite-dialog` gap, `share-button` gap, `square-details` gap) | minus 2 |
| | | `s16` (`segments` side padding) | **look**: plus 2 each side widens the Board / List switch by 8 in total |
| 18 | 5 | `s16` (`intro-screens` gap, `square-details` gap) | minus 2 |
| | | `s20` (`intro-screens` plate side padding, `share-button` and `square-details` top padding) | plus 2 |
| 34 | 1 | stays a literal (`intro-screens`, the gap under the splash plate) | none |

Fixed heights (44 and 48 for tap targets, 52 and 60 for bars and buttons) are component sizes, not spacing. They could be named later (`tapTarget: 44`, `rowHeight: 48`) but are not part of this merge.

## Rules, corners, opacity

| Token | Value | Uses today | Shift |
|---|---|---|---|
| `rule.outer` | 4 | 13 | none |
| `rule.inner` | 3 | 8, plus the three gaps above | none |
| `rule.thin` | 2 | 12 | none |
| `rule.hair` | 1 | 1 | none |
| `pressedOpacity` | 0.7 | 5 at 0.7 already (`board-list`, `menu-bar`, `print-button`, `segments`, `share-button`) | none |
| | | 4 at 0.6 (`board-title`, `cheers`, `friend-board`, `friend-safety`) | 0.6 to 0.7 |
| | | 1 at 0.8 (`action-button`) | 0.8 to 0.7 |
| `disabledOpacity` | 0.5 | `action-button` disabled, and the two other 0.5 uses if they also mean disabled | none |

Corners: the system is square. The only radii are the round caps on the plus (1 and 1.25, half its stroke) in `square-tile` and `board-list`, and the cheer pill (13). No token needed; a comment in each place is enough.

The one colour literal outside `theme.ts` that should move in is the bingo sign's hard shadow, `rgba(0, 0, 0, 0.25)`, as `shadow`. The print stylesheet's `#fff` is paper and can stay.

## What I need from you

1. Type: accept all merges, accept all but the five **look** rows, or keep everything exact?
2. Spacing: accept the nine steps, including the switch getting 8 wider?
3. Press opacity: one value at 0.7?
