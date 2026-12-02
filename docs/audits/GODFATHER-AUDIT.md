# Godfather Command Centre Audit Register

Generated from the current repository route and control source inventory. This register does not imply visual, interaction, security, or production verification unless explicitly marked.

## Coverage snapshot

- Route page files inventoried: 43
- Sidebar href entries inventoried: 36
- Godfather API handler files inventoried: 20 (methods and statically detected table references are listed at the end).
- Route files containing a <table> element: 17
- JSX source inventory across the 43 routes: 358 buttons, 198 inputs, 55 selects, 26 textareas, 40 forms, 28 table elements, 28 links and 696 inline interaction-handler attributes.
- Table styling source audit: all 28 of 28 table elements use the shared `gf-table` class; the global contract applies compact 20px rows/headers, 10.5–11px text, nowrap cells, horizontal overflow on narrow screens, and 1px #E2E5E9 gridlines.
- These are source counts, not proof of working outcomes; imported child components and runtime overlays need additional inspection.
- Production UI inspected in browser: login page only (read-only; unauthenticated redirect observed).
- Production API/network/console and privileged workflows: not accessible in this session.
- Overall status: IN PROGRESS; not a 100% audit, redesign, regression, or production sign-off.

## Route inventory

| Ref | Route | Buttons | Selects | Forms | Tables | Source audit | Production baseline |
|---|---|---:|---:|---:|---:|---|---|
| GF-001 | /godfather/commerce/fees | 9 | 3 | 1 | 0 | Source-indexed only | Not inspected |
| GF-002 | /godfather/commerce/invoices | 5 | 1 | 1 | 2 | Source-indexed only | Not inspected |
| GF-003 | /godfather/commerce/payments | 32 | 4 | 4 | 0 | Source-indexed only | Not inspected |
| GF-004 | /godfather/commerce/plans | 7 | 3 | 1 | 0 | Source-indexed only | Not inspected |
| GF-005 | /godfather/commerce/promotions | 20 | 3 | 2 | 2 | Source-indexed only | Not inspected |
| GF-006 | /godfather/login | 23 | 0 | 6 | 0 | Source-indexed only | Not inspected |
| GF-007 | /godfather/operations/ads | 16 | 1 | 2 | 1 | Source-indexed only | Not inspected |
| GF-008 | /godfather/operations/auctions | 7 | 0 | 0 | 2 | Source-indexed only | Not inspected |
| GF-009 | /godfather/operations/companies | 27 | 6 | 2 | 2 | Source-indexed only | Not inspected |
| GF-010 | /godfather/operations/jobs | 17 | 1 | 1 | 0 | Source-indexed only | Not inspected |
| GF-011 | /godfather/operations/master-data | 34 | 9 | 2 | 7 | Source-indexed only | Not inspected |
| GF-012 | /godfather/operations/rates | 5 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-013 | /godfather/operations/users | 22 | 3 | 3 | 0 | Source-indexed only | Not inspected |
| GF-014 | /godfather | 2 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-015 | /godfather/payments | 5 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-016 | /godfather/platform/access | 6 | 1 | 1 | 2 | Source-indexed only | Not inspected |
| GF-017 | /godfather/platform/audit | 3 | 1 | 0 | 0 | Source-indexed only | Not inspected |
| GF-018 | /godfather/platform/branding | 3 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-019 | /godfather/platform/broadcast | 0 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-020 | /godfather/platform/config | 1 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-021 | /godfather/platform/email | 18 | 4 | 2 | 1 | Source-indexed only | Not inspected |
| GF-022 | /godfather/platform/templates | 4 | 0 | 1 | 0 | Source-indexed only | Not inspected |
| GF-023 | /godfather/platform/terms | 10 | 0 | 1 | 0 | Source-indexed only | Not inspected |
| GF-024 | /godfather/reset-password | 6 | 0 | 1 | 0 | Source-indexed only | Not inspected |
| GF-025 | /godfather/search | 4 | 1 | 0 | 0 | Source-indexed only | Not inspected |
| GF-026 | /godfather/security/audit | 1 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-027 | /godfather/security/blocked-accounts | 6 | 0 | 1 | 1 | Source-indexed only | Not inspected |
| GF-028 | /godfather/security/data-health | 3 | 0 | 0 | 1 | Source-indexed only | Not inspected |
| GF-029 | /godfather/security/events | 1 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-030 | /godfather/security/otp-activity | 2 | 1 | 1 | 1 | Source-indexed only | Not inspected |
| GF-031 | /godfather/security | 4 | 0 | 1 | 1 | Source-indexed only | Not inspected |
| GF-032 | /godfather/security/password-resets | 1 | 0 | 0 | 1 | Source-indexed only | Not inspected |
| GF-033 | /godfather/subscriptions | 1 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-034 | /godfather/support/cases | 2 | 0 | 1 | 0 | Source-indexed only | Not inspected |
| GF-035 | /godfather/support/desk | 15 | 4 | 0 | 0 | Source-indexed only | Not inspected |
| GF-036 | /godfather/support/lookup | 2 | 0 | 1 | 0 | Source-indexed only | Not inspected |
| GF-037 | /godfather/support | 0 | 1 | 0 | 1 | Source-indexed only | Not inspected |
| GF-038 | /godfather/trust-safety/blacklist | 5 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-039 | /godfather/trust-safety/compliance | 4 | 2 | 1 | 1 | Source-indexed only | Not inspected |
| GF-040 | /godfather/trust-safety/moderation | 4 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-041 | /godfather/trust-safety/nexus | 4 | 0 | 0 | 0 | Source-indexed only | Not inspected |
| GF-042 | /godfather/trust-safety/reports | 9 | 2 | 1 | 1 | Source-indexed only | Not inspected |
| GF-043 | /godfather/trust-safety/sensitive-words | 7 | 4 | 1 | 1 | Source-indexed only | Not inspected |

