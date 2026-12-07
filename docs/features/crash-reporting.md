# Crash reporting

Status: written 2026-12-06, tested against a fake. The privacy policy change was published
the same day (Jay's yes), and this was merged and published to build 17 that night
(`4e3a8c1`). No report has been sent or seen.

When the app crashes on someone's phone, nobody tells us. This sends a report
to Sentry so the problem can be found and fixed. Crashes and errors only
(`docs/decisions.md`, 2026-12-05): it is not analytics and must not become it.

## For the person

- Nothing to see or do. If the app crashes, a report goes the next time it opens.
- If a screen breaks while drawing, the "Something went wrong" screen with
  "Retry" shows as before; the error is reported as well.
- The report doesn't say who I am or what is on my card (the privacy policy,
  "If the app crashes").
- It happens whether or not I'm signed in. There is no switch.

## What a report holds, and what it must not

Holds: the error and where in the code; the model of phone or iPad, its iOS
version, memory and storage; the app's version, build and over-the-air update;
a random id Sentry's software makes for this copy of the app.

Must not hold: name, account id, goals, photos, friends, IP address, what was
tapped, which addresses were fetched, a picture of the screen.

How that is kept true (`crashOptions` and `scrub` in `src/crash/crash.ts`,
pinned by `crash.test.ts`):

| Setting | Why |
|---|---|
| `sendDefaultPii: false` | No IP address, no device name. Sentry's server is told not to work the IP out either |
| `maxBreadcrumbs: 0`, `beforeBreadcrumb` returns nothing | A trail of taps would carry square labels, which hold goals; requests carry ids |
| `enableCaptureFailedRequests: false` | A failed request's address holds ids |
| `attachScreenshot`, `attachViewHierarchy` off | The screen is the card |
| `enableAutoSessionTracking` off | Counting opens is usage data, not crashes |
| No tracing, replay, profiling or logs | Not asked for at all |
| `beforeSend: scrub` | Takes `user`, `request`, `breadcrumbs`, `server_name`, `extra` off anything that got through |

`scrub` runs on errors from JavaScript. A crash in native code is sent by
Sentry's iOS software at the next launch and does not pass through it; the
settings above are what cover it.

**A change that sends more needs the privacy policy changed first.**

## How it works

- `src/crash/crash.ts` is the only file that talks to `@sentry/react-native`.
  `startCrashReporting()` is called once, at the top of `src/app/_layout.tsx`.
  It is off while developing and in a browser.
- `src/components/crash-boundary.tsx` is handed to the router as the layout's
  `ErrorBoundary`: the router catches an error thrown while drawing, so without
  this nothing would hear of it.
- The package, its `app.json` plugin and `metro.config.js` went into build 17;
  this is JavaScript only and the fingerprint is unchanged.
- Source maps: CI's publish job sends them after `eas update`
  (`sentry-expo-upload-sourcemaps dist`), if the `SENTRY_AUTH_TOKEN` secret is
  set in GitHub. Without it the step is skipped and reports still arrive, but
  the JavaScript in them can't be read back to the code. A failure there does
  not fail the publish.

## Only Jay can do

- Done 2026-12-06, by Jay's word (not looked at by Claude): in Sentry, project
  settings, Security & Privacy, "Prevent Storing of IP Addresses" is on. The policy
  says the service is told not to keep it.
- Done 2026-12-06: the GitHub repository secret `SENTRY_AUTH_TOKEN` (an organisation
  token, a new one for GitHub). Its name is in the repository's secret list, and the
  step first ran with it on `939ff7f`: "Uploaded bundles and sourcemaps to Sentry successfully".
- In App Store Connect, App Privacy: add Diagnostics, Crash Data, for App
  Functionality, not linked to the person, not used for tracking
  (`docs/app-store/README.md`).

## Done looks like

- [x] Started at launch in a built copy; off in development and on the web.
- [x] The settings that keep a report anonymous are pinned by tests.
- [x] A screen that breaks while drawing is reported.
- [x] The privacy policy change published (2026-12-06; read back from both addresses).
- [ ] A report seen in Sentry from a phone, with nothing in it that shouldn't be.
- [x] Source maps arriving from CI (2026-12-06, by the step's own report).
- [ ] A report readable back to the code.

## Not checked

- What a report from a real phone actually holds. Read the first one closely.
- Whether Sentry received build 17's symbols (`version-1.1.md`).
- There is no way yet to send a test report from a phone; the first real error will be the test.

## Not in this slice

A switch to turn reporting off. A "send a test report" control.
