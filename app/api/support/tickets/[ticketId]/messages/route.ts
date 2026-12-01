import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserSession } from '@/lib/auth-guard';
import { redis } from '@/lib/redis';
import { getRequesterProfile } from '@/lib/db/support-tickets';
import { isUuid, replyToMemberSupportTicket } from '@/lib/db/support-tickets';
import { dispatchSupportEmailBatch } from '@/lib/db/support-tickets';

export const dynamic = 'force-dynamic';
type Context = { params: { ticketId: string } };

export async function POST(req: NextRequest, { params }: Context) {
  const auth = authenticateUserSession(req);
  if (!auth.authenticated || !auth.user) return auth.errorResponse!;
  if (!isUuid(params.ticketId)) return NextResponse.json({ success: false, error: 'Invalid ticket ID.' }, { status: 400 });
  const rate = await redis.checkRateLimit({ action: 'support_ticket_reply', identifier: auth.user.uid, limit: 30, windowSeconds: 3600 });
  if (!rate.allowed) return NextResponse.json({ success: false, error: 'Too many replies. Please try again later.' }, { status: 429 });

  try {
    const body = await req.json();
    const message = String(body.message || '').replace(/\u0000/g, '').trim().slice(0, 10000);
    const idempotencyKey = String(body.idempotencyKey || req.headers.get('x-idempotency-key') || '');
    if (message.length < 2) return NextResponse.json({ success: false, error: 'Write a message before sending.' }, { status: 400 });
    if (!isUuid(idempotencyKey)) return NextResponse.json({ success: false, error: 'Refresh the form and try again.' }, { status: 400 });
    const profile = await getRequesterProfile(auth.user.uid).catch(() => null);
    const ticket = await replyToMemberSupportTicket({
      ticketId: params.ticketId,
      requesterUserId: auth.user.uid,
      requesterAuthUserId: isUuid(profile?.id) ? profile!.id! : isUuid(auth.user.uid) ? auth.user.uid : null,
      message,
      idempotencyKey,
    });
    let emailQueued = true;
    try { await dispatchSupportEmailBatch(10); } catch { emailQueued = false; }
    return NextResponse.json({ success: true, ticket: { id: ticket.id, ticketNumber: ticket.ticket_number }, emailQueued }, { status: 201 });
  } catch (error) {
    console.error('[support/tickets/messages] reply failed', error);
    return NextResponse.json({ success: false, error: 'Your reply was not saved.' }, { status: 503 });
  }
}
