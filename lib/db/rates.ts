/**
 * lib/db/rates.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase PostgreSQL Database Module for Freight Rates.
 * Handles ocean & multimodal container rate cards, spot quotes, and tariffs.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getDbClient } from '@/lib/supabase/server';
import { RateRow, RateInsert } from '@/lib/supabase/types';

export interface RateItemDto {
  id: string;
  sp: string;
  line: string;
  por: string;
  pol: string;
  pod: string;
  fpod: string;
  rate20: number;
  rate40: number;
  rate40hc: number;
  currency?: string;
  type?: string;
  ft?: number;
  validity: string;
  transitTime?: string;
  transit_time?: string;
  remarks?: string;
  remark?: string;
  ownerUid?: string;
  owner_uid?: string;
  createdBy?: string;
  created_by?: string;
  isOwner?: boolean;
  isSelfPosted?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

function mapToDbRate(r: any): any {
  const remarksText = (r.remarks || r.remark || '').trim();
  const visibility = ['private', 'restricted'].includes(String(r.visibility || '').toLowerCase())
    ? String(r.visibility).toLowerCase()
    : 'public';
  const visibleTo = Array.isArray(r.visibleTo ?? r.visible_to)
    ? (r.visibleTo ?? r.visible_to).filter((uid: unknown): uid is string => typeof uid === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid))
    : [];
  return {
    id: r.id || `rate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sp: r.sp || 'Spot Carrier',
    line: r.line || r.carrier || 'Direct Line',
    por: (r.por || '').trim(),
    pol: (r.pol || '').trim() || 'Origin Port',
    pod: (r.pod || '').trim() || 'Destination Port',
    fpod: (r.fpod || '').trim(),
    rate20: Number(r.rate20 ?? r.d20) || 0,
    rate40: Number(r.rate40 ?? r.h40) || 0,
    rate40hc: Number(r.rate40hc ?? r.h40) || Number(r.rate40 ?? r.h40) || 0,
    currency: r.currency || 'USD',
    type: r.type || r.rateType || 'Direct Spot',
    ft: Number(r.ft) || 14,
    validity: r.validity || r.valid || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    transit_time: r.transitTime || r.transit_time || r.tt || '30',
    remarks: remarksText,
    remark: remarksText,
    owner_uid: r.ownerUid || r.owner_uid || null,
    created_by: r.createdBy || r.created_by || null,
    is_owner: r.isOwner !== false,
    is_self_posted: r.isSelfPosted !== false,
    status: r.status || 'active',
    visibility,
    visible_to: visibility === 'restricted' ? visibleTo : [],
    updated_at: new Date().toISOString(),
  };
}

export async function getRates(filter?: { pol?: string; pod?: string; sp?: string; ownerUid?: string }): Promise<RateRow[]> {
  const supabase = getDbClient();
  let query = supabase
    .from('rates')
    .select('*')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  if (filter?.pol) {
    query = query.ilike('pol', `%${filter.pol}%`);
  }
  if (filter?.pod) {
    query = query.ilike('pod', `%${filter.pod}%`);
  }
  if (filter?.sp) {
    query = query.ilike('sp', `%${filter.sp}%`);
  }
  if (filter?.ownerUid) {
    query = query.eq('owner_uid', filter.ownerUid);
  }

  const { data, error } = await query.limit(50);
  if (error) {
    console.error('[lib/db/rates] getRates error:', error.message);
    throw new Error(`Failed to get rates: ${error.message}`);
  }
  return data || [];
}

export async function getRateDirectoryPage(options: {
  offset: number;
  limit: number;
  pol?: string;
  pod?: string;
  sp?: string;
  viewerUid?: string;
  isOperator?: boolean;
}): Promise<RateRow[]> {
  const supabase = getDbClient();
  let query = supabase
    .from('rates')
    .select('*')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false });

  const viewerUid = options.viewerUid && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(options.viewerUid)
      ? options.viewerUid
      : null;
  // Keep owner drafts available in their own rates while shared directory rows
  // remain restricted to active/published/expired statuses.
  if (options.isOperator) {
    // Operators may inspect every moderation state; they still use the same
    // bounded page and ordering as the shared directory.
    query = query.or('status.eq.active,status.is.null,status.eq.published,status.eq.approved,status.eq.live,status.eq.expired,status.eq.draft,status.eq.suspended,status.eq.inactive,status.eq.deleted,status.eq.archived');
  } else {
    // Status and audience are combined in one PostgREST OR expression so that
    // the privileged server client enforces the same visibility as RLS.
    const statusFilter = `status.eq.active,status.is.null,status.eq.published,status.eq.approved,status.eq.live,status.eq.expired${viewerUid ? `,owner_uid.eq.${viewerUid},created_by.eq.${viewerUid}` : ''}`;
    const visibilityFilter = viewerUid
      ? `visibility.eq.public,visibility.is.null,and(visibility.eq.private,owner_uid.eq.${viewerUid}),and(visibility.eq.restricted,visible_to.cs.{${viewerUid}}),owner_uid.eq.${viewerUid},created_by.eq.${viewerUid}`
      : 'visibility.eq.public,visibility.is.null';
    query = query.or(`and(or(${statusFilter}),or(${visibilityFilter}))`);
  }

  if (options.pol) query = query.ilike('pol', `%${options.pol}%`);
  if (options.pod) query = query.ilike('pod', `%${options.pod}%`);
  if (options.sp) query = query.ilike('sp', `%${options.sp}%`);

  const { data, error } = await query.range(options.offset, options.offset + options.limit);
  if (error) {
    console.error('[lib/db/rates] getRateDirectoryPage error:', error.message);
    throw new Error(`Failed to get rate directory page: ${error.message}`);
  }
  return data || [];
}

export function mapRateRowToItem(row: RateRow, viewerUid?: string): import('@/lib/types').RateItem {
  const ownerUid = row.owner_uid || row.created_by || undefined;
  const isViewerOwner = Boolean(viewerUid && ownerUid === viewerUid);
  const freeTime = row.ft ?? 14;
  const route = '';

  return {
    id: row.id,
    sp: row.sp,
    carrier: row.line,
    por: row.por || '',
    pol: row.pol || '',
    pod: row.pod || '',
    fpod: row.fpod || '',
    d20: Number(row.rate20) || 0,
    d20Type: '20DV',
    h40: Number(row.rate40hc || row.rate40) || 0,
    h40Type: '40HC',
    ft: `${freeTime} days`,
    tt: row.transit_time || '',
    valid: row.validity,
    validityTo: row.validity,
    rateType: row.type || 'Direct Spot',
    route,
    remark: row.remarks || row.remark || '',
    remarks: row.remarks || row.remark || '',
    ownerUid,
    createdBy: row.created_by || undefined,
    isOwner: isViewerOwner,
    isSelfPosted: isViewerOwner,
    status: row.status === 'expired' || row.status === 'suspended' ? row.status : 'active',
    visibility: row.visibility || 'public',
    visibleTo: row.visible_to || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    schemaVersion: 2,
    source: 'global-rate-directory',
  };
}

export async function getRateById(id: string): Promise<RateRow | null> {
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('rates')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[lib/db/rates] getRateById error:', error.message);
    throw new Error(`Failed to get rate by id: ${error.message}`);
  }
  return data;
}

export async function getRatesByIds(ids: string[]): Promise<RateRow[]> {
  if (ids.length === 0) return [];
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('rates')
    .select('*')
    .in('id', ids.slice(0, 500))
    .limit(500);

  if (error) {
    console.error('[lib/db/rates] getRatesByIds error:', error.message);
    throw new Error(`Failed to get rates by ids: ${error.message}`);
  }
  return data || [];
}

export async function saveRate(rate: any): Promise<RateRow> {
  const supabase = getDbClient();
  const payload = mapToDbRate(rate);

  const { data, error } = await supabase
    .from('rates')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('[lib/db/rates] saveRate error:', error.message);
    throw new Error(`Failed to save rate: ${error.message}`);
  }
  return data;
}

export async function bulkSaveRates(rates: any[]): Promise<RateRow[]> {
  if (!rates || rates.length === 0) return [];
  const supabase = getDbClient();
  const payloads = rates.map(mapToDbRate);

  const { data, error } = await supabase
    .from('rates')
    .upsert(payloads, { onConflict: 'id' })
    .select();

  if (error) {
    console.error('[lib/db/rates] bulkSaveRates error:', error.message);
    throw new Error(`Failed to bulk save rates: ${error.message}`);
  }
  return data || [];
}

export async function deleteRate(id: string): Promise<boolean> {
  const supabase = getDbClient();
  const { error } = await supabase
    .from('rates')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[lib/db/rates] deleteRate error:', error.message);
    throw new Error(`Failed to delete rate: ${error.message}`);
  }
  return true;
}
