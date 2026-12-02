import { NextRequest, NextResponse } from 'next/server';
import { serverSecurityStore } from '@/lib/server-auth-store';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/server';

/**
 * GET /api/godfather/security
 * Returns live real security stats, blocked accounts, and security events.
 * Protected: Requires authenticated Godfather operator session.
 */
export async function GET(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated) {
    return auth.errorResponse!;
  }

  const type = req.nextUrl.searchParams.get('type') || 'summary';

  if (type === 'data-health') {
    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Privileged database access is not configured.' },
        { status: 503 }
      );
    }

    const requestedPage = Number.parseInt(req.nextUrl.searchParams.get('page') || '1', 10);
    const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
    const pageSize = 50;
    const search = (req.nextUrl.searchParams.get('search') || '').trim().slice(0, 80);
    if (/[,%()\\*'\"]/.test(search)) {
      return NextResponse.json({ success: false, error: 'Search contains unsupported characters.' }, { status: 400 });
    }

    let query = admin
      .from('profiles')
      .select('id,email,display_name,company_name,company_id,phone,mobile,designation,status,is_verified,updated_at', { count: 'exact' })
      .order('updated_at', { ascending: false, nullsFirst: false })
      .range((page - 1) * pageSize, page * pageSize - 1);

    if (search) {
      const pattern = `*${search}*`;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(search);
      query = query.or(`email.ilike.${pattern},display_name.ilike.${pattern},company_name.ilike.${pattern}${isUuid ? `,id.eq.${search}` : ''}`);
    }

    const { data, error, count } = await query;
    if (error) {
      return NextResponse.json({ success: false, error: 'Profile health records could not be loaded.' }, { status: 500 });
    }

    const items = ((data || []) as Array<{
      phone: string | null;
      mobile: string | null;
      designation: string | null;
      company_id: string | null;
      company_name: string | null;
    }>).map((profile) => {
      const missingFields = [
        !(profile.phone || profile.mobile) ? 'Contact phone' : null,
        !profile.designation?.trim() ? 'Designation' : null,
        !(profile.company_id || profile.company_name?.trim()) ? 'Company association' : null,
      ].filter((field): field is string => Boolean(field));
      return {
        ...profile,
        profileComplete: missingFields.length === 0,
        missingFields,
      };
    });

    return NextResponse.json({ success: true, items, total: count || 0, page, pageSize });
  }

  if (type === 'blocked') {
    return NextResponse.json({
      success: true,
      data: serverSecurityStore.getBlockedAccounts(),
      history: serverSecurityStore.getAllBlockedHistory(),
    });
  }

  if (type === 'events') {
    return NextResponse.json({
      success: true,
      data: serverSecurityStore.getSecurityEvents(),
    });
  }

  if (type === 'resets') {
    return NextResponse.json({
      success: true,
      data: serverSecurityStore.getPasswordResets(),
    });
  }

  const blocked = serverSecurityStore.getBlockedAccounts();
  const events = serverSecurityStore.getSecurityEvents();
  const resets = serverSecurityStore.getPasswordResets();

  return NextResponse.json({
    success: true,
    summary: {
      blockedAccountsCount: blocked.length,
      securityEventsCount: events.length,
      passwordResetsCount: resets.length,
      criticalEventsCount: events.filter((e) => e.severity === 'CRITICAL').length,
    },
    blockedAccounts: blocked,
    recentEvents: events.slice(0, 20),
  });
}

/**
 * POST /api/godfather/security
 * Handles high-privilege unblock operations with mandatory reason.
 * Protected: Requires authenticated Godfather operator session.
 */
export async function POST(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated) {
    return auth.errorResponse!;
  }

  try {
    const { action, uid, unblockReason, adminName } = await req.json();

    if (action === 'UNBLOCK_ACCOUNT') {
      if (!uid || !unblockReason?.trim()) {
        return NextResponse.json(
          { success: false, error: 'User UID and mandatory unblock reason are required.' },
          { status: 400 }
        );
      }

      const result = serverSecurityStore.unblockAccount(
        uid,
        adminName || 'Godfather Administrator',
        unblockReason
      );

      if (!result.success) {
        return NextResponse.json({ success: false, error: result.message }, { status: 400 });
      }

      return NextResponse.json({ success: true, message: result.message, record: result.record });
    }

    return NextResponse.json({ success: false, error: 'Unknown security action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Security operation failed.' }, { status: 500 });
  }
}
