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
    const { companyId, reason } = body;
    const operatorUid = auth.operator!.uid;

    if (!companyId || typeof companyId !== 'string' || !reason || typeof reason !== 'string' || !reason.trim()) {
      return NextResponse.json(
        { error: 'Missing company ID or mandatory compliance verification reason' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        { error: 'Database service unavailable for corporate KYC verification' },
        { status: 503 }
      );
    }

    const now = new Date().toISOString();
    const correlationId = `GF-CMP-VER-${Date.now().toString(36).toUpperCase()}`;

    const { data: updatedCompany, error: companyErr } = await (admin.from('companies') as any)
      .update({
        kyc_status: 'verified',
        is_verified: true,
        verified: true,
        updated_at: now,
      })
      .eq('id', companyId)
      .select('id, kyc_status, is_verified')
      .maybeSingle();

    if (companyErr) {
      return NextResponse.json(
        { error: `Failed to verify company KYC: ${companyErr.message}` },
        { status: 500 }
      );
    }
    if (!updatedCompany) {
      return NextResponse.json(
        { error: `Company ${companyId} not found` },
        { status: 404 }
      );
    }

    // Propagate approved corporate KYC status to linked user profiles
    await (admin.from('profiles') as any)
      .update({ kyc_status: 'verified', is_verified: true, updated_at: now })
      .eq('company_id', companyId);

    // Record immutable audit trail entry
    await (admin.from('audit_logs') as any).insert({
      entity: 'company',
      entity_id: companyId,
      action: 'COMPANY_KYC_APPROVED',
      actor_id: operatorUid,
      new_data: {
        status: 'verified',
        reason: reason.trim(),
        correlationId,
        approvedAt: now,
      },
    });

    return NextResponse.json({
      success: true,
      companyId,
      status: 'verified',
      operatorUid,
      correlationId,
      message: `Company ${companyId} corporate KYC approved and audit-logged.`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Internal error' }, { status: 500 });
  }
}
