# Godfather Redesign State

## Wave 1 Summary

**Objective:** Stabilize shell/table foundations and make audit activity read-only and truthful.

**Changes:**
- Sidebar route groups start collapsed; only the active module opens on navigation.
- Desktop sidebar collapse keeps its 68px geometry, and mobile drawer exposes readable labels.
- Shared Godfather tables receive consistent dense typography, sticky headers, row separators, and horizontal overflow handling.
- Audit listing now queries Supabase with exact count, date/module/search filters, bounded page sizes, server sorting and pagination.
- Generic records endpoint is restricted to immutable audit-log reads; write/delete methods are rejected.
- Company DELETE semantics were changed to reversible deactivation/archive with explicit ID confirmation, reason, and audit append.
- Dashboard security counters now use the API's actual summary object; dashboard audit rows no longer fall back to browser-local activity.

**Verification:**
- `node node_modules/typescript/bin/tsc --noEmit`: passed.
- `npm run build`: passed; pre-existing lint warnings remain and the external font fetch was unavailable.
- `git diff --check`: passed (Git reports line-ending normalization warnings only).
- `npm test`: incomplete; `npx -y tsx` did not finish retrieving the runner.
- Visual browser verification: blocked because the browser surface could not reach the local preview at `localhost:3100`.

**Risks / Debt:**
- This does not complete the requested migration of all 38 table-bearing pages. Most still use their existing data-loading paths and several rely on in-memory datasets; each must be audited and migrated without unbounded scans.
- Generic server-side CRUD, authorization matrices, module-specific archive/restore, and comprehensive audit wiring remain unimplemented.
- Production verification/deployment has not occurred.
- Build exposed a pre-existing missing/default `GODFATHER_KMS_ENCRYPTION_KEY` production configuration warning.

**Next Wave TODO:**
- Audit each listing query, API authorization, RLS policy, ownership and retention semantics.
- Replace full-table client reads with module-specific bounded server queries and exact counts.
- Migrate operational pages to the shared server-capable table and implement actions only where safe.
- Add passing architectural gates and desktop/tablet/mobile screenshots.

## Current Position

Phase 1 implementation is underway. TypeScript and production build pass; mandatory test gate and screenshot evidence are still outstanding. No production deployment is claimed.
