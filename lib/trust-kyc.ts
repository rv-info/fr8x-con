
/**
 * lib/trust-kyc.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Single source of truth for:
 *  - Corporate KYC approval state (strictly approved/verified only — never email_verified)
 *  - Human-readable KYC status labels (replaces raw snake_case strings like "not_submitted")
 *  - Transparent Trust Score calculation computed only from real approved KYC,
 *    verified credentials, completed activity, and peer reviews.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type NormalizedKycStatus =
  | 'approved'
  | 'pending'
  | 'under_review'
  | 'request_changes'
  | 'rejected'
  | 'archived'
  | 'not_submitted';

export interface KycStatusMeta {
  normalized: NormalizedKycStatus;
  /** True ONLY when corporate KYC has been explicitly approved/verified. */
  isApproved: boolean;
  /** Full human-readable label for detail cards and status bars. */
  label: string;
  /** Compact label for header badges, sidebars, account menus, and tables. */
  badgeLabel: string;
  /** CSS badge class name. */
  badgeClass: string;
  color: string;
  background: string;
  borderColor: string;
}

/**
 * Returns true ONLY when the corporate KYC status is explicitly approved/verified.
 * Never treats email verification, plan tier, or blank values as approved.
 */
export function isKycApproved(kycStatus?: string | null): boolean {
  if (!kycStatus) return false;
  const norm = String(kycStatus).trim().toLowerCase();
  return norm === 'approved' || norm === 'verified';
}

/**
 * Normalizes any raw database/API KYC status string into a canonical state
 * and human-readable display metadata.
 */
export function getKycStatusMeta(kycStatus?: string | null): KycStatusMeta {
  const raw = String(kycStatus ?? '').trim().toLowerCase();

  switch (raw) {
    case 'approved':
    case 'verified':
      return {
        normalized: 'approved',
        isApproved: true,
        label: 'Verified',
        badgeLabel: 'Verified',
        badgeClass: 'badge green',
        color: '#15803D',
        background: '#FFFFFF',
        borderColor: '#16A34A',
      };
    case 'pending':
    case 'pending_verification':
      return {
        normalized: 'pending',
        isApproved: false,
        label: 'KYC Pending',
        badgeLabel: 'KYC Pending',
        badgeClass: 'badge amber',
        color: '#B45309',
        background: '#FFFFFF',
        borderColor: '#D97706',
      };
    case 'under_review':
      return {
        normalized: 'under_review',
        isApproved: false,
        label: 'Under Review',
        badgeLabel: 'KYC Under Review',
        badgeClass: 'badge blue',
        color: '#1D4ED8',
        background: 'rgba(59, 130, 246, 0.1)',
        borderColor: 'rgba(59, 130, 246, 0.35)',
      };
    case 'request_changes':
      return {
        normalized: 'request_changes',
        isApproved: false,
        label: 'Action Required',
        badgeLabel: 'KYC Action Required',
        badgeClass: 'badge amber',
        color: '#B45309',
        background: 'rgba(245, 158, 11, 0.1)',
        borderColor: 'rgba(245, 158, 11, 0.35)',
      };
    case 'rejected':
      return {
        normalized: 'rejected',
        isApproved: false,
        label: 'Rejected',
        badgeLabel: 'KYC Rejected',
        badgeClass: 'badge red',
        color: '#DC2626',
        background: 'rgba(220, 38, 38, 0.1)',
        borderColor: 'rgba(220, 38, 38, 0.35)',
      };
    case 'archived':
      return {
        normalized: 'archived',
        isApproved: false,
        label: 'Archived',
        badgeLabel: 'Archived',
        badgeClass: 'badge gray',
        color: '#475569',
        background: '#F1F5F9',
        borderColor: '#CBD5E1',
      };
    case 'not_submitted':
    case 'unsubmitted':
    case '':
    default:
      return {
        normalized: 'not_submitted',
        isApproved: false,
        label: 'Not Submitted',
        badgeLabel: 'KYC Pending',
        badgeClass: 'badge amber',
        color: '#B45309',
        background: '#FFFFFF',
        borderColor: '#D97706',
      };
  }
}

/**
 * Formats any raw snake_case status label into a human-readable title string.
 * Delegates known KYC statuses to `getKycStatusMeta`.
 */
export function formatKycStatusLabel(kycStatus?: string | null): string {
  return getKycStatusMeta(kycStatus).label;
}

export interface TrustScoreInput {
  kycStatus?: string | null;
  verifiedCredentialCount?: number;
  completedActivityCount?: number;
  reviewCount?: number;
  averageRating?: number;
}

export interface TrustScoreBreakdownItem {
  key: 'kyc' | 'credentials' | 'activity' | 'reviews';
  label: string;
  points: number;
  maxPoints: number;
  detail: string;
}

export interface TrustScoreResult {
  score: number;
  maxScore: 100;
  /** False when there is no real approved KYC, verified credential, completed activity, or review data. */
  isComputable: boolean;
  breakdown: TrustScoreBreakdownItem[];
}

/**
 * Computes Trust Score strictly from real verified signals:
 *  - Approved Corporate KYC: 40 pts
 *  - Verified Credentials:   20 pts (10 pts each, capped at 20)
 *  - Completed Activity:     20 pts (5 pts each, capped at 20)
 *  - Peer Reviews:           20 pts (up to 15 pts rating + up to 5 pts volume)
 *
 * Returns `isComputable: false` and `score: 0` when none of these signals exist
 * so the UI hides the score rather than displaying a fabricated baseline.
 */
export function computeTrustScore(input: TrustScoreInput): TrustScoreResult {
  const kycOk = isKycApproved(input.kycStatus);
  const verifiedCreds = Math.max(0, Math.floor(Number(input.verifiedCredentialCount ?? 0)));
  const completedActivity = Math.max(0, Math.floor(Number(input.completedActivityCount ?? 0)));
  const reviewCount = Math.max(0, Math.floor(Number(input.reviewCount ?? 0)));
  const rawRating = Number(input.averageRating ?? 0);
  const avgRating = Number.isFinite(rawRating) ? Math.max(0, Math.min(5, rawRating)) : 0;

  const kycPoints = kycOk ? 40 : 0;
  const credentialPoints = Math.min(20, verifiedCreds * 10);
  const activityPoints = Math.min(20, completedActivity * 5);
  const reviewPoints =
    reviewCount > 0 ? Math.min(20, Math.round((avgRating / 5) * 15 + Math.min(5, reviewCount))) : 0;

  const total = kycPoints + credentialPoints + activityPoints + reviewPoints;
  const isComputable = kycOk || verifiedCreds > 0 || completedActivity > 0 || reviewCount > 0;

  return {
    score: total,
    maxScore: 100,
    isComputable,
    breakdown: [
      {
        key: 'kyc',
        label: 'Corporate KYC',
        points: kycPoints,
        maxPoints: 40,
        detail: kycOk ? 'Approved' : getKycStatusMeta(input.kycStatus).label,
      },
      {
        key: 'credentials',
        label: 'Verified Credentials',
        points: credentialPoints,
        maxPoints: 20,
        detail: `${verifiedCreds} verified`,
      },
      {
        key: 'activity',
        label: 'Completed Activity',
        points: activityPoints,
        maxPoints: 20,
        detail: `${completedActivity} completed`,
      },
      {
        key: 'reviews',
        label: 'Peer Reviews',
        points: reviewPoints,
        maxPoints: 20,
        detail: reviewCount > 0 ? `${reviewCount} review${reviewCount === 1 ? '' : 's'} (${avgRating.toFixed(1)}/5)` : 'No reviews yet',
      },
    ],
  };
}