## Sidebar entries

- GF-NAV-001: /godfather/commerce/fees — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-002: /godfather/commerce/invoices — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-003: /godfather/commerce/payments — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-004: /godfather/commerce/plans — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-005: /godfather/commerce/promotions — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-006: /godfather/operations/ads — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-007: /godfather/operations/auctions — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-008: /godfather/operations/companies — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-009: /godfather/operations/companies?tab=master_dbms — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-010: /godfather/operations/jobs — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-011: /godfather/operations/master-data — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-012: /godfather/operations/rates — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-013: /godfather/operations/users — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-014: /godfather/payments — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-015: /godfather/platform/access — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-016: /godfather/platform/audit — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-017: /godfather/platform/broadcast — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-018: /godfather/platform/config — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-019: /godfather/platform/email — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-020: /godfather/platform/templates — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-021: /godfather/platform/terms — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-022: /godfather/security — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-023: /godfather/security/audit — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-024: /godfather/security/blocked-accounts — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-025: /godfather/security/data-health — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-026: /godfather/security/events — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-027: /godfather/security/otp-activity — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-028: /godfather/security/password-resets — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-029: /godfather/subscriptions — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-030: /godfather/support — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-031: /godfather/trust-safety/blacklist — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-032: /godfather/trust-safety/compliance — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-033: /godfather/trust-safety/moderation — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-034: /godfather/trust-safety/nexus — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-035: /godfather/trust-safety/reports — source-indexed only; runtime submenu/action inspection pending.
- GF-NAV-036: /godfather/trust-safety/sensitive-words — source-indexed only; runtime submenu/action inspection pending.

## Production observations

- `https://con.fr8x.in/godfather/` redirects to `/godfather/login?reason=auth_required&next=%2Fgodfather` in the inspected session.
- Login page exposes email/password, Google sign-in, forgot-password, and administrator-access request controls.
- Visible contrast defect: brand-panel headline/capability text was nearly indistinguishable from its navy background in the production screenshot. A local CSS contrast override was added; deployed effect remains unverified.
- No sign-in, Google OAuth, recovery, CRUD, or privileged production action was submitted.

## Defect register

| Ref | Severity | Finding | Evidence/status |
|---|---|---|---|
| GF-B-001 | High | Login brand-panel text contrast is too low in production and harms readability. | Browser screenshot/AX inspection; local CSS mitigation added, production not redeployed/verified. |
| GF-B-002 | High | Whole-console visual/functional and backend-security coverage is incomplete across 43 inventoried routes and 36 sidebar destinations. | Route source inventory; most production routes require authenticated access and were not inspected. |
| GF-B-003 | Medium | Shared table presentation has conflicting global rules after initial 20px table styles. | CSS source audit found later row styles overriding the 20px baseline; compact row/header/gridline styles now apply to all 28 Godfather table elements. |
| GF-B-007 | High | Godfather route pages relied on Tailwind-style layout utilities and metric-card classes that had no compiled definitions; missing flex/grid/spacing rules caused summary content to collapse into vertical stacks with detached icons and large empty regions. A universal 11px `!important` font rule also erased heading/value hierarchy. | Confirmed from the three supplied screenshots and CSS/class-source inspection. Added a scoped compatibility utility layer, responsive grids, shared metric-card styles, and removed the universal forced font size. Build passes; authenticated browser screenshot verification is still pending. |
| GF-B-008 | Medium | Master Data Management advertised a `150,000+` city directory despite the screen loading a limited matching-result set and having no verified total count. | Replaced the static total with the actual current matching result count and removed the unsupported global count claim. |

## Remaining verification

