/**
 * lib/db/ads.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase & In-Memory Storage for Sponsored Advertisements,
 * Geographic Targeting, CTA Configurations & Godfather Audit Logs.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type AdStatus =
  | 'draft'
  | 'submitted'
  | 'pending_godfather_approval'
  | 'payment_verified'
  | 'approved'
  | 'scheduled'
  | 'published'
  | 'active'
  | 'paused'
  | 'rejected'
  | 'expired';

export type GeoScope = 'country' | 'multi_country' | 'region' | 'continent' | 'multi_continent' | 'worldwide';

export type CtaType =
  | 'contact_us'
  | 'email_us'
  | 'whatsapp_us'
  | 'call_now'
  | 'visit_website'
  | 'learn_more'
  | 'apply_now'
  | 'custom';

export interface AdCtaButton {
  id: string;
  type: CtaType;
  label: string;
  destination: string;
  style: 'primary' | 'glass' | 'outline' | 'accent';
  position: 'bottom_bar' | 'vertical_stack' | 'image_overlay';
  visible: boolean;
}

export interface AdCampaignRecord {
  id: string;
  businessName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber?: string;
  companyWebsite?: string;
  headline: string;
  description: string;
  destUrl: string;
  creativeUrl?: string;
  creativeName?: string;
  category: string;
  targetAudience: string;

  // Geographic Targeting (Phase 5)
  geoScope: GeoScope;
  targetContinents: string[];
  targetCountries: string[];
  isWorldwideRequested: boolean;
  worldwideApprovalStatus?: 'pending' | 'approved' | 'rejected';

  // Schedule & Duration
  duration: '2days' | '10days' | '30days' | 'custom';
  durationDays: number;
  startDate?: string;
  endDate?: string;
  timezone: string;

  // CTAs
  ctaButtons: AdCtaButton[];
  buttonLayout: 'horizontal' | 'vertical' | 'overlay';

  // Commercials & Status (Phase 4.4 Lifecycle)
  costINR: number;
  paymentStatus: 'paid' | 'pending_verification' | 'waived_promotional' | 'unpaid';
  paymentReference?: string;
  status: AdStatus;

  // Tracking
  impressions: number;
  clicks: number;
  ctr: number;

  // Ownership & Timestamps
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdAuditLog {
  id: string;
  campaignId: string;
  adminId: string;
  adminEmail: string;
  action: 'approved' | 'rejected' | 'paused' | 'resumed' | 'extended' | 'worldwide_approved' | 'worldwide_rejected' | 'created' | 'deleted';
  previousStatus?: AdStatus;
  newStatus: AdStatus;
  reason?: string;
  timestamp: string;
}

/** These types describe API payloads only. All campaign state is stored in Supabase. */
