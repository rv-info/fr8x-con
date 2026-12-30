/**
 * FR8X Phase 7 — Post-Deploy Multi-Route Smoke Test Gate
 * Verifies core route availability, JSON health, and single authoritative security headers.
 * Exits non-zero on failure so CI can trigger `npx wrangler rollback`.
 *
 * Usage:
 *   BASE_URL=https://staging.fr8x.in node scripts/smoke-test-deploy.mjs
 */

const baseUrl = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS || 12000);

async function checkRoute(path, expectedStatus = 200) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      redirect: 'manual',
      signal: ctrl.signal,
    });
    if (res.status !== expectedStatus) {
      throw new Error(`${path}: expected HTTP ${expectedStatus}, got ${res.status}`);
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function assertSingleHeader(headers, name) {
  const raw = headers.get(name);
  if (!raw) throw new Error(`Missing required security header: ${name}`);
  if (raw.includes(', max-age=') || raw.includes(', camera=')) {
    throw new Error(`Duplicate security header detected for ${name}: "${raw}"`);
  }
}

async function main() {
  console.log(`[SMOKE] Testing ${baseUrl}`);
  const healthRes = await checkRoute('/api/health', 200);
  const healthJson = await healthRes.json();
  if (!healthJson || healthJson.status !== 'ok') {
    throw new Error(`/api/health returned unexpected payload: ${JSON.stringify(healthJson)}`);
  }

  const loginRes = await checkRoute('/login', 200);
  assertSingleHeader(loginRes.headers, 'strict-transport-security');
  assertSingleHeader(loginRes.headers, 'permissions-policy');
  assertSingleHeader(loginRes.headers, 'x-frame-options');
  assertSingleHeader(loginRes.headers, 'x-content-type-options');

  await checkRoute('/register', 200);
  await checkRoute('/reset-password', 200);

  console.log('[SMOKE] PASS — all routes, health check, and single security headers verified.');
}

main().catch((err) => {
  console.error('[SMOKE] FAIL:', err.message);
  process.exit(1);
});
