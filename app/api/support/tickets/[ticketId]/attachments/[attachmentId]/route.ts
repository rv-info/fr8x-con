import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator, authenticateUserSession } from '@/lib/auth-guard';
import { getDbClient } from '@/lib/supabase/server';
import { isSupportManager, isUuid } from '@/lib/db/support-tickets';

export const dynamic = 'force-dynamic';
type Context = { params: { ticketId: string; attachmentId: string } };

export async function GET(req: NextRequest, { params }: Context) {
  const userAuth = authenticateUserSession(req);
  const operatorAuth = authenticateGodfatherOperator(req);
  const isMember = userAuth.authenticated && userAuth.user;
  const isSupportOperator = operatorAuth.authenticated && operatorAuth.operator && isSupportManager(operatorAuth.operator.role);
  if (!isMember && !isSupportOperator) return (userAuth.errorResponse || operatorAuth.errorResponse)!;
  if (!isUuid(params.ticketId) || !isUuid(params.attachmentId)) return NextResponse.json({ success: false, error: 'Attachment not found.' }, { status: 404 });

  try {
    const db = getDbClient();
    let attachmentQuery = db.from('support_ticket_attachments').select('storage_path,ticket_id').eq('id', params.attachmentId).eq('ticket_id', params.ticketId);
    if (isMember) attachmentQuery = attachmentQuery.eq('uploaded_by', userAuth.user!.uid);
    const { data: attachment, error } = await attachmentQuery.maybeSingle();
    if (error || !attachment) return NextResponse.json({ success: false, error: 'Attachment not found.' }, { status: 404 });
    if (isMember && !isSupportOperator) {
      const { data: ticket } = await db.from('support_tickets').select('id').eq('id', params.ticketId)
        .eq('requester_user_id', userAuth.user!.uid).maybeSingle();
      if (!ticket) return NextResponse.json({ success: false, error: 'Attachment not found.' }, { status: 404 });
    }
    const { data, error: signedError } = await db.storage.from('support-ticket-private').createSignedUrl(attachment.storage_path, 300);
    if (signedError || !data?.signedUrl) return NextResponse.json({ success: false, error: 'Unable to create a secure attachment link.' }, { status: 503 });
    return NextResponse.json({ success: true, url: data.signedUrl, expiresIn: 300 });
  } catch (error) {
    console.error('[support/attachments] signed URL failed', error);
    return NextResponse.json({ success: false, error: 'Unable to open this attachment.' }, { status: 503 });
  }
}
