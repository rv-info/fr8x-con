/**
 * scripts/test-rates-integrity.ts
 * Minimal unit test for expired/expiring/active rate classification
 * (Asia/Kolkata end-of-day) and search/directory exclusion.
 *
 * Also verifies that $0 / minus ocean rates remain valid & live when not expired.
 */

import assert from 'node:assert/strict';
import {
  getDaysUntilValidityKolkata,
  getKolkataDateString,
  getRateValidityState,
  isRateExpired,
  isRateExpiringSoon,
  isRateLive,
} from '../lib/rates/rate-integrity';

const REF_NOW = new Date('2027-01-01T10:49:39+05:30');

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}:`, err instanceof Error ? err.message : err);
  }
}

console.log('\n=== Expired Rates Filter Test Suite (Asia/Kolkata EOD) ===\n');

const FIXTURE = [
  // Exact evidence record: valid till 2026-12-31, $0 20DV, $10 40HC
  { id: 'CPL-3112-0001', pol: 'INMUN', pod: 'IDJKT', d20: 0, h40: 10, valid: '2026-12-31', status: 'active' },
  // Expiring today (still live until 23:59:59.999 IST)
  { id: 'EXPIRING-TODAY', pol: 'INMUN', pod: 'IDJKT', d20: 0, h40: 250, valid: '2027-01-01', status: 'active' },
  // Expiring in 7 days (counts in Expiring)
  { id: 'EXPIRING-7D', pol: 'INNSA', pod: 'NLRTM', d20: 1100, h40: 1950, valid: '2027-01-08', status: 'active' },
  // Active beyond 7 days (visible in Available, not in Expiring)
  { id: 'ACTIVE-30D', pol: 'INMUN', pod: 'AEJEA', d20: 0, h40: 500, valid: '2027-01-31', status: 'active' },
];

test('Today in Asia/Kolkata is 2027-01-01', () => {
  assert.equal(getKolkataDateString(REF_NOW), '2027-01-01');
  assert.equal(getKolkataDateString(new Date('2026-12-31T20:00:00Z')), '2027-01-01');
});

test('CPL-3112-0001 (valid 2026-12-31) is expired on 2027-01-01 IST', () => {
  const r = FIXTURE[0];
  assert.equal(getDaysUntilValidityKolkata(r.valid, REF_NOW), -1);
  assert.equal(getRateValidityState(r, REF_NOW), 'expired');
  assert.equal(isRateExpired(r, REF_NOW), true);
  assert.equal(isRateExpiringSoon(r, REF_NOW), false);
  assert.equal(isRateLive(r, REF_NOW), false);
});

test('Expired rate is hidden from Available & global search and shown only in Expired', () => {
  const available = FIXTURE.filter((r) => isRateLive(r, REF_NOW));
  const searchResults = FIXTURE.filter((r) => isRateLive(r, REF_NOW) && r.pol === 'INMUN');
  const expiredTab = FIXTURE.filter((r) => isRateExpired(r, REF_NOW));

  assert.deepEqual(available.map((r) => r.id), ['EXPIRING-TODAY', 'EXPIRING-7D', 'ACTIVE-30D']);
  assert.deepEqual(searchResults.map((r) => r.id), ['EXPIRING-TODAY', 'ACTIVE-30D']);
  assert.deepEqual(expiredTab.map((r) => r.id), ['CPL-3112-0001']);
});

test('Expiring count (<=7d) and Expired count are exact', () => {
  const expiring = FIXTURE.filter((r) => isRateExpiringSoon(r, REF_NOW));
  const expired = FIXTURE.filter((r) => isRateExpired(r, REF_NOW));

  assert.equal(expiring.length, 2);
  assert.deepEqual(expiring.map((r) => r.id), ['EXPIRING-TODAY', 'EXPIRING-7D']);
  assert.equal(expired.length, 1);
  assert.deepEqual(expired.map((r) => r.id), ['CPL-3112-0001']);
});

test('$0 / minus ocean rate with future validity stays LIVE and ACTIVE', () => {
  const zeroRate = FIXTURE[3];
  assert.equal(zeroRate.d20, 0);
  assert.equal(getRateValidityState(zeroRate, REF_NOW), 'active');
  assert.equal(isRateLive(zeroRate, REF_NOW), true);
  assert.equal(isRateExpiringSoon(zeroRate, REF_NOW), false);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
