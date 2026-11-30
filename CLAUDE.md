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

## Status

Repo scaffold only. No tech stack chosen yet — see `docs/open-questions.md`.
Commands (build, test, lint, run) will be listed here once the stack exists.
