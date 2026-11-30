# Correction Plan

## Phase 1 — Shared data and safe rate ingestion

- Normalize database rate rows to the client rate model.
- Add bounded pagination to the rates API and feed/review reads.
- Allow authenticated members to bulk import/update only their own rates.
- Inspect CSV uploads server-side before parsing or writing rates; report rejected files and API errors.
- Ensure feed posts and Nexus topics/reviews share across authenticated users while cases stay owner-scoped.

## Phase 2 — Rate table controls

- Add select-all and per-row bulk selection with ownership-aware bulk editing.
- Add user-controlled column resizing and prevent content overlap.

## Phase 3 — Brand assets and verification

- Use the canonical FR8X favicon and app icon assets.
- Run the build and architectural quality gate; review the final diff.
