import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserSession } from '@/lib/auth-guard';
import { redis } from '@/lib/redis';
import { getDbClient } from '@/lib/supabase/server';
import {
  createSupportTicket, getRequesterProfile, isUuid, listMemberSupportTickets,
  getSupportAcknowledgementStatus,
  SupportRequestType,
} from '@/lib/db/support-tickets';
import { dispatchSupportEmailBatch } from '@/lib/db/support-tickets';

export const dynamic = 'force-dynamic';

const MAX_PAGE_SIZE = 50;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const FILE_TYPES: Record<string, { mime: string; extension: string }> = {
  'application/pdf': { mime: 'application/pdf', extension: 'pdf' },
  'image/jpeg': { mime: 'image/jpeg', extension: 'jpg' },
  'image/png': { mime: 'image/png', extension: 'png' },
};

function cleanText(value: FormDataEntryValue | null, max: number): string {
  return typeof value === 'string' ? value.replace(/\u0000/g, '').trim().slice(0, max) : '';
}

function isAllowedFileSignature(type: string, bytes: Uint8Array): boolean {
  if (type === 'application/pdf') return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
  if (type === 'image/png') return bytes.length >= 8 && bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10';
  if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return false;
}

async function saveAttachment(ticketId: string, ownerUid: string, idempotencyKey: string, file: File) {
  if (!file.size || file.size > MAX_ATTACHMENT_BYTES) throw new Error('Attachment must be 10 MB or smaller.');
  const type = FILE_TYPES[file.type];
  if (!type) throw new Error('Allowed attachments: PDF, JPG, JPEG, and PNG.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isAllowedFileSignature(type.mime, bytes)) throw new Error('File contents do not match the selected file type.');

  const db = getDbClient();
  const { data: ticket, error: ticketError } = await db.from('support_tickets').select('id')
    .eq('id', ticketId).eq('requester_user_id', ownerUid).maybeSingle();
  if (ticketError || !ticket) throw new Error('Ticket not found for this account.');

  const attachmentId = randomUUID();
  const path = `${ownerUid}/${ticketId}/${idempotencyKey}.${type.extension}`;
  const { error: uploadError } = await db.storage.from('support-ticket-private').upload(path, bytes, {
    contentType: type.mime, upsert: false, cacheControl: '0',
  });
  if (uploadError) {
    const { data: existing } = await db.from('support_ticket_attachments').select('id,original_file_name')
      .eq('storage_path', path).maybeSingle();
    if (existing) return { id: existing.id, fileName: existing.original_file_name };
    throw new Error(`The ticket was saved, but the attachment could not be uploaded: ${uploadError.message}`);
  }

  const originalName = file.name.replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 180) || `attachment.${type.extension}`;
  const { error: metadataError } = await db.from('support_ticket_attachments').insert({
    id: attachmentId, ticket_id: ticketId, uploaded_by: ownerUid, original_file_name: originalName,
    storage_path: path, file_type: type.mime, file_size: file.size,
  });
  if (metadataError) {
    await db.storage.from('support-ticket-private').remove([path]);
    throw new Error(`The ticket was saved, but attachment metadata could not be stored: ${metadataError.message}`);
  }
  return { id: attachmentId, fileName: originalName };
}

