# Godfather Command Centre Redesign

Status: FINALIZED

## Objective

Turn Godfather into a coherent, responsive, information-dense administration console while retaining current capabilities and enforcing server-side authorization, bounded database access, auditable operations, and domain-appropriate record retention.

## Requirements

1. Establish consistent responsive shell, navigation, page hierarchy, typography, spacing, and interaction states across Godfather routes.
2. Provide a reusable dense administrative table contract: aligned columns, search/filter/sort, bounded pagination, sticky headers, adjustable density, selection and authorized actions where the domain supports them.
3. Migrate operational record listings to the shared table pattern without forcing tables onto forms, charts, or conversational interfaces.
4. Replace unbounded client-side production reads with authenticated, server-side, filtered and paginated queries (default 50, maximum 100) that return real Supabase/PostgreSQL records.
5. Add safe record management only where domain policy allows it: soft-delete/archive/cancel for financial and historical records; closure/retention for support records; deactivation for users; immutable security audit history.
6. Make activity views chronological, searchable and filterable while preserving immutable security audit trails and distinguishing them from operational activity.
7. Preserve existing Godfather authentication, roles, RLS, permissions, routes, and working module capabilities. Never trust frontend visibility or client-supplied operator identity for authorization.
8. Show truthful loading, empty, error, success, and stale-data states. Do not show mock rows or invented operational metrics.
9. Verify build, architectural gates, key CRUD/API authorization behavior, and responsive desktop/tablet/mobile layouts before production release. No production deployment is claimed by local code changes.

## Constraints

- Use Supabase/PostgreSQL as the source of truth; retain RLS and existing authenticated server boundaries.
- Bound all reads and avoid fetching entire high-volume tables into the browser.
- Do not add unrestricted delete endpoints or allow modification/deletion of immutable security audit records.
- Preserve existing records and avoid speculative schema migrations until the live schema and RLS are audited.
- Keep current authentication/session behavior intact.
- Adopt FR8X's restrained navy/blue and light neutral enterprise visual language with compact, readable density.

## Acceptance

- A consistent responsive shell and dashboard provide clear navigation and no overlap or pushed-down content.
- Applicable administrative listings use the shared table contract and compact/comfortable/expanded density options.
- Search, sort, filters and pagination operate against bounded real data, not only already-loaded arrays.
- Mutations use authenticated server endpoints, enforce role/domain policy, persist, refresh the view, report failures accurately and create audit records where supported.
- Sensitive historical data uses archive/close/deactivate policies; immutable security history remains immutable.
- Build and required project verification gates pass, and visual evidence exists for representative desktop and mobile views.

