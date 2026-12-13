# Drawn animation

Status: the package is in build 21 (1.3.0). The first use, the mustard sweep with weighted
confetti, was merged and published to build 21 on 2026-12-12 (PR 142), and Jay said it tested OK
on his phone that day. Whether a blackout was tried is not recorded.

## The bingo: mustard sweep (Jay, 2026-12-12)

Three looks were mocked in a browser on 2026-12-12 (a private page, "Celebration mock-ups"):
A, the mustard sweep the design spec describes, with heavier confetti; B, an ink stroke through
the line with ink rings and drops; C, a rubber stamp that slams onto the card and shakes it.
Jay picked **A**.

What it does, on the card (the grid; the list has no blots, so it keeps the sign as it was):

1. The last daub drops onto its square as now.
2. 200 ms after it settles, mustard fills in behind the daubers one square at a time along the
   new line, 60 ms apart, and each dauber bounces to 108% as it is reached. The bingo's tap is
   felt as the sweep starts. A blackout floods every square not already mustard, row by row
   from the top, 80 ms a row.
3. When the sweep has passed, the sign pops and rocks as now, with the applause, and confetti
   falls over the card: about 34 paper pieces for a bingo, 60 for a blackout (thrown up from
   the card's lower corners), each with weight, air drag, a spin and a flutter (it turns edge-on
   and back as it falls), so it drifts down like paper instead of dropping.
4. Reduced motion: the line turns mustard at once, nothing bounces, the sign fades in and out,
   no confetti (as now).

How it is drawn: the sweep and the bounce are the squares' own views. The confetti is Skia on a
phone (`src/components/confetti-canvas.tsx`, the only file that imports Skia); where each piece
is at a moment is a pure function (`src/components/confetti.ts`), so tests check the motion
without a canvas. On the web, where Skia would need CanvasKit, the same pieces are moved with
React Native's `Animated`, sampled from that function.

Ink specks (2026-12-12, after the sweep): as a daub lands, six drops of ink (5 to 7 points) flick
out from the blot and fade over 420 ms (`src/components/ink-specks.tsx`, the design spec's "Square
done" step 3). They fly past the square's edge, so the landing square and its row are kept over
their neighbours while they do. None with reduced motion. First drawn as four smaller drops over 300 ms; on his phone Jay found
them hard to see (he thought they were working), so they were made bolder the same night.

Jay (2026-12-10) liked adding an animation package for visual enhancements. Skia
(`@shopify/react-native-skia`) draws, which suits the printed-card look: ink splats when a
daub lands, the mustard sweep across a bingo line (`docs/design/design-spec.md`,
Celebrations, not built), confetti with weight, a bigger blackout. With a pattern of taps
(`haptics.md`), it is how "a bingo that feels bigger" (backlog, `docs/product.md`) gets done.

Reanimated (already in) moves things; Skia draws them. Lottie was passed over: it plays
animations made in After Effects, which needs an animator.

## Before the first use

- Web needs CanvasKit (about 3 MB, loaded before any Skia code), so drawn effects stay off
  the web, or load it from `public/`. Never from a `postinstall` script: `package.json`'s
  scripts are part of the fingerprint.
- Jest needs Skia's mock.
- What each celebration looks like is design's to say.