export async function GET(req: NextRequest) {
  const auth = authenticateUserSession(req);
  if (!auth.authenticated || !auth.user) return auth.errorResponse!;

  try {
    const params = new URL(req.url).searchParams;
    const parsedLimit = Number(params.get('limit') || MAX_PAGE_SIZE);
    const parsedOffset = Number(params.get('offset') || 0);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(Math.trunc(parsedLimit), 1), MAX_PAGE_SIZE) : MAX_PAGE_SIZE;
    const offset = Number.isFinite(parsedOffset) ? Math.min(Math.max(Math.trunc(parsedOffset), 0), 100000) : 0;
    const result = await listMemberSupportTickets(auth.user.uid, limit, offset);
    return NextResponse.json({ success: true, ...result, limit, offset });
  } catch (error) {
    console.error('[support/tickets] list failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load your support requests.' }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const auth = authenticateUserSession(req);
  if (!auth.authenticated || !auth.user) return auth.errorResponse!;
  const rate = await redis.checkRateLimit({ action: 'support_ticket_create', identifier: auth.user.uid, limit: 5, windowSeconds: 3600 });
  if (!rate.allowed) return NextResponse.json({ success: false, error: 'You have submitted several support requests recently. Please try again later.' }, { status: 429 });

  let requestTypeValue = '';
  let category = '';
  let subject = '';
  let description = '';
  let relatedModule = '';
  let idempotencyKey = '';
  let file: File | null = null;
  try {
    if (req.headers.get('content-type')?.includes('multipart/form-data')) {
      const form = await req.formData();
      requestTypeValue = cleanText(form.get('requestType'), 20);
      category = cleanText(form.get('category'), 100);
      subject = cleanText(form.get('subject'), 200);
      description = cleanText(form.get('description'), 10000);
      relatedModule = cleanText(form.get('relatedModule'), 100);
      idempotencyKey = cleanText(form.get('idempotencyKey'), 36);
      const candidate = form.get('attachment');
      if (candidate instanceof File && candidate.size) file = candidate;
    } else {
      const body = await req.json();
      requestTypeValue = String(body.requestType || '').trim();
      category = String(body.category || '').trim().slice(0, 100);
      subject = String(body.subject || '').trim().slice(0, 200);
      description = String(body.description || '').replace(/\u0000/g, '').trim().slice(0, 10000);
      relatedModule = String(body.relatedModule || '').trim().slice(0, 100);
      idempotencyKey = String(body.idempotencyKey || '').trim();
    }
  } catch {
    return NextResponse.json({ success: false, error: 'The support request could not be read.' }, { status: 400 });
  }

  if (!['complaint', 'suggestion'].includes(requestTypeValue)) {
    return NextResponse.json({ success: false, error: 'Choose Complaint or Suggestion.' }, { status: 400 });
  }
  if (description.length < 5) return NextResponse.json({ success: false, error: 'Please describe the issue or suggestion.' }, { status: 400 });
  if (!isUuid(idempotencyKey)) return NextResponse.json({ success: false, error: 'Refresh the form and submit again.' }, { status: 400 });
  if (!auth.user.email || !auth.user.email.includes('@')) return NextResponse.json({ success: false, error: 'Your account needs a registered contact email to submit a support request.' }, { status: 400 });

  try {
    const profile = await getRequesterProfile(auth.user.uid).catch(() => null);
    const requesterName = profile?.display_name?.trim() || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() || auth.user.email.split('@')[0];
    const ticket = await createSupportTicket({
      requesterUserId: auth.user.uid,
      requesterAuthUserId: isUuid(profile?.id) ? profile!.id! : isUuid(auth.user.uid) ? auth.user.uid : null,
      requesterName,
      requesterEmail: auth.user.email,
      companyName: profile?.company_name || null,
      requestType: requestTypeValue as SupportRequestType,
      category: category || null,
      subject: subject || null,
      description,
      relatedModule: relatedModule || null,
      idempotencyKey,
    });

    let attachment: { id: string; fileName: string } | null = null;
    let attachmentWarning: string | undefined;
    if (file) {
      try {
        attachment = await saveAttachment(ticket.id, auth.user.uid, idempotencyKey, file);
      } catch (error) {
        attachmentWarning = error instanceof Error ? error.message : 'The ticket was saved, but its attachment failed.';
      }
    }

    let emailAccepted = false;
    let emailWarning: string | undefined;
    try {
      const delivery = await dispatchSupportEmailBatch(10);
      if (!delivery.processed) emailWarning = 'Your ticket is saved. Email confirmation is queued for retry.';
    } catch (error) {
      console.error('[support/tickets] email dispatch deferred', error);
      emailWarning = 'Your ticket is saved. Email confirmation is queued for retry.';
    }
    try {
      emailAccepted = (await getSupportAcknowledgementStatus(ticket.id)) === 'accepted';
    } catch {
      emailWarning = 'Your ticket is saved. Email confirmation is queued for retry.';
    }
    if (!emailAccepted) emailWarning = 'Your ticket is saved. Email confirmation is queued for retry.';

    return NextResponse.json({
      success: true,
      ticket: { id: ticket.id, ticketNumber: ticket.ticket_number, status: ticket.status, resolutionDueAt: ticket.resolution_due_at,
        emailAccepted, attachment },
      warnings: [attachmentWarning, emailWarning].filter(Boolean),
    }, { status: 201 });
  } catch (error) {
    console.error('[support/tickets] create failed', error);
    const databaseCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const message = error instanceof Error ? error.message : '';
    const schemaUnavailable = ['PGRST202', 'PGRST205', '42P01', '42883'].includes(databaseCode)
      || /could not find (?:the )?(?:function|table)|schema cache.*(?:create_support_ticket|support_tickets)/i.test(message);
    const storageUnavailable = /Shared database access is unavailable|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY/i.test(message);
    const responseError = schemaUnavailable
      ? 'Support ticket storage is not installed in the database yet. Please contact your FR8X administrator to apply the support ticket migration.'
      : storageUnavailable
        ? 'Support ticket storage is not configured for this server. Please contact the FR8X administrator.'
        : 'Your support request could not be saved. Please try again, or contact support if this keeps happening.';
    const code = schemaUnavailable ? 'SUPPORT_SCHEMA_UNAVAILABLE' : storageUnavailable ? 'SUPPORT_STORAGE_UNAVAILABLE' : 'SUPPORT_SAVE_FAILED';
    return NextResponse.json({ success: false, code, error: responseError }, { status: 503 });
  }
}
