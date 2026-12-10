# Drawn animation

Status: the package is in the 1.3 pull request (2026-12-10); nothing uses it.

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
