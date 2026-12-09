---
name: sample-screenshots
description: Take sample screenshots of Funkfinger Bingo's screens (Friends, Account) in a browser at a phone's size, light and dark, against a made-up server, without a simulator or an account. Use when a design or layout change needs looking at, when asked for "screenshots", "a look at" or "before and after" of a screen, or to give a design session pictures of the app as built.
---

# Sample screenshots

Pictures of the app's screens as the code in this checkout draws them: a phone's width
(390 x 844 points, saved at 2x as 780 x 1688), light or dark, with invented friends. One
script does it in under a minute once packages are installed.

These are for looking at a design. They are a browser's drawing of the app, not a phone's:
say so wherever they are shown. The App Store's pictures come from the simulator
(`app-store-screenshots`).

## What it needs

- This repository checked out, with `npm ci` run.
- Google Chrome or Chromium (set `CHROME` to its path if it is not found).
- Port 8317 free (or set `PORT`).
- Nothing uncommitted in `src/app/friends.tsx`, `src/app/account.tsx`, `src/theme.ts` or
  `src/notifications/push.ts`. The script edits those four and puts them back with git.

## Take them

```bash
.claude/skills/sample-screenshots/shots.sh <out-dir>
```

That takes the eight in `shots.txt`: Friends with three friends and with none, light and
dark; a code typed; the checkboxes before the phone was asked and with notifications on;
Account, light and dark. For other shots,
write a list of your own and pass it second:

```bash
.claude/skills/sample-screenshots/shots.sh <out-dir> my-shots.txt
```

Then **open every picture and look at it** before showing it to anyone. A loading spinner,
the board where Friends should be, or a blank page means the harness needs fixing, not that
the screen looks like that.

## What a line can ask for

Each line of the list is a file name, then choices joined with `&`:

| Choice | Means |
|---|---|
| `page=friends`, `page=account` or `page=board` | Which screen. Friends if left out. The board is a new card with nobody signed in: no made-up goals yet |
| `n=0` to `n=3` | How many friends. Three if left out |
| `scheme=light` or `scheme=dark` | Light or dark |
| `push=1` | Pretend a phone never asked about notifications: shows the per-friend checkboxes on Friends, empty, and the Notifications box on Account. A browser has no notifications, so without it neither shows |
| `push=on` | Pretend a phone that said yes: the per-friend checkboxes show on Friends, all ticked, and Account's switch is on |
| `type=ZZ99Z Z99ZZ` | Type that into the screen's first box |
| `w=`, `h=` | Another size in points, 390 x 844 if left out. Nothing narrower than 290 |

## Before and after

Take a set on each branch into two folders. The script works on whatever is checked out,
so commit first, switch, and run it again.

## How it works

`harness.py` puts a temporary harness in the working tree, and the script takes it out
again when it ends, however it ends:

- `src/zz-fake.ts` (from `fake-server.ts.txt`): a made-up server, signed in, with invented
  friends and the invite code `AB12CD34EF`. Friends and Account are handed it in place of
  the real one, so no real server is spoken to and no account is needed.
- `public/zz-frame.html` (from `frame.html`): the app in a phone-sized frame. Chrome will
  not lay out a window narrower than 500 points, so the phone is a frame inside a wider
  window, and `crop.js` keeps just the frame.
- `src/theme.ts` reads `scheme` (a browser cannot choose light or dark in this app) and
  marks the introduction as seen. `src/notifications/push.ts` reads `push`.

Headless Chrome does not exit by itself against a dev server, so the script waits for the
picture and then stops it.

## Adding a screen or a state

- **More friends, other names, another answer from the server:** edit `fake-server.ts.txt`.
  Keep everything in it invented: never a real person's name, a real invite code or
  anything from the real database.
- **Another screen:** it needs an edit in `harness.py` handing that screen the fake server,
  and its route file added to `TOUCHED` in `shots.sh`. A new route file of your own does
  not work: the tab layout sends unknown routes to the board.
- **A state reached by tapping** (a dialog open, a friend's card): not built. Add a choice
  to `frame.html` that clicks, the way `type` types.

If `harness.py` stops with "no longer has the text the harness edits", the app's code has
moved on. Update that edit to match; do not loosen the check.

## Rules

- The harness is never committed. After a run `git status` should show nothing of it:
  no `src/zz-fake.ts`, no `public/`, none of the four files changed. Check.
- Never point the harness at the real server, and never sign in to take a picture.
- Do not add to `package.json`'s `scripts` for this (they are part of the fingerprint).
- Save pictures outside the repository, or, when they are to be kept, under
  `docs/design/screenshots/<date>-<what>/` with a README saying what they show and that
  they are from a browser with made-up data. Committing them is the person's call.

## What it does not show

The bottom menu, a board with goals on it, a friend's card, dialogs, the per-friend notification switches,
an iPad, larger text sizes, and anything only a phone draws (the keyboard, the status bar,
safe areas). Say what was not captured when reporting.
