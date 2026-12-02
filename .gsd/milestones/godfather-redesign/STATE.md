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

## Wave 2 Summary

**Objective:** Establish a measurable source inventory, repair an unbounded/inaccurate Godfather health screen, and apply shared compact table/login contrast corrections.

**Changes:**
- Added a source-level audit register for 43 Godfather page routes, 36 sidebar destinations, 20 Godfather API handlers, 28 table elements and route-source control markers.
- Replaced Data Health browser-side unbounded profile reads and unsupported Auth/KYC/document claims with a custom-session-protected, service-role server query capped at 50 records per page, exact count, and honest profile completeness results.
- Removed the misleading “Safe Repair” that only changed `updated_at`.
- Applied 20px row/header styling, 10.5–11px table typography, no-wrap cells and #E2E5E9 gridlines to all Godfather `gf-table` elements; brought 3 table elements into the shared class contract.
- Added explicit high-contrast colors for the Godfather login brand-panel text.

**Verification:**
- `node node_modules/typescript/bin/tsc --noEmit`: passed.
- `npm run build`: exit 0; Next compiled and generated 140/140 static pages; existing lint warnings and Google Fonts fetch warning remain.
- `git diff --check`: passed, line-ending normalization warnings only.
- `npm test`: not completed; `tsx` is absent locally and `npx -y tsx` produced no output before being stopped.
- Local preview/API checks could not connect to localhost from the available browser/shell surfaces.
- Production browser inspection reached only the login screen; no privileged workflows were submitted.

**Risks / Debt:**
- Production-mode build warns `GODFATHER_KMS_ENCRYPTION_KEY` is absent and source uses an ephemeral fallback. Deployed env state is unknown; release is blocked pending safe key/config verification and migration/rotation planning.
- 43 routes/36 sidebar destinations/20 APIs are source-inventoried, not runtime inspected. Control outcomes, Supabase table mappings, RLS and role checks remain incomplete.
- Security event/block/password-reset surfaces rely on a process-local store; durable persistence is unverified.
- No production deploy or end-to-end verification is claimed.

**Next Wave TODO:**
- Obtain authorized authenticated production/staging access and inspect every route, modal, submenu, table and interactive outcome.
- Complete API → table → RLS → role mapping and remove unbounded reads / simulated control behavior throughout the remaining modules.
- Resolve KMS environment risk with the platform owner and safe rotation planning before production release.
- Run the architectural test gate after making `tsx` available, add targeted auth/API/UI tests, and capture responsive screenshots.

## Wave 3 Summary

**Objective:** Correct the repeated Godfather page misalignment shown in the user's Master Data, Company Registry, and Sensitive Words screenshots.

**Root cause:** These pages use Tailwind-style structural classes, but the app does not compile Tailwind. The shared CSS was missing flex/grid/gap/spacing utility definitions and the `gf-grid-7` / `gf-metric-*` card contracts. A universal 11px important font declaration also overrode headings and metric values. This produced the vertical stacking and detached summary icons seen across routes.

**Changes:**
- Added a scoped compatibility layer for the utility classes used across Godfather routes, including responsive grids and flex alignment.
- Added responsive seven-column Master Data summaries and compact shared metric cards for the affected dashboards.
- Removed the all-descendant fixed 11px override while keeping the compact 12px console baseline and deliberate table typography.
- Removed unsupported `150,000+` city and postal-code totals; the directory now shows actual matching results.
- Added audit findings GF-B-007 (High) and GF-B-008 (Medium).

**Verification:**
- `node node_modules/typescript/bin/tsc --noEmit`: passed.
- `npm run build`: exit 0; 140/140 static pages generated. Existing lint/font-fetch warnings remain; production-mode build warns the KMS encryption key is missing/defaulted.
- `npm test`: stalled in `npx -y tsx`; stopped without a pass result.
- Browser screenshot verification after this change remains pending; no deployment or complete route coverage is claimed.

## Wave 4 Summary

**Objective:** Apply the compact spreadsheet-style table treatment consistently across the full source inventory of Godfather pages.

**Changes:**
- Confirmed all 28 JSX table elements across 17 route files use the shared `gf-table` class.
- Standardized the shared table contract with 20px header and body rows, 11px headings, 10.5px cell text, nowrap/ellipsis handling, horizontally scrollable narrow screens, numeric alignment, and 1px #E2E5E9 gridlines.
- Added restrained zebra rows, hover feedback and keyboard focus indication while keeping interactive controls usable.
- Updated the audit register with the 28/28 table coverage result.

**Verification:**
- `npm run build`: exit 0; generated 140/140 static pages. Build still reports the missing/default KMS key and existing font/lint warnings.
- Source table-class inventory: 28/28 tables use the shared class.
- Production browser remains unauthenticated and redirects to sign-in. No authenticated route screenshot or deployment verification is claimed.
