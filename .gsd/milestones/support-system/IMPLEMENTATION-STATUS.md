# Support ticketing implementation status

**State:** Implemented locally; production database and scheduled-worker rollout are pending.

## Delivered

- Additive Supabase migration for private tickets, messages, attachments, audit history, email outbox, categories, work calendar, atomic ticket numbering, RLS, and SLA calculations.
- Authenticated member submission, confirmation, ticket history, replies/reopen requests, unread support reply count, and private signed attachment URLs.
- Support Desk link from the profile menu and an inbox entry point in Notification Center.
- Godfather support queue with role checks, dashboard metrics, bounded search/pagination, filters, self-assignment, status transitions, public replies, internal notes, attachment access, category maintenance, calendar/holiday settings, email history, and audit timeline.
- Idempotent email retries and SLA reminder/escalation functions, called by a separate 15-minute Cloudflare scheduler worker.

## Verification evidence

- `npm run type-check`: passed.
- `npm run build`: passed. Existing lint warnings and Google Fonts network-fetch warning remain.
- `npx wrangler deploy --dry-run --config wrangler.toml` from `workers/support-cron`: passed; Wrangler also reported a local log-file permission warning.
- Architectural scripts were run directly with Node's TypeScript loader because the `tsx` package is not installed and the configured `npm test` attempted a network download that failed with `ENOTFOUND`. Phases 7–18 and 20–22 passed. Phase 19 reported 27/29 checks; its two failures concern existing TopBar expectations (`mobile-brand-icon-link` and the hamburger assertion), outside the support changes.
- No authenticated Supabase integration run or 3-account acceptance run was possible before the migration is applied to a staging database.

## Rollout requirements

1. Apply `supabase/migrations/20261201100000_support_ticketing_foundation.sql` to staging, then production after privacy/RLS review.
2. Ensure the application has its existing server-only Supabase service key and verified `support@fr8x.in` mail provider credentials.
3. Set the same strong `SUPPORT_CRON_SECRET` in the app Worker and scheduler Worker; deploy `workers/support-cron`.
4. Configure `GODFATHER_KMS_ENCRYPTION_KEY` in Cloudflare. The current build environment warns that the existing app is using its fallback key; do not rotate without checking existing encrypted records.
5. Exercise the complaint, suggestion, privacy, admin reply, attachment, email retry and SLA flows with two member accounts and an authorized Godfather account.

The Godfather operator directory is not connected to a server-side directory table in this codebase, so the desk currently permits an authorized operator to assign to themselves or leave a ticket unassigned. The API rejects arbitrary assignee identities.
