import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator, authenticateUserSession } from '@/lib/auth-guard';
import { isSupportManager } from '@/lib/db/support-tickets';
import { getDbClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = authenticateUserSession(req);
  const operator = authenticateGodfatherOperator(req);
  if (!auth.authenticated && (!operator.authenticated || !operator.operator || !isSupportManager(operator.operator.role))) {
    return auth.errorResponse || operator.errorResponse!;
  }
  try {
    const { data, error } = await getDbClient().from('support_categories').select('id,request_type,label,sort_order')
      .eq('is_active', true).order('sort_order').order('label').limit(100);
    if (error) throw error;
    return NextResponse.json({ success: true, categories: data || [] });
  } catch (error) {
    console.error('[support/categories] list failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load support categories.' }, { status: 503 });
  }
}
