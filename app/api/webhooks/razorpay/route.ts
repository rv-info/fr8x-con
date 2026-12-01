import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

import { saveTransaction, getTransactionByOrderId } from '@/lib/db/transactions';
import { fulfillVerifiedPayment } from '@/lib/billing/subscription-fulfillment';
import { getDbClient } from '@/lib/supabase/server';

/**
 * Razorpay Webhook Receiver
 * Handles incoming events: payment.captured, order.paid, payment.failed
 * Supports constant-time HMAC SHA256 signature verification, automatic plan entitlement
 * provisioning, authoritative FR8X DBMS financial ledger recording, and transactional email dispatch.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature');
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

    // Verify HMAC signature using constant-time comparison
    let isSignatureValid = false;
    if (signature && rawBody && webhookSecret) {
      try {
        const expectedSignature = crypto
          .createHmac('sha256', webhookSecret)
          .update(rawBody)
          .digest('hex');
        if (signature.length === expectedSignature.length) {
          isSignatureValid = crypto.timingSafeEqual(
            Buffer.from(signature, 'utf8'),
            Buffer.from(expectedSignature, 'utf8')
          );
        }
      } catch (err) {
        console.warn('[Razorpay Webhook] Signature computation error:', err);
      }
    }

    // Security Gate: If webhook secret is configured, strictly enforce signature verification across all environments
    if (webhookSecret && !isSignatureValid) {
      console.error('[Razorpay Webhook] Rejected: Invalid or missing x-razorpay-signature.');
      return NextResponse.json(
        { received: false, error: 'Unauthorized: Invalid webhook signature' },
        { status: 401 }
      );
    }

    // Production security guard: fail closed if secret is completely unconfigured in production
    if (process.env.NODE_ENV === 'production' && !webhookSecret) {
      console.error('[Razorpay Webhook] Rejected: RAZORPAY_WEBHOOK_SECRET is unconfigured in production environment.');
      return NextResponse.json(
        { received: false, error: 'Server Configuration Error: Webhook receiver disabled.' },
        { status: 500 }
      );
    }

    let payload: any = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      payload = { event: 'ping', test: true };
    }

    const event = payload.event || 'test.ping';
    const paymentEntity = payload.payload?.payment?.entity || {};
    const orderEntity = payload.payload?.order?.entity || {};

    const paymentId = paymentEntity.id || payload.id || `pay_${Date.now()}`;
    const orderId = paymentEntity.order_id || orderEntity.id || null;
    const amount = paymentEntity.amount
      ? paymentEntity.amount / 100
      : (orderEntity.amount ? orderEntity.amount / 100 : 0);
    const currency = paymentEntity.currency || orderEntity.currency || 'INR';
    const status = paymentEntity.status || (event === 'payment.failed' ? 'failed' : 'captured');

    const notes = paymentEntity.notes || orderEntity.notes || {};
    const userEmail = (notes.userEmail || notes.email || '').trim().toLowerCase();
    const userId = (notes.userId || notes.uid || '').trim();
    const planId = (notes.planId || notes.plan || '').trim().toLowerCase();
    const itemTitle = notes.itemTitle || (planId ? `${planId.toUpperCase()} Plan` : 'FR8X Subscription');
    const itemType = notes.itemType || 'subscription';

    console.log(`[Razorpay Webhook] Received event=${event}, paymentId=${paymentId}, amount=${amount}, planId=${planId}`);

    const existingOrder = orderId ? await getTransactionByOrderId(orderId) : null;
    const txStatus =
      event === 'payment.failed' || status === 'failed'
        ? 'failed'
        : event === 'refund.created' || event === 'refund.processed'
        ? 'refunded'
        : event === 'payment.dispute.created'
        ? 'disputed'
        : 'paid';

    // 1. Authoritative Financial Transaction Persistence in Supabase PostgreSQL
    try {
      await saveTransaction({
        id: existingOrder?.id || `tx_${paymentId}`,
        order_id: orderId || paymentId,
        payment_id: paymentId,
        user_id: existingOrder?.user_id || userId || undefined,
        user_email: existingOrder?.user_email || userEmail || undefined,
        amount: amount || existingOrder?.amount || 0,
        currency: currency || existingOrder?.currency || 'INR',
        plan_id: existingOrder?.plan_id || planId || undefined,
        item_type: existingOrder?.item_type || itemType,
        item_title: existingOrder?.item_title || itemTitle,
        status: txStatus,
        gateway: 'Razorpay',
        raw_payload: {
          ...(typeof existingOrder?.raw_payload === 'object' && existingOrder?.raw_payload ? existingOrder.raw_payload : {}),
          eventId: payload.id,
          event,
          signatureVerified: Boolean(isSignatureValid),
          notes,
        },
        created_at: existingOrder?.created_at || new Date().toISOString(),
      });
    } catch (dbmsErr: any) {
      console.error('[Razorpay Webhook] Failed to persist transaction in Supabase PostgreSQL:', dbmsErr.message);
    }

    // 2. Idempotent Entitlement Provisioning ONLY on confirmed capture/paid
    const isPaymentSuccessful = event === 'payment.captured' || event === 'order.paid' || (status === 'captured' && txStatus === 'paid');
    const alreadyFulfilled = existingOrder && (existingOrder.status === 'paid' || existingOrder.status === 'captured');

    if (isPaymentSuccessful && !alreadyFulfilled) {
      await fulfillVerifiedPayment({
        userId: existingOrder?.user_id || userId || null,
        userEmail: existingOrder?.user_email || userEmail || null,
        itemType: existingOrder?.item_type || itemType,
        itemId: notes.jobId || notes.itemId || existingOrder?.plan_id || planId || null,
        planId: existingOrder?.plan_id || planId || null,
        itemTitle: existingOrder?.item_title || itemTitle,
        amount: amount || Number(existingOrder?.amount) || 0,
        currency: currency || existingOrder?.currency || 'INR',
        paymentId,
        orderId: orderId || paymentId,
        billingCycle: notes.billingCycle || (existingOrder?.raw_payload as any)?.billingCycle || 'monthly',
        source: 'razorpay_webhook',
      });
    }

    // 4. Immutable audit recording in Supabase PostgreSQL
    try {
      const supabase = getDbClient();
      await (supabase.from('audit_logs') as any).insert({
        action: txStatus === 'failed' ? 'PAYMENT_FAILED' : txStatus === 'refunded' ? 'PAYMENT_REFUNDED' : txStatus === 'disputed' ? 'PAYMENT_DISPUTED' : 'PAYMENT_CAPTURED',
        entity: 'razorpay_payment',
        entity_id: paymentId,
        new_data: {
          paymentId,
          orderId,
          amount,
          status: txStatus,
          planId: existingOrder?.plan_id || planId,
          signatureVerified: Boolean(isSignatureValid),
        },
      });
    } catch (auditErr: any) {
      console.warn('[Razorpay Webhook] Non-blocking audit recording notice:', auditErr?.message);
    }

    return NextResponse.json({
      received: true,
      event,
      paymentId,
      status,
      signatureVerified: isSignatureValid,
      planFulfilled: Boolean(isPaymentSuccessful && planId),
      timestamp: new Date().toISOString(),
      message: 'Razorpay webhook processed, entitled, and recorded in DBMS.',
    });
  } catch (error: any) {
    console.error('Error handling Razorpay webhook:', error);
    return NextResponse.json(
      { received: false, error: error?.message || 'Internal webhook error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'healthy',
    gateway: 'Razorpay Enterprise Payments',
    webhookEndpoint: '/api/webhooks/razorpay',
    methodsSupported: ['card', 'netbanking', 'upi', 'wallet', 'emi'],
    timestamp: new Date().toISOString(),
  });
}
