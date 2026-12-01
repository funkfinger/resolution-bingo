---
name: app-store-screenshots
description: Retake the App Store screenshots for Funkfinger Bingo on the iPhone and iPad simulators and (if asked) upload them to App Store Connect. Use when the look of the board changes, before a submission, or when asked to "retake", "refresh" or "upload" the screenshots.
---

# App Store screenshots

Produces eight screenshots each for iPhone and iPad, from the current code, with the same
sample board every time. Takes about 20 minutes, most of it simulator boot time. Good work
to hand to a subagent: it needs no decisions once started.

## What App Store Connect wants (checked 2026-12-01)

| Slot | Size | Simulator that produces it |
|---|---|---|
| iPhone with Dynamic Island (medium display) | 1206 × 2622 | iPhone 17 |
| iPad 13" display | 2064 × 2752 | iPad Pro 13-inch (M5) |

PNG, no alpha channel, up to 10 per slot. The slots change between years: read the
"supported sizes" line under the slot on the version page before starting, and pick the
simulator whose screenshot is exactly that size.

## The set

Files go in `docs/app-store/screenshots/` (iPhone) and `docs/app-store/screenshots/ipad/`.

| File | Shows | How to get there |
|---|---|---|
| `01-splash.png` | The introduction's splash | First screen after seeding |
| `02-fill-your-card.png` | Introduction: "Fill your card" | Tap Next |
| `03-board.png` | The board with two bingos | After the BINGO! sign has gone |
| `04-bingo.png` | The BINGO! sign and confetti | Tap "Swim in the sea" (row 3, column 5) during a burst |
| `05-list.png` | The list view | Tap List |
| `06-goal-editor.png` | The goal editor with "Give me an idea" | Hold "See a comet", tap Edit |
| `07-board-dark.png` | The board in dark | `xcrun simctl ui <udid> appearance dark` |
| `08-details.png` | A square's details | Hold "See a comet" |

Upload order on the product page: 03, 04, 02, 05, 08, 06, 07, 01.

## Steps, per simulator

1. Start the dev server (`npm start`, or the `expo` entry in `.claude/launch.json`) on `main`
   or the branch being shown.
2. Boot the simulator. A first boot can take ten minutes; if `simctl` commands hang
   afterwards, shut it down and boot it again.
3. Expo Go must be installed. Copy it from a simulator that has it:
   `xcrun simctl install <udid> "$(xcrun simctl get_app_container <other-udid> host.exp.Exponent)"`.
4. Open `exp://127.0.0.1:8081` once (`xcrun simctl openurl`), accept "Open in Expo Go?",
   press Continue on the developer menu notice, and turn **Tools button** off in that menu so
   the blue gear is not in the pictures.
5. `shots.sh seed <udid>`: stops Expo Go, writes `sample-board.json` into the app's storage,
   sets the status bar to 9:41 with full bars, and sets light mode. Then open the URL again.
   The sample board is one tap from a second bingo.
6. Take each shot with `shots.sh shot <udid> <file>`. For the BINGO! sign, start
   `shots.sh burst <udid> <dir>` in the background, wait about a second, tap the square, then
   pick the frame with the sign fully in and confetti falling. A single screenshot after the
   tap is too late.
7. `shots.sh finish <dir>` strips alpha and prints the sizes. All files must report the slot's
   size and `hasAlpha: no`.
8. Look at every image before using it. Check for the blue gear, a wrong clock, a keyboard
   half-way up, and anything that looks broken; a broken-looking screen is a bug to report,
   not a screenshot to ship.

## Things that go wrong

- The first hold after a screen change is often ignored by the simulator. Take a screenshot to
  check the details page opened, and hold again if not.
- After "Edit" on the details page the editor takes a second to appear.
- `xcrun simctl io screenshot` sometimes draws the Dynamic Island and sometimes not. Either is
  accepted.
- Seeding replaces whatever board was on that simulator. If the person has been testing there,
  copy the `RCTAsyncLocalStorage` folder first and put it back afterwards.

## Uploading (only when asked)

Uploading changes the product page, so do it only on the person's say-so, and tell them what
went into each slot. On the app's version page in App Store Connect, open
"App Previews and Screenshots", choose the slot's tab, and give the files to that tab's file
input in the upload order above. A notice about the screenshots being used for all sizes is
information only. Uploads save themselves; there is nothing to press afterwards.

Afterwards, update the table in `docs/app-store/README.md` if the set changed.
