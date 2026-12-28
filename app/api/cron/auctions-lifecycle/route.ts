/**
 * POST /api/cron/auctions-lifecycle
 * ─────────────────────────────────────────────────────────────────────────────
 * Idempotent, concurrency-safe auction lifecycle sweep.
 * Invoked by the dedicated Cloudflare Cron Trigger Worker
 * (`workers/auctions-lifecycle-cron`) — never by GET /api/auctions.
 *
 * Security & Concurrency Guarantees:
 * - Requires `Authorization: Bearer <CRON_SECRET>` (constant-time compare)
 *   or a verified Godfather operator session.
 * - Uses an atomic token-owned distributed lock (`acquireOwnedLock`) with
 *   Lua compare-and-delete release (`releaseOwnedLock`) so an expired run
 *   can never delete another worker's active lock.
 * - Fails safely (`503`) in production if distributed locking is unavailable.
 * - Enforces a wall-clock safety budget (40s < 55s lock TTL) so processing
 *   cannot silently overrun the lock expiry.
 * - Uses deterministic cursor ordering (`updated_at`, `id`) to avoid starvation.
 * - Updates every row atomically with `expectedCurrentStatus` guard.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDbClient } from '@/lib/supabase/server';
import { updateAuctionLifecycleStatus } from '@/lib/db/auctions';
import { resolveAuctionLifecycleStatus } from '@/lib/auctions/lifecycle';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { redis } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const MAX_BATCH_SIZE = 100;
const LOCK_TTL_SECONDS = 55;
const EXECUTION_BUDGET_MS = 40_000;

function timingSafeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAuthorizedCron(req: NextRequest): boolean {
  const configured = (process.env.CRON_SECRET || '').trim();
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
  if (configured && bearer && timingSafeEquals(bearer, configured)) {
    return true;
  }
  return authenticateGodfatherOperator(req).authenticated;
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const requireDistributed = process.env.NODE_ENV === 'production';
  if (requireDistributed && !redis.isDistributedConfigured()) {
    return NextResponse.json(
      { success: false, error: 'Distributed lock unavailable: Upstash Redis not configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const lockToken = await redis.acquireOwnedLock('cron', 'auctions-lifecycle', LOCK_TTL_SECONDS, {
    requireDistributed,
  });
  if (!lockToken) {
    return NextResponse.json(
      { success: true, skipped: true, reason: 'lock_held_or_unavailable' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const startedAt = Date.now();
  const url = new URL(req.url);
  const afterUpdatedAt = url.searchParams.get('afterUpdatedAt')?.trim() || '';
  let scanned = 0;
  let transitioned = 0;
  let conflicts = 0;
  let failed = 0;
  let stoppedEarly = false;
  let nextCursor: string | null = null;

  try {
    const supabase = getDbClient();
    let query = supabase
      .from('auctions')
      .select(
        'id, status, updated_at, start_date, start_time, timezone, duration_minutes, end_date_time, is_published, payment_status'
      )
      .in('status', ['Draft', 'Live'])
      .eq('is_published', true)
      .in('payment_status', ['paid', 'waived_promotional'])
      .order('updated_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(MAX_BATCH_SIZE);

    if (afterUpdatedAt) {
      query = query.gt('updated_at', afterUpdatedAt);
    }

    const { data: rows, error } = await query;
    if (error) {
      throw new Error(`Failed to load eligible auctions: ${error.message}`);
    }

    const candidates = Array.isArray(rows) ? rows : [];
    scanned = candidates.length;
    const now = new Date();

    for (let i = 0; i < candidates.length; i++) {
      if (Date.now() - startedAt >= EXECUTION_BUDGET_MS) {
        stoppedEarly = true;
        nextCursor = candidates[i - 1]?.updated_at || afterUpdatedAt || null;
        break;
      }

      const row = candidates[i];
      const nextStatus = resolveAuctionLifecycleStatus(row, now);
      if (nextStatus === row.status) continue;

      try {
        const updated = await updateAuctionLifecycleStatus(row.id, nextStatus, row.status);
        if (updated) transitioned++;
        else conflicts++;
      } catch (err) {
        failed++;
        console.error('[CRON/auctions-lifecycle] transition failed', {
          auctionId: row.id,
          fromStatus: row.status,
          toStatus: nextStatus,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    if (!stoppedEarly && candidates.length === MAX_BATCH_SIZE) {
      nextCursor = candidates[candidates.length - 1]?.updated_at || null;
    }

    return NextResponse.json(
      {
        success: failed === 0,
        scanned,
        transitioned,
        conflicts,
        failed,
        stoppedEarly,
        nextCursor,
        durationMs: Date.now() - startedAt,
      },
      {
        status: failed === 0 ? 200 : 207,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  } catch (err) {
    console.error('[CRON/auctions-lifecycle] sweep error:', err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        success: false,
        error: 'Auction lifecycle sweep failed',
        scanned,
        transitioned,
        conflicts,
        failed,
        stoppedEarly,
        nextCursor,
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  } finally {
    await redis.releaseOwnedLock('cron', 'auctions-lifecycle', lockToken);
  }
}
