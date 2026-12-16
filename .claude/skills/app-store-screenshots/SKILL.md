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
| `01-splash.png` | The introduction's splash | Seed, then take `intro.v1` out of the manifest |
| `02-fill-your-card.png` | Introduction: "Fill your card" | Tap Next |
| `03-board.png` | The board with two bingos | After the BINGO! sign has gone (so take it after 04) |
| `04-bingo.png` | The BINGO! sign and confetti | Tap "Swim in the sea" (row 3, column 5), tick "Done", then "Save" during a burst |
| `05-list.png` | The list view | Tap List |
| `06-goal-editor.png` | The goal editor with "Give me an idea" | Tap "See a comet", tap Edit |
| `07-board-dark.png` | The board in dark | `xcrun simctl ui <udid> appearance dark` |
| `08-details.png` | A square's details | Tap "See a comet", then tick Done (the blot and the photo buttons show) |

Upload order on the product page: 03, 04, 02, 05, 08, 06, 07, 01.

## Steps, per simulator

Since 2026-12-15 the app no longer runs in Expo Go (it has native modules Expo Go lacks, such as
the widget's), so the pictures come from a Release build of the app, made once and installed on
each simulator. No dev server is needed.

1. Build it for the simulator, on `main` or the branch being shown. `ios/` is made by prebuild
   and is ignored by git. Never use `npx expo run:ios`: it fails on signing here and rewrites
   `package.json`'s scripts (put them back with `git checkout package.json` if it ran).

   ```bash
   npx expo prebuild --platform ios --no-install && cd ios && LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 pod install
   ```
   ```bash
   cd ios && SENTRY_DISABLE_AUTO_UPLOAD=true xcodebuild -workspace FunkfingerBingo.xcworkspace -scheme FunkfingerBingo -configuration Release -sdk iphonesimulator -destination 'id=<udid>' -derivedDataPath build CODE_SIGNING_ALLOWED=NO
   ```

   The app is `ios/build/Build/Products/Release-iphonesimulator/FunkfingerBingo.app`. One build
   serves both simulators. Without the `LANG` setting, `pod install` stops on a Ruby encoding error.
2. Boot the simulator. A first boot can take ten minutes; if `simctl` commands hang
   afterwards, shut it down and boot it again.
3. `xcrun simctl install <udid> <the .app>`, then launch it once and stop it, so its folders exist.
4. If someone has been testing on that simulator, copy the app's `Library` folder
   (`xcrun simctl get_app_container <udid> com.funkfinger.bingo data`) somewhere first, and
   put it back afterwards.
5. `shots.sh seed <udid>`: stops the app, writes `sample-board.json` (sealed) into its storage
   with the introduction marked seen and the rating prompt put off, sets the status bar to 9:41
   with full bars, and sets light mode. Then `xcrun simctl launch <udid> com.funkfinger.bingo`.
   The sample board is one tap from a second bingo. `shots.sh seed <udid> 1` marks "See a
   comet" done too, for `10-comet-done.png`.
6. Take each shot with `shots.sh shot <udid> <file>`. For the BINGO! sign, start
   `shots.sh burst <udid> <dir>` in the background, wait about a second, press "Close" on the
   goal's details (after tapping the square and ticking "Done": the button is "Save"), then pick the frame with the sign
   fully in and confetti falling. A single screenshot after the close is too late.
7. `shots.sh finish <dir>` strips alpha and prints the sizes. All files must report the slot's
   size and `hasAlpha: no`.
8. Look at every image before using it. Check for the blue gear, a wrong clock, a keyboard
   half-way up, and anything that looks broken; a broken-looking screen is a bug to report,
   not a screenshot to ship.

## Things that go wrong

- There is no hold any more (2026-12-06). A goal is marked done from its details, and the
  sign plays when the details close.
- `xcrun simctl openurl` and `xcrun simctl ui ... appearance` can hang on the iPad simulator.
  The app often opened anyway. Shut the simulator down and boot it again; the seeded board
  survives. The simulator tool's `set_appearance` also sets dark.
- After "Edit" on the details page the editor takes a second to appear, and once took five
  to seven. Take a screenshot to check before going on.
- When the BINGO! sign has gone the app may ask for a rating. Seeding sets `rating.v1` so it
  doesn't; if Apple's prompt shows anyway, press "Not Now" before taking 03.
- The first tap after launching the app is sometimes swallowed. Check with a screenshot.
- The simulator tool asks the person once per device for leave to tap. If nobody answers,
  taps on that simulator wait; `simctl` screenshots still work.
- The first tap after closing a goal's details is sometimes swallowed. Check with a
  screenshot and tap again.
- The 9:41 status bar stays on the simulator afterwards. Put it back with
  `xcrun simctl status_bar <udid> clear`.
- `xcrun simctl io screenshot` sometimes draws the Dynamic Island and sometimes not. Either is
  accepted.
- Seeding replaces whatever board was on that simulator (step 4).

## The captioned set

What goes on the product page since version 1.2.1 is not the raw screenshots but captioned
ones (six on iPhone, five on iPad) made from them: a headline and a line of words over each screen, in a plain device outline,
on a ground from the app's palette. The look and the words are Jay's, from his design session of
2026-12-08 (`docs/design/handoff-2026-12-08/store-screenshots/` on that session's branch).
`captions/compose.py` makes them for iPhone and iPad from `captions/shots.json`:

```bash
uv run --no-project --with pillow python .claude/skills/app-store-screenshots/captions/compose.py .claude/skills/app-store-screenshots/captions/shots.json iphone docs/app-store/screenshots docs/app-store/screenshots/captioned
```
```bash
uv run --no-project --with pillow python .claude/skills/app-store-screenshots/captions/compose.py .claude/skills/app-store-screenshots/captions/shots.json ipad docs/app-store/screenshots/ipad docs/app-store/screenshots/ipad/captioned
```

It needs Python with Pillow (`pip install pillow`, in a virtual environment) and `npm ci` (the
fonts are the app's own files). Output is the slot's size, RGB, no alpha.

| Captioned file | Raw screenshot | Also |
|---|---|---|
| `1-fun-things.png` | `03-board.png` | |
| `2-daub-it-done.png` | `08-details.png` | The daubed square enlarged, from `10-comet-done.png` |
| `3-connect-with-your-people.png` | `09-friends.png` | |
| `4-earn-your-bingos.png` | `04-bingo.png` | |
| `5-share-your-progress.png` | `07-board-dark.png` | Print and share enlarged |
| `6-progress-at-a-glance.png` | `11-home-widgets.png` | iPhone only: the Home Screen with the widgets |

Two raw screenshots are only for this set:

- `10-comet-done.png`: the board with "See a comet" done, so the enlarged square is the goal
  whose details are showing. `shots.sh seed <udid> 1`, or save the details with Done ticked
  from `08-details`, then take one screenshot of the board.
- `09-friends.png`: the Friends page with three made-up friends, from the `sample-screenshots`
  skill, since a simulator has no account: `n=3&scheme=light&push=on` with `w=402&h=874` and
  `SCALE=3` for iPhone, `w=1032&h=1376` (`SCALE=2`) for iPad. A browser has no status bar, so
  push the picture down by one (186 pixels on iPhone, 64 on iPad), filling with the page colour.

Every position in `shots.json` is a fraction of a width or height. Where iPhone and iPad lay
the board out differently, `pop` has a part for each; if the board's layout moves, find the
crops again and look at the result.

Show the person the set before it goes anywhere. `all-five.png` beside each set is the five
side by side, small, for that.

## Uploading through Apple's API (only when asked)

The quicker way, and the one that needs no signed-in browser. First used on 2026-12-09, for
version 1.2.1. It changes the product page, so the same rule holds: only on the person's
say-so, after they have seen the pictures, and tell them what went into each slot.

```bash
.claude/skills/app-store-screenshots/store.sh look version:1.2.1
```
```bash
.claude/skills/app-store-screenshots/store.sh place version:1.2.1 group:IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE files:one.png,two.png
```

- `look` changes nothing: it lists each slot's pictures in order. Run it before and after.
- `place` makes one slot show exactly those files in that order. A file already in the Asset
  Library (same name and size) is used as it is; a new one is sent first. Pictures not in the
  list come off the version and stay in the Asset Library.
- Slots are "placement groups": `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE` (1206 × 2622) and
  `IPAD_13_PROFILE` (2064 × 2752). `look` prints the names in use. Ten pictures a slot at most.
- The version must be in "Prepare for Submission"; a live version's pictures can't change.
- It needs `fastlane` and the App Store Connect key `local-build` uses (`~/.appstoreconnect/`).
  The script hands the `.p8` to fastlane by path. Never read, print or copy it.
- A picture can't be replaced in place. Send the new one under a new file name, or `place`
  will find the old one by name and size and use that.
- Apple's reference: "App Asset Library" in the App Store Connect API (`appAssetLibraryImages`,
  `appAssetLibraryPlacements`, `appAssetLibraryPlacementOrderingRequests`). The older
  `appScreenshotSets` calls are deprecated. Read the reference before adding to the script.
- Proven on 1.2.1 (2026-12-09): listing, placing from the library, sending new files, taking
  pictures off, and ordering, on the iPhone and iPad slots. Not tried: the product page header,
  a failed upload.
- Give files that replace others a name of their own (`iphone-1-fun-things.png`): the library
  keeps the old ones, and two pictures with one name can't be told apart there.

## Uploading in a browser (the older way)

Uploading changes the product page, so do it only on the person's say-so, after they have seen
the pictures, and tell them what went into each slot. As the page was on 2026-12-05:

1. On the app's version page in App Store Connect, under "Product Page Information", open the
   "App Previews and Screenshots" tab. The first tab, "Header and Search Results", holds the
   creative assets (iOS 27 and later). Those are made and placed by the `store-creative-assets`
   skill, not this one.
2. Choose the slot's tab: "iPhone with Dynamic Island (medium display)" or "iPad 13\" display".
   Leave the other slots (iPhone Duo, Apple Watch) alone.
3. A new version starts with the last version's pictures. "Remove All" takes them off this
   version; the notice says they stay in the Asset Library. It asks once, in the page.
4. Give the eight files, in the upload order above, to that slot's hidden file input in one go
   (each set is about 4.5 MB). They appear in the order given.
5. About twenty seconds later a notice says these will be used for all sizes: information
   only, press OK. Uploads save themselves; there is nothing else to press.
6. Reload the page and look at both slots: "8 of 10 App Screenshots", in order, and the new
   pictures (something only the new set shows, such as a new button).

Afterwards, update the table in `docs/app-store/README.md` if the set changed.
