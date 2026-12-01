import { getDbClient } from '@/lib/supabase/server';
import { EmailService } from '@/lib/email-service';
import { ROLE_PERMISSIONS } from '@/lib/godfather/utils/audit';

export type SupportRequestType = 'complaint' | 'suggestion';
export type SupportTicketStatus =
  | 'submitted' | 'acknowledged' | 'assigned' | 'under_review' | 'awaiting_user'
  | 'in_progress' | 'resolved' | 'closed' | 'reopened';

export interface SupportTicketRow {
  id: string;
  ticket_number: string;
  requester_user_id: string;
  requester_auth_user_id: string | null;
  requester_name: string;
  requester_email: string;
  company_name: string | null;
  request_type: SupportRequestType;
  category: string | null;
  subject: string | null;
  description: string;
  related_module: string | null;
  status: SupportTicketStatus;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  first_response_at: string | null;
  resolution_due_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  resolution_summary: string | null;
  email_acknowledgement_status: 'queued' | 'accepted' | 'failed';
  email_delivery_status: 'pending' | 'processing' | 'accepted' | 'failed';
}

export interface SupportMessageRow {
  id: string;
  ticket_id: string;
  sender_user_id: string;
  sender_role: 'requester' | 'support';
  message_content: string;
  message_visibility: 'public' | 'internal';
  created_at: string;
  read_at: string | null;
}

