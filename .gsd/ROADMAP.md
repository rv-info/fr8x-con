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

## Phase 4 — Shared post round-trip repair

- Use request-scoped Supabase cookies when the service-role client is unavailable, preserving RLS.
- Normalize database post rows into the feed and Nexus UI models before ranking or rendering.
- Persist Nexus titles and backfill existing topic tags, publish visibility, and rate read policies.
- Aggregate review rows into the company directory model expected by the Nexus page.

## Phase 5 — Company identity across authentication and profile

- Trace and remove fabricated company-name fallbacks from member identity surfaces.
- Bind cached profile restoration to the current authenticated UID and clear it on logout.
- Distinguish profile read errors from missing rows so transient reads cannot create placeholder company data.
- Resolve legacy member profile rows by the authenticated email when necessary.
- Prevent profile edits from persisting a fallback or internal company ID as the legal name.
- Verify the login and profile code paths without changing production records.
