/**
 * lib/supabase/db.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase Database Service for FR8X.
 * Replaces Firestore operations with strongly-typed PostgreSQL queries,
 * transactions, and RLS enforcement.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { createClient } from './client';
import { UserProfile, RateItem, Auction, SubmittedBid, FeedPost } from '@/lib/types';
import { resolveDisplayName } from '@/lib/utils';
import { normalizeCompanyName } from '@/lib/company-identity';

export type ProfileLookupResult =
  | { status: 'found'; profile: UserProfile }
  | { status: 'missing' }
  | { status: 'error'; error: string };

async function lookupProfileByIdentity(userId: string, emailHint?: string): Promise<ProfileLookupResult> {
  const cleanId = userId.trim();
  if (!cleanId) return { status: 'missing' };

  const supabase = createClient();
  let query = supabase.from('profiles').select('*');
  if (cleanId.includes('@')) {
    query = query.ilike('email', cleanId.toLowerCase());
  } else {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);
    query = isUuid ? query.eq('id', cleanId) : query.eq('uid', cleanId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) {
    console.warn('[profileService] getProfile error:', error.message);
    return { status: 'error', error: error.message };
  }
  if (data) return { status: 'found', profile: mapRowToProfile(data) };

  // Legacy profiles may still be keyed by a historical UID; use the authenticated
  // email as a bounded fallback before treating the account as genuinely new.
  const fallbackEmail = emailHint?.trim().toLowerCase();
  if (!cleanId.includes('@') && fallbackEmail) {
    const byEmail = await supabase.from('profiles').select('*').ilike('email', fallbackEmail).maybeSingle();
    if (byEmail.error) return { status: 'error', error: byEmail.error.message };
    if (byEmail.data) return { status: 'found', profile: mapRowToProfile(byEmail.data) };
  }

  return { status: 'missing' };
}

// Map database row (snake_case) to application UserProfile (camelCase)
export function mapRowToProfile(row: any): UserProfile {
  if (!row) return {} as UserProfile;
  const resolved = resolveDisplayName({
    first_name: row.first_name,
    last_name: row.last_name,
    display_name: row.display_name,
    email: row.email,
  });
  const nameParts = resolved.split(' ');
  return {
    uid: row.id,
    slug: row.slug || undefined,
    email: row.email,
    firstName: row.first_name || (nameParts.length > 1 ? nameParts[0] : resolved),
    lastName: row.last_name || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : ''),
    displayName: resolved,
    mobile: row.mobile || row.phone || '',
    phone: row.phone || row.mobile || '',
    isdCode: row.isd_code || '+91',
    whatsappSameAsMobile: row.whatsapp_same_as_mobile ?? true,
    designation: row.designation || row.position || '',
    position: row.position || row.designation || '',
    company: normalizeCompanyName(row.company_name),
    companyName: normalizeCompanyName(row.company_name),
    companyId: row.company_id || '',
    department: row.department || 'Logistics & Supply Chain',
    city: row.city || '',
    state: row.state || '',
    district: row.district || '',
    country: row.country || 'India',
    area: row.area || '',
    postalCode: row.postal_code || '',
    formattedAddress: row.formatted_address || row.address || '',
    address: row.address || row.formatted_address || '',
    location: row.location || [row.city, row.state, row.country].filter(Boolean).join(', ') || row.formatted_address || '',
    timezone: row.timezone || 'Asia/Kolkata',
    preferredContactMethod: 'email',
    contactAvailability: 'Anytime',
    avatarUrl: row.avatar_url || '',
    photoURL: row.avatar_url || '',
    companyLogoUrl: row.company_logo_url || '',
    role: row.role || 'user',
    plan: row.plan || 'trial',
    hasGoldenTick: Boolean(row.has_golden_tick),
    isVerified: Boolean(row.is_verified),
    email_verified: Boolean(row.email_verified),
    status: row.status || 'active',
    accountStatus: row.account_status || 'active',
    experiences: Array.isArray(row.experiences) ? row.experiences : [],
    educations: Array.isArray(row.educations) ? row.educations : [],
    certifications: Array.isArray(row.certifications) ? row.certifications : [],
    privacySettings: row.privacy_settings || {},
    contacts: Array.isArray(row.contacts) ? row.contacts : [],
    gstn: row.gstn || '',
    pan: row.pan || '',
    cin: row.cin || '',
    iec: row.iec || '',
    mto: row.mto || '',
    kycCountry: row.kyc_country || '',
    taxId: row.tax_id || '',
    taxIdLabel: row.tax_id_label || '',
    corporateRegNumber: row.corporate_reg_number || '',
    corporateRegLabel: row.corporate_reg_label || '',
    tradeCustomsCode: row.trade_customs_code || '',
    tradeCustomsLabel: row.trade_customs_label || '',
    logisticsLicenseNumber: row.logistics_license_number || '',
    logisticsLicenseLabel: row.logistics_license_label || '',
    statutoryCountry: row.statutory_country || '',
    iataCode: row.iata_code || '',
    fiataReg: row.fiata_reg || '',
    fmcNumber: row.fmc_number || '',
    aeoTier: row.aeo_tier || '',
    associationName: row.association_name || '',
    associationId: row.association_id || '',
    kycStatus: row.kyc_status || 'not_submitted',
    specializations: Array.isArray(row.specializations) ? row.specializations : [],
    skills: Array.isArray(row.skills) ? row.skills : [],
    languages: Array.isArray(row.languages) ? row.languages : [],
    keyTradeLanes: Array.isArray(row.key_trade_lanes) ? row.key_trade_lanes : [],
    summary: row.summary || '',
    bio: row.bio || '',
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
    lastLoginAt: row.last_login_at,
  };
}

// Map application UserProfile updates to PostgreSQL columns (snake_case)
export function mapProfileToRow(updates: Record<string, any>): Record<string, any> {
  const row: Record<string, any> = {};

  if (updates.email !== undefined) row.email = updates.email.trim().toLowerCase();
  if (updates.firstName !== undefined) row.first_name = updates.firstName;
  if (updates.lastName !== undefined) row.last_name = updates.lastName;
  if (updates.displayName !== undefined) row.display_name = updates.displayName;

  // Ensure display_name is cleanly synchronized with first_name + last_name
  const resolvedDisp = resolveDisplayName({
    first_name: row.first_name !== undefined ? row.first_name : updates.firstName,
    last_name: row.last_name !== undefined ? row.last_name : updates.lastName,
    display_name: row.display_name !== undefined ? row.display_name : updates.displayName,
    email: row.email || updates.email,
  });
  if (resolvedDisp && resolvedDisp !== 'Freight Professional') {
    row.display_name = resolvedDisp;
  }

  // Unify mobile and phone
  if (updates.mobile !== undefined || updates.phone !== undefined || updates.mobileNumber !== undefined) {
    const m = (updates.mobile !== undefined ? updates.mobile : (updates.phone !== undefined ? updates.phone : updates.mobileNumber)) || '';
    row.mobile = String(m).trim();
    row.phone = String(m).trim();
  }

  if (updates.isdCode !== undefined) row.isd_code = updates.isdCode;
  if (updates.whatsappSameAsMobile !== undefined) row.whatsapp_same_as_mobile = updates.whatsappSameAsMobile;

  // Unify designation and position
  if (updates.designation !== undefined || updates.position !== undefined) {
    const d = (updates.designation !== undefined ? updates.designation : updates.position) || '';
    row.designation = String(d).trim();
    row.position = String(d).trim();
  }

  if (updates.company !== undefined || updates.companyName !== undefined) {
    row.company_name = normalizeCompanyName(updates.company, updates.companyName);
  }
  if (updates.companyId !== undefined) row.company_id = updates.companyId;
  if (updates.department !== undefined) row.department = updates.department;

  if (updates.city !== undefined) row.city = String(updates.city).trim();
  if (updates.state !== undefined) row.state = String(updates.state).trim();
  if (updates.district !== undefined) row.district = String(updates.district).trim();
  if (updates.country !== undefined) row.country = String(updates.country).trim();
  if (updates.area !== undefined) row.area = updates.area;
  if (updates.postalCode !== undefined) row.postal_code = updates.postalCode;
  if (updates.postal_code !== undefined) row.postal_code = updates.postal_code;

  // Unify address, formattedAddress, and registeredAddress
  if (updates.formattedAddress !== undefined || updates.address !== undefined || updates.registeredAddress !== undefined) {
    const addr = updates.registeredAddress !== undefined ? updates.registeredAddress : (updates.formattedAddress !== undefined ? updates.formattedAddress : updates.address);
    row.formatted_address = String(addr).trim();
    row.address = String(addr).trim();
  }

  // Location string
  if (updates.location !== undefined) {
    row.location = String(updates.location).trim();
  } else if (row.city || row.state || row.country) {
    row.location = [row.city, row.state, row.country].filter(Boolean).join(', ');
  }

  if (updates.timezone !== undefined) row.timezone = updates.timezone;
  if (updates.avatarUrl !== undefined || updates.photoURL !== undefined) {
    row.avatar_url = updates.avatarUrl !== undefined ? updates.avatarUrl : updates.photoURL;
  }
  if (updates.companyLogoUrl !== undefined) row.company_logo_url = updates.companyLogoUrl;
  if (updates.experiences !== undefined) row.experiences = updates.experiences;
  if (updates.educations !== undefined) row.educations = updates.educations;
  if (updates.certifications !== undefined) row.certifications = updates.certifications;
  if (updates.privacySettings !== undefined) row.privacy_settings = updates.privacySettings;
  if (updates.privacy_settings !== undefined) row.privacy_settings = updates.privacy_settings;
  if (updates.contacts !== undefined) row.contacts = updates.contacts;

  // Statutory & KYC fields
  if (updates.gstn !== undefined) row.gstn = updates.gstn;
  if (updates.pan !== undefined) row.pan = updates.pan;
  if (updates.cin !== undefined) row.cin = updates.cin;
  if (updates.iec !== undefined || updates.iecCode !== undefined) row.iec = updates.iec !== undefined ? updates.iec : updates.iecCode;
  if (updates.mto !== undefined || updates.mtoNumber !== undefined) row.mto = updates.mto !== undefined ? updates.mto : updates.mtoNumber;
  if (updates.role !== undefined) row.role = updates.role;
  if (updates.plan !== undefined) row.plan = updates.plan;
  if (updates.kycCountry !== undefined) row.kyc_country = updates.kycCountry;
  if (updates.taxId !== undefined) row.tax_id = updates.taxId;
  if (updates.corporateRegNumber !== undefined) row.corporate_reg_number = updates.corporateRegNumber;
  if (updates.tradeCustomsCode !== undefined) row.trade_customs_code = updates.tradeCustomsCode;
  if (updates.logisticsLicenseNumber !== undefined) row.logistics_license_number = updates.logisticsLicenseNumber;
  if (updates.statutoryCountry !== undefined) row.statutory_country = updates.statutoryCountry;
  if (updates.iataCode !== undefined) row.iata_code = updates.iataCode;
  if (updates.fiataReg !== undefined) row.fiata_reg = updates.fiataReg;
  if (updates.fmcNumber !== undefined) row.fmc_number = updates.fmcNumber;
  if (updates.aeoTier !== undefined) row.aeo_tier = updates.aeoTier;
  if (updates.kycStatus !== undefined) row.kyc_status = updates.kycStatus;

  if (updates.specializations !== undefined) row.specializations = updates.specializations;
  if (updates.skills !== undefined) row.skills = updates.skills;
  if (updates.languages !== undefined) row.languages = updates.languages;
  if (updates.keyTradeLanes !== undefined) row.key_trade_lanes = updates.keyTradeLanes;

  if (updates.summary !== undefined) row.summary = updates.summary;
  if (updates.bio !== undefined) row.bio = updates.bio;

  return row;
}


function stripMissingSchemaColumn(error: { code?: string; message?: string } | null | undefined, payload: Record<string, any>): boolean {
  if (!error) return false;
  const msg = error.message || '';
  if (error.code !== 'PGRST204' && !msg.includes('schema cache')) return false;
  const match = msg.match(/Could not find the '([^']+)' column/);
  if (!match || !match[1] || !(match[1] in payload)) return false;
  delete payload[match[1]];
  return true;
}

function companyWriteMismatch(updates: Record<string, any>, row: Record<string, any> | null | undefined): string | null {
  if (updates.company === undefined && updates.companyName === undefined) return null;
  const requested = normalizeCompanyName(updates.company, updates.companyName);
  if (!requested) return null;
  return normalizeCompanyName(row?.company_name) === requested
    ? null
    : 'Company name was not confirmed by the database. Please retry the save; the profile was not reported as saved.';
}

// ─── USER PROFILE SERVICE ────────────────────────────────────────────────────
export const profileService = {
  /**
   * Fetches profile by Supabase Auth user ID, legacy UID, or email from authoritative PostgreSQL table
   */
  async getProfile(userId: string, emailHint?: string): Promise<UserProfile | null> {
    const result = await lookupProfileByIdentity(userId, emailHint);
    return result.status === 'found' ? result.profile : null;
  },

  /** Distinguishes a confirmed missing row from a failed database read. */
  async lookupProfile(userId: string, emailHint?: string): Promise<ProfileLookupResult> {
    return lookupProfileByIdentity(userId, emailHint);
  },

  /**
   * Updates profile in PostgreSQL and returns the freshly confirmed database row.
   * Eliminates the persistence bug by directly reading back the written record.
   * Performs an upsert if the record does not yet exist.
   */
  async updateProfile(
    userId: string,
    updates: Record<string, any>
  ): Promise<{ success: boolean; error?: string; user?: UserProfile }> {
    if (!userId) {
      return { success: false, error: 'User ID is required to update profile.' };
    }

    const cleanId = userId.trim();
    const supabase = createClient();
    const rowUpdates = mapProfileToRow(updates);

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);

    // 1. If UUID, attempt update by primary key
    if (isUuid) {
      let { data, error } = await supabase
        .from('profiles')
        .update(rowUpdates)
        .eq('id', cleanId)
        .select('*')
        .maybeSingle();

      for (let attempt = 0; attempt < 5 && error && stripMissingSchemaColumn(error, rowUpdates); attempt++) {
        ({ data, error } = await supabase
          .from('profiles')
          .update(rowUpdates)
          .eq('id', cleanId)
          .select('*')
          .maybeSingle());
      }

      if (!error && data) {
        const mismatch = companyWriteMismatch(updates, data);
        if (mismatch) return { success: false, error: mismatch };
        return { success: true, user: mapRowToProfile(data) };
      }

      // Check for schema error (PGRST205 or schema cache missing)
      if (error && (error.code === 'PGRST205' || error.message?.includes('schema cache'))) {
        return {
          success: false,
          error: "Could not find the table 'public.profiles' in the schema cache. The PostgreSQL schema migration needs to be applied to Supabase.",
        };
      }

      // Before upserting by UUID, check if a legacy row exists for this email or uid
      if (!data && !error) {
        const cleanEmail = typeof updates.email === 'string' ? updates.email.trim().toLowerCase() : '';
        if (cleanEmail) {
          const byEmail = await supabase
            .from('profiles')
            .update(rowUpdates)
            .ilike('email', cleanEmail)
            .select('*')
            .maybeSingle();
          if (!byEmail.error && byEmail.data) {
            const mismatch = companyWriteMismatch(updates, byEmail.data);
            if (mismatch) return { success: false, error: mismatch };
            return { success: true, user: mapRowToProfile(byEmail.data) };
          }
        }
        if (!cleanEmail) {
          return {
            success: false,
            error: 'Profile record not found for this account ID and no email was provided to link it safely.',
          };
        }
        const payload = {
          ...rowUpdates,
          id: cleanId,
          email: cleanEmail,
        };
        const upsertRes = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' })
          .select('*')
          .maybeSingle();

        if (upsertRes.data) {
          const mismatch = companyWriteMismatch(updates, upsertRes.data);
          if (mismatch) return { success: false, error: mismatch };
          return { success: true, user: mapRowToProfile(upsertRes.data) };
        }
        if (upsertRes.error) {
          console.error('[profileService] updateProfile upsert error:', upsertRes.error);
          const errMsg = (upsertRes.error.code === 'PGRST205' || upsertRes.error.message?.includes('schema cache'))
            ? "Could not find the table 'public.profiles' in the schema cache. The PostgreSQL schema migration needs to be applied to Supabase."
            : upsertRes.error.message;
          return { success: false, error: errMsg };
        }
      }

      if (error) {
        console.error('[profileService] updateProfile error:', error);
        return { success: false, error: error.message };
      }
    }

    // 2. Non-UUID lookup (legacy UID or email)
    let matchQuery = supabase.from('profiles').select('id');
    if (cleanId.includes('@')) {
      matchQuery = matchQuery.ilike('email', cleanId.toLowerCase());
    } else {
      matchQuery = matchQuery.eq('uid', cleanId);
    }

    const { data: matched } = await matchQuery.maybeSingle();
    const targetId = matched?.id;

    if (targetId) {
      let { data, error } = await supabase
        .from('profiles')
        .update(rowUpdates)
        .eq('id', targetId)
        .select('*')
        .single();

      for (let attempt = 0; attempt < 5 && error && stripMissingSchemaColumn(error, rowUpdates); attempt++) {
        ({ data, error } = await supabase
          .from('profiles')
          .update(rowUpdates)
          .eq('id', targetId)
          .select('*')
          .single());
      }

      if (error) {
        return { success: false, error: error.message };
      }
      const mismatch = companyWriteMismatch(updates, data);
      if (mismatch) return { success: false, error: mismatch };
      return { success: true, user: mapRowToProfile(data) };
    }

    // 3. Fallback to API route for server-side elevated execution
    try {
      const apiRes = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: cleanId, ...updates }),
      });
      if (apiRes.ok) {
        const apiData = await apiRes.json();
        if (apiData.success && apiData.user) {
          return { success: true, user: apiData.user };
        }
      }
    } catch {}

    return { success: false, error: 'User record not found to update.' };
  },
};

