import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserSession } from '@/lib/auth-guard';
import { getMemberSupportTicket, isUuid } from '@/lib/db/support-tickets';

export const dynamic = 'force-dynamic';
type Context = { params: { ticketId: string } };

export async function GET(req: NextRequest, { params }: Context) {
  const auth = authenticateUserSession(req);
  if (!auth.authenticated || !auth.user) return auth.errorResponse!;
  if (!isUuid(params.ticketId)) return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
  try {
    const result = await getMemberSupportTicket(params.ticketId, auth.user.uid);
    if (!result) return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('[support/tickets] detail failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load this support request.' }, { status: 503 });
  }
}
