# Tap to copy

Status: built 2026-12-09, tested against a fake clipboard. Not merged: it adds a native
package, so merging moves main to a new native side (see "What merging does"). Never tried
on a phone.

Jay, 2026-12-08: tap a share link or the invite code to copy it. Until now the only ways
were press and hold, or the share sheet's Copy.

## For the person

- On Friends, under my invite code, a small line says "Tap to copy". I tap the code; the line
  says "Copied!" for a couple of seconds. What is copied is the code as it is typed in, without
  the space it is drawn with.
- In the share sheet, the same on my card's link.
- If the copy couldn't happen, it says "Couldn't copy that. Press and hold it instead."

## How it works

- `src/clipboard/clipboard.ts` is the only file that talks to `expo-clipboard`; everything else
  takes a `Clipboard` (`copy`), so tests pass a fake. It never throws.
- `src/components/tap-to-copy.tsx` wraps the thing to tap and draws the line under it.
- The app only writes to the clipboard. It never reads it, so iOS shows no paste notice and
  nothing new is kept or sent: no change to the privacy policy.

## What merging does

`expo-clipboard` is native code. The fingerprint moves from `9ea225db…` to `3da3d2dc…`, and by
the version rule (`docs/decisions.md`, 2026-12-05) and CI's check the version's second number
goes up: this pull request sets 1.3.0. Once it is on main, merges stop reaching build 19 (1.2.0)
over the air until a 1.3.0 build is on phones; a fix for 1.2 would need a `release/1.2` branch.
So it should be merged when a build is about to be made, not before.

Jay asked on 2026-12-09 for this to be in "1.2.1", the version he had created in App Store
Connect, then agreed the same day that with native code in it the version is 1.3.0. Claude
renamed the store version from 1.2.1 to 1.3.0 that day, through Apple's API, on Jay's yes.

## Not in this slice

- The invite code in the invite dialog (it is someone else's code, with a button to add them).
- A haptic tap on copy.
