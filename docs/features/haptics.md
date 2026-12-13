# Haptics and the dauber drop

Status: first slice built 2026-12-06, merged and published to build 17 the same day. On Jay's phone that night the daub's tap and the drop looked and felt good; the bingo tap wants to be stronger, and a blackout has not been felt.

Finishing a goal should feel like bringing a dauber down on a card. The look and
the three haptics are in `docs/design/design-spec.md`, "Celebrations".

## For the person

- I mark a goal done in its details. When I close them, I see the daub land on
  its square and feel a light tap.
- If that daub finished a line, the mustard sweeps along it and I feel a roll of
  five heavy taps, one for each square. For the last goal on the card, a longer
  roll of ten and then a "success" one.
- Nothing is felt for looking at a goal, or for taking a daub back.
- With Reduce Motion on, the daub fades in. The taps stay.
- The phone's own setting turns haptics off (Settings, Sounds & Haptics, System
  Haptics). The app has no switch of its own.

## How it works

- `src/haptics/haptics.ts` is the only file that talks to `expo-haptics`.
  Everything else takes a `Haptics` (`daub`, `bingo`, `blackout`), so tests pass
  a fake. A phone that can't do it (an iPad, a browser) does nothing, quietly.
- "Mark done" keeps the details open (the photo is offered there), so the daub
  would land where nobody sees it. `BoardScreen` holds the goal just done as
  `fresh`, and while it does the card behind the details is drawn without that
  daub: square, count and any finished line. The details themselves show it done.
- When the details close, the square's blot is a `LandingBlot`
  (`src/components/landing-blot.tsx`): from 125% to its size on a spring, fading
  in over 180 ms; with reduced motion a 150 ms fade. `haptics.daub()` fires then,
  and `bingo()` or `blackout()` 300 ms later (`SIGN_HAPTIC_MS`) if a sign was earned.
- The list has no blot to drop: the row changes and the taps are the same.

## Done looks like

- [x] Light tap and a dropping blot when a goal just done goes back to the card.
- [x] A tap with a bingo, success with a blackout (a single medium tap until 2026-12-13, now a roll).
- [x] Reduced motion: fade only.
- [x] The daub felt on a phone (build 17, Jay, 2026-12-06).
- [x] A bingo that feels like more than a daub: a roll of five heavy taps (2026-12-13, after Jay found one
  medium tap too light, felt on both a first bingo and the same line done again). Not yet felt on a phone.
- [ ] A blackout felt on a phone.

## Not in this slice

Ink specks around a new blot, the mustard sweep along a finished line, the
daubers' bounce, the banner letters hopping, a drop in the list view, a tap on
buttons or switches.
