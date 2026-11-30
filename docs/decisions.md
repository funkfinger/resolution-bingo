# Decision log

Append-only. Newest at the bottom. Format:

## YYYY-MM-DD — Title
**Decision:** what was decided.
**Why:** the reasoning, and alternatives rejected.

---

## 2026-11-30 — Iterative delivery with tests and CI from day one
**Decision:** Get a minimal build to users quickly and iterate on feedback.
Heavy automated test coverage and a CI/CD pipeline are requirements from the
first feature, not a later hardening step.
**Why:** Rapid iteration is only safe when regressions are caught automatically.

## 2026-11-30 — AI context lives in the repo
**Decision:** `CLAUDE.md` is the entry point; detail goes in `docs/`.
**Why:** Context is versioned with the code and available to every session.

## 2026-11-30 — iOS first
**Decision:** The first testers get an iOS build. Android follows later.
**Why:** One platform keeps the first feedback loop short.

## 2026-11-30 — Boards are 5x5
**Decision:** Every board is a fixed 5x5 grid (25 squares).
**Why:** The classic bingo shape; one size keeps layout and bingo detection simple.
