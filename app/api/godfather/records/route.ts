import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

type PolicyMode = 'deletable' | 'archive_only' | 'immutable';

const TABLE_POLICY: Record<string, PolicyMode> = {
  rates: 'deletable',
  jobs: 'deletable',
  auctions: 'deletable',
  posts: 'deletable',
  comments: 'deletable',
  companies: 'deletable',
  support_tickets: 'archive_only',
  transactions: 'archive_only',
  audit_logs: 'immutable',
};

export async function GET(req: NextRequest) {
  const { authenticated, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated) return errorResponse!;

  const { searchParams } = new URL(req.url);
  const table = String(searchParams.get('table') || 'audit_logs').trim();
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 50)));

  if (!TABLE_POLICY[table]) {
    return NextResponse.json({ success: false, error: 'Unsupported table.' }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Supabase admin client unavailable.' }, { status: 503 });
  }

  const { data, error } = await admin
    .from(table)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    table,
    policy: TABLE_POLICY[table],
    records: data || [],
  });
}

export async function PATCH(req: NextRequest) {
  const { authenticated, operator, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated || !operator) return errorResponse!;

  const body = await req.json().catch(() => ({}));
  const table = String(body?.table || '').trim();
  const id = String(body?.id || '').trim();
  const status = String(body?.status || '').trim();
  const reason = String(body?.reason || 'Updated by Godfather Super Admin').trim();

  const policy = TABLE_POLICY[table];
  if (!policy || !id || !status) {
    return NextResponse.json({ success: false, error: 'Valid table, id, and status are required.' }, { status: 400 });
  }

  if (policy === 'immutable') {
    return NextResponse.json(
      { success: false, error: 'Immutable security and audit logs cannot be modified.' },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Supabase admin client unavailable.' }, { status: 503 });
  }

  const { error } = await admin.from(table).update({ status }).eq('id', id);
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  await (admin.from('audit_logs') as any).insert({
    actor_uid: operator.uid,
    action: status === 'archived' ? 'GODFATHER_RECORD_ARCHIVED' : 'GODFATHER_RECORD_UPDATED',
    target_entity: table,
    target_id: id,
    entity: table,
    entity_id: id,
    new_data: { status, reason, updatedBy: operator.email, updatedAt: new Date().toISOString() },
  });

  return NextResponse.json({ success: true, message: `Record ${id} updated to ${status}.` });
}

export async function DELETE(req: NextRequest) {
  const { authenticated, operator, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated || !operator) return errorResponse!;

  const body = await req.json().catch(() => ({}));
  const table = String(body?.table || '').trim();
  const id = String(body?.id || '').trim();
  const reason = String(body?.reason || 'Deleted by Godfather Super Admin').trim();

  const policy = TABLE_POLICY[table];
  if (!policy || !id) {
    return NextResponse.json({ success: false, error: 'Valid table and id are required.' }, { status: 400 });
  }

  if (policy === 'immutable') {
    return NextResponse.json(
      { success: false, error: 'Immutable security and audit logs cannot be erased.' },
      { status: 403 }
    );
  }

  if (policy === 'archive_only') {
    return NextResponse.json(
      {
        success: false,
        error: `${table} records are subject to retention policy and must be archived/closed rather than permanently deleted.`,
      },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Supabase admin client unavailable.' }, { status: 503 });
  }

  const { error } = await admin.from(table).delete().eq('id', id);
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  await (admin.from('audit_logs') as any).insert({
    actor_uid: operator.uid,
    action: 'GODFATHER_RECORD_DELETED',
    target_entity: table,
    target_id: id,
    entity: table,
    entity_id: id,
    new_data: { reason, deletedBy: operator.email, deletedAt: new Date().toISOString() },
  });

  return NextResponse.json({ success: true, message: `Record ${id} permanently deleted from ${table}.` });
}
