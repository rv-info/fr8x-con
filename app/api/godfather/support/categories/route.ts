import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { isSupportManager } from '@/lib/db/support-tickets';
import { getDbClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated || !auth.operator) return auth.errorResponse!;
  if (!isSupportManager(auth.operator.role)) return NextResponse.json({ success: false, error: 'Support desk permission is required.' }, { status: 403 });
  try {
    const body = await req.json();
    const requestType = String(body.requestType || '');
    const label = String(body.label || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 100);
    if (!['complaint','suggestion'].includes(requestType) || label.length < 2) {
      return NextResponse.json({ success: false, error: 'Choose a request type and enter a category name.' }, { status: 400 });
    }
    const db = getDbClient();
    if (body.action === 'archive') {
      const { error } = await db.from('support_categories').update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('request_type', requestType).eq('label', label);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }
    const order = Number(body.sortOrder);
    const { data, error } = await db.from('support_categories').upsert({
      request_type: requestType, label, sort_order: Number.isFinite(order) ? Math.min(Math.max(Math.trunc(order), 0), 10000) : 100,
      is_active: true, updated_at: new Date().toISOString(),
    }, { onConflict: 'request_type,label' }).select('id,request_type,label,sort_order,is_active').single();
    if (error) throw error;
    return NextResponse.json({ success: true, category: data });
  } catch (error) {
    console.error('[godfather/support/categories] save failed', error);
    return NextResponse.json({ success: false, error: 'The category was not saved.' }, { status: 503 });
  }
}

export async function GET(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated || !auth.operator) return auth.errorResponse!;
  if (!isSupportManager(auth.operator.role)) return NextResponse.json({ success: false, error: 'Support desk permission is required.' }, { status: 403 });
  try {
    const { data, error } = await getDbClient().from('support_categories').select('id,request_type,label,sort_order,is_active')
      .order('request_type').order('sort_order').order('label').limit(200);
    if (error) throw error;
    return NextResponse.json({ success: true, categories: data || [] });
  } catch (error) {
    console.error('[godfather/support/categories] list failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load support categories.' }, { status: 503 });
  }
}
