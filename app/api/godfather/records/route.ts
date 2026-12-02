import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const AUDIT_COLUMNS =
  'id,actor_uid,action,target_entity,target_id,old_data,new_data,metadata,ip_address,created_at';

function safeSearch(value: string): string {
  return value
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}@._ -]/gu, '')
    .trim()
    .slice(0, 80);
}

function boundedInteger(value: string | null, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.trunc(parsed))) : fallback;
}

export async function GET(req: NextRequest) {
  const { authenticated, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated) return errorResponse!;

  const { searchParams } = new URL(req.url);
  if ((searchParams.get('table') || 'audit_logs') !== 'audit_logs') {
    return NextResponse.json(
      { success: false, error: 'This read endpoint is restricted to the immutable audit ledger.' },
      { status: 400 }
    );
  }

  const limit = boundedInteger(searchParams.get('limit'), 50, 1, 100);
  const page = boundedInteger(searchParams.get('page'), 1, 1, 100000);
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const query = safeSearch(searchParams.get('q') || '');
  const moduleFilter = safeSearch(searchParams.get('module') || '');
  const dateFrom = searchParams.get('dateFrom') || '';
  const dateTo = searchParams.get('dateTo') || '';
  const sortOptions = ['created_at', 'action', 'target_entity', 'target_id', 'actor_uid'];
  const requestedSort = searchParams.get('sortBy') || 'created_at';
  const sortBy = sortOptions.includes(requestedSort) ? requestedSort : 'created_at';
  const sortAscending = searchParams.get('sortDir') === 'asc';

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Supabase admin client unavailable.' }, { status: 503 });
  }

  let request = admin
    .from('audit_logs')
    .select(AUDIT_COLUMNS, { count: 'exact' })
    .order(sortBy, { ascending: sortAscending })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (query) {
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(query)) {
      request = request.eq('id', query);
    } else {
      request = request.or(
        `action.ilike.%${query}%,target_entity.ilike.%${query}%,target_id.ilike.%${query}%,new_data->>email.ilike.%${query}%`
      );
    }
  }
  if (moduleFilter) request = request.ilike('target_entity', `%${moduleFilter}%`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) request = request.gte('created_at', `${dateFrom}T00:00:00+05:30`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateTo)) request = request.lte('created_at', `${dateTo}T23:59:59.999+05:30`);

  const { data, error, count } = await request;
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    records: data || [],
    total: count || 0,
    page,
    pageSize: limit,
  });
}

export async function PATCH() {
  return NextResponse.json(
    { success: false, error: 'Security audit records are immutable.' },
    { status: 405, headers: { Allow: 'GET' } }
  );
}

export async function DELETE() {
  return NextResponse.json(
    { success: false, error: 'Security audit records are immutable.' },
    { status: 405, headers: { Allow: 'GET' } }
  );
}
