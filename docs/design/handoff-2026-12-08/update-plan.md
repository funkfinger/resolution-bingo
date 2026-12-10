# Funkfinger Bingo: design update plan

Created with Claude Duet AI, 2026-12-08. Based on `funkfinger/resolution-bingo` at `main@4c479e8` and the design system synced from it. This is a plan only: nothing in the app or the design system has been changed.

## Aim

Move the app's visual rules out of individual components and into one shared set of tokens in `src/theme.ts`, so a change to the style is made once and the design system can be re-synced from code without hand-gathering.

Colours are already there: all 18 live in `src/theme.ts`, and only two literals sit outside it. Type, spacing, rules and press states are not, and that is most of this plan.

## What the code looks like today

Counted across `src/` (tests excluded):

| Property | Uses | Distinct values |
|---|---|---|
| `fontSize` | 91 | 19 (11 to 64) |
| `lineHeight` | 35 | 16 |
| `letterSpacing` | 33 | 12 (0.5 to 3.8) |
| `padding*` | 84 | 14 |
| `gap` | 67 | 13 |
| `borderWidth` | 25 | 4 (1, 2, 3, 4) |
| `borderRadius` | 6 | 4 (1, 1.25, 6, 13) |
| pressed `opacity` | 13 | 4 (0.5, 0.6, 0.7, 0.8) |

About 43 different family, size and line-height combinations are in use. The design spec itself lists "type scale for those screens; spacing and radius tokens beyond the card" as not designed yet.

## Phase 1: decisions (no code)

These need Jay's call before anything is built. Each is small.

1. **Type scale.** Agree a named set of text styles. The design system's 23 styles are a starting list gathered from the code; several are near-duplicates and could merge:
   - body copy at 19/24, 18/22, 18/23 and 17/21
   - caps labels at 13px with tracking 1.6 and 1.8
   - caps labels at 15, 16 and 17px
2. **Count line size.** The code has 20px; the spec says 15pt. Pick one and correct the other.
3. **Dark theme open values.**
   - `backgroundDeep` in dark is marked in code as a stand-in.
   - `done` in dark (tomato) is "current default, not final" in the spec.
   - `friendDone` in dark is about 1.6:1 on the green square, a weak mark. The spec's earlier `#6FA8DC` was replaced on 2026-12-03; decide whether the single blue stays.
   - `done` on `bingo` in dark is about 1.5:1, so a completed line there rests on shape and text weight.
4. **Light `done` on `bingo`.** 3.45:1. Fine for a blot (a mark needs 3:1), flagged by the design system page because it checks against the 4.5:1 text bar. Recommendation: leave it, since `done`, `accent` and `squareBorder` are deliberately one ink.
5. **Name: decided 2026-12-08.** The name is "Funkfinger Resolution Bingo" everywhere (see Phase 4b).
6. **Spacing steps.** Agree a short scale. The values in use suggest 2, 4, 8, 12, 16, 20, 24, with 21 kept as the named screen margin.

## Phase 2: tokens in `src/theme.ts`

Add beside `palettes` and `fonts`, with no visual change intended:

- `textStyles`: one entry per agreed style (family, size, line height, tracking, caps).
- `space`: the agreed steps, plus `screenMargin: 21`.
- `rule`: `outer: 4`, `inner: 3`, `thin: 2`, `hair: 1`, matching the card's rules and the button border.
- `radius`: the system is square-cornered; name the few exceptions (the plus's stroke cap, any pill) or remove them.
- `pressedOpacity`: one value in place of four.
- `shadow`: the sign's `rgba(0, 0, 0, 0.25)` hard shadow, currently a literal in `bingo-sign.tsx`.

## Phase 3: move components onto the tokens

Roughly 45 components. Suggested order, smallest risk first, one pull request per group so screenshots can be compared:

1. Shared pieces: `action-button`, `segments`, `section-box`, `menu-bar`, `outlined-text`.
2. Dialogs and sheets: `invite-dialog`, `notifications-*`, `share-button`, `build-note-gate`, `square-details`, `square-editor`, `square-photo`.
3. Full screens: `account-screen`, `connect-screen`, `friends-screen`, `friends-table`, `intro-screens`.
4. The board last: `board-banner`, `board-title`, `board-grid`, `board-list`, `square-tile`, `bingo-sign`, `card-picture`. Sizes that scale with the card (`square-text.ts`, `card-layout.ts`) keep their arithmetic and read only their base values from the tokens.

**Friends page first.** It is the screen furthest from the design (soft, unruled section boxes; three filled buttons; a disabled button that turns salmon). The changes are specified in `friends-page-spec.md` with a mock-up (`friends-proposed.png`), and because `SectionBox` is shared they carry to Account as well. Jay asked for this on 2026-12-08.

A lint rule or test that fails on a raw `fontSize` or hex colour outside `theme.ts` would keep it that way.

## Phase 4: assets

- `app.json` still carries the Expo template's colours: adaptive icon background `#E6F4FE`, splash background `#208AEF`.
- `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`, `favicon.png` and `splash-icon.png` are still Expo's placeholder mark. Only `icon.png` is the app's own.
- No wordmark exists (listed as not designed in the spec).
- The nautical star and line icons are drawn in code. Exporting them as SVG files would let the design system carry them.

## Phase 4b: one name, "Funkfinger Resolution Bingo"

Decided by Jay on 2026-12-08. The App Store listing already uses it. Still to change in the repo, where "Funkfinger Bingo" appears 55 times across 29 files:

- `src/app-name.ts` (`APP_NAME`) and `app.json` (`expo.name`), which a test keeps together. **Check first:** `expo.name` is also the label under the home screen icon, and iOS cuts that off at roughly 12 characters, so the full name would show as "Funkfinger R...". The usual answer is a separate short display name (for example "Bingo" or "Res Bingo") while `APP_NAME` carries the full name in the app's own words.
- Places the app says its name to people: `src/release/release-info.ts`, `src/release/build-note.ts`, `src/photo/photo.ts`, and the report email in `supabase/functions/report-email/handler.ts`, with their tests.
- The splash plate reads "FUNKFINGER'S RESOLUTION" over "BINGO" (`intro-screens.tsx`, and `docs/features/new-board-onboarding.md`). With the possessive dropped it would read "FUNKFINGER RESOLUTION" over "BINGO", which matches the name.
- Docs and skills: `README.md`, `CLAUDE.md`, `NOTICE`, `CHANGELOG.md`, `docs/`, `.claude/skills/`.
- The website copy in `funkfinger/funkfinger-site` (not read in this session).

Already done outside the repo: the design system is titled "Funkfinger Resolution Bingo" and its cover carries the full name.

## Phase 5: docs

- `docs/design/design-spec.md` still lists `friendInk` in both palettes and in the onboarding table, though the note below says it is no longer in the app.
- Update the spec's typography table to the agreed scale, and its "Not designed yet" list as items close.
- Dark-theme drawings for the list view, goal editor, bottom menu and sign are still outstanding; the code follows the tokens meanwhile.

## Phase 6: re-sync the design system

Once Phase 2 lands, sync again from GitHub. Type, spacing and rule tokens would then come from `theme.ts` as written, and components could be added with previews if wanted.

## Open questions

- Should this cover visual design only, or also product work (features in `docs/open-questions.md`)? This draft is visual only.
- Is Android in scope now, or do the placeholder Android assets wait?
