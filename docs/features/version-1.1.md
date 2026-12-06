# Version 1.1: the next native build

Status: planned with Jay (2026-12-05). The native pull request is written
("The native pull request, as written" below) and not merged. No build yet.

This is the plan for the build, not a feature. Each piece below gets its own
file in this folder before it is built; the photo's is `square-details.md`.

## Why a plan

1.1 is the first build with a new native side since build 13. Phones on 1.0
stop getting what merges to main the moment it lands (`docs/release.md`,
"Versions, tags and release branches"). A native change costs a build and a
trip through App Review, so everything native that is wanted soon goes in
together.

## The shape: native side first, features after

Only the packages and the `app.json` entries need a new build. What uses them
is JavaScript and can follow over the air onto that build. So 1.1 is one
native pull request, one build, then ordinary pull requests.

## What goes in the native pull request

All of these are in SDK 58's list (`node_modules/expo/bundledNativeModules.json`,
read 2026-12-05). Install with `npx expo install`.

| For | Package | Notes |
|---|---|---|
| Photo: camera and library | `expo-image-picker` | Two sentences in `app.json`: why the camera, why the photo library |
| Photo: shrink before sending | `expo-image-manipulator` | Re-encoding also drops where the photo was taken |
| Photo: showing them | `expo-image` | Already installed |
| Haptics | `expo-haptics` | The design spec says which, where (`docs/design/design-spec.md`) |
| Ask for a rating | `expo-store-review` | Apple's own prompt; Apple limits how often it shows |
| Share the card as a picture | `react-native-view-shot`, `expo-sharing` | |
| Sound | `expo-audio` | |
| Crash reporting | `@sentry/react-native` | See "Not yet checked" |
| Links that open the app | none | An `associatedDomains` entry in `app.json`, and a file on `bingo.funkfinger.com` |

With them: `expo.version` to 1.1.0, and `node scripts/native-line.mjs --write`
for the new fingerprint. If the app's own name is ever to change
(`docs/app-store/README.md`, "The store name"), this is the pull request for it.

## Order

1. **Before the native change.**
   - Jay submits 1.0.1 (build 16) to App Review.
   - Build the new-build note (`new-build-note.md`), so phones on 1.0 are told
     when 1.1 is in the store. It is JavaScript, so it reaches them over the air.
     Built 2026-12-05; not seen on a phone.
   - Extend the "Protect main" ruleset to `release/**` (Jay's yes).
   - Cut `release/1.0` from the last commit on main with the old fingerprint.
2. **The native pull request**, merged with the `merge-pull-request` skill's
   "A native change" section.
3. **Build 17 to TestFlight** (`local-build`). It looks like 1.0.1 at first.
4. **Features, over the air to build 17, smallest first.**
   1. Haptics, with the dauber drop.
   2. The rating prompt, after a bingo.
   3. Sound.
   4. Share the card as a picture.
   5. Links that open the app, including an invite link that adds the friend
      with no code to type.
   6. Crash reporting switched on, with the privacy policy change.
   7. The photo, in slices (`square-details.md`).
5. **Submit 1.1** when the photo is done.

A fix wanted on 1.0 as well goes to main first, then to `release/1.0`.

## The native pull request, as written (2026-12-05)

- The eight packages, at SDK 58's versions, installed with `npx npm@10 install`.
- `app.json`:
  - `expo-image-picker`: the two sentences Apple shows, for the camera and
    for the photo library. No microphone (video is not taken).
  - `expo-audio`: no microphone and no playing in the background, so the app
    asks for nothing and declares no background mode.
  - `@sentry/react-native/expo`: Jay's organisation and project. The access
    token is never in the file; it comes from `SENTRY_AUTH_TOKEN`.
  - `ios.associatedDomains`: `applinks:bingo.funkfinger.com`.
  - `expo.version` 1.1.0.
- `metro.config.js`: Sentry's wrapper around Expo's defaults, so each bundle
  and its source map carry a matching id.
- `native-fingerprint.txt`: `ca8622428754495b15f17982b44c93038cb32315`.

No feature uses any of it yet, and Sentry is not started: nothing is sent
anywhere until the crash-reporting pull request, which comes with the
privacy policy change.

Checked: `npm run check`; the version guard; `npx expo export --platform ios`
bundles, and the source map carries Sentry's id; `npx expo config --type
introspect` shows the two sentences, the link entry, no microphone sentence
and no background mode.

Not checked, and only a build can: that the native side compiles with these
packages, and that signing accepts the link entry.

Before build 17:

- Jay turns on "Associated Domains" for the app and the provisioning profile
  is made again if signing asks for it.
- Jay sets `SENTRY_AUTH_TOKEN` where the build runs. Sentry's pages do not
  say what a build does without it; `SENTRY_DISABLE_AUTO_UPLOAD=true` in the
  build's environment turns the upload off if it gets in the way.

## Crash reporting: what is known (2026-12-05)

From Sentry's pages for Expo, read that day.

- Sentry's project: organisation `jay-wiggins`, project `resolution-bingo`.
  Its DSN, the address reports are sent to, is not a secret (it ships inside
  every app): `https://bd7f5533dfa1a334f53d4e5ccc6085c0@o4512552300118016.ingest.us.sentry.io/4512552323973120`.
- Sentry's wizard was not used. Its example turns on session recordings,
  tracing, a feedback widget and `sendDefaultPii` (IP address, user). None of
  those is wanted: crashes and errors only.
- Off unless asked for: `sendDefaultPii`, screenshots, the view hierarchy,
  tracing. On unless turned off: breadcrumbs of console logs, and the full
  address of every request the app makes. Both need switching off or
  trimming, since addresses and logs can carry ids. Sentry's servers also
  work out the sender's IP address from the request; there is a project
  setting to not keep it.
- Every report is tagged with the over-the-air update's id, channel and
  runtime version, with nothing to set up.
- Source maps for an update: after `eas update`,
  `npx @sentry/expo-upload-sourcemaps dist` with `SENTRY_AUTH_TOKEN`. That
  goes in CI's publish step, with the token as a GitHub secret.

## Decided (2026-12-05, `docs/decisions.md`)

- All of the above are in.
- A photo is seen by friends, and is on the printed card and the share page.
- On a share link, photos show only when the owner turns them on.
- Photos are kept in Supabase Storage. The database stays on Supabase.
- Crash reporting is in.

## Only Jay can do

- Create the Sentry account and set its token as a secret.
- Turn on "Associated Domains" for the app in his Apple account.
- Say yes to the privacy policy changes: photos kept in the account, and the
  crash reporting company named. Both also change the App Privacy answers.
- Say yes to the ruleset change.

## Not yet checked

- What a native build does when `SENTRY_AUTH_TOKEN` is missing.
- Whether "Associated Domains" needs the provisioning profile made again, as
  push did.
- Supabase's free plan's storage limit, against what photos will need.

## Open questions

Also in `../open-questions.md`, "Version 1.1".

- Sounds: made, bought or found, and their licence.
- Crash reporting: which plan, and whether a person can turn it off.
- What a friend's notification says when a goal is finished with a photo.
  Showing the photo inside the notification needs a second native target and
  is not in this build.
- Any words at the moment of adding a photo with other people in it.
