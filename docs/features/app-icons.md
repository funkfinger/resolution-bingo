# Alternate app icons

Status: the package is in the 1.3 pull request (2026-12-10), with no icons yet.

Jay, 2026-12-10: alternate app icons lead to theming, which is worth looking at.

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
