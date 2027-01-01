import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  const auth = authenticateGodfatherOperator(req);
  if (!auth.authenticated) {
    return auth.errorResponse!;
  }

  try {
    const body = await req.json();
    const { companyId, reason, actionType } = body;
    const operatorUid = auth.operator!.uid;

    if (!companyId || typeof companyId !== 'string' || !reason || typeof reason !== 'string' || !reason.trim()) {
      return NextResponse.json(
        { error: 'Missing company ID or mandatory reason' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        { error: 'Database service unavailable for corporate KYC rejection' },
        { status: 503 }
      );
    }

    const nextStatus = actionType === 'additional_info' ? 'request_changes' : 'rejected';
    const now = new Date().toISOString();
    const correlationId = `GF-CMP-REJ-${Date.now().toString(36).toUpperCase()}`;

    const { data: updatedCompany, error: companyErr } = await (admin.from('companies') as any)
      .update({
        kyc_status: nextStatus,
        is_verified: false,
        verified: false,
        updated_at: now,
      })
      .eq('id', companyId)
      .select('id, kyc_status, is_verified')
      .maybeSingle();

    if (companyErr) {
      return NextResponse.json(
        { error: `Failed to update company KYC: ${companyErr.message}` },
        { status: 500 }
      );
    }
    if (!updatedCompany) {
      return NextResponse.json(
        { error: `Company ${companyId} not found` },
        { status: 404 }
      );
    }

    // Revoke verified flag on linked user profiles
    await (admin.from('profiles') as any)
      .update({ kyc_status: nextStatus, is_verified: false, updated_at: now })
      .eq('company_id', companyId);

    // Record immutable audit trail entry
    await (admin.from('audit_logs') as any).insert({
      entity: 'company',
      entity_id: companyId,
      action: nextStatus === 'request_changes' ? 'COMPANY_KYC_CHANGES_REQUESTED' : 'COMPANY_KYC_REJECTED',
      actor_id: operatorUid,
      new_data: {
        status: nextStatus,
        reason: reason.trim(),
        correlationId,
        updatedAt: now,
      },
    });

    return NextResponse.json({
      success: true,
      companyId,
      status: nextStatus,
      operatorUid,
      correlationId,
      message: `Company ${companyId} KYC status updated to ${nextStatus} and audit-logged.`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}
