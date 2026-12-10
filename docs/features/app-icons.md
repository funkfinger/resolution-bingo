# Alternate app icons

Status: backlog (Jay, 2026-12-10: no compelling reason to change the icon yet). The package
is in the 1.3 pull request, with no icons.

Jay, 2026-12-10: alternate app icons lead to theming, which is worth looking at.

## The icon today

One icon, `assets/images/icon.png`: a cream slab-serif B with a red drop shadow, on red and
cream stripes. 1024 × 1024, no transparency. It has no dark or tinted version of its own, so
iOS dims it on a dark Home Screen and turns it grey and tints it on a tinted one. Drawn on
2026-12-10 for Jay to check; the dark and tinted versions in the picture are an approximation
of what iOS does, not read from a phone. At the smallest sizes (Settings, notifications) the
stripes blur to a pinkish ground, but the B still reads.

![The app icon on light, dark and tinted Home Screens, and at every size iOS shows it](app-icon-today.png)

## What is decided

- `expo-alternate-app-icons` (11.0.x): the app can switch its own icon from a list built in.
- **The icons are compiled into the build.** Each is a 1024 × 1024 PNG with no transparency,
  listed in `app.json`. Adding one later means a new build, so the set has to be designed and
  committed before the 1.3 build is made.
- iOS shows its own small notice when the icon changes; that can't be turned off.

## Not decided

- Which icons (a dark card, a blank card, a seasonal one?), drawn by whom.
- Where the choice lives (Account?).
- Colour themes inside the app are JavaScript only (`src/theme.ts`), so they can follow over
  the air at any time; whether an icon and a theme are chosen together.
