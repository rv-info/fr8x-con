import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { dispatchSupportEmailBatch } from '@/lib/db/support-tickets';
import { getDbClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function authorized(req: NextRequest): boolean {
  const secret = process.env.SUPPORT_CRON_SECRET || process.env.CRON_SECRET;
  const supplied = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  if (!secret || supplied.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(secret));
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
  try {
    const db = getDbClient();
    const [{ data: escalated, error }, { data: reminders, error: reminderError }] = await Promise.all([
      db.rpc('enqueue_support_sla_escalations'),
      db.rpc('enqueue_support_sla_reminders'),
    ]);
    if (error) throw error;
    if (reminderError) throw reminderError;
    const emailResults = await dispatchSupportEmailBatch(50);
    return NextResponse.json({
      success: true,
      escalatedTickets: Number(escalated || 0),
      remindedTickets: Number(reminders || 0),
      emailsAccepted: emailResults.results.filter((item) => item.accepted).length,
      emailsPendingRetry: emailResults.results.filter((item) => !item.accepted).length,
    });
  } catch (error) {
    console.error('[cron/support-outbox] job failed', error);
    return NextResponse.json({ success: false, error: 'Support outbox job failed.' }, { status: 503 });
  }
}
