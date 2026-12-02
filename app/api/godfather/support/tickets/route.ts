import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { isSupportManager, listAdminSupportTickets, getSupportTicketSummary } from '@/lib/db/support-tickets';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated || !auth.operator) return auth.errorResponse!;
  if (!isSupportManager(auth.operator.role)) return NextResponse.json({ success: false, error: 'Support desk permission is required.' }, { status: 403 });

  try {
    const params = new URL(req.url).searchParams;
    const requestedLimit = Number(params.get('limit') || 50);
    const requestedOffset = Number(params.get('offset') || 0);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(Math.trunc(requestedLimit), 1), 100) : 50;
    const offset = Number.isFinite(requestedOffset) ? Math.min(Math.max(Math.trunc(requestedOffset), 0), 100000) : 0;
    const validDate = (value: string | null, endOfDay = false) => {
      if (!value) return undefined;
      const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T${endOfDay ? '23:59:59.999' : '00:00:00'}Z` : value;
      return !Number.isNaN(Date.parse(normalized)) ? new Date(normalized).toISOString() : undefined;
    };
    const [page, summary] = await Promise.all([
      listAdminSupportTickets({
        limit, offset, query: params.get('q') || undefined, status: params.get('status') || undefined,
        requestType: params.get('requestType') || undefined, category: params.get('category') || undefined,
        assignedTo: params.get('assignedTo') || undefined, overdue: params.get('overdue') === 'true',
        unassigned: params.get('unassigned') === 'true',
        from: validDate(params.get('from')), to: validDate(params.get('to'), true),
        dueFrom: validDate(params.get('dueFrom')), dueTo: validDate(params.get('dueTo'), true),
      }),
      getSupportTicketSummary(),
    ]);
    return NextResponse.json({ success: true, ...page, summary, limit, offset,
      operator: { uid: auth.operator.uid, email: auth.operator.email } });
  } catch (error: any) {
    const msg = String(error?.message || '').toLowerCase();
    if (msg.includes('support_tickets') || msg.includes('pgrst205') || msg.includes('42p01') || msg.includes('does not exist')) {
      return NextResponse.json({
        success: true,
        tickets: [],
        total: 0,
        summary: { total: 0, open: 0, overdue: 0, unassigned: 0, resolvedToday: 0 },
        limit: 50,
        offset: 0,
        schemaPending: true,
        operator: { uid: auth.operator.uid, email: auth.operator.email },
      });
    }
    console.error('[godfather/support] list failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load the support queue.' }, { status: 503 });
  }
}
