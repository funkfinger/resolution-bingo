# Releasing

Two ways a change reaches testers:

| Change | How it ships | Trigger |
|---|---|---|
| JavaScript/TypeScript only | Over-the-air update (EAS Update), minutes | Automatic on every push to `main`, after checks pass |
| Native: new native package, `app.json`, Expo SDK upgrade, app version | New build on EAS, submitted to TestFlight | Run the **Release to TestFlight** workflow by hand (Actions tab) |

The app's runtime version uses the `fingerprint` policy: a hash of everything
that affects native code. An update only reaches builds with the same
fingerprint, so a JS update that needs native code the installed build lacks is
never delivered to it — testers just stay on what they have until the next
TestFlight build. If an update doesn't show up on a phone, that is the first
thing to check: run a release.

Testers get an over-the-air update the second time they open the app after it
is published (downloaded on first launch, applied on the next).

## One-time setup

These steps need an interactive login to Expo and Apple, so a person has to do
them once, from any computer with Node (a Mac is not required). Until they are
done, the update job skips itself with a notice and the release workflow fails
with a message pointing here.

Before starting, settle the app name and bundle identifier in `app.json`
(`expo.name`, `expo.ios.bundleIdentifier`; the identifier is settled as
`com.funkfinger.resolutionbingo`). The bundle identifier is registered with
Apple in step 4 and is awkward to change afterwards.

1. Log in to Expo (create a free account at expo.dev first):
   ```bash
   npx eas-cli@latest login
   ```
2. Create the EAS project. This writes `extra.eas.projectId` into `app.json`:
   ```bash
   npx eas-cli@latest init
   ```
3. Configure updates. This adds `updates.url` to `app.json`. Afterwards check
   that `runtimeVersion` still says `{ "policy": "fingerprint" }` and that the
   `production` profile in `eas.json` still has `"channel": "production"`:
   ```bash
   npx eas-cli@latest update:configure
   ```
4. Make the first build interactively. Sign in with your Apple Developer
   account when asked and let EAS create the distribution certificate and
   provisioning profile:
   ```bash
   npx eas-cli@latest build --platform ios --profile production
   ```
5. Give EAS an App Store Connect API key so CI can submit without a login.
   Choose the `production` profile, then **App Store Connect: Manage your API
   Key**, then **Set up your project to use an API Key for Expo Submit**:
   ```bash
   npx eas-cli@latest credentials --platform ios
   ```
6. Submit that first build. This creates the app in App Store Connect if it
   doesn't exist:
   ```bash
   npx eas-cli@latest submit --platform ios --profile production
   ```
7. In App Store Connect, open the app, then **App Information**, and copy the
   **Apple ID** (a number). Put it in `eas.json`:
   ```json
   "submit": { "production": { "ios": { "ascAppId": "1234567890" } } }
   ```
8. Create an access token at https://expo.dev/settings/access-tokens and add it
   to the GitHub repo as an Actions secret named `EXPO_TOKEN`
   (Settings, Secrets and variables, Actions).
9. Commit the `app.json` and `eas.json` changes and push to `main`.
10. In App Store Connect, under TestFlight, add testers.

## Accounts (Supabase and Sign in with Apple)

Sign-in only appears in builds that know a Supabase project. To turn it on:

1. Create a Supabase project and apply `supabase/migrations/`.
2. In Supabase, Authentication, Providers, enable **Apple** and add the bundle
   identifier from `app.json` as a client ID. Native sign-in needs nothing else.
3. Give EAS the project URL and publishable key as `production` environment
   variables, so both builds and over-the-air updates get them:
   ```bash
   npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value <url> --visibility plaintext
   ```
   ```bash
   npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_KEY --value <publishable key> --visibility plaintext
   ```
   For local runs, copy `.env.example` to `.env`.
4. Run **Release to TestFlight**. Adding Sign in with Apple changed the native
   app (a new capability), so builds made before it never receive these updates.

Sign in with Apple does not work in Expo Go against Supabase (the token is
issued to Expo Go, not this app) and is unreliable on the simulator; test it
from a TestFlight or development build on a phone.

## After setup

- Merge to `main`: checks run, then the JS is published to the `production`
  channel.
- Need a new binary: Actions, **Release to TestFlight**, **Run workflow**. It
  runs the checks, starts the EAS build and exits; EAS submits to TestFlight
  when the build finishes. Follow progress on expo.dev. Build numbers
  increment automatically. Bump `expo.version` in `app.json` by hand when
  starting a new user-facing version.

## Not verified yet

The workflows and config were written from the Expo docs and validated
locally (eas.json parses with the EAS CLI's own parser, the fingerprint
resolves, the YAML parses), but nothing has run against a real Expo or Apple
account. Expect to fix small things on the first real run and update this
file when you do. The same goes for the accounts section: the `eas env:create`
flags are from memory of the EAS CLI and sign-in has only been tested against
fakes.
