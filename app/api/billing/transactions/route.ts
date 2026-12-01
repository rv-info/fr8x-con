import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserSession, authenticateGodfatherOperator } from '@/lib/auth-guard';
import { getTransactions, getTransactionById, saveTransaction } from '@/lib/db/transactions';
import { fulfillVerifiedPayment } from '@/lib/billing/subscription-fulfillment';
import { getDbClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || undefined;
    const scope = searchParams.get('scope');

    // Only authenticated Godfather operators may query platform-wide transactions
    if (gfAuth.authenticated && scope === 'all') {
      const all = await getTransactions({ status });
      return NextResponse.json({ success: true, transactions: all.slice(0, 200) }, { status: 200 });
    }

    const callerUid = userAuth.user?.uid || gfAuth.operator?.uid;
    const txs = await getTransactions({ userId: callerUid, status });
    return NextResponse.json({ success: true, transactions: txs.slice(0, 50) }, { status: 200 });
  } catch (err: any) {
    console.error('[API/billing/transactions] GET error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch transactions' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const gfAuth = authenticateGodfatherOperator(req);
  if (!gfAuth.authenticated) {
    return gfAuth.errorResponse || NextResponse.json({ success: false, error: 'Forbidden: Godfather operator required.' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body?.id || !body?.action) {
      return NextResponse.json({ success: false, error: 'Transaction id and action are required.' }, { status: 400 });
    }

    const existing = await getTransactionById(body.id);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Transaction not found.' }, { status: 404 });
    }

    const operatorUid = gfAuth.operator?.uid || 'godfather';
    const operatorEmail = gfAuth.operator?.email || 'admin@fr8x.in';
    const reason = String(body.reason || '').trim();
    if (!reason) {
      return NextResponse.json({ success: false, error: 'Audit reason is required for payment reconciliation.' }, { status: 400 });
    }

    let nextStatus = existing.status;
    if (body.action === 'approve_manual_utr') {
      if (existing.status !== 'pending_verification') {
        return NextResponse.json(
          { success: false, error: 'Only pending_verification manual UTR transactions can be approved by reconciliation.' },
          { status: 409 }
        );
      }
      nextStatus = 'paid';
    } else if (body.action === 'mark_refunded') {
      nextStatus = 'refunded';
    } else if (body.action === 'mark_disputed') {
      nextStatus = 'disputed';
    } else if (body.action === 'mark_cancelled') {
      nextStatus = 'cancelled';
    } else if (body.action === 'mark_failed') {
      nextStatus = 'failed';
    } else {
      return NextResponse.json({ success: false, error: 'Unsupported reconciliation action.' }, { status: 400 });
    }

    const updated = await saveTransaction({
      ...existing,
      status: nextStatus,
      raw_payload: {
        ...(typeof existing.raw_payload === 'object' && existing.raw_payload ? existing.raw_payload : {}),
        reconciliation: {
          action: body.action,
          reason,
          operatorUid,
          operatorEmail,
          reconciledAt: new Date().toISOString(),
        },
      },
    });

    if (nextStatus === 'paid') {
      await fulfillVerifiedPayment({
        userId: existing.user_id,
        userEmail: existing.user_email,
        itemType: existing.item_type || 'subscription',
        itemId: existing.plan_id,
        planId: existing.plan_id,
        itemTitle: existing.item_title || 'FR8X Subscription',
        amount: Number(existing.amount) || 0,
        currency: existing.currency || 'INR',
        paymentId: existing.payment_id || existing.order_id,
        orderId: existing.order_id,
        source: 'godfather_reconciliation',
      });
    } else {
      const supabase = getDbClient();
      await (supabase.from('audit_logs') as any).insert({
        action: `PAYMENT_${nextStatus.toUpperCase()}`,
        entity: 'transaction',
        entity_id: existing.id,
        old_data: { status: existing.status },
        new_data: { status: nextStatus, reason, operatorUid, operatorEmail },
      });
    }

    return NextResponse.json({ success: true, transaction: updated }, { status: 200 });
  } catch (err: any) {
    console.error('[API/billing/transactions] PATCH error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Reconciliation failed' }, { status: 500 });
  }
}
