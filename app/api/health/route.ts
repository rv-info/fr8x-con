/**
 * app/api/health/route.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Public liveness check + protected readiness diagnostics.
 *
 * - Unauthenticated GET returns ONLY minimal liveness status (`status`, `service`, `timestamp`).
 * - Detailed checks (`database`, `outboxQueue`, `cache`, `redis`) require either
 *   `Authorization: Bearer <HEALTH_READINESS_SECRET>` or a verified Godfather session.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { outboxService } from '@/lib/outbox/service';
import { safeCache } from '@/lib/cache/safe-cache';
import { redis } from '@/lib/redis';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';

export const dynamic = 'force-dynamic';

function timingSafeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAuthorizedDiagnostics(req: NextRequest): boolean {
  const secret = (process.env.HEALTH_READINESS_SECRET || '').trim();
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() || '';
  if (secret && bearer && timingSafeEquals(bearer, secret)) {
    return true;
  }
  return authenticateGodfatherOperator(req).authenticated;
}

export async function GET(req: NextRequest) {
  const wantsDiagnostics = isAuthorizedDiagnostics(req);

  if (!wantsDiagnostics) {
    return NextResponse.json(
      {
        status: 'ok',
        service: 'fr8x-platform',
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  }

  const start = Date.now();
  let dbStatus = 'disconnected';
  let dbLatencyMs = -1;

  const admin = createAdminClient();
  if (admin) {
    try {
      const dbStart = Date.now();
      const { error } = await admin.from('profiles').select('id', { count: 'exact', head: true }).limit(1);
      dbLatencyMs = Date.now() - dbStart;
      dbStatus = error ? 'error' : 'connected';
    } catch {
      dbStatus = 'unreachable';
    }
  } else {
    dbStatus = 'unconfigured';
  }

  const outboxMetrics = await outboxService.getQueueMetrics();
  const cacheStats = safeCache.getStats();
  const redisStats = redis.getCacheStats();
  const isHealthy = dbStatus === 'connected';

  return NextResponse.json(
    {
      status: isHealthy ? 'healthy' : 'degraded',
      service: 'fr8x-platform',
      timestamp: new Date().toISOString(),
      latencyMs: Date.now() - start,
      checks: {
        database: { status: dbStatus, latencyMs: dbLatencyMs },
        outboxQueue: outboxMetrics,
        cache: cacheStats,
        redis: redisStats,
      },
    },
    {
      status: isHealthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
}
