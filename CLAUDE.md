# Resolution Bingo (working name)

Mobile app for tracking fun things you want to accomplish, laid out as a bingo
board. Typically set up at the start of a year, resolution-style. Friends can
encourage and celebrate each other's progress.

This file is the entry point for AI context. Keep it short; put detail in `docs/`.

## Where context lives

| File | Holds | Update when |
|---|---|---|
| `docs/product.md` | What we are building and for whom; MVP scope | Scope or product intent changes |
| `docs/decisions.md` | Decisions made, with the reason (append-only) | Any tech or product decision is settled |
| `docs/open-questions.md` | Undecided things blocking or shaping work | A question appears or gets answered |

Read `docs/product.md` and `docs/decisions.md` before proposing features or
architecture. When a question in `open-questions.md` is answered, move it to
`decisions.md` with the reasoning.

## Working principles

- **Ship fast, iterate on real feedback.** Prefer the smallest slice that can
  reach users. Don't build for hypothetical needs.
- **Heavy test coverage.** Every change ships with tests. Logic that can be
  tested without a device (board state, bingo detection) lives in pure modules.
- **The pipeline is the gate.** Lint, typecheck and tests run in CI on every
  PR; main is always releasable.
- **Tone: fun.** Board items are things people enjoy doing, not chores. Copy
  and UX should celebrate, never nag or guilt.

## Stack

Expo SDK 58 (React Native, Expo Router, TypeScript strict, React Compiler on).
iOS first. Supabase is the chosen backend but is not wired in yet.

- `src/board/` — pure board rules (`board.ts`), device storage, `useBoard` hook.
- `src/components/` — UI. `src/app/` — routes only; keep logic out of it.
- Tests sit next to the code as `*.test.ts(x)`.

## Commands

```bash
npm run check      # lint + typecheck + tests with coverage — run before every commit
npm test           # jest (add -- --watch while developing)
npm run lint
npm run typecheck
npm run web        # run in a browser; quickest way to look at a change
npm run ios        # needs macOS + Xcode
```

## Expo notes

- Expo changes between SDKs. Check the versioned docs
  (https://docs.expo.dev/versions/v58.0.0/, index at https://docs.expo.dev/llms.txt)
  before using an Expo, EAS or React Native API from memory.
- Add packages with `npx expo install <pkg>` so versions match the SDK. If that
  can't reach Expo's servers (it can't from Claude cloud sessions), take the
  version from `node_modules/expo/bundledNativeModules.json` and `npm install` it.
- Never create `ios/` or `android/` by hand; configure native behavior in `app.json`.
- Testing Library v14 is async: `await render(...)`, `await user.press(...)`.

## Status

First slice done: a local single-user 5x5 board with bingo detection, saved on
the device. CI runs on every PR. Not done yet: EAS/TestFlight pipeline,
accounts, anything social. See `docs/open-questions.md`.
