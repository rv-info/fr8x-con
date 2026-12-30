/**
 * FR8X Phase 7 — Automated Staging Load Test (k6)
 * Staged ramp: 25 -> 50 -> 100 -> 150 concurrent virtual users.
 *
 * Usage (staging/local ONLY):
 *   k6 run -e STAGING_BASE_URL=https://staging.fr8x.in tests/load/fr8x-staging-k6.js
 *
 * Safety guard: refuses to target https://con.fr8x.in unless ALLOW_PROD_LOAD_TEST=true.
 */

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = (__ENV.STAGING_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const ALLOW_PROD = __ENV.ALLOW_PROD_LOAD_TEST === 'true';

if (BASE_URL.includes('con.fr8x.in') && !ALLOW_PROD) {
  throw new Error(
    'SAFETY STOP: Refusing to run synthetic k6 load against production (con.fr8x.in). Pass a staging/local STAGING_BASE_URL.'
  );
}

export const options = {
  stages: [
    { duration: '1m', target: 25 },
    { duration: '2m', target: 50 },
    { duration: '3m', target: 100 },
    { duration: '2m', target: 150 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<1500', 'p(99)<3000'],
  },
};

export default function () {
  const health = http.get(`${BASE_URL}/api/health`);
  check(health, { 'health 200': (r) => r.status === 200 });

  const login = http.get(`${BASE_URL}/login`);
  check(login, { 'login 200': (r) => r.status === 200 });

  const register = http.get(`${BASE_URL}/register`);
  check(register, { 'register 200': (r) => r.status === 200 });

  const reset = http.get(`${BASE_URL}/reset-password`);
  check(reset, { 'reset 200': (r) => r.status === 200 });

  sleep(1);
}
