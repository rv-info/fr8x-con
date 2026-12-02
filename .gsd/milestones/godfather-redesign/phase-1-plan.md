---
phase: 1
plan: 1
wave: 1
gap_closure: false
---

# Plan 1.1: Godfather UI foundation

## Objective
Stabilize the Godfather shell and shared table presentation, reduce sidebar clutter, and make the command dashboard's activity listing truthful and tabular without changing authentication or data permissions.

## Tasks

<task type="auto">
  <name>Stabilize responsive shell and navigation defaults</name>
  <files>app/globals.css, components/godfather/GodfatherSidebar.tsx</files>
  <action>Keep desktop sidebar geometry compatible with the existing collapse control, keep mobile drawer behavior, and expand only the navigation section matching the current route. Do not alter roles or route access.</action>
  <verify>npm run build</verify>
  <done>Desktop shell remains horizontal; collapsed width remains 68px; mobile drawer remains off-canvas until requested; on the dashboard navigation groups start collapsed.</done>
</task>

<task type="auto">
  <name>Standardize shared table surface and activity table honesty</name>
  <files>app/globals.css, app/godfather/platform/audit/page.tsx</files>
  <action>Give Godfather data tables consistent sticky headers, clear row separators, compact scanning and horizontal overflow containment. Render audit page rows from bounded Supabase audit records and do not merge browser-local session entries into a page labelled as the immutable ledger. Do not add edit/delete behavior to security history.</action>
  <verify>npm run build; git diff --check</verify>
  <done>Audit ledger remains read-only, uses actual database records, and table content can be scanned without breaking narrow layouts.</done>
</task>

## Must-Haves
- [x] SPEC finalized and phase plan recorded.
- [x] Authentication and role checks unchanged in the touched UI/API paths.
- [x] Build and diff checks pass.
- [x] No production deployment is claimed.

## Verification note

- `node node_modules/typescript/bin/tsc --noEmit`: passed.
- `npm run build`: passed (existing lint warnings; external Google Fonts fetch unavailable).
- `npm test`: blocked waiting for `npx -y tsx` package retrieval; runner did not complete.
- Browser visual capture: local preview server started, but the available browser surface could not reach `localhost:3100`; desktop/mobile visual acceptance remains open.
- Build emitted the pre-existing production warning that `GODFATHER_KMS_ENCRYPTION_KEY` is missing/defaulted. This UI phase did not change encryption configuration.