export interface SupportOutboxRow {
  id: string;
  ticket_id: string;
  recipient_email: string;
  email_type: 'acknowledgement' | 'public_reply' | 'resolution' | 'status_update' | 'requester_reply';
  email_subject: string;
  email_body: string;
  retry_count: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isSupportManager(role: string | undefined): boolean {
  if (!role) return false;
  return Boolean((ROLE_PERMISSIONS as Record<string, { canManageSupport?: boolean }>)[role]?.canManageSupport);
}

export function isUuid(value: string | undefined): value is string {
  return Boolean(value && UUID_RE.test(value));
}

export async function getRequesterProfile(uid: string) {
  const db = getDbClient();
  let query = db.from('profiles').select('id, uid, email, display_name, first_name, last_name, company_name');
  query = isUuid(uid) ? query.eq('id', uid) : query.eq('uid', uid);
  const { data } = await query.maybeSingle();
  return data as {
    id?: string; uid?: string; email?: string; display_name?: string | null;
    first_name?: string | null; last_name?: string | null; company_name?: string | null;
  } | null;
}

export async function createSupportTicket(input: {
  requesterUserId: string;
  requesterAuthUserId: string | null;
  requesterName: string;
  requesterEmail: string;
  companyName: string | null;
  requestType: SupportRequestType;
  category: string | null;
  subject: string | null;
  description: string;
  relatedModule: string | null;
  idempotencyKey: string;
}): Promise<SupportTicketRow> {
  const db = getDbClient();
  const { data, error } = await db.rpc('create_support_ticket', {
    p_requester_user_id: input.requesterUserId,
    p_requester_auth_user_id: input.requesterAuthUserId,
    p_requester_name: input.requesterName,
    p_requester_email: input.requesterEmail,
    p_company_name: input.companyName,
    p_request_type: input.requestType,
    p_category: input.category,
    p_subject: input.subject,
    p_description: input.description,
    p_related_module: input.relatedModule,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error || !data) throw new Error(error?.message || 'The support ticket was not persisted.');
  return data as SupportTicketRow;
}

export async function listMemberSupportTickets(uid: string, limit = 50, offset = 0) {
  const db = getDbClient();
  const { data, error } = await db.from('support_tickets').select('*')
    .eq('requester_user_id', uid).order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(offset, offset + limit);
  if (error) throw new Error(error.message);
  const rows = (data || []) as SupportTicketRow[];
  const tickets = rows.slice(0, limit);
  let unreadReplies = 0;
  if (tickets.length) {
    const { count, error: unreadError } = await db.from('support_ticket_messages').select('id', { count: 'exact', head: true })
      .in('ticket_id', tickets.map((ticket) => ticket.id)).eq('sender_role', 'support').eq('message_visibility', 'public').is('read_at', null);
    if (unreadError) throw new Error(unreadError.message);
    unreadReplies = count || 0;
  }
  return { tickets, unreadReplies, hasMore: rows.length > limit, nextOffset: offset + Math.min(rows.length, limit) };
}

export async function getMemberSupportTicket(ticketId: string, uid: string) {
  const db = getDbClient();
  const { data: ticket, error } = await db.from('support_tickets').select('*').eq('id', ticketId)
    .eq('requester_user_id', uid).maybeSingle();
  if (error) throw new Error(error.message);
  if (!ticket) return null;
  const { error: readError } = await db.from('support_ticket_messages').update({ read_at: new Date().toISOString() })
    .eq('ticket_id', ticketId).eq('sender_role', 'support').eq('message_visibility', 'public').is('read_at', null);
  if (readError) throw new Error(readError.message);
  const [messages, attachments, history] = await Promise.all([
    db.from('support_ticket_messages').select('id,ticket_id,sender_user_id,sender_role,message_content,message_visibility,created_at,read_at')
      .eq('ticket_id', ticketId).eq('message_visibility', 'public').order('created_at').limit(100),
    db.from('support_ticket_attachments').select('id,ticket_id,original_file_name,file_type,file_size,created_at')
      .eq('ticket_id', ticketId).order('created_at').limit(20),
    db.from('support_ticket_status_history').select('id,ticket_id,previous_status,new_status,changed_by,change_reason,changed_at')
      .eq('ticket_id', ticketId).order('changed_at').limit(100),
  ]);
  const failed = [messages, attachments, history].find((result) => result.error);
  if (failed?.error) throw new Error(failed.error.message);
  return { ticket: ticket as SupportTicketRow, messages: messages.data || [], attachments: attachments.data || [], history: history.data || [] };
}

export async function listAdminSupportTickets(options: {
  limit: number; offset: number; query?: string; status?: string; requestType?: string;
  category?: string; assignedTo?: string; unassigned?: boolean; overdue?: boolean; from?: string; to?: string; dueFrom?: string; dueTo?: string;
}) {
  const db = getDbClient();
  let query = db.from('support_tickets').select('*').order('created_at', { ascending: false }).order('id', { ascending: false });
  const search = (options.query || '').trim().replace(/[^\p{L}\p{N}@._ -]/gu, '').slice(0, 80);
  if (search) {
    const pattern = `%${search}%`;
    query = query.or(`ticket_number.ilike.${pattern},requester_name.ilike.${pattern},requester_email.ilike.${pattern},company_name.ilike.${pattern},subject.ilike.${pattern}`);
  }
  if (options.status) query = query.eq('status', options.status);
  if (options.requestType) query = query.eq('request_type', options.requestType);
  if (options.category) query = query.eq('category', options.category);
  if (options.assignedTo) query = query.eq('assigned_to', options.assignedTo);
  if (options.unassigned) query = query.is('assigned_to', null).not('status', 'in', '(resolved,closed)');
  if (options.overdue) query = query.lt('resolution_due_at', new Date().toISOString()).not('status', 'in', '(resolved,closed)');
  if (options.from) query = query.gte('created_at', options.from);
  if (options.to) query = query.lte('created_at', options.to);
  if (options.dueFrom) query = query.gte('resolution_due_at', options.dueFrom);
  if (options.dueTo) query = query.lte('resolution_due_at', options.dueTo);
  const { data, error } = await query.range(options.offset, options.offset + options.limit);
  if (error) throw new Error(error.message);
  const rows = (data || []) as SupportTicketRow[];
  return { tickets: rows.slice(0, options.limit), hasMore: rows.length > options.limit, nextOffset: options.offset + Math.min(rows.length, options.limit) };
}

export async function getAdminSupportTicket(ticketId: string) {
  const db = getDbClient();
  const { data: ticket, error } = await db.from('support_tickets').select('*').eq('id', ticketId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!ticket) return null;
  const [messages, attachments, history, emails] = await Promise.all([
    db.from('support_ticket_messages').select('*').eq('ticket_id', ticketId).order('created_at').limit(200),
    db.from('support_ticket_attachments').select('*').eq('ticket_id', ticketId).order('created_at').limit(50),
    db.from('support_ticket_status_history').select('*').eq('ticket_id', ticketId).order('changed_at').limit(200),
    db.from('support_email_outbox').select('id,email_type,recipient_email,delivery_status,retry_count,last_error,created_at,sent_at')
      .eq('ticket_id', ticketId).order('created_at').limit(100),
  ]);
  const failed = [messages, attachments, history, emails].find((result) => result.error);
  if (failed?.error) throw new Error(failed.error.message);
  return { ticket: ticket as SupportTicketRow, messages: messages.data || [], attachments: attachments.data || [], history: history.data || [], emails: emails.data || [] };
}

export async function updateAdminSupportTicket(input: {
  ticketId: string; actorUserId: string; newStatus?: SupportTicketStatus | null;
  assignedTo?: string | null; changeReason?: string | null; publicMessage?: string | null;
  internalNote?: string | null; resolutionSummary?: string | null; delayReason?: string | null; idempotencyKey: string;
}) {
  if (input.publicMessage?.trim() && input.internalNote?.trim()) throw new Error('Send a public reply or an internal note in separate actions.');
  const db = getDbClient();
  const { data, error } = await db.rpc('record_support_ticket_update', {
    p_ticket_id: input.ticketId,
    p_actor_user_id: input.actorUserId,
    p_new_status: input.newStatus || null,
    p_assigned_to: input.assignedTo === undefined ? null : input.assignedTo,
    p_change_reason: input.changeReason || null,
    p_public_message: input.publicMessage || null,
    p_internal_note: input.internalNote || null,
    p_resolution_summary: input.resolutionSummary || null,
    p_delay_reason: input.delayReason || null,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error || !data) throw new Error(error?.message || 'Ticket update was not saved.');
  return data as SupportTicketRow;
}

export async function replyToMemberSupportTicket(input: {
  ticketId: string; requesterUserId: string; requesterAuthUserId: string | null; message: string; idempotencyKey: string;
}) {
  const db = getDbClient();
  const { data, error } = await db.rpc('reply_to_support_ticket', {
    p_ticket_id: input.ticketId,
    p_requester_user_id: input.requesterUserId,
    p_requester_auth_user_id: input.requesterAuthUserId,
    p_message: input.message,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error || !data) throw new Error(error?.message || 'Your reply was not saved.');
  return data as SupportTicketRow;
}

export async function getSupportTicketSummary() {
  const db = getDbClient();
  const [{ count: total, error: totalError }, { count: complaints, error: complaintError }, { count: suggestions, error: suggestionError }, { count: overdue, error: overdueError }, { count: unassigned, error: unassignedError }] = await Promise.all([
    db.from('support_tickets').select('id', { count: 'exact', head: true }),
    db.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'submitted').eq('request_type', 'complaint'),
    db.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'submitted').eq('request_type', 'suggestion'),
    db.from('support_tickets').select('id', { count: 'exact', head: true }).lt('resolution_due_at', new Date().toISOString()).not('status', 'in', '(resolved,closed)'),
    db.from('support_tickets').select('id', { count: 'exact', head: true }).is('assigned_to', null).not('status', 'in', '(resolved,closed)'),
  ]);
  const firstError = [totalError, complaintError, suggestionError, overdueError, unassignedError].find(Boolean);
  if (firstError) throw new Error(firstError.message);
  const openStatuses = ['submitted','acknowledged','assigned','under_review','awaiting_user','in_progress','reopened'];
  const { count: openCount, error: openError } = await db.from('support_tickets').select('id', { count: 'exact', head: true }).in('status', openStatuses);
  if (openError) throw new Error(openError.message);
  const [{ count: underReview, error: reviewError }, { count: awaitingUser, error: waitingError }, { count: resolved, error: resolvedError }, { data: calendar, error: calendarError }] = await Promise.all([
    db.from('support_tickets').select('id', { count: 'exact', head: true }).in('status', ['under_review','in_progress']),
    db.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'awaiting_user'),
    db.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'resolved'),
    db.from('support_work_calendar').select('timezone').eq('id',1).maybeSingle(),
  ]);
  const metricError = [reviewError, waitingError, resolvedError, calendarError].find(Boolean);
  if (metricError) throw new Error(metricError.message);
  const timezone = calendar?.timezone || 'Asia/Kolkata';
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const localParts = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const localMidnightUtc = (dayOffset: number) => {
    const date = new Date(Date.UTC(Number(localParts.year), Number(localParts.month) - 1, Number(localParts.day) + dayOffset));
    const localAsUtc = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    let guess = localAsUtc;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const targetParts = new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(guess));
      const fields = Object.fromEntries(targetParts.map((part) => [part.type, Number(part.value)]));
      const represented = Date.UTC(fields.year, fields.month - 1, fields.day, fields.hour, fields.minute, fields.second);
      const correction = localAsUtc - represented;
      guess += correction;
      if (correction === 0) break;
    }
    return new Date(guess).toISOString();
  };
  const { count: dueToday, error: dueTodayError } = await db.from('support_tickets').select('id', { count: 'exact', head: true })
    .gte('resolution_due_at', localMidnightUtc(0)).lt('resolution_due_at', localMidnightUtc(1))
    .not('status', 'in', '(resolved,closed)');
  if (dueTodayError) throw new Error(dueTodayError.message);
  const { data: resolvedRows, error: avgError } = await db.from('support_tickets').select('created_at,resolved_at,closed_at')
    .in('status',['resolved','closed']).order('resolved_at',{ ascending: false }).limit(1000);
  if (avgError) throw new Error(avgError.message);
  const durations = (resolvedRows || []).map((row: { created_at:string; resolved_at:string|null; closed_at:string|null }) => {
    const end = Date.parse(row.resolved_at || row.closed_at || '');
    const start = Date.parse(row.created_at);
    return Number.isFinite(end) && Number.isFinite(start) && end >= start ? end - start : null;
  }).filter((value: number | null): value is number => value !== null);
  const averageResolutionHours = durations.length ? Math.round((durations.reduce((total: number, duration: number) => total + duration, 0) / durations.length / 3600000) * 10) / 10 : null;
  return { total: total || 0, complaints: complaints || 0, suggestions: suggestions || 0, open: openCount || 0,
    underReview: underReview || 0, awaitingUser: awaitingUser || 0, resolved: resolved || 0, overdue: overdue || 0, dueToday: dueToday || 0,
    averageResolutionHours, averageResolutionSampleSize: durations.length, unassigned: unassigned || 0 };
}

