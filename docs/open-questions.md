# Open questions

Move each to `decisions.md` when answered.

## Product
- App name? ("Resolution Bingo" is a placeholder.)
- Board size: fixed 5x5 with a free centre square, or selectable (3x3 / 4x4 / 5x5)?
- Can squares be edited after the board starts? Any limit?
- Social model: mutual friends, one-way followers, or private groups?
- Board visibility: private by default, friends-only, or public link?
- What counts as a cheer in v1: emoji reactions only, or comments too?
- Completion on the honour system, or optional photo/note?

## Technology
- Client: React Native (Expo) vs Flutter vs native. iOS, Android, or both first?
- Backend: managed (Supabase / Firebase) vs custom API.
- Auth: Apple / Google sign-in, email magic link, or phone?
- Distribution for early feedback: TestFlight + Play internal testing, Expo
  preview builds, or a PWA first?
- CI/CD: GitHub Actions assumed; build service (EAS, Fastlane, Codemagic)?
- Test strategy: unit + component + E2E tool (Maestro / Detox / Patrol)?
- Analytics and crash reporting for the feedback loop?
