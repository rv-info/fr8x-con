/**
 * scripts/test-privacy-masking.ts
 * Verifies Section 2B: Privacy preview & real profile masking rules for:
 *   - Public Visitor (unconnected)
 *   - Accepted Contact (connected)
 * across email, mobile/WhatsApp, and statutory IDs.
 */

import assert from 'node:assert/strict';
import { maskEmail, maskPhone, maskStatutory } from '../lib/connections';

type Visibility = 'public' | 'contacts_only' | 'private';

function evaluatePreviewRow(
  mode: 'public' | 'contact',
  visibility: Visibility,
  rawValue: string,
  maskFn: (v?: string) => string
): string {
  if (!rawValue) return 'Not provided';
  if (mode === 'contact') {
    return visibility === 'private' ? 'Private / Hidden' : rawValue;
  }
  if (visibility === 'contacts_only') {
    return `${maskFn(rawValue)} (Connect to view)`;
  }
  if (visibility === 'public') {
    return `${maskFn(rawValue)} (Masked in public view)`;
  }
  return 'Private / Hidden';
}

const SAMPLE = {
  email: 'rajat.rai@fr8x-demo.in',
  mobile: '+91 98111 22210',
  gstn: '27AAACF1234M1Z5',
};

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

console.log('\n=== Section 2B: Privacy Simulation & Masking Verification ===\n');

test('Public Visitor NEVER sees raw mobile even if phoneVisibility=public', () => {
  const out = evaluatePreviewRow('public', 'public', SAMPLE.mobile, maskPhone);
  assert.ok(!out.includes('98111'), `Leaked raw mobile: ${out}`);
  console.log(`        public/public mobile => "${out}"`);
});

test('Public Visitor sees masked mobile when phoneVisibility=contacts_only', () => {
  const out = evaluatePreviewRow('public', 'contacts_only', SAMPLE.mobile, maskPhone);
  assert.ok(!out.includes('98111'), `Leaked raw mobile: ${out}`);
  assert.ok(out.includes('Connect to view'));
  console.log(`        public/contacts_only mobile => "${out}"`);
});

test('Public Visitor sees Private / Hidden when phoneVisibility=private', () => {
  const out = evaluatePreviewRow('public', 'private', SAMPLE.mobile, maskPhone);
  assert.equal(out, 'Private / Hidden');
  console.log(`        public/private mobile => "${out}"`);
});

test('Public Visitor sees masked/hidden email & statutory IDs', () => {
  const e = evaluatePreviewRow('public', 'contacts_only', SAMPLE.email, maskEmail);
  const s = evaluatePreviewRow('public', 'private', SAMPLE.gstn, maskStatutory);
  assert.ok(!e.includes('rajat.rai@'));
  assert.equal(s, 'Private / Hidden');
  console.log(`        public email => "${e}" | statutory => "${s}"`);
});

test('Accepted Contact sees values when visibility allows, hidden when private', () => {
  assert.equal(evaluatePreviewRow('contact', 'contacts_only', SAMPLE.email, maskEmail), SAMPLE.email);
  assert.equal(evaluatePreviewRow('contact', 'contacts_only', SAMPLE.mobile, maskPhone), SAMPLE.mobile);
  assert.equal(evaluatePreviewRow('contact', 'contacts_only', SAMPLE.gstn, maskStatutory), SAMPLE.gstn);
  assert.equal(evaluatePreviewRow('contact', 'private', SAMPLE.mobile, maskPhone), 'Private / Hidden');
  assert.equal(evaluatePreviewRow('contact', 'private', SAMPLE.email, maskEmail), 'Private / Hidden');
  assert.equal(evaluatePreviewRow('contact', 'private', SAMPLE.gstn, maskStatutory), 'Private / Hidden');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
