import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const gfAuth = authenticateGodfatherOperator(req);
  if (!gfAuth.authenticated) {
    return gfAuth.errorResponse!;
  }

  let dbStatus = 'disconnected';
  let dbLatencyMs = -1;
  const admin = createAdminClient();
  if (admin) {
    try {
      const start = Date.now();
      const { error } = await admin.from('profiles').select('id', { count: 'exact', head: true }).limit(1);
      dbLatencyMs = Date.now() - start;
      dbStatus = error ? 'error' : 'connected';
    } catch {
      dbStatus = 'unreachable';
    }
  }

  const isHealthy = dbStatus === 'connected';
  return NextResponse.json(
    {
      status: isHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      checks: {
        database: {
          status: dbStatus,
          latencyMs: dbLatencyMs,
        },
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
