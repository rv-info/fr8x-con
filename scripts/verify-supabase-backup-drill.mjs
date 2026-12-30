/**
 * FR8X Phase 7 — Non-Production Supabase Restore Verification Drill
 * Verifies core tables exist and are queryable on a RESTORED NON-PRODUCTION project.
 *
 * Usage:
 *   RESTORE_TEST_SUPABASE_URL=https://non-prod.supabase.co \
 *   RESTORE_TEST_SERVICE_ROLE_KEY=... \
 *   node scripts/verify-supabase-backup-drill.mjs
 *
 * Safety guard: refuses to run against the production project ref.
 */

const PROD_PROJECT_REF = 'haarbaqeuuirwkhmefev';
const url = (process.env.RESTORE_TEST_SUPABASE_URL || '').replace(/\/$/, '');
const key = (process.env.RESTORE_TEST_SERVICE_ROLE_KEY || '').trim();

if (!url || !key) {
  console.error('Set RESTORE_TEST_SUPABASE_URL and RESTORE_TEST_SERVICE_ROLE_KEY for a non-production restored database.');
  process.exit(1);
}

if (url.includes(PROD_PROJECT_REF)) {
  console.error('SAFETY STOP: Refusing to run restore verification drill against production Supabase project.');
  process.exit(1);
}

const CORE_TABLES = ['profiles', 'rates', 'auctions', 'posts', 'notifications', 'companies'];

async function checkTable(table) {
  const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Prefer: 'count=exact',
    },
  });
  if (!res.ok) {
    throw new Error(`Table "${table}" failed restore check: HTTP ${res.status}`);
  }
  const range = res.headers.get('content-range') || 'unknown';
  console.log(`[RESTORE-DRILL] OK table=${table} content-range=${range}`);
}

async function main() {
  for (const table of CORE_TABLES) {
    await checkTable(table);
  }
  console.log('[RESTORE-DRILL] PASS — all core tables accessible and readable.');
}

main().catch((err) => {
  console.error('[RESTORE-DRILL] FAIL:', err.message);
  process.exit(1);
});
