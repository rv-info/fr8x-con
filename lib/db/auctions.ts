/**
 * lib/db/auctions.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase PostgreSQL Database Module for Reverse Freight Auctions.
 * Handles spot container bidding, reserve limits, countdowns, and bids.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getDbClient } from '@/lib/supabase/server';
import { AuctionRow, AuctionBidRow } from '@/lib/supabase/types';

function resolveValidEndDateTime(a: any, durationMinutes: number): string {
  const raw = a.endDateTime || a.end_date_time;
  if (typeof raw === 'string' && raw.trim() && raw !== 'Auto calculated') {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  const startDate = a.startDate || a.start_date;
  const startTime = a.startTime || a.start_time || '10:00';
  if (typeof startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    const startCandidate = new Date(`${startDate}T${startTime}:00`);
    if (!Number.isNaN(startCandidate.getTime())) {
      return new Date(startCandidate.getTime() + durationMinutes * 60000).toISOString();
    }
  }
  return new Date(Date.now() + durationMinutes * 60000).toISOString();
}

function mapToDbAuction(a: any): any {
  const durationMinutes = Number(a.durationMinutes || a.duration_minutes) || 120;
  return {
    id: a.id || `RA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    title: a.title || 'Draft Reverse Auction',
    rfq_id: a.rfqId || a.rfq_id || null,
    creator_uid: a.creatorUid || a.creator_uid || null,
    creator_name: a.creatorName || a.creator_name || null,
    creator_company: a.creatorCompany || a.creator_company || null,
    auction_type: a.auctionType || a.auction_type || 'Specific bidder',
    start_date: a.startDate || a.start_date || new Date().toISOString().split('T')[0],
    start_time: a.startTime || a.start_time || '10:00',
    duration_minutes: durationMinutes,
    end_date_time: resolveValidEndDateTime(a, durationMinutes),
    timezone: a.timezone || 'Asia/Kolkata',
    status: a.status || 'Draft',
    rank: a.rank || 'Pending',
    time_left: a.timeLeft || a.time_left || '120m',
    is_published: Boolean(a.isPublished ?? a.is_published),
    published_at: a.publishedAt || a.published_at || null,
    competition_ceiling: a.competitionCeiling != null ? Number(a.competitionCeiling) : null,
    bids_submitted_count: Number(a.bidsSubmittedCount || a.bids_submitted_count) || 0,
    payment_status: a.paymentStatus || a.payment_status || 'unpaid',
    posting_fee_inr: a.postingFeeINR != null ? Number(a.postingFeeINR) : 300,
    shipment: a.shipment || {},
    containers: a.containers || [],
    origin_charges: a.originCharges || a.origin_charges || {},
    destination_charges: a.destinationCharges || a.destination_charges || {},
    // Invitations are part of the server-side auction record.  They must not
    // live only in browser state or every authenticated account can bid.
    selected_bidders: Array.isArray(a.selectedBidders ?? a.selected_bidders)
      ? (a.selectedBidders ?? a.selected_bidders)
      : [],
    blocked_bidders: Array.isArray(a.blockedBidders ?? a.blocked_bidders)
      ? (a.blockedBidders ?? a.blocked_bidders)
      : [],
    rules: a.rules && typeof a.rules === 'object' ? a.rules : {},
    updated_at: new Date().toISOString(),
  };
}

export async function getAuctions(options: { offset?: number; limit?: number } = {}): Promise<AuctionRow[]> {
  const offset = Math.max(0, Math.trunc(options.offset || 0));
  const limit = Math.min(Math.max(Math.trunc(options.limit || 50), 1), 100);
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('auctions')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    console.error('[lib/db/auctions] getAuctions error:', error.message);
    throw new Error(`Failed to get auctions: ${error.message}`);
  }
  return data || [];
}

export function mapAuctionRowToItem(row: AuctionRow, status = row.status || 'Draft'): Record<string, unknown> {
  return {
    ...row,
    creatorUid: row.creator_uid || '',
    creatorName: row.creator_name || '',
    creatorCompany: row.creator_company || '',
    auctionType: row.auction_type || 'Specific bidder',
    startDate: row.start_date || '',
    startTime: row.start_time || '00:00',
    durationMinutes: row.duration_minutes || 120,
    endDateTime: row.end_date_time || '',
    timezone: row.timezone || 'UTC',
    status,
    rank: row.rank || 'Pending',
    timeLeft: row.time_left || '',
    isPublished: Boolean(row.is_published),
    publishedAt: row.published_at || undefined,
    competitionCeiling: row.competition_ceiling ?? undefined,
    bidsSubmittedCount: row.bids_submitted_count || 0,
    paymentStatus: row.payment_status || 'unpaid',
    postingFeeINR: row.posting_fee_inr ?? 300,
    shipment: row.shipment || {},
    containers: row.containers || [],
    originCharges: row.origin_charges || {},
    destinationCharges: row.destination_charges || {},
    selectedBidders: row.selected_bidders || [],
    blockedBidders: row.blocked_bidders || [],
    rules: row.rules || {},
    bids: [],
  };
}

export async function updateAuctionLifecycleStatus(
  id: string,
  status: string,
  expectedCurrentStatus?: string
): Promise<boolean> {
  const supabase = getDbClient();
  let query = supabase
    .from('auctions')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id);

  // Optimistic concurrency guard: prevent overwriting terminal or concurrently changed states
  if (expectedCurrentStatus) {
    query = query.eq('status', expectedCurrentStatus);
  }

  const { data, error } = await query.select('id');
  if (error) throw new Error(`Failed to update auction lifecycle: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}

export async function getAuctionById(id: string): Promise<AuctionRow | null> {
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('auctions')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[lib/db/auctions] getAuctionById error:', error.message);
    throw new Error(`Failed to get auction by id: ${error.message}`);
  }
  return data;
}

export async function saveAuction(auction: any): Promise<AuctionRow> {
  const supabase = getDbClient();
  const payload = mapToDbAuction(auction);

  const { data, error } = await supabase
    .from('auctions')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('[lib/db/auctions] saveAuction error:', error.message);
    throw new Error(`Failed to save auction: ${error.message}`);
  }
  return data;
}

export async function cancelAuction(id: string): Promise<boolean> {
  const supabase = getDbClient();
  const { error } = await supabase
    .from('auctions')
    .update({ status: 'Cancelled', updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    console.error('[lib/db/auctions] cancelAuction error:', error.message);
    throw new Error(`Failed to cancel auction: ${error.message}`);
  }
  return true;
}

export async function deleteAuction(id: string): Promise<boolean> {
  const supabase = getDbClient();
  const { error } = await supabase
    .from('auctions')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[lib/db/auctions] deleteAuction error:', error.message);
    throw new Error(`Failed to delete auction: ${error.message}`);
  }
  return true;
}

export async function getAuctionBids(auctionId: string): Promise<AuctionBidRow[]> {
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('auction_bids')
    .select('*')
    .eq('auction_id', auctionId)
    .order('amount', { ascending: true });

  if (error) {
    console.error('[lib/db/auctions] getAuctionBids error:', error.message);
    throw new Error(`Failed to get auction bids: ${error.message}`);
  }
  return data || [];
}

export async function saveBid(bid: any): Promise<AuctionBidRow> {
  const supabase = getDbClient();
  const payload = {
    id: bid.id || `bid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    auction_id: bid.auctionId || bid.auction_id,
    bidder_uid: bid.bidderUid || bid.bidder_uid || bid.bidderId || bid.bidder_id,
    bidder_company: bid.bidderCompany || bid.bidder_company || null,
    amount: Number(bid.amount),
    transit_days: bid.transitDays || bid.transit_days || null,
    free_days: bid.freeDays || bid.free_days || null,
    carrier: bid.carrier || null,
    routing: bid.routing || null,
    remarks: bid.remarks || null,
    status: bid.status || 'active',
    submitted_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('auction_bids')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('[lib/db/auctions] saveBid error:', error.message);
    throw new Error(`Failed to save bid: ${error.message}`);
  }

  // Increment bids_submitted_count
  await supabase.rpc('increment_auction_bids', { a_id: payload.auction_id }).catch(() => {});

  return data;
}
