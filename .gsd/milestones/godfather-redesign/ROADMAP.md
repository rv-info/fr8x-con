# Godfather Command Centre Redesign Roadmap

## Phase 1 — Design-system foundation and shell (in progress)

- Fix and stabilize the responsive shell, sidebar, top navigation, page rhythm, and global table presentation.
- Add reusable table-density preference and consistent table primitives without changing module data semantics.
- Refine command dashboard hierarchy using existing real data and honest loading/error states.
- Verify desktop/mobile layouts and production build.

## Phase 2 — Data access and security audit

- Inventory each listing, query source, API, role check, RLS policy, record count strategy, and mutation.
- Resolve client-side unbounded reads and spoofable authorization paths.
- Implement authenticated bounded query conventions and server pagination for high-volume modules.
- Audit and document table-specific authorization and retention policy before destructive controls.

## Phase 3 — Shared table behavior and module migration

- Implement reusable table API for search, sorting, filters, selection, paging, export, details, loading/error/empty states.
- Migrate modules in dependency order: users/companies, rates/auctions/jobs, support/trust, commerce, platform/security.
- Preserve each module's existing domain actions and relationships.

## Phase 4 — Safe record management and activity

- Add row/bulk actions only where supported by authenticated server operations.
- Use soft-delete/archive/cancel/close/deactivate according to domain; never expose hard deletion for immutable/security/financial history.
- Add chronological activity filters, detail inspection and export where access policy permits.
- Record actions in existing audit infrastructure; keep security audit logs immutable.

## Phase 5 — Verification and release readiness

- Run architectural gates and targeted API/UI checks.
- Capture representative desktop, tablet and mobile screenshots.
- Confirm refresh persistence and unauthorized-action rejection.
- Produce release notes and deployment checklist; production deployment requires actual environment access and independent verification.
