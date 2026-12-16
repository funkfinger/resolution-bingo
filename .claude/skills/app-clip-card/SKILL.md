---
name: app-clip-card
description: Make and check the App Clip card for Funkfinger Bingo's App Store listing, which is what someone without the app sees before the clip opens. It covers the header image (1800 × 1200), the subtitle and the action, a look at the clip itself in the simulator, and (only on the person's yes) entering the card in App Store Connect. Use when the clip is first set up, when the card's look changes, or when asked to "make", "redo" or "upload" the App Clip card, header or image.
---

# The App Clip card

The card iOS shows over an invite link (`docs/features/app-clip.md`) has three parts, set in App
Store Connect on the version page's "App Clip" section: a header image, a subtitle and an action
verb. Apple's limits and our rules for them are in `docs/app-store/product-page.md`, "The App Clip
card". Read that first. Where App Store Connect shows something different, trust the page and
correct that file.

Everything here is in `card.json`: the words, and where the header's piece of the card comes from.
Change the words there, never only in App Store Connect, so the next run makes the same card.

## What needs a yes

- **The words and the picture are Jay's to approve.** Show the header and the subtitle before they
  go anywhere.
- **Entering them in App Store Connect** changes the public listing. Do it only when asked, on a
  version in "Prepare for Submission", and say what went where.
- Never press "Add for Review" or touch anything else on the version (`prepare-store-version`,
  "What needs a yes").

## 1. The header image

It is made from a real screenshot of the card, so it changes when the card's look changes. Retake
`docs/app-store/screenshots/ipad/03-board.png` first if the board looks different (the
`app-store-screenshots` skill), then:

```bash
uv run --no-project --with pillow python .claude/skills/app-clip-card/header.py .claude/skills/app-clip-card/card.json docs/app-store/app-clip/header.png
```

Run it from the repository's root. It checks the subtitle's length before drawing. Then it writes a
1800 × 1200 RGB PNG: the BINGO banner and the top three rows of the card, tilted a little, on the
card's paper colour with faint banner stripes. Every line should start with `ok`. A `FAIL` names
what to fix in `card.json`.

Look at the picture before showing it to anyone:
- The whole banner and the three rows are inside the picture, with paper all round. Apple crops the
  edges on some screens, so nothing that matters may sit near them.
- No words in it matter. The goals are the sample card's, and they are decoration.
- Nothing looks broken (a half-drawn daub, a cut-off square). If something does, it is the
  screenshot's fault: retake it.

If the board's layout moves, find the crop again. `crop` is in fractions of the source picture.
`height` is the card's share of the header's height, and `tilt` is in degrees.

## 2. The subtitle and the action

- Subtitle: up to 56 characters, in the app's voice (fun, never nagging). Say what the clip is for
  ("A friend invited you to their bingo card"). The script counts it.
- Action: one of Apple's fixed verbs, chosen from a list on the page. Ours is "Open".

## 3. The clip itself, in the simulator

A look at the clip is what the review notes and Jay need. You need a Release build for the
simulator with the clip inside, made as in the `app-store-screenshots` skill, step 1. The clip is
in `FunkfingerBingo.app/AppClips/Clip.app`.

```bash
xcrun simctl install <udid> <the .app>/AppClips/Clip.app
```
```bash
SIMCTL_CHILD__XCAppClipURL='https://bingo.funkfinger.com/invite#AB12CD34EF' xcrun simctl launch <udid> com.funkfinger.bingo.clip
```

The clip reads `_XCAppClipURL` when it starts (`ClipApp.swift`), because `simctl` doesn't turn
it into the web activity a real tap sends. It should show "A friend invited you!", `AB12C D34EF`
and the button. If the Home Screen stays in front, take another screenshot, or tap the clip's
icon (it shows on the Home Screen while installed). Take a screenshot with
`xcrun simctl io <udid> screenshot <file>` and save it as `docs/app-store/app-clip/clip-invite.png`.
Do the same with `https://bingo.funkfinger.com/invite` (no code), which shows "Funkfinger Bingo".

What a simulator can't show: the hand-over to the app. That build is unsigned, so it has no App
Group, and each app keeps its own private copy of the "group". The clip's copy holds
`clipInvite` (seen 2026-12-15), but the app can't read it. The hand-over is seen only on a signed
build: install from TestFlight, open the clip from a local experience (Settings, Developer), then
install the app. Uninstall the clip afterwards (`xcrun simctl uninstall <udid>
com.funkfinger.bingo.clip`).

## 4. Entering it in App Store Connect (only when asked)

This is only possible once a build containing the clip is chosen on the version. As far as is
known (not yet done for this app): on the version page, the "App Clip" section appears under the
build. It holds the header image, the subtitle and the action, which together make the default App
Clip experience. Work in the person's Chrome, as `prepare-store-version` does. Upload
`docs/app-store/app-clip/header.png`, type the subtitle from `card.json`, and pick the action. Save,
reload, and read each part back.

Apple's API has the same fields (`appClipDefaultExperiences`, its localizations for the subtitle, and
`appClipHeaderImages`), but no script for them has been written here. If you write one, put it
next to `store.sh` in `app-store-screenshots` and use the same key.

## 5. Record it

In the same pull request as any change to `card.json` or the pictures:
- `docs/app-store/README.md`, under "Submission": what was entered on which version, and when.
- `docs/features/app-clip.md`: the status line, if this is the first time.
- Correct this file where App Store Connect turned out different.

## Things that go wrong

- `uv` missing: install Pillow in a virtual environment and run `python3` instead. Xcode's own
  Pillow is too old.
- The header comes out the wrong size or with alpha: the script refuses both. Don't fix the
  picture by hand.
- The clip shows the no-code screen for an invite link: the address is not one the clip reads.
  `scripts/clip-check.sh` lists the ones it does, from `src/clip/invite-links.json`.
