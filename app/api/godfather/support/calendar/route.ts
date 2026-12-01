import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { isSupportManager } from '@/lib/db/support-tickets';
import { getDbClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function authorize(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated || !auth.operator) return { error: auth.errorResponse! };
  if (!isSupportManager(auth.operator.role)) return { error: NextResponse.json({ success: false, error: 'Support desk permission is required.' }, { status: 403 }) };
  return { operator: auth.operator };
}

export async function GET(req: NextRequest) {
  const access = authorize(req);
  if (access.error) return access.error;
  try {
    const { data, error } = await getDbClient().from('support_work_calendar').select('timezone,working_days,work_start,work_end,holidays,updated_at').eq('id', 1).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ success: false, error: 'Support calendar is not configured.' }, { status: 503 });
    return NextResponse.json({ success: true, calendar: data });
  } catch (error) {
    console.error('[godfather/support/calendar] read failed', error);
    return NextResponse.json({ success: false, error: 'Unable to load support working hours.' }, { status: 503 });
  }
}

export async function PATCH(req: NextRequest) {
  const access = authorize(req);
  if (access.error) return access.error;
  try {
    const body = await req.json();
    const timezone = String(body.timezone || '').trim();
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }); } catch { return NextResponse.json({ success: false, error: 'Choose a valid time zone.' }, { status: 400 }); }
    const workingDays: number[] = Array.isArray(body.working_days) ? [...new Set((body.working_days as unknown[]).map(Number))]
      : Array.isArray(body.workingDays) ? [...new Set((body.workingDays as unknown[]).map(Number))] : [];
    if (!workingDays.length || workingDays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
      return NextResponse.json({ success: false, error: 'Select one or more valid working days.' }, { status: 400 });
    }
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
    const workStart = String(body.workStart || '');
    const workEnd = String(body.workEnd || '');
    if (!timePattern.test(workStart) || !timePattern.test(workEnd) || workStart >= workEnd) {
      return NextResponse.json({ success: false, error: 'Set valid working hours; the end must be after the start.' }, { status: 400 });
    }
    const holidays: string[] = Array.isArray(body.holidays) ? [...new Set((body.holidays as unknown[]).map(String))] : [];
    if (holidays.length > 1000 || holidays.some((day) => !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)))) {
      return NextResponse.json({ success: false, error: 'Holiday dates must use YYYY-MM-DD (maximum 1,000 dates).' }, { status: 400 });
    }
    const { data, error } = await getDbClient().from('support_work_calendar').update({
      timezone, working_days: workingDays, work_start: workStart, work_end: workEnd, holidays, updated_at: new Date().toISOString(),
    }).eq('id', 1).select('timezone,working_days,work_start,work_end,holidays,updated_at').single();
    if (error) throw error;
    return NextResponse.json({ success: true, calendar: data });
  } catch (error) {
    console.error('[godfather/support/calendar] save failed');
    return NextResponse.json({ success: false, error: 'Support working hours were not saved.' }, { status: 503 });
  }
}
