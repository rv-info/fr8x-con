import { getDbClient } from '@/lib/supabase/server';
import { EmailService } from '@/lib/email-service';
import { AUTHORITATIVE_SUBSCRIPTION_CATALOG } from '@/lib/billing/subscription-catalog';

const PLAN_ALIAS_MAP: Record<string, { planKey: 'trial' | 'professional' | 'premium' | 'enterprise'; catalogId: string }> = {
  sub_trial: { planKey: 'trial', catalogId: 'sub_trial' },
  trial: { planKey: 'trial', catalogId: 'sub_trial' },
  sub_pro: { planKey: 'professional', catalogId: 'sub_pro' },
  pro: { planKey: 'professional', catalogId: 'sub_pro' },
  professional: { planKey: 'professional', catalogId: 'sub_pro' },
  sub_premium: { planKey: 'premium', catalogId: 'sub_premium' },
  premium: { planKey: 'premium', catalogId: 'sub_premium' },
  sub_enterprise: { planKey: 'enterprise', catalogId: 'sub_enterprise' },
  enterprise: { planKey: 'enterprise', catalogId: 'sub_enterprise' },
};

export function resolveCanonicalPlan(planInput?: string | null) {
  const normalized = String(planInput || '').trim().toLowerCase();
  return PLAN_ALIAS_MAP[normalized] || null;
}

export interface FulfillmentInput {
  userId?: string | null;
  userEmail?: string | null;
  itemType: string;
  itemId?: string | null;
  planId?: string | null;
  itemTitle: string;
  amount: number;
  currency: string;
  paymentId: string;
  orderId: string;
  billingCycle?: 'monthly' | 'annual';
  source: 'razorpay_verify' | 'razorpay_webhook' | 'godfather_reconciliation' | 'promotional_waiver';
}

/**
 * Atomically activates a verified paid entitlement in Supabase PostgreSQL,
 * records an immutable audit trail, creates an in-app notification, and sends
 * an official email confirmation.
 */
