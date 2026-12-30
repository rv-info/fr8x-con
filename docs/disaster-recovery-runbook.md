# FR8X Disaster Recovery, Backup & Deployment Rollback Runbook

## 1. Recovery Objectives (Proposed Baseline)
- **RPO (Recovery Point Objective):** ≤ 24 hours (daily automated Supabase PostgreSQL backups; lower with Supabase PITR if enabled later).
- **RTO (Recovery Time Objective):** ≤ 60 minutes (restore into fresh project or roll back Cloudflare Worker version).

## 2. Authoritative Security Header Layer
- **Single source of truth:** `middleware.ts`
- `next.config.js` no longer emits duplicate `Strict-Transport-Security` or `Permissions-Policy` headers.
- Cloudflare `workers_dev` is disabled (`wrangler.jsonc`: `"workers_dev": false`) so traffic routes exclusively through `con.fr8x.in` WAF & rate-limiting rules.

## 3. Non-Production Supabase Restore Drill (Quarterly / Pre-Major Release)
1. Restore the latest automated backup into an isolated **non-production** Supabase project or branch.
2. Run:
   ```powershell
   $env:RESTORE_TEST_SUPABASE_URL = "https://<non-prod-ref>.supabase.co"
   $env:RESTORE_TEST_SERVICE_ROLE_KEY = "<non-prod-service-role-key>"
   node scripts/verify-supabase-backup-drill.mjs
   ```
   *(Script enforces a hard safety stop against the production project ref.)*
3. Confirm RLS policies, row counts, and core authentication flows in staging, then delete the temporary restore project.

## 4. Deployment Smoke Gate & Rollback Procedure
After deploying a new Cloudflare Worker version:
1. Run:
   ```powershell
   $env:BASE_URL = "https://con.fr8x.in"
   node scripts/smoke-test-deploy.mjs
   ```
2. If any route check (`/api/health`, `/login`, `/register`, `/reset-password`) or single-header assertion fails, roll back immediately:
   ```powershell
   npx wrangler rollback
   ```
3. Never run destructive database migrations without a verified backup; use backward-compatible expand/contract migrations.
