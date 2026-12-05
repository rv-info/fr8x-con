import { getDbClient } from '@/lib/supabase/server';
import type { AdCampaignRecord, AdAuditLog } from '@/lib/db/ads';

const fromRow = (row: any): AdCampaignRecord => ({
  ...row.campaign,
  id: row.id,
  userId: row.owner_uid,
  status: row.status,
  paymentStatus: row.payment_status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function listAdCampaigns(ownerUid?: string, includePrivate = false) {
  const db = getDbClient();
  let query = db.from('ad_campaigns').select('*').eq('is_deleted', false).order('created_at', { ascending: false }).limit(50);
  if (!includePrivate) {
    if (ownerUid) query = query.or(`owner_uid.eq.${ownerUid},and(status.eq.active,payment_status.in.(paid,waived_promotional))`);
    else query = query.eq('status', 'active').in('payment_status', ['paid', 'waived_promotional']);
  }
  const { data, error } = await query;
  if (error) {
    const msg = error.message || '';
    if (error.code === 'PGRST205' || error.code === '42P01' || /schema cache|does not exist/i.test(msg)) {
      console.warn('[lib/db/ad-campaigns] ad_campaigns table unavailable; returning empty list:', msg);
      return [];
    }
    throw new Error(`Unable to load ad campaigns: ${msg}`);
  }
  return (data || []).map(fromRow);
}

export async function saveAdCampaign(ad: AdCampaignRecord) {
  const db = getDbClient();
  const row = {
    id: ad.id,
    owner_uid: ad.userId,
    status: ad.status,
    payment_status: ad.paymentStatus,
    campaign: ad,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await db.from('ad_campaigns').insert(row).select('*').single();
  if (error) throw new Error(`Unable to save ad campaign: ${error.message}`);
  return fromRow(data);
}

export async function writeAdAuditLog(entry: Omit<AdAuditLog, 'id' | 'timestamp'>) {
  const db = getDbClient();
  const { error } = await db.from('ad_campaign_audit_logs').insert({
    campaign_id: entry.campaignId,
    admin_id: entry.adminId,
    admin_email: entry.adminEmail,
    action: entry.action,
    previous_status: entry.previousStatus || null,
    new_status: entry.newStatus,
    reason: entry.reason || null,
  });
  if (error) throw new Error(`Unable to write campaign audit record: ${error.message}`);
}

export async function updateAdCampaign(id: string, updates: Partial<AdCampaignRecord>, audit?: Omit<AdAuditLog, 'id' | 'timestamp'>) {
  const db = getDbClient();
  const { data: existing, error: getError } = await db.from('ad_campaigns').select('*').eq('id', id).eq('is_deleted', false).maybeSingle();
  if (getError) throw new Error(`Unable to load ad campaign: ${getError.message}`);
  if (!existing) return null;
  const campaign = { ...fromRow(existing), ...updates, updatedAt: new Date().toISOString() };
  const { data, error } = await db.from('ad_campaigns').update({
    status: campaign.status,
    payment_status: campaign.paymentStatus,
    campaign,
    updated_at: campaign.updatedAt,
  }).eq('id', id).select('*').single();
  if (error) throw new Error(`Unable to update ad campaign: ${error.message}`);
  if (audit) {
    const { error: auditError } = await db.from('ad_campaign_audit_logs').insert({
      campaign_id: id,
      admin_id: audit.adminId,
      admin_email: audit.adminEmail,
      action: audit.action,
      previous_status: audit.previousStatus || null,
      new_status: audit.newStatus,
      reason: audit.reason || null,
    });
    if (auditError) throw new Error(`Campaign saved but audit record failed: ${auditError.message}`);
  }
  return fromRow(data);
}

export async function deleteAdCampaign(id: string, admin: { id: string; email: string }) {
  const db = getDbClient();
  const { data: existing, error: getError } = await db.from('ad_campaigns').select('*').eq('id', id).eq('is_deleted', false).maybeSingle();
  if (getError) throw new Error(`Unable to load ad campaign: ${getError.message}`);
  if (!existing) return false;
  const ad = fromRow(existing);
  const { error } = await db.from('ad_campaigns').update({ is_deleted: true, status: 'expired', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(`Unable to remove ad campaign: ${error.message}`);
  const { error: auditError } = await db.from('ad_campaign_audit_logs').insert({ campaign_id: id, admin_id: admin.id, admin_email: admin.email, action: 'deleted', previous_status: ad.status, new_status: 'expired', reason: 'Removed by Godfather administrator.' });
  if (auditError) throw new Error(`Campaign removed but audit record failed: ${auditError.message}`);
  return true;
}

export async function listAdAuditLogs() {
  const db = getDbClient();
  const { data, error } = await db.from('ad_campaign_audit_logs').select('*').order('created_at', { ascending: false }).limit(50);
  if (error) throw new Error(`Unable to load ad audit records: ${error.message}`);
  return (data || []).map((row: any) => ({ id: row.id, campaignId: row.campaign_id, adminId: row.admin_id, adminEmail: row.admin_email, action: row.action, previousStatus: row.previous_status, newStatus: row.new_status, reason: row.reason, timestamp: row.created_at }));
}