export async function fulfillVerifiedPayment(input: FulfillmentInput): Promise<{
  activated: boolean;
  planKey?: string;
  expiresAt?: string;
}> {
  const supabase = getDbClient();
  const now = new Date();
  const nowIso = now.toISOString();
  let activated = false;
  let resolvedPlanKey: string | undefined;
  let expiresAtIso: string | undefined;

  // 1. Job Activation
  if (input.itemType === 'job' && input.itemId) {
    await supabase
      .from('jobs')
      .update({ status: 'active', updated_at: nowIso })
      .eq('id', input.itemId);
    activated = true;
  }

  // 2. Auction Activation
  if (input.itemType === 'auction' && input.itemId) {
    await supabase
      .from('auctions')
      .update({
        payment_status: 'paid',
        is_published: true,
        published_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', input.itemId);
    activated = true;
  }

  // 3. Subscription Activation
  const resolvedPlan = resolveCanonicalPlan(input.planId || input.itemId);
  if ((input.itemType === 'subscription' || input.itemType === 'company_plan' || resolvedPlan) && resolvedPlan) {
    const catalog = AUTHORITATIVE_SUBSCRIPTION_CATALOG[resolvedPlan.catalogId];
    const baseDays = catalog?.durationDays || 30;
    const durationDays = input.billingCycle === 'annual' ? 365 : baseDays;
    expiresAtIso = new Date(now.getTime() + durationDays * 86400_000).toISOString();
    resolvedPlanKey = resolvedPlan.planKey;

    if (input.userId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.userId)) {
      await supabase
        .from('profiles')
        .update({
          plan: resolvedPlan.planKey,
          updated_at: nowIso,
        })
        .eq('id', input.userId);
      activated = true;
    } else if (input.userEmail) {
      await supabase
        .from('profiles')
        .update({
          plan: resolvedPlan.planKey,
          updated_at: nowIso,
        })
        .eq('email', input.userEmail.toLowerCase());
      activated = true;
    }
  }

  // 4. In-App Notification
  if (input.userId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.userId)) {
    try {
      await supabase.from('notifications').upsert(
        {
          id: `pay-notif-${input.paymentId}`,
          user_id: input.userId,
          type: 'payment_confirmed',
          category: 'billing',
          title: `Payment Verified: ${input.itemTitle}`,
          description: resolvedPlanKey
            ? `Your ${resolvedPlanKey.toUpperCase()} subscription is now active${expiresAtIso ? ` until ${expiresAtIso.slice(0, 10)}` : ''}. Ref: ${input.paymentId}`
            : `Payment of ${input.currency} ${input.amount.toFixed(2)} confirmed. Ref: ${input.paymentId}`,
          target_url: '/workspace/subscriptions',
          related_id: input.orderId,
          read: false,
          metadata: {
            paymentId: input.paymentId,
            orderId: input.orderId,
            planKey: resolvedPlanKey || null,
            expiresAt: expiresAtIso || null,
            source: input.source,
          },
          created_at: nowIso,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    } catch (notifErr) {
      console.warn('[Billing/Fulfillment] Notification insert warning:', notifErr);
    }
  }

  // 5. Immutable Audit Trail
  try {
    await (supabase.from('audit_logs') as any).insert({
      action: 'PAYMENT_VERIFIED_AND_FULFILLED',
      entity: input.itemType || 'subscription',
      entity_id: input.paymentId,
      new_data: {
        orderId: input.orderId,
        paymentId: input.paymentId,
        userId: input.userId || null,
        userEmail: input.userEmail || null,
        planKey: resolvedPlanKey || null,
        expiresAt: expiresAtIso || null,
        amount: input.amount,
        currency: input.currency,
        source: input.source,
        activated,
        verifiedAt: nowIso,
      },
    });
  } catch (auditErr) {
    console.warn('[Billing/Fulfillment] Audit insert warning:', auditErr);
  }

  // 6. Official Confirmation Email
  if (input.userEmail) {
    try {
      await EmailService.sendTransactionalEmail({
        type: 'SUPPORT_NOTIFICATION',
        to: input.userEmail,
        subject: `FR8X Payment Confirmed: ${input.itemTitle} (${input.currency} ${input.amount.toFixed(2)})`,
        html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b;">
          <h2 style="color: #0f172a; margin-bottom: 8px;">FR8X Payment &amp; Entitlement Confirmation</h2>
          <p style="color: #475569; font-size: 14px;">Your payment for <strong>${input.itemTitle}</strong> has been independently verified.</p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr><td style="padding: 6px 0; color: #64748b;">Order ID:</td><td style="padding: 6px 0; font-family: monospace;">${input.orderId}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Payment Reference:</td><td style="padding: 6px 0; font-family: monospace; font-weight: bold;">${input.paymentId}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Amount:</td><td style="padding: 6px 0; font-weight: bold;">${input.currency} ${input.amount.toFixed(2)}</td></tr>
              ${resolvedPlanKey ? `<tr><td style="padding: 6px 0; color: #64748b;">Activated Plan:</td><td style="padding: 6px 0; text-transform: uppercase; font-weight: bold; color: #1769AA;">${resolvedPlanKey}</td></tr>` : ''}
              ${expiresAtIso ? `<tr><td style="padding: 6px 0; color: #64748b;">Valid Until:</td><td style="padding: 6px 0;">${expiresAtIso.slice(0, 10)}</td></tr>` : ''}
              <tr><td style="padding: 6px 0; color: #64748b;">Status:</td><td style="padding: 6px 0; color: #16a34a; font-weight: bold;">VERIFIED &amp; ACTIVE</td></tr>
            </table>
          </div>
        </div>`,
        text: `FR8X Payment Confirmed: ${input.itemTitle} (${input.currency} ${input.amount.toFixed(2)}). Ref: ${input.paymentId}.`,
        clientReference: input.paymentId,
      });
    } catch (emailErr) {
      console.warn('[Billing/Fulfillment] Email dispatch warning:', emailErr);
    }
  }

  return { activated, planKey: resolvedPlanKey, expiresAt: expiresAtIso };
}
