/**
 * scripts/test-trust-kyc-passport.ts
 * Verification checks for P0 FIX 1 of 7 — Trust / Verified / Passport.
 *
 * Tests:
 * 1. Corporate KYC approval gating (`isKycApproved`)
 * 2. Human-readable KYC status labels (`getKycStatusMeta`, `formatKycStatusLabel`)
 * 3. Honest Trust Score calculation (`computeTrustScore`) and hidden-score state
 * 4. Static checks confirming removed invented fallbacks & hardcoded VERIFIED badges
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isKycApproved,
  getKycStatusMeta,
  formatKycStatusLabel,
  computeTrustScore,
} from '../lib/trust-kyc';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Approval gating
test('isKycApproved returns true only for approved/verified', () => {
  assert.equal(isKycApproved('approved'), true);
  assert.equal(isKycApproved('APPROVED'), true);
  assert.equal(isKycApproved('verified'), true);
  assert.equal(isKycApproved('  verified  '), true);

  for (const status of [
    'not_submitted',
    'unsubmitted',
    'pending',
    'pending_verification',
    'under_review',
    'request_changes',
    'rejected',
    'archived',
    '',
    null,
    undefined,
  ]) {
    assert.equal(isKycApproved(status), false, `Expected false for status: ${String(status)}`);
  }
});

// 2. Human-readable status labels (no raw snake_case)
test('getKycStatusMeta maps every status to human-readable labels', () => {
  assert.equal(formatKycStatusLabel('not_submitted'), 'Not Submitted');
  assert.equal(formatKycStatusLabel('unsubmitted'), 'Not Submitted');
  assert.equal(formatKycStatusLabel('pending'), 'KYC Pending');
  assert.equal(formatKycStatusLabel('pending_verification'), 'KYC Pending');
  assert.equal(formatKycStatusLabel('under_review'), 'Under Review');
  assert.equal(formatKycStatusLabel('request_changes'), 'Action Required');
  assert.equal(formatKycStatusLabel('rejected'), 'Rejected');
  assert.equal(formatKycStatusLabel('approved'), 'Verified');
  assert.equal(formatKycStatusLabel('verified'), 'Verified');

  for (const raw of ['not_submitted', 'under_review', 'pending_verification', 'request_changes', 'rejected', null]) {
    const meta = getKycStatusMeta(raw);
    assert.equal(meta.label.includes('_'), false, `Raw underscore leaked in label for ${String(raw)}: ${meta.label}`);
    assert.equal(meta.badgeLabel.includes('_'), false, `Raw underscore leaked in badgeLabel for ${String(raw)}: ${meta.badgeLabel}`);
    assert.equal(meta.isApproved, false);
  }
});

// 3. Trust Score honesty
test('computeTrustScore returns 0 and isComputable=false when no KYC, credentials, activity, or reviews', () => {
  const res = computeTrustScore({
    kycStatus: 'not_submitted',
    verifiedCredentialCount: 0,
    completedActivityCount: 0,
    reviewCount: 0,
    averageRating: 0,
  });
  assert.equal(res.score, 0);
  assert.equal(res.isComputable, false);
  assert.equal(res.breakdown.length, 4);
  assert.equal(res.breakdown.every((b) => b.points === 0), true);
});

test('computeTrustScore scores pending KYC with 0 credentials at 0 and hides score', () => {
  const res = computeTrustScore({ kycStatus: 'pending' });
  assert.equal(res.score, 0);
  assert.equal(res.isComputable, false);
});

test('computeTrustScore scores approved KYC only at 40/100', () => {
  const res = computeTrustScore({ kycStatus: 'approved' });
  assert.equal(res.score, 40);
  assert.equal(res.isComputable, true);
  assert.equal(res.breakdown.find((b) => b.key === 'kyc')?.points, 40);
});

test('computeTrustScore computes full breakdown up to 100/100', () => {
  const partial = computeTrustScore({
    kycStatus: 'approved',
    verifiedCredentialCount: 2,
    completedActivityCount: 0,
    reviewCount: 0,
  });
  assert.equal(partial.score, 60);
  assert.equal(partial.isComputable, true);

  const full = computeTrustScore({
    kycStatus: 'verified',
    verifiedCredentialCount: 5,
    completedActivityCount: 10,
    reviewCount: 8,
    averageRating: 5,
  });
  assert.equal(full.score, 100);
  assert.equal(full.isComputable, true);
});

// 4. Static fixture checks on UI files
const root = path.resolve(__dirname, '..');
function read(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

test('Passport preview removes all invented fallback strings and hardcoded baseline score', () => {
  const modal = read('components/ui/ProfilePreviewModal.tsx');
  const forbidden = [
    'Standard freight forwarding operations & procurement background.',
    'Higher Secondary / Degree in Commerce or Maritime Logistics.',
    'Accredited freight forwarding certifications verified via statutory dockets.',
    'Active Verified Profile',
    "Active Verified'",
    "Verified Corporate'",
    "Import/Export Validated'",
    "Multimodal Licensed'",
    'Ocean FCL / LCL',
    'Air Freight Forwarding',
    'Customs Clearance &amp; DGR',
    'Port Drayage &amp; Haulage',
    'let score = 25;',
  ];
  for (const text of forbidden) {
    assert.equal(modal.includes(text), false, `Forbidden fallback still present in ProfilePreviewModal.tsx: ${text}`);
  }
  assert.equal(modal.includes('trustScoreResult.isComputable'), true);
  assert.equal(modal.includes('No records added yet.'), true);
  assert.equal(modal.includes('Not provided.'), true);
});

test('Profile, Feeds, TopBar, and Member Profile do not hardcode VERIFIED badges', () => {
  const profile = read('app/profile/page.tsx');
  assert.equal(profile.includes('<ShieldCheck size={11} /> VERIFIED B2B'), false);
  assert.equal(profile.includes("user.kycStatus || 'Verified'"), false);
  assert.equal(profile.includes("isCompliant ? 'verified' : 'under_review'"), false);

  const feeds = read('app/feeds/page.tsx');
  assert.equal(feeds.includes('<span className="badge">VERIFIED</span>'), false);

  const topbar = read('components/layout/TopBar.tsx');
  assert.equal(topbar.includes('<ShieldCheck size={10} /> VERIFIED'), false);

  const member = read('app/network/[id]/page.tsx');
  assert.equal(member.includes("profile.is_verified ? 'VERIFIED' : 'PENDING'"), false);

  const membersApi = read('app/api/members/route.ts');
  assert.equal(membersApi.includes('Boolean(row.is_verified || row.email_verified)'), false);
  assert.equal(membersApi.includes('Boolean(u.isVerified || u.email_verified)'), false);
});

test('Recommendations engine and admin KYC verify/reject routes enforce DB-backed KYC status', () => {
  const recs = read('lib/recommendations/engine.ts');
  assert.equal(recs.includes('isKycApproved'), true);
  assert.equal(recs.includes('kyc_status'), true);

  const verifyRoute = read('app/api/admin/companies/verify/route.ts');
  assert.equal(verifyRoute.includes('createAdminClient'), true);
  assert.equal(verifyRoute.includes("from('companies')"), true);
  assert.equal(verifyRoute.includes("from('audit_logs')"), true);
  assert.equal(verifyRoute.includes('COMPANY_KYC_APPROVED'), true);

  const rejectRoute = read('app/api/admin/companies/reject/route.ts');
  assert.equal(rejectRoute.includes('createAdminClient'), true);
  assert.equal(rejectRoute.includes("from('companies')"), true);
  assert.equal(rejectRoute.includes("from('audit_logs')"), true);
  assert.equal(rejectRoute.includes('COMPANY_KYC_REJECTED'), true);
});

test('TopBar global search gates GoldenTick/isVerified on isKycApproved and copy is honest', () => {
  const topbar = read('components/layout/TopBar.tsx');
  assert.equal(topbar.includes('isVerified: p.is_verified'), false);
  assert.equal(topbar.includes('hasGoldenTick: p.has_golden_tick'), false);
  assert.equal(topbar.includes('{p.hasGoldenTick && <GoldenTick size={13} />}'), false);
  assert.equal(topbar.includes('isKycApproved(p.kycStatus || p.kyc_status)'), true);
  assert.equal(topbar.includes('verified: isKycApproved(u.kycStatus || (u as any).kyc_status)'), true);

  const network = read('app/network/page.tsx');
  assert.equal(network.includes('verified members`'), false);
  assert.equal(network.includes('${discoverTotal} members'), true);

  const feeds = read('app/feeds/page.tsx');
  assert.equal(feeds.includes('VERIFIED B2B SPONSOR'), false);
  assert.equal(feeds.includes('>Sponsored<'), true);
});

console.log(`\nALL ${passed} TRUST / KYC / PASSPORT CHECKS PASSED.`);
