# An App Clip for invite links

**Status:** building (2026-12-15). Jay agreed the scope that day: an invite only,
in 1.5.0 (1.4.0 goes to the store as it is, with build 23), with the code handed
to the full app in the first slice. The first slice is written on the
`app-clip` branch: the clip's Swift passes `scripts/clip-check.sh`, and a
Release build for the simulator builds with the clip inside. Not yet seen: the
clip opened on the simulator or a phone, a signed build, an App Clip card in
Messages, the hand-over after a real install. Needs Jay's setup (below) first.

## Who and why

A friend who doesn't have the app yet taps my invite link. Today they get the
`/invite` web page: what the link is, my code, and an App Store link. After
installing they have to go back and tap the link again, or type the code
(`links.md`).

An App Clip is a small piece of the app that iOS fetches and opens from a
link in a second or two, with no install. It shows as a card under the link
in Messages and over the page in Safari. Ours would greet the friend, show
the invite, offer the full app, and keep the code, so that the full app,
once installed, opens straight on the invite with nothing to tap again.

## Stories (first slice)

- My friend, without the app, taps my invite link in Messages. Under the
  link is a card: "Funkfinger Bingo", a picture, "Open". They tap Open.
- The App Clip opens: "A friend invited you!", my code in two groups of five,
  and "Get Funkfinger Bingo". iOS shows its own App Store panel at the
  bottom, so the install is one tap.
- They install the app and open it. Friends opens with the invite dialog
  already showing my code ("Add friend" / "Not now"), as if they had tapped
  the link. They connect first if they need to; the invite waits, as it does
  today.
- A friend who already has the app never sees the clip: the link opens the
  app as it does today.
- A link with no code, or a broken one, still opens a friendly clip:
  "Funkfinger Bingo" and the button to get it.

## What done looks like (first slice)

- A native App Clip target (`targets/clip/`, Swift and SwiftUI, no React
  Native), built by `@bacons/apple-targets` like the notification service
  extension. Bundle id `com.funkfinger.bingo.clip`, iOS 16.4 and later, named
  "Funkfinger Bingo", with the app's icon.
- The clip reads the code from the link it was opened with (after the `#`,
  or in the path), with the same rules as `src/friends/invite-link.ts`. Both
  are run against one table of links, `src/clip/invite-links.json`: by jest
  for the app, by `scripts/clip-check.sh` for the Swift (on a Mac).
- The clip writes the code to the App Group the app and widget already share
  (`group.com.funkfinger.bingo`, key `clipInvite`). Nothing else is kept. The
  clip makes no network calls, has no sign-in and no crash reporting.
- The full app, once it is ready to show a screen, takes a waiting code from
  the App Group once, removes it, hands it to `src/friends/invited.ts` and
  opens Friends, where the invite dialog comes up (`src/clip/`). JavaScript
  only: the storage module came with the targets plugin in 1.2.0, so on a
  build without the clip it finds nothing.
- The website's association file names the clip (`appclips`). In the
  repository now; published with the clip (below).
- A Release build for the simulator builds with the clip inside.
- `npm run check` passes. The fingerprint moves (`fingerprint.config.js`
  counts `targets/`), so the version is 1.5.0 and it needs a new build.

## Not in the first slice

- A shared card (`/<share id>`) in the clip. The web page already shows it;
  drawing the card in Swift would be a third copy of its look (after the
  app and `board-print.ts`, plus the web page). Later, if wanted.
- Adding the friend inside the clip (would need Sign in with Apple and the
  account in the clip).
- QR codes or App Clip Codes.

## Setup only Jay can do (Apple, App Store Connect, AWS)

Each needs his yes; none can be done from the repository. In this order:

1. **Before merging:** cut `release/1.4` from main just before this pull
   request (`docs/release.md`, "A branch for the line before"), so 1.4.0
   builds keep getting over-the-air fixes.
2. **The clip's App ID and profile,** the way the widget's were made
   (`docs/release.md`, "The widget extension and the App Group"), from an
   up-to-date main after `npm ci`:
   `rm -rf ~/.app-store/auth` then
   `EXPO_NO_KEYCHAIN=1 npx eas-cli@latest credentials --platform ios`,
   production, "Build Credentials", "All". It should register
   `com.funkfinger.bingo.clip` with App Groups and Associated Domains and
   make a profile for it. The targets plugin's author says App Clip signing
   on EAS is "not fully automated yet": if EAS doesn't do it, the App ID can
   be made by hand in the Apple Developer site (Identifiers, App IDs, App
   Clip, parent `com.funkfinger.bingo`, capabilities App Groups with
   `group.com.funkfinger.bingo` and Associated Domains), then `credentials`
   run again.
