# App Store screenshots with captions

Created with Claude Duet AI, 2026-12-09. For the Funkfinger Bingo Agent, from Jay's design session. Nothing here changes the app.

Jay wants the App Store screenshots to sell the app, not only show it: a headline and a line of words over each screen, in a phone outline, on a ground from the app's own palette. He approved the set in `set-row.png` on 2026-12-08 ("these are a go").

## What is here

| File | What |
|---|---|
| `compose.py` | Turns raw screenshots into the captioned set. Python 3 with Pillow |
| `shots.json` | The set: for each shot, the raw screenshot, the headline, the line under it, the ground, and an optional piece to enlarge |
| `set-row.png` | The five as approved, side by side, at a quarter size |
| `set/` | The five at full size (1206 x 2622), as the script made them on 2026-12-09 from the raw screenshots of that week |

Run from the repository's root, after `npm ci`:

```
python3 docs/design/handoff-2026-12-08/store-screenshots/compose.py \
  docs/design/handoff-2026-12-08/store-screenshots/shots.json \
  <folder of raw screenshots> <folder to write to>
```

It reads the two fonts from `node_modules/@expo-google-fonts`, the files the app loads. Output is 1206 x 2622, RGB, no alpha: the iPhone slot.

## The set, decided by Jay

| # | Ground | Headline (Jay's words) | Screen |
|---|---|---|---|
| 1 | Blue (`friendDone`) | Just the fun things you want to do | The board |
| 2 | Red (`accent`) | Daub it done | A square's details, with one daubed square enlarged |
| 3 | Green (dark `background`) | Connect with your people (changed by Jay on 2026-12-09 from "Share it with your people") | Friends |
| 4 | Mustard (`bingo`) | Earn your bingos | The BINGO! sign |
| 5 | Cream (`background`) | Share your progress | The dark board, with print and share enlarged |

Also his: a phone outline round each screen (not a plain rule), a different ground on each, blue first, and the last one in dark with no words about dark. The lines under the headlines are drafts by the design session; Jay has seen them and not changed them.

The phone outline is a plain black rounded shape drawn by the script, not Apple's artwork.

## What is not right yet

1. **Shot 3 is a stand-in.** `09-friends-standin` is the Friends page from the `sample-screenshots` skill, padded to size, with no status bar. It shows the settings side of friends. Wanted: a friend's card with a cheer on a square, from the simulator, as a new raw screenshot (say `09-friend-card.png`). Until it exists the script cannot build shot 3 from the repository's own screenshots.
2. **Shots 1 and 5 use the same board.** A raw screenshot of the share sheet ("A picture" / "A link") would make 5 its own picture.
3. **The raw screenshots are from before 2026-12-08's changes** (tan buttons, switch halves, checkboxes). Retake them with the `app-store-screenshots` skill before anything is submitted.
4. **iPad.** Only the iPhone size is made. The iPad slot is 2064 x 2752; `shots.json` has one `size`, and the two `pop` entries give positions in iPhone pixels. Both need a second set of numbers, or positions as fractions.
5. **The crops in `pop` are pixel boxes in the raw screenshot** (a daubed square, the print and share buttons). If the board's layout moves, they need finding again.

## Where this could live

Beside the `app-store-screenshots` skill, as its second half: that skill takes the raw eight, this makes the captioned set from them. The raw eight stay as they are; the captioned ones are what goes on the product page.

## Uploading through Apple's API

Today the `app-store-screenshots` skill uploads by handing files to the page's hidden file inputs in a browser. That depends on a signed-in session and on Apple's page not changing; on 2026-12-08 a session had expired mid-task. Jay asked whether Apple has an API for this. It does:

- **Screenshots**: the App Store Connect API has had this for years. For a version's localization: an `appScreenshotSets` entry per display type, then per image reserve an `appScreenshots` entry with the file's name and size, upload the bytes to the addresses it returns, and commit with the MD5. A set's order can be replaced.
- **The Asset Library and the product page header** (new on 2026-10-05): Apple says uploads to Asset Library can be automated with the API. The endpoints are new; read Apple's API reference before writing against them, and treat any call sequence found elsewhere as unproven.
- **Key**: the same kind of key `local-build` already uses (`~/.appstoreconnect/`, `ASC_API_KEY_ID`, `ASC_API_ISSUER_ID`). Its role must allow editing the product page (App Manager or Admin). The rule in that skill holds here too: never read, print or copy the `.p8`.
- **Not through the API, by Jay's choice**: "Add for Review" stays his to press.

Suggested order: the script and the new raw screenshots first, then the screenshot upload, then the Asset Library endpoints.

## What is already in App Store Connect

Put there by the design session through the browser, none of it submitted for review:

- 2026-12-08: `header-logo-bingo-3840x1646.png`, a product page header. It reads "funk finger Bingo", from before the name was settled; a version reading "Resolution Bingo" exists and was not uploaded.
- 2026-12-08: the five captioned screenshots (`1-fun-things.png` to `5-share-your-progress.png`), in Asset Library as iPhone screenshots. They are placeholders in the sense of the list above. The third still carries the old headline, "Share it with your people"; the one in `set/` has the new one and has not been uploaded.
