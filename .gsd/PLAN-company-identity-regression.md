---
phase: 5
plan: 1
wave: 1
gap_closure: true
---

# Plan 5.1: Preserve Company Identity Across Sessions

## Objective

Stop login/profile hydration and edit fallbacks from presenting or saving a fabricated company name. Keep Supabase profile data authoritative, prevent stale cached profiles from crossing account sessions, and resolve legacy profiles safely.

## Context

- `.gsd/SPEC.md` — finalized company-identity amendment.
- `lib/context/AuthContext.tsx` — login/session hydration and logout cache handling.
- `lib/supabase/db.ts` — profile row mapping and read semantics.
- `app/api/auth/login/route.ts` — server login profile resolution.
- `lib/auth-guard.ts` — profile fallback for authenticated requests.
- `app/profile/page.tsx`, `components/layout/Sidebar.tsx` — company rendering/editing.

## Tasks

<task type="auto">
  <name>Remove fabricated company values and stale identity fallbacks</name>
  <files>
    lib/supabase/db.ts
    lib/context/AuthContext.tsx
    lib/auth-guard.ts
    lib/server-auth-store.ts
    app/api/auth/login/route.ts
    app/profile/page.tsx
    components/layout/Sidebar.tsx
  </files>
  <action>
    Normalize blank and internal `CMP-*` company fields as absent. Distinguish found, missing, and failed profile reads for login self-healing. Resolve legacy profiles by email when a primary key lookup misses. Never persist generic or seeded organization names. Restore cached profiles only for the matching Auth UID and purge on logout. Ensure profile form state follows the current user and only saves a valid company value explicitly supplied for that user.
  </action>
  <verify>
    Review the resulting identity paths and run the repository's applicable verification gate; inspect `git diff` to confirm unrelated working-tree changes are untouched.
  </verify>
  <done>
    Company identity no longer changes because of a hard-coded fallback, mismatched cached UID, profile lookup error, or legacy-ID lookup miss. The canonical Supabase company value is preserved and used after re-login.
  </done>
</task>

## Must-Haves

- [ ] No active profile/auth UI path substitutes `SYB INTERNATIONAL`, `COGOPORT PRIVATE LIMITED`, or generic sample-company text for the current member.
- [ ] No login self-heal writes a placeholder company because a profile read failed.
- [ ] Logout clears cached profile identity; cache restore requires UID match.
- [ ] Profile lookup has a bounded email fallback for legacy IDs.
- [ ] Existing role checks, RLS, account IDs, and unrelated worktree changes remain intact.
