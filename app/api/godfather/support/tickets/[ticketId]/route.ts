import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { redis } from '@/lib/redis';
import {
  getAdminSupportTicket, isSupportManager, isUuid, SupportTicketStatus, updateAdminSupportTicket,
} from '@/lib/db/support-tickets';

export const dynamic = 'force-dynamic';

const transitions: Record<SupportTicketStatus, SupportTicketStatus[]> = {
  submitted: ['acknowledged','assigned','under_review','in_progress','awaiting_user','resolved','closed'],
  acknowledged: ['assigned','under_review','in_progress','awaiting_user','resolved','closed'],
  assigned: ['under_review','in_progress','awaiting_user','resolved','closed'],
  under_review: ['assigned','in_progress','awaiting_user','resolved','closed'],
  awaiting_user: ['in_progress','under_review','resolved','closed'],
  in_progress: ['assigned','under_review','awaiting_user','resolved','closed'],
  resolved: ['reopened','closed'],
  closed: ['reopened'],
  reopened: ['assigned','under_review','in_progress','awaiting_user','resolved','closed'],
};

type Context = { params: { ticketId: string } };

export async function GET(req: NextRequest, { params }: Context) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated || !auth.operator) return auth.errorResponse!;
  if (!isSupportManager(auth.operator.role)) return NextResponse.json({ success: false, error: 'Support desk permission is required.' }, { status: 403 });
  if (!isUuid(params.ticketId)) return NextResponse.json({ success: false, error: 'Invalid ticket ID.' }, { status: 400 });
  try {
    const result = await getAdminSupportTicket(params.ticketId);
    if (!result) return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
    return NextResponse.json({ success: true, ...result, operator: { uid: auth.operator.uid, email: auth.operator.email } });
  } catch (error) {
    console.error('[godfather/support] ticket detail failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load ticket details.' }, { status: 503 });
  }
}

export async function PATCH(req: NextRequest, { params }: Context) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated || !auth.operator) return auth.errorResponse!;
  if (!isSupportManager(auth.operator.role)) return NextResponse.json({ success: false, error: 'Support desk permission is required.' }, { status: 403 });
  if (!isUuid(params.ticketId)) return NextResponse.json({ success: false, error: 'Invalid ticket ID.' }, { status: 400 });

  const rate = await redis.checkRateLimit({ action: 'support_ticket_admin_update', identifier: auth.operator.uid, limit: 60, windowSeconds: 60 });
  if (!rate.allowed) return NextResponse.json({ success: false, error: 'Too many support updates. Please wait and try again.' }, { status: 429 });

  try {
    const body = await req.json();
    const current = await getAdminSupportTicket(params.ticketId);
    if (!current) return NextResponse.json({ success: false, error: 'Ticket not found.' }, { status: 404 });
    const newStatus = body.status == null ? null : String(body.status) as SupportTicketStatus;
    if (newStatus && (!(newStatus in transitions) || (newStatus !== current.ticket.status && !transitions[current.ticket.status].includes(newStatus)))) {
      return NextResponse.json({ success: false, error: `Status cannot move from ${current.ticket.status} to ${newStatus}.` }, { status: 409 });
    }
    const idempotencyKey = String(body.idempotencyKey || req.headers.get('x-idempotency-key') || '');
    if (!isUuid(idempotencyKey)) return NextResponse.json({ success: false, error: 'A valid idempotency key is required.' }, { status: 400 });
    const assignedTo = Object.prototype.hasOwnProperty.call(body, 'assignedTo')
      ? (body.assignedTo == null || !String(body.assignedTo).trim() ? '' : String(body.assignedTo).trim().slice(0, 160))
      : undefined;
    if (assignedTo && assignedTo !== auth.operator.uid) {
      return NextResponse.json({ success: false, error: 'You can assign tickets to yourself or leave them unassigned. An authorized operator directory is not configured.' }, { status: 403 });
    }
    const publicMessage = body.publicMessage == null ? null : String(body.publicMessage).trim().slice(0, 10000);
    const internalNote = body.internalNote == null ? null : String(body.internalNote).trim().slice(0, 10000);
    const changeReason = body.changeReason == null ? null : String(body.changeReason).trim().slice(0, 1000);
    const resolutionSummary = body.resolutionSummary == null ? null : String(body.resolutionSummary).trim().slice(0, 5000);
    const delayReason = body.delayReason == null ? null : String(body.delayReason).trim().slice(0, 1000);
    if (publicMessage && internalNote) return NextResponse.json({ success: false, error: 'Send a public response and an internal note separately.' }, { status: 400 });
    if (!newStatus && assignedTo === undefined && !publicMessage && !internalNote && !resolutionSummary) {
      return NextResponse.json({ success: false, error: 'Choose an update to save.' }, { status: 400 });
    }
    const ticket = await updateAdminSupportTicket({
      ticketId: params.ticketId, actorUserId: auth.operator.uid, newStatus,
      assignedTo, changeReason, publicMessage, internalNote, resolutionSummary, delayReason, idempotencyKey,
    });
    let emailWarning: string | undefined;
    if (publicMessage?.trim()) {
      try { await import('@/lib/db/support-tickets').then(({ dispatchSupportEmailBatch }) => dispatchSupportEmailBatch(10)); }
      catch { emailWarning = 'The reply was saved; its email notification is queued for retry.'; }
    }
    return NextResponse.json({ success: true, ticket, warnings: emailWarning ? [emailWarning] : [] });
  } catch (error) {
    console.error('[godfather/support] ticket update failed', error);
    return NextResponse.json({ success: false, error: 'The support update was not saved.' }, { status: 503 });
  }
}
