---
name: store-creative-assets
description: Make the App Store "Header and Search Results" assets for Funkfinger Bingo (iOS 27 and later): a looping video and a still for the product page header (21:9) and for search results (3:2). They are recorded from the app in the simulator and composed on the card's paper, then checked against Apple's limits, and uploaded only on the person's yes. Use when asked for an animated, video or "creative" asset, a product page header, a search results image or video, or when the board's look changes and these should follow.
---

# Header and search results assets

Apple's rules and sizes are in `docs/app-store/product-page.md`, "Header and search results". Read
them first. Some of the sizes were read only in summary, so check the "Header and Search Results"
tab in App Store Connect before uploading, and correct that file where it differs.

What we make: **the bingo moment**. A goal is daubed, the mustard sweep runs along the line, the
BINGO! sign drops in and the confetti falls, and then the loop fades back to the card before the
daub. It is the app's own footage, it needs no sound and no words, and it shows what the app is
for. One recording serves both slots.

| File in `docs/app-store/creative/` | For |
|---|---|
| `header.mp4`, `header.png` | Product page header, 3840 × 1646 (the PNG is the still, and the poster frame) |
| `search.mp4`, `search.png` | Search results, 2880 × 1920 (3:2, between Apple's least and most) |
| `raw/bingo.mov` | The recording they are made from |

Everything the composer needs is in `creative.json`. Change it there, never by hand on a file,
so the next run makes the same thing.

## What needs a yes

- **Show Jay the videos and stills before they go anywhere.** The look is his.
- **Uploading** changes the public listing. Do it only when asked, and say what went into which
  slot. The poster frame can't be changed after Apple approves the asset, so get it agreed first.
- The simulator is shared with other sessions. Take one with the simulator tool's `attach` (no
  device named), which gives one nobody else is using. Copy the app's data first if someone has
  been testing on it (`app-store-screenshots`, step 4).

## Steps

1. **A Release build on the simulator, seeded with the sample card.** Do this exactly as in
   `app-store-screenshots`, steps 1 to 5 (`shots.sh seed <udid>`). The sample card is one tap
   from a second bingo: "Swim in the sea", row 3, column 5. Use the iPad. Its card is the widest,
   and that suits 21:9 and 3:2 better than a phone's tall one.
2. **Record.** Start the recording, wait a second on the still card, do the moment, and let it
   play out:

   ```bash
   .claude/skills/store-creative-assets/record.sh start <udid> docs/app-store/creative/raw/bingo.mov
   ```

   Tap "Swim in the sea", tick "Done" on its sheet, then press "Save". The daub, the sweep and
   the sign play as the sheet closes. On the iPad on 2026-12-15, at 1032 × 1376 points, those
   were taps at (772, 732), (373, 281) and (605, 464): check each with a screenshot first. Wait
   until the confetti has gone and the card is still again (about 5 seconds), then:

   ```bash
   .claude/skills/store-creative-assets/record.sh stop
   ```

3. **Find the piece and the crop.** Pull frames to look at:
   `ffmpeg -i docs/app-store/creative/raw/bingo.mov -vf fps=2 /tmp/frames/%03d.png`.
   - `pieces`: `[start, end]` spans of the recording, joined in order. Two pieces skip the sheet:
     the still card before the tap, and from the moment the sheet has gone to when the card is
     still again. The 2026-12-15 recording used `[0, 2]` and `[12.6, 16.3]`. The sheet
     fades out over a few tenths of a second after Save: step through that part at `fps=10` and start
     the second piece on the first frame with none of it left (12.3 showed it fading). The loop fades from
     the end back to the first frame, so no sheet may show in either. Together they must make 5 to
     30 seconds, plus the fade.
   - `crop`: fractions of the recording, around the banner and the top three rows, where the line
     and the sign are. Leave out the status bar, the menu and the buttons.
   - `poster`: how far through the piece the still is taken, from 0 to 1. Pick the sign fully in
     with confetti falling.
4. **Compose and check:**

   ```bash
   uv run --no-project --with pillow python .claude/skills/store-creative-assets/compose.py .claude/skills/store-creative-assets/creative.json docs/app-store/creative
   ```

   It takes about a minute. Every line should start with `ok`. It checks each video's size, length (5 to 30 s), frame rate
   (30 or 60) and codec (H.264), and that each still is RGB at the slot's size.
5. **Look at them.** Play each video through twice, and look at both stills.
   - The loop shows no jump.
   - Nothing moves too fast, and nothing flashes.
   - Nothing from the "never" list in `product-page.md` is in them.
   - No sheet, keyboard, rating prompt or status bar shows.
   - The moment (the winning row and the BINGO! sign) is inside Apple's art safe area in both
     slots (`product-page.md` has the sizes). Draw the box on each still to check. The 2026-12-15
     videos failed this: framing the whole card tall left the sign outside it.

   A broken-looking frame is a bug to report, not an asset to ship.
6. **Show Jay**, with the stills and the videos' lengths.
7. **Upload, only when asked.** Use the "Header and Search Results" tab on the version page in
   the person's Chrome (`prepare-store-version` covers working there). Put `header.mp4` in Header
   and `search.mp4` in Search Results. Set each poster frame to the matching PNG's moment in the
   Asset Library ("Edit Poster Frame"). Save, reload, and look. The Asset Library is also in
   Apple's API (`store.sh` in `app-store-screenshots` uses it for screenshots), but placing a
   creative asset through it has not been tried.
8. **Record it** in the same pull request: the files, `creative.json`, and a line in
   `docs/app-store/README.md` saying which version they went on and when.

## Made so far

2026-12-15, from `raw/bingo.mov` on the iPad simulator: `header.mp4` and
`search.mp4`, 5.1 s each, with stills (made again the same day to cut the last of the sheet out). Jay has not seen them yet. Nothing has been uploaded.

## Things that go wrong

- `recordVideo` writes nothing until it is stopped with an interrupt: always use
  `record.sh stop`, never kill it by force.
- The recording's frame rate varies (the simulator only writes frames when the screen changes).
  The composer resamples to a steady 30 fps, so this is fine.
- The first tap after launching is sometimes swallowed (`app-store-screenshots`). Check with a
  screenshot before starting the recording.
- A rating prompt after the bingo: seeding puts it off (`rating.v1`). If it shows anyway, record
  again.
- The 9:41 status bar stays on the simulator afterwards: `xcrun simctl status_bar <udid> clear`.
