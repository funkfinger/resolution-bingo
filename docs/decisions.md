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