function escapeEmailHtml(input: string): string {
  return input.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!)).replace(/\r?\n/g, '<br>');
}

export async function dispatchSupportEmailBatch(limit = 10) {
  const db = getDbClient();
  const { data, error } = await db.rpc('claim_support_email_outbox', { p_limit: Math.min(Math.max(limit, 1), 50) });
  if (error) throw new Error(error.message);
  const rows = (data || []) as SupportOutboxRow[];
  const results = [] as { id: string; accepted: boolean; error?: string }[];
  for (const row of rows) {
    const { data: ticket } = await db.from('support_tickets').select('ticket_number,requester_name,created_at').eq('id', row.ticket_id).maybeSingle();
    if (!ticket) {
      const message = 'Ticket record was not found while processing support email.';
      await db.from('support_email_outbox').update({ delivery_status: 'failed', last_error: message, locked_until: null,
        next_retry_at: new Date(Date.now() + Math.min(3600, 30 * 2 ** Math.min(row.retry_count, 7)) * 1000).toISOString() }).eq('id', row.id);
      results.push({ id: row.id, accepted: false, error: message });
      continue;
    }

    try {
      const delivery = await EmailService.sendSupportEmail({
        to: row.recipient_email,
        recipientName: ticket.requester_name,
        subject: row.email_subject,
        message: escapeEmailHtml(row.email_body),
        ticketId: ticket.ticket_number,
        senderName: 'FR8X Support Team',
        createdAt: ticket.created_at,
        correlationId: `support-outbox-${row.id}`,
        clientReference: row.id,
      });
      if (!delivery.success || String(delivery.provider).toLowerCase().includes('sandbox')) {
        throw new Error(delivery.error || 'The configured mail provider did not confirm a live email acceptance.');
      }
      const { error: updateError } = await db.from('support_email_outbox').update({ delivery_status: 'accepted', sent_at: new Date().toISOString(),
        last_error: null, locked_until: null }).eq('id', row.id);
      if (updateError) throw new Error(updateError.message);
      if (row.email_type === 'acknowledgement') {
        await db.from('support_tickets').update({ email_delivery_status: 'accepted', email_acknowledgement_status: 'accepted' })
          .eq('id', row.ticket_id);
      }
      results.push({ id: row.id, accepted: true });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Support email dispatch failed.';
      const retrySeconds = Math.min(86400, 30 * 2 ** Math.min(row.retry_count, 10));
      await db.from('support_email_outbox').update({ delivery_status: 'failed', last_error: message.slice(0, 1000), locked_until: null,
        next_retry_at: new Date(Date.now() + retrySeconds * 1000).toISOString() }).eq('id', row.id);
      if (row.email_type === 'acknowledgement') {
        await db.from('support_tickets').update({ email_acknowledgement_status: 'failed', email_delivery_status: 'failed' }).eq('id', row.ticket_id);
      }
      results.push({ id: row.id, accepted: false, error: message });
    }
  }
  return { processed: rows.length, results };
}

export async function getSupportAcknowledgementStatus(ticketId: string) {
  const db = getDbClient();
  const { data, error } = await db.from('support_email_outbox').select('delivery_status')
    .eq('ticket_id', ticketId).eq('email_type', 'acknowledgement').maybeSingle();
  if (error) throw new Error(error.message);
  return data?.delivery_status || 'pending';
}
