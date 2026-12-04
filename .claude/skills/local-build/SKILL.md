---
name: local-build
description: Build the Funkfinger Bingo iOS app on a Mac (this one, or mac-ai.local over ssh) instead of on EAS, verify the .ipa, and upload it to TestFlight. Use when a change needs a new TestFlight build (a native package, an app.json change, a new icon) or when asked to "build", "make a build", "cut a build" or "release to TestFlight".
---

# Local build

Makes a signed `.ipa` without using one of the 15 monthly EAS cloud builds or waiting in EAS's
free-tier submission queue (about 80 minutes). One script does the work:
`.claude/skills/local-build/build.sh`. A build takes about seven minutes once packages are
installed.

Only build when a build is needed. JavaScript-only changes reach testers over the air when
they merge to `main`; a build is for native changes (see "Expo notes" in `CLAUDE.md`). If
several native changes are waiting, put them in one build.

## Before you build

1. Be on the commit to release, normally an up-to-date `main` with CI green.
2. Check `CHANGELOG.md` has lines for what is going out under "Not yet in a build".
3. Building is the person's call. Start one only when they asked for a build.

## Build

On this Mac:

```bash
.claude/skills/local-build/build.sh build
```

On the faster Mac (`mac-ai.local`, M5 Pro), from this Mac:

```bash
.claude/skills/local-build/build.sh remote mac-ai.local
```

`remote` sends the current commit (not uncommitted changes) to `~/builds/resolution-bingo` on
that Mac, builds there, and copies the `.ipa` back into `dist/` here. Prefer it when this Mac
is busy.

Either way the script runs `doctor`, `npm ci`, `npm run check`, the build, and `verify`, and
ends with `Built: <path>`. The file is named `FunkfingerBingo-<version>-build<number>.ipa`.
Run it in the background and wait for it; do not poll.

The build number comes from EAS and goes up on every attempt, including failed ones, so
numbers skip. That is fine with Apple. Report the number the script prints, not the one you
expected.

## Verify

`build.sh verify <ipa>` checks the version, build number, bundle id (`com.funkfinger.bingo`),
that it covers iPhone and iPad, that the signature verifies, and that a provisioning profile
is embedded. `build` and `remote` run it for you. If the build changed something visible in
the bundle, such as the icon, look at that too: unzip the `.ipa` and convert
`Payload/*.app/AppIcon60x60@2x.png` with `xcrun pngcrush -revert-iphone-optimizations`.

## Upload

Uploading puts a build in front of testers, so do it only when the person asked for the build
to go to TestFlight.

- If an App Store Connect API key is set up on the Mac: `build.sh upload <ipa>`. It uses
  `xcrun altool`, Apple's command line uploader. Look for `UPLOAD SUCCEEDED` in its output.
- Otherwise the person drags the `.ipa` into Apple's Transporter app and presses Deliver. Tell
  them the full path.

Apple processes an upload for a few minutes before it shows in TestFlight. Do not use
`eas submit`: it goes through the free-tier queue.

## Afterwards

- In `CHANGELOG.md`, move the "Not yet in a build" lines under a heading for the new build
  number and date.
- Tell the person: the build number, what is in it, where the file is, and whether it was
  uploaded or is waiting for them.

## One-time setup of a Mac

`build.sh doctor` says what is missing. A Mac needs:

- Xcode, opened once. Installing it and accepting its licence is the person's to do.
- `brew install node@22 cocoapods fastlane`.
- `npx eas-cli login`, by the person. Signing credentials come from EAS on every build.
- Apple's current intermediate certificate in the login keychain. It is a public file, but it
  changes the keychain, so ask first. Download `AppleWWDRCAG3.cer` from
  https://www.apple.com/certificateauthority/, check it with `security verify-cert -c <file>`,
  then `security add-certificates -k ~/Library/Keychains/login.keychain-db <file>`.
- For command line uploads only: an App Store Connect API key. The person creates it
  (App Store Connect, Users and Access, Integrations; the App Manager role is enough), puts
  the downloaded `AuthKey_<id>.p8` in `~/.appstoreconnect/private_keys/`, and writes two lines
  to `~/.appstoreconnect/resolution-bingo`: `ASC_API_KEY_ID=<id>` and
  `ASC_API_ISSUER_ID=<issuer id>`. Never read, print or copy the `.p8` file.

Set up so far: this Mac (built build 10) and `mac-ai.local` (built builds 11 and 13 through
`remote`). This Mac has an upload key: `build.sh upload` sent build 13 on 2026-12-03. Its
output has one harmless `ERROR ... CDUploaderStateInfoResumeFilePath` line before
`UPLOAD SUCCEEDED`.

## When it fails

| The log says | Cause | Fix |
|---|---|---|
| `Distribution certificate ... hasn't been imported successfully` | Apple's intermediate certificate is missing or expired | Install it (above) |
| `exportArchive Copy failed` | Homebrew's `rsync` is ahead of Apple's on the path | Use the script; it puts `/usr/bin` first |
| `The checks failed; not building.` | `npm run check` failed | Fix the code; never skip the checks |
| `Provisioning profile ... doesn't include the Push Notifications capability` (or another capability) | The app gained a capability after the profile was made | The person runs `npx eas-cli credentials` in the project folder: iOS, production, Build Credentials, "All: Set up all the required credentials", and answers **n** to reusing the old profile |
| An Expo login or credentials error | Not logged in, or credentials changed | The person runs `npx eas-cli login` |

For anything else, read `dist/local-build.log` from the first `error`. Report what you found
and stop; do not retry the same build repeatedly, since each attempt uses a build number.