3. **Build 1.5.0** with the `local-build` skill. Its `verify` step should
   also show the clip in `FunkfingerBingo.app/AppClips/Clip.app` with the
   app's version and build number (Apple refuses a clip whose numbers
   differ; build 23 showed EAS sets them on every target).
4. **App Store Connect,** on the 1.5.0 version page once the build is chosen:
   the "App Clip" section (the default App Clip experience): a header image,
   a subtitle and the action "Open". The limits and what to put there are
   in `docs/app-store/product-page.md`, "The App Clip card". The
   `app-clip-card` skill makes and checks them (`card.json`; the header is
   `docs/app-store/app-clip/header.png`, made 2026-12-15 and not yet seen
   by Jay) and enters them when asked. That covers Messages and Safari.
   Advanced experiences (a URL prefix, QR codes, Maps) are not needed. The
   review notes say how to open it: an invite link, and that the clip only
   shows the invite and the App Store panel.
5. **After the clip is approved,** publish the website
   (`site/bingo-share/deploy.sh`) so the association file names the clip.
   Apple takes a while (up to a day) to pick it up.
6. **The privacy policy** (wording below) goes up with the clip, with Jay's
   yes on the words.

To try it before then: in the simulator or on a phone with the app removed,
Settings, Developer, "Local Experiences" registers a URL prefix
(`https://bingo.funkfinger.com/invite`) for the clip; or run the clip from
Xcode with `_XCAppClipURL` set to an invite link. TestFlight can also open the
clip from the build's page ("App Clip" invocations, set in App Store Connect).

## The privacy policy

The clip keeps one thing, someone else's invite code, on the phone, and sends
nothing. Proposed for `site/src/bingo/privacy.md`, a section after "If you
open someone's share link" (not yet added: its words need Jay's yes):

> ## If you open an invite link without the app
>
> An invite link can open a small part of the app, an App Clip, without
> installing it. It shows the invite and a way to get the app. It sends
> nothing to us and asks nothing about you. It keeps the invite code on your
> phone, so that if you install the app, the app can offer you the invite;
> the app takes the code the first time it opens and removes it. iOS deletes
> the App Clip and what it kept if you don't use it.

## Things to know

- Expo has no App Clip feature of its own. `@bacons/apple-targets` (5.0, in
  the project already) makes the target; its author notes App Clip signing
  on EAS is not fully automatic and React Native in a clip breaks with
  `expo-updates`, which is why the clip is plain SwiftUI.
- An App Clip must stay small (15 MB for iOS 16). A SwiftUI clip is well
  under 1 MB.
- iOS keeps App Clip data for a while and deletes it if the clip isn't used;
  the app group is the one place it survives into the full app.
- Whether the part after `#` reaches the clip is assumed (it reaches the full
  app; `links.md`). Checked on the simulator before the slice is done.

## Decided (Jay, 2026-12-15)

1. The clip does an invite only. A shared card stays on the web page.
2. 1.5.0, not 1.4.0: 1.4.0 goes to the store as it is.
3. The code is handed to the full app in the first slice.

## Assumed

- The clip's words and look: the card's colours and a serif "BINGO", in the
  system typefaces (bundling the card's two fonts would add to the clip for
  little). Claude's choice; easy to change before the build.
- An invite link on a phone with the app keeps opening the app, never the
  clip (iOS does this when the app is installed).

## Still to decide (before step 5)

- **Where the Smart App Banner tag goes.** Safari and Messages show the App
  Clip card for a page whose HTML carries
  `<meta name="apple-itunes-app" content="app-id=6841231389, app-clip-bundle-id=com.funkfinger.bingo.clip, app-clip-display=card">`
  (Messages reads the HTML, not what the script draws). The `/invite` page
  and a shared card are the same `index.html`, so either the tag goes on
  every page (a share link would offer the clip too, which shows only
  "Funkfinger Bingo" and the button there), or `/invite` gets a page of its
  own, which needs a rewrite rule in the Amplify app (an AWS change).
  Proposed: a page of its own. Not in the first pull request.
