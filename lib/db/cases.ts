/**
 * lib/db/cases.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase PostgreSQL Database Module for Support Cases & Disputes.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getDbClient } from '@/lib/supabase/server';
import { CaseRow } from '@/lib/supabase/types';

export function mapCaseRowToBlacklistCase(row: CaseRow): any {
  const meta = (row.metadata && typeof row.metadata === 'object' ? row.metadata : {}) as Record<string, any>;
  return {
    id: row.id,
    companyName: meta.companyName || row.title || 'Reported Counterparty',
    location: meta.location || 'Global',
    reason: meta.reason || row.category || 'Compliance & Default',
    severity: meta.severity || row.priority || 'medium',
    description: row.description || '',
    evidenceRef: meta.evidenceRef || '',
    reportedDate: meta.reportedDate || (row.created_at ? new Date(row.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''),
    status: row.status || 'under_investigation',
    reporter: meta.reporter || 'FR8X Member',
    reporterUid: row.user_id || meta.reporterUid || undefined,
    agreedCount: Number(meta.agreedCount ?? 1),
    disputeCount: Number(meta.disputeCount ?? 0),
    userAgreed: Boolean(meta.userAgreed),
    userDisputed: Boolean(meta.userDisputed),
    disputes: Array.isArray(meta.disputes) ? meta.disputes : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCases(filter?: { userId?: string; companyId?: string; status?: string }): Promise<any[]> {
  const supabase = getDbClient();
  let query = supabase.from('cases').select('*').order('created_at', { ascending: false });

  if (filter?.userId) {
    query = query.eq('user_id', filter.userId);
  }
  if (filter?.companyId) {
    query = query.eq('company_id', filter.companyId);
  }
  if (filter?.status) {
    query = query.eq('status', filter.status);
  }

  const { data, error } = await query.limit(50);
  if (error) {
    console.error('[lib/db/cases] getCases error:', error.message);
    throw new Error(`Failed to get cases: ${error.message}`);
  }
  return (data || []).map(mapCaseRowToBlacklistCase);
}

export async function getCaseById(id: string): Promise<CaseRow | null> {
  const supabase = getDbClient();
  const { data, error } = await supabase.from('cases').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Failed to get case by id: ${error.message}`);
  return data;
}

export async function saveCase(bCase: any): Promise<any> {
  const supabase = getDbClient();
  const rawCompanyId = bCase.companyId || bCase.company_id || null;
  let validCompanyId: string | null = null;
  if (rawCompanyId) {
    const { data: comp } = await supabase
      .from('companies')
      .select('id')
      .eq('id', String(rawCompanyId))
      .maybeSingle();
    if (comp?.id) validCompanyId = comp.id;
  }

  const payload = {
    id: String(bCase.id || `case_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    title: bCase.title || bCase.companyName || 'General Freight Compliance Case',
    description: bCase.description || '',
    user_id: bCase.userId || bCase.user_id || bCase.reporterUid || null,
    company_id: validCompanyId,
    category: bCase.category || bCase.reason || 'General',
    priority: bCase.priority || bCase.severity || 'medium',
    status: bCase.status || 'under_investigation',
    metadata: {
      ...(bCase.metadata && typeof bCase.metadata === 'object' ? bCase.metadata : {}),
      companyName: bCase.companyName || bCase.title || null,
      location: bCase.location || null,
      reason: bCase.reason || bCase.category || null,
      severity: bCase.severity || bCase.priority || 'medium',
      evidenceRef: bCase.evidenceRef || null,
      reportedDate: bCase.reportedDate || null,
      reporter: bCase.reporter || null,
      reporterUid: bCase.reporterUid || bCase.userId || bCase.user_id || null,
      agreedCount: Number(bCase.agreedCount ?? 1),
      disputeCount: Number(bCase.disputeCount ?? 0),
      userAgreed: Boolean(bCase.userAgreed),
      userDisputed: Boolean(bCase.userDisputed),
      disputes: Array.isArray(bCase.disputes) ? bCase.disputes : [],
    },
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('cases')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('[lib/db/cases] saveCase error:', error.message);
    throw new Error(`Failed to save case: ${error.message}`);
  }
  return mapCaseRowToBlacklistCase(data);
}

export async function deleteCase(id: string): Promise<boolean> {
  const supabase = getDbClient();
  const { error } = await supabase
    .from('cases')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[lib/db/cases] deleteCase error:', error.message);
    throw new Error(`Failed to delete case: ${error.message}`);
  }
  return true;
}
