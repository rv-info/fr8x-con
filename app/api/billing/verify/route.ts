import { NextRequest, NextResponse } from 'next/server';
import { authenticateUserSession, authenticateGodfatherOperator } from '@/lib/auth-guard';
import { saveTransaction, getTransactionByOrderId } from '@/lib/db/transactions';
import { fulfillVerifiedPayment } from '@/lib/billing/subscription-fulfillment';
import crypto from 'crypto';

export const maxDuration = 10;

/**
 * POST /api/billing/verify
 * Authoritative Server-Side Payment Verification Endpoint.
 * Strict rule: No confirmed payment, no subscription activation.
 */
export async function POST(req: NextRequest) {
  const userAuth = authenticateUserSession(req);
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  const callerUid = userAuth.user?.uid || gfAuth.operator?.uid || '';
  const callerEmail = userAuth.user?.email || gfAuth.operator?.email || '';

  try {
    const body = await req.json();
    const {
      orderId,
      paymentId,
      signature,
      paymentMethod = 'razorpay',
      itemType,
      itemId,
      utrReference,
      billingCycle,
    } = body;

    if (!orderId && !paymentId && !utrReference) {
      return NextResponse.json(
        { success: false, error: 'Transaction identifier (orderId, paymentId, or utrReference) is required.' },
        { status: 400 }
      );
    }

    const existingOrder = orderId ? await getTransactionByOrderId(orderId) : null;

    // Order-to-user ownership check
    if (existingOrder && existingOrder.user_id && userAuth.authenticated && !gfAuth.authenticated) {
      if (existingOrder.user_id !== callerUid) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Order does not belong to the authenticated user.' },
          { status: 403 }
        );
      }
    }

    // Idempotency: already paid / captured
    if (existingOrder && (existingOrder.status === 'paid' || existingOrder.status === 'captured')) {
      return NextResponse.json({
        success: true,
        idempotent: true,
        status: 'paid',
        transactionId: existingOrder.id,
        message: 'Payment already verified and fulfilled.',
      });
    }

    // Manual UTR / Bank transfer always enters pending_verification (NEVER auto-activates)
    if (utrReference) {
      const cleanUtr = String(utrReference).trim();
      if (cleanUtr.length < 6) {
        return NextResponse.json(
          { success: false, error: 'Valid UTR / Bank Reference (at least 6 characters) is required.' },
          { status: 400 }
        );
      }
      const tx = await saveTransaction({
        id: existingOrder?.id || `tx_${orderId || cleanUtr}`,
        order_id: orderId || `order_manual_${Date.now()}`,
        payment_id: cleanUtr,
        user_id: callerUid,
        user_email: callerEmail,
        amount: existingOrder?.amount ?? body.amount ?? 0,
        currency: existingOrder?.currency ?? body.currency ?? 'INR',
        plan_id: existingOrder?.plan_id || body.planId || itemType || 'subscription',
        item_type: existingOrder?.item_type || itemType || 'subscription',
        item_title: existingOrder?.item_title || body.itemTitle || 'FR8X Subscription',
        status: 'pending_verification',
        gateway: 'BankTransfer/UPI',
        raw_payload: {
          ...(typeof existingOrder?.raw_payload === 'object' && existingOrder?.raw_payload ? existingOrder.raw_payload : {}),
          verificationMode: 'manual_utr',
          utrReference: cleanUtr,
          submittedAt: new Date().toISOString(),
        },
      });

      return NextResponse.json({
        success: true,
        status: 'pending_verification',
        verificationMode: 'manual_utr',
        transactionId: tx.id,
        activated: false,
        message: 'Payment reference submitted for reconciliation. Your plan will activate once verified.',
      });
    }

    // Cryptographic Razorpay signature verification (fail-closed)
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret) {
      return NextResponse.json(
        {
          success: false,
          status: 'pending_verification',
          error: 'Payment gateway secret is not configured on the server. Use UTR submission or wait for webhook reconciliation.',
        },
        { status: 503 }
      );
    }

    if (!orderId || !paymentId || !signature) {
      return NextResponse.json(
        { success: false, error: 'orderId, paymentId, and Razorpay signature are required for verification.' },
        { status: 400 }
      );
    }

    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const sigBuf = Buffer.from(String(signature), 'utf8');
    const expBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json(
        { success: false, error: 'Cryptographic signature mismatch. Payment verification failed.' },
        { status: 400 }
      );
    }

    // Amount & currency verification against locked order
    const lockedAmount = existingOrder ? Number(existingOrder.amount) : Number(body.amount || 0);
    const lockedCurrency = existingOrder?.currency || body.currency || 'INR';
    if (existingOrder && body.amount != null && Math.abs(Number(body.amount) - lockedAmount) > 0.01) {
      return NextResponse.json(
        { success: false, error: 'Payment amount mismatch against locked order.' },
        { status: 400 }
      );
    }

    const resolvedItemType = existingOrder?.item_type || itemType || 'subscription';
    const resolvedPlanId = existingOrder?.plan_id || body.planId || itemId || null;
    const resolvedItemTitle = existingOrder?.item_title || body.itemTitle || 'FR8X Subscription';

    const tx = await saveTransaction({
      id: existingOrder?.id || `tx_${orderId}`,
      order_id: orderId,
      payment_id: paymentId,
      user_id: existingOrder?.user_id || callerUid,
      user_email: existingOrder?.user_email || callerEmail,
      amount: lockedAmount,
      currency: lockedCurrency,
      plan_id: resolvedPlanId,
      item_type: resolvedItemType,
      item_title: resolvedItemTitle,
      status: 'paid',
      gateway: paymentMethod === 'razorpay' ? 'Razorpay' : paymentMethod,
      raw_payload: {
        ...(typeof existingOrder?.raw_payload === 'object' && existingOrder?.raw_payload ? existingOrder.raw_payload : {}),
        verificationMode: 'live_signature',
        isCryptographicallyValid: true,
        verifiedAt: new Date().toISOString(),
      },
    });

    const fulfillment = await fulfillVerifiedPayment({
      userId: existingOrder?.user_id || callerUid,
      userEmail: existingOrder?.user_email || callerEmail,
      itemType: resolvedItemType,
      itemId: itemId || resolvedPlanId,
      planId: resolvedPlanId,
      itemTitle: resolvedItemTitle,
      amount: lockedAmount,
      currency: lockedCurrency,
      paymentId,
      orderId,
      billingCycle: billingCycle || (existingOrder?.raw_payload as any)?.billingCycle || 'monthly',
      source: 'razorpay_verify',
    });

    return NextResponse.json({
      success: true,
      status: 'paid',
      verificationMode: 'live_signature',
      transactionId: tx.id,
      activated: fulfillment.activated,
      planKey: fulfillment.planKey,
      expiresAt: fulfillment.expiresAt,
      message: 'Payment cryptographically verified and entitlement activated.',
    });
  } catch (err: any) {
    console.error('[Billing/Verify] Error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Payment verification failed.' },
      { status: 500 }
    );
  }
}