- Inspect every route, submenu, dialog, dropdown, form, table and action in an authenticated session.
- Map each screen/action to server endpoint, Supabase table, RLS policy and role check.
- Test authorized/unauthorized access and CRUD persistence against staging/production with approved test records.
- Complete responsive screenshots and keyboard/touch accessibility checks for desktop, laptop, tablet and mobile.
- `node node_modules/typescript/bin/tsc --noEmit` passed. Next production build compiled and generated 140/140 static pages; Google Fonts were unavailable and existing lint warnings remain. `npm test` was attempted but stalled because `tsx` is not installed locally and `npx -y tsx` did not return output in the restricted environment. Run targeted API/browser tests and production smoke verification.
- Latest layout pass: `node node_modules/typescript/bin/tsc --noEmit` passed; `npm run build` exited 0 and generated 140/140 static pages. Build emitted the existing missing/default `GODFATHER_KMS_ENCRYPTION_KEY` critical warning. `npm test` again stalled inside `npx -y tsx` and was stopped; no browser screenshot was available after the change.
- No deployment or end-to-end completion is claimed.


## Additional source-audit findings

| Ref | Severity | Finding | Remediation/status |
|---|---|---|---|
| GF-B-004 | High | `/godfather/security/data-health` selected every `profiles` row from the browser; it also marked auth/user/KYC/approval document checks true without querying those systems. | Replaced with a Godfather-session-protected API, server-only admin query, explicit page size 50, exact result count, and truthful profile-field completeness. Removed the write-only `updated_at` “Safe Repair” action. Local change; production verification pending. |
| GF-B-005 | Medium | `/api/godfather/security` summary, blocked-account, event and password-reset screens read the process-local `serverSecurityStore`; records may be volatile across restarts and are not shown to be backed by durable database tables here. | Requires full security-store persistence audit before relying on these pages as durable ledgers; no persistence change made. |
| GF-B-006 | Critical | Production-mode build warned that `GODFATHER_KMS_ENCRYPTION_KEY` is absent and code falls back to a process-ephemeral encryption key. Encrypted values would not remain decryptable across restarts if the deployed environment has the same configuration. | Build output and `lib/crypto.ts` source. Deployed secret state is unknown. No key was generated, rotated, or exposed; release remains blocked pending environment verification and safe rotation planning. |

The data-health screen now intentionally reports **profile** completeness only. It does not claim to verify Auth identity, KYC documents, approvals, or other document stores. Its “complete/needs attention” counts are explicitly scoped to the current page; the matching profile total is server-counted.

## Godfather API inventory (source-level)

Endpoint handler files inventoried: 20. Data mapping/auth/RLS behavior remains unverified unless noted in the findings below.

| Ref | Endpoint | Methods | Tables mentioned in source | Audit state |
|---|---|---|---|---|
| GF-API-001 | /godfather/auth/change-password | POST | audit_logs | Source-indexed; workflow pending |
| GF-API-002 | /godfather/auth/forgot-password | POST | profiles | Source-indexed; workflow pending |
| GF-API-003 | /godfather/auth/login | POST | profiles | Source-indexed; workflow pending |
| GF-API-004 | /godfather/auth/request-clearance | POST | none statically detected | Source-indexed; workflow pending |
| GF-API-005 | /godfather/auth/resend-first-login-otp | POST | none statically detected | Source-indexed; workflow pending |
| GF-API-006 | /godfather/auth/reset-password | POST | audit_logs, profiles | Source-indexed; workflow pending |
| GF-API-007 | /godfather/auth/send-otp | POST | none statically detected | Source-indexed; workflow pending |
| GF-API-008 | /godfather/auth/verify-first-login | POST | none statically detected | Source-indexed; workflow pending |
| GF-API-009 | /godfather/auth/verify-otp | POST | none statically detected | Source-indexed; workflow pending |
| GF-API-010 | /godfather/broadcast-email | GET, POST | none statically detected | Source-indexed; workflow pending |
| GF-API-011 | /godfather/companies | DELETE, GET, POST, PUT | audit_logs, companies | Source-indexed; workflow pending |
| GF-API-012 | /godfather/email/test | POST | none statically detected | Source-indexed; workflow pending |
| GF-API-013 | /godfather/records | DELETE, GET, PATCH | audit_logs | Source-indexed; workflow pending |
| GF-API-014 | /godfather/security | GET, POST | profiles | Source-indexed; workflow pending |
| GF-API-015 | /godfather/session | DELETE, GET, POST | none statically detected | Source-indexed; workflow pending |
| GF-API-016 | /godfather/support/calendar | GET, PATCH | support_work_calendar | Source-indexed; workflow pending |
| GF-API-017 | /godfather/support/categories | GET, POST | support_categories | Source-indexed; workflow pending |
| GF-API-018 | /godfather/support/tickets/[ticketId] | GET, PATCH | none statically detected | Source-indexed; workflow pending |
| GF-API-019 | /godfather/support/tickets | GET | none statically detected | Source-indexed; workflow pending |
| GF-API-020 | /godfather/users | DELETE, GET, PUT | audit_logs, profiles | Source-indexed; workflow pending |

