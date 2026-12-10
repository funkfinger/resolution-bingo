# Design handoff, 2026-12-08

For: the Funkfinger Bingo Agent (Claude Code). From: a design session Jay ran on 2026-12-08, read from `main@4c479e8`. That session changed nothing in the app; these files are the handoff. The same content is in issue #120.

Created with Claude Duet AI.

## What Jay decided

1. **The name is "Funkfinger Resolution Bingo"** everywhere. It is already the App Store listing's name. See `update-plan.md`, Phase 4b, including one check to make first: the home screen label.
2. **Consolidate all styling** into shared tokens in `src/theme.ts`. Jay agreed to this as a step to take. `style-consolidation-map.md` proposes the tokens and lists every place that would use them. **Not yet approved:** which merges to accept. The map ends with three questions for Jay; ask him before moving components.
3. **Bring the Friends page onto the design.** `friends-page-spec.md` has the seven changes and `friends-proposed.png` shows the result in light, at phone width, with sample data. Because `SectionBox` is shared, two of the changes carry to Account. Two details are still Jay's call and are listed at the end of the spec.

## Suggested order

1. Friends page: small, self-contained, already asked for.
2. Name change, after settling the home screen label.
3. Tokens in `src/theme.ts` with no visual change, then components group by group, once Jay has answered the map's questions.

## Files

| File | What |
|---|---|
| `update-plan.md` | The whole plan, in phases |
| `style-consolidation-map.md` | Proposed type, spacing, rule and opacity tokens, with each place that uses them and what would shift |
| `friends-page-spec.md` | The Friends page changes |
| `friends-proposed.png` | Mock-up of the Friends page after the changes |

## Also from the session

- A design system for the app exists as a Claude artifact, synced from this repo: 18 colours in light and dark, 23 text styles, the five font files and the app icon. It can be synced again once the tokens land.
- Jay supplied a Funkfinger logo (a serif "funk finger" beside a raised hand). It is the maker's mark, set beside the app's name and not in place of the banner letters. It is in the design system, not in this repo.
- A product page header (3840 x 1646) using that logo is in App Store Connect's Asset Library. It has not been submitted for review.
- From reviewing the eight App Store screenshots: no shot shows friends or cheers; the square details dialog leads with "SQUARE 2 / Row 1, column 2" where the goal should lead; the goal editor shot is half system keyboard; the splash's status bar is hard to read over the stripes.
- `app.json` still has the Expo template's colours (`#E6F4FE`, `#208AEF`), and the Android icons, favicon and splash icon in `assets/images/` are still Expo's placeholder mark.
- `docs/design/design-spec.md` still lists `friendInk`, and gives the count line as 15pt where the code has 20.