// ─── CONNECTIONS SERVICE ─────────────────────────────────────────────────────
export const connectionDbService = {
  async getConnections(userId: string) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('connections')
      .select('*')
      .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`)
      .eq('status', 'accepted');

    if (error) return [];
    return data || [];
  },

  async sendConnectionRequest(requesterId: string, recipientId: string, note?: string) {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('connections')
      .upsert({
        requester_id: requesterId,
        recipient_id: recipientId,
        status: 'pending',
        note: note || null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'requester_id,recipient_id' })
      .select()
      .single();

    if (error) return { success: false, error: error.message };
    return { success: true, connection: data };
  },

  async respondToRequest(connectionId: string, status: 'accepted' | 'declined') {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('connections')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', connectionId)
      .select()
      .single();

    if (error) return { success: false, error: error.message };
    return { success: true, connection: data };
  },
};

// ─── NOTIFICATIONS SERVICE ───────────────────────────────────────────────────
export const notificationDbService = {
  async getNotifications(userId: string) {
    if (!userId) return [];
    const supabase = createClient();
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return [];
    return data || [];
  },

  async markAsRead(notificationId: string, userId?: string) {
    if (!notificationId) return false;
    const supabase = createClient();
    let query = supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId);

    if (userId) {
      query = query.eq('user_id', userId);
    }
    const { error } = await query;
    return !error;
  },

  async markAllAsRead(userId: string) {
    if (!userId) return false;
    const supabase = createClient();
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', userId)
      .eq('read', false);

    return !error;
  },

  async clearNotification(notificationId: string, userId?: string) {
    if (!notificationId) return false;
    const supabase = createClient();
    let query = supabase
      .from('notifications')
      .delete()
      .eq('id', notificationId);

    if (userId) {
      query = query.eq('user_id', userId);
    }
    const { error } = await query;
    return !error;
  },

  async clearAllNotifications(userId: string) {
    if (!userId) return false;
    const supabase = createClient();
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', userId);

    return !error;
  },

  async createNotification(params: {
    userId: string;
    type: string;
    title: string;
    body?: string;
    link?: string;
    metadata?: Record<string, unknown>;
  }) {
    if (!params.userId || !params.title) return null;
    const supabase = createClient();

    // Idempotency check: don't create duplicate notification within last 60 seconds
    const { data: existing } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', params.userId)
      .eq('title', params.title)
      .gt('created_at', new Date(Date.now() - 60000).toISOString())
      .limit(1);

    if (existing && existing.length > 0) {
      return existing[0];
    }

    const { data, error } = await supabase
      .from('notifications')
      .insert({
        user_id: params.userId,
        type: params.type,
        title: params.title,
        body: params.body || '',
        link: params.link || null,
        metadata: params.metadata || {},
        read: false,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) return null;
    return data;
  },
};


// ─── RATES SERVICE ───────────────────────────────────────────────────────────
export const rateDbService = {
  async getRates(): Promise<RateItem[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('rates')
      .select('*')
      .order('created_at', { ascending: false })
      .range(0, 49);

    if (error) {
      console.warn('[rateDbService] getRates error:', error.message);
      return [];
    }

    return (data || []).map((r: any) => ({
      id: r.id,
      sp: r.sp || '',
      line: r.line || '',
      carrier: r.line,
      por: r.por || '',
      pol: r.pol || '',
      pod: r.pod || '',
      fpod: r.fpod || '',
      rate20: Number(r.rate20),
      d20: Number(r.rate20),
      d20Type: r.rate20_type || '20DV',
      rate40: Number(r.rate40),
      h40: Number(r.rate40),
      h40Type: r.rate40_type || '40HC',
      rate40hc: Number(r.rate40hc),
      currency: r.currency || 'USD',
      type: r.type || '',
      rateType: r.type || '',
      ft: r.ft != null ? `${r.ft} days` : '',
      validity: r.validity || '',
      valid: r.validity || '',
      transitTime: r.transit_time || '',
      tt: r.transit_time || '',
      route: r.routing || '',
      remarks: r.remarks || r.remark || '',
      remark: r.remarks || r.remark || '',
      ownerUid: r.owner_uid,
      createdBy: r.created_by,
      isOwner: r.is_owner,
      isSelfPosted: r.is_self_posted,
      status: r.status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  },

  async upsertRate(rate: Partial<RateItem>): Promise<{ success: boolean; error?: string }> {
    const supabase = createClient();
    const remarksVal = (rate.remarks || rate.remark || '').trim();
    const { error } = await supabase.from('rates').upsert({
      id: rate.id,
      sp: rate.sp?.trim() || null,
      line: rate.carrier?.trim() || (rate as any).line?.trim() || null,
      por: rate.por?.trim() || null,
      pol: rate.pol?.trim() || null,
      pod: rate.pod?.trim() || null,
      fpod: rate.fpod?.trim() || null,
      rate20: rate.d20 === 0 ? null : rate.d20 ?? (rate as any).rate20 ?? null,
      rate20_type: rate.d20Type || (rate as any).rate20_type || null,
      rate40: rate.h40 === 0 ? null : rate.h40 ?? (rate as any).rate40 ?? null,
      rate40hc: rate.h40 === 0 ? null : rate.h40 ?? (rate as any).rate40hc ?? null,
      rate40_type: rate.h40Type || (rate as any).rate40_type || null,
      currency: (rate as any).currency || 'USD',
      type: rate.rateType || (rate as any).type || 'Direct Spot',
      ft: rate.ft === '' || rate.ft == null ? null : typeof rate.ft === 'number' ? rate.ft : parseInt(String(rate.ft), 10) || null,
      validity: rate.valid || rate.validityTo || (rate as any).validity || null,
      transit_time: rate.tt || (rate as any).transitTime || null,
      routing: rate.route || (rate as any).routing || null,
      remarks: remarksVal || null,
      status: rate.status || 'active',
      is_owner: true,
      is_self_posted: true,
    });

    if (error) return { success: false, error: error.message };
    return { success: true };
  },

  async deleteRate(id: string): Promise<boolean> {
    const supabase = createClient();
    const { error } = await supabase.from('rates').delete().eq('id', id);
    return !error;
  },
};

// ─── AUCTIONS SERVICE ────────────────────────────────────────────────────────
export const auctionDbService = {
  async getAuctions(): Promise<Auction[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('auctions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[auctionDbService] getAuctions error:', error.message);
      return [];
    }

    return (data || []).map((a: any) => ({
      id: a.id,
      title: a.title,
      rfqId: a.rfq_id,
      creatorUid: a.creator_uid,
      creatorName: a.creator_name,
      creatorCompany: a.creator_company,
      auctionType: a.auction_type,
      startDate: a.start_date,
      startTime: a.start_time,
      durationMinutes: a.duration_minutes,
      endDateTime: a.end_date_time,
      timezone: a.timezone,
      status: a.status,
      rank: a.rank,
      timeLeft: a.time_left,
      isPublished: a.is_published,
      competitionCeiling: a.competition_ceiling ? Number(a.competition_ceiling) : undefined,
      bidsSubmittedCount: a.bids_submitted_count || 0,
      paymentStatus: a.payment_status,
      postingFeeINR: a.posting_fee_inr,
      shipment: a.shipment || {},
      containers: a.containers || [],
      originCharges: a.origin_charges || {},
      destinationCharges: a.destination_charges || {},
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    }));
  },

  async upsertAuction(auction: Partial<Auction>): Promise<{ success: boolean; error?: string }> {
    const supabase = createClient();
    const { error } = await supabase.from('auctions').upsert({
      id: auction.id,
      title: auction.title,
      rfq_id: auction.rfqId,
      creator_name: auction.creatorName,
      creator_company: auction.creatorCompany,
      auction_type: auction.auctionType || 'Specific bidder',
      start_date: auction.startDate,
      start_time: auction.startTime,
      duration_minutes: auction.durationMinutes || 120,
      end_date_time: auction.endDateTime,
      timezone: auction.timezone || 'Asia/Kolkata',
      status: auction.status || 'Draft',
      competition_ceiling: auction.competitionCeiling,
      bids_submitted_count: auction.bidsSubmittedCount || 0,
      payment_status: auction.paymentStatus || 'unpaid',
      posting_fee_inr: auction.postingFeeINR || 300,
      shipment: auction.shipment || {},
      containers: auction.containers || [],
      origin_charges: auction.originCharges || {},
      destination_charges: auction.destinationCharges || {},
    });

    if (error) return { success: false, error: error.message };
    return { success: true };
  },

  async submitBid(bid: Partial<SubmittedBid> & { auctionId: string }): Promise<{ success: boolean; error?: string }> {
    const supabase = createClient();
    const { error } = await supabase.from('auction_bids').insert({
      id: bid.id || `bid-${Date.now()}`,
      auction_id: bid.auctionId,
      bidder_uid: bid.bidderUid,
      bidder_name: bid.bidderName,
      bidder_company: bid.bidderCompany,
      amount: (bid as any).amount || bid.grandTotalUSD || 0,
      currency: bid.currency || 'USD',
      transit_days: (bid as any).transitDays || null,
      free_days: (bid as any).freeDays || null,
      carrier: (bid as any).carrier || null,
      routing: (bid as any).routing || null,
      remarks: (bid as any).remarks || null,
      details: bid,
    });

    if (error) return { success: false, error: error.message };
    return { success: true };
  },
};

// ─── POSTS SERVICE ───────────────────────────────────────────────────────────
export const postDbService = {
  async getPosts(): Promise<FeedPost[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return [];
    return (data || []).map((p: any) => ({
      id: p.id,
      authorUid: p.author_uid,
      authorName: p.author_name,
      authorCompany: p.author_company,
      authorAvatar: p.author_avatar,
      content: p.content,
      mediaUrl: p.media_url,
      mediaType: p.media_type,
      likesCount: p.likes_count,
      commentsCount: p.comments_count,
      tags: p.tags,
      isPublished: p.is_published !== false,
      status: p.is_published === false ? 'hidden' : 'active',
      isHidden: p.is_published === false,
      visibility: p.visibility || 'public',
      visibleTo: p.visible_to || [],
      createdAt: p.created_at,
    }));
  },

  async upsertPost(post: Partial<FeedPost>): Promise<{ success: boolean; error?: string }> {
    const supabase = createClient();
    const isHidden = post.status === 'hidden' || (post as any).isHidden === true;
    const { error } = await supabase.from('posts').upsert({
      id: post.id,
      author_uid: post.authorUid,
      author_name: post.author || (post as any).authorName || 'Member',
      author_company: post.authorCompany || '',
      author_avatar: post.authorPhotoUrl || (post as any).authorAvatar || '',
      content: post.text || (post as any).content || '',
      media_url: (post as any).mediaUrl || null,
      media_type: (post as any).mediaType || null,
      tags: post.tags || [],
      is_published: !isHidden,
      visibility: post.visibility || 'public',
      visible_to: Array.isArray(post.visibleTo) ? post.visibleTo : [],
      updated_at: new Date().toISOString(),
    });
    if (error) return { success: false, error: error.message };
    return { success: true };
  },

  async deletePost(id: string): Promise<boolean> {
    const supabase = createClient();
    const { error } = await supabase.from('posts').delete().eq('id', id);
    return !error;
  },
};
