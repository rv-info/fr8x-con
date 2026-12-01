'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Receipt,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { AUTHORITATIVE_SUBSCRIPTION_CATALOG } from '@/lib/billing/subscription-catalog';
import { Modal } from '@/components/ui/Modal';

const PLAN_FEATURES: Record<string, string[]> = {
  sub_trial: [
    'Basic Freight Rate Discovery',
    'Nexus Community Read Access',
    'Standard Company Passport',
  ],
  sub_pro: [
    'Full B2B Trade Network & Nexus Posting',
    'Verified Organization Passport & Priority RFQ',
    'Up to 500 i-Rate Matrix Entries',
  ],
  sub_premium: [
    'Unlimited Global Rate Intelligence & i-Rate Matrix',
    '40% Discounted Reverse Auction Posting & Bidding Fees',
    'Priority Trade Support & Direct Counterparty Settlement',
  ],
  sub_enterprise: [
    'Custom API Access & Multi-Seat Governance',
    'Dedicated Account Manager & Sovereign SLA',
    'Unlimited Auctions, Rates & Enterprise Audit Exports',
  ],
};

const PLAN_ORDER = ['sub_trial', 'sub_pro', 'sub_premium', 'sub_enterprise'] as const;

export default function WorkspaceSubscriptionsPage() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();

  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [checkoutState, setCheckoutState] = useState<{
    orderId: string;
    keyId: string | null;
    gatewayReady: boolean;
    amount: number;
    currency: string;
    displayAmount: number;
    quote: any;
  } | null>(null);
  const [utrRef, setUtrRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoadingTx(true);
    try {
      const uid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      const res = await fetch('/api/billing/transactions', {
        credentials: 'include',
        headers: uid ? { 'x-fr8x-user-uid': uid, 'x-fr8x-session': uid } : {},
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTx(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const normalizedUserPlan = (user?.plan || 'trial').toLowerCase();
  const currentCatalogId = `sub_${normalizedUserPlan === 'professional' ? 'pro' : normalizedUserPlan}`;

  const computePlanPriceINR = (baseINR: number) => {
    if (baseINR <= 0) return 0;
    return billingCycle === 'annual' ? Math.round(baseINR * 10) : baseINR;
  };

  const handleInitiateUpgrade = async (planId: string) => {
    const plan = AUTHORITATIVE_SUBSCRIPTION_CATALOG[planId];
    if (!plan) return;
    setSelectedPlanId(planId);
    setSubmitting(true);
    setUtrRef('');

    try {
      const uid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(uid ? { 'x-fr8x-user-uid': uid, 'x-fr8x-session': uid } : {}),
      };

      const quoteRes = await fetch('/api/billing/quote', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          catalogKey: planId,
          serviceType: 'subscription',
          customCurrency: 'INR',
          customTitle: `${plan.title} (${billingCycle === 'annual' ? 'Annual' : 'Monthly'})`,
        }),
      });
      const quoteData = await quoteRes.json().catch(() => null);
      if (!quoteRes.ok || !quoteData?.success) {
        toast(quoteData?.error || 'Unable to generate billing quote.');
        setSubmitting(false);
        return;
      }

      const checkoutRes = await fetch('/api/billing/checkout', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          serviceType: 'subscription',
          catalogKey: planId,
          quote: quoteData.quote,
          itemDetails: { planId, billingCycle },
        }),
      });
      const checkoutData = await checkoutRes.json().catch(() => null);
      if (!checkoutRes.ok || !checkoutData?.success) {
        toast(checkoutData?.error || 'Checkout initialization failed.');
        setSubmitting(false);
        return;
      }

      if (checkoutData.isFree) {
        toast(checkoutData.message || 'Complimentary entitlement activated.');
        setSelectedPlanId(null);
        await loadTransactions();
        setSubmitting(false);
        return;
      }

      setCheckoutState({
        orderId: checkoutData.orderId,
        keyId: checkoutData.keyId || null,
        gatewayReady: Boolean(checkoutData.gatewayReady),
        amount: checkoutData.amount,
        currency: checkoutData.currency || 'INR',
        displayAmount: checkoutData.displayAmount,
        quote: checkoutData.quote,
      });
      await loadTransactions();
    } catch (err: any) {
      toast(err?.message || 'Failed to initiate subscription checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRazorpayCheckout = () => {
    if (!checkoutState || !checkoutState.gatewayReady || !checkoutState.keyId) {
      toast('Live Razorpay gateway script is not configured in this session; submit your UTR reference for verification.');
      return;
    }
    const RazorpayCtor = (window as any).Razorpay;
    if (!RazorpayCtor) {
      toast('Razorpay SDK is loading or unavailable. Please submit your UTR reference or try again.');
      return;
    }
    const rzp = new RazorpayCtor({
      key: checkoutState.keyId,
      amount: checkoutState.amount,
      currency: checkoutState.currency,
      name: 'FR8X Global Freight Exchange',
      description: checkoutState.quote?.itemTitle || 'FR8X Subscription',
      order_id: checkoutState.orderId,
      prefill: {
        name: user?.displayName || '',
        email: user?.email || '',
      },
      handler: async (response: any) => {
        setSubmitting(true);
        try {
          const uid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
          const verifyRes = await fetch('/api/billing/verify', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...(uid ? { 'x-fr8x-user-uid': uid, 'x-fr8x-session': uid } : {}),
            },
            body: JSON.stringify({
              orderId: response.razorpay_order_id || checkoutState.orderId,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              itemType: 'subscription',
              planId: selectedPlanId,
              billingCycle,
              amount: checkoutState.displayAmount,
              currency: checkoutState.currency,
            }),
          });
          const verifyData = await verifyRes.json().catch(() => null);
          if (!verifyRes.ok || !verifyData?.success || !verifyData?.activated) {
            toast(verifyData?.error || 'Payment could not be verified. Entitlement unchanged.');
            return;
          }
          if (verifyData.planKey) {
            updateUser({ plan: verifyData.planKey });
          }
          toast('Payment verified! Your subscription is now active.');
          setCheckoutState(null);
          setSelectedPlanId(null);
          await loadTransactions();
        } finally {
          setSubmitting(false);
        }
      },
    });
    rzp.open();
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutState || !utrRef.trim()) {
      toast('Please enter your UTR / Bank Reference number.');
      return;
    }
    setSubmitting(true);
    try {
      const uid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      const res = await fetch('/api/billing/verify', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(uid ? { 'x-fr8x-user-uid': uid, 'x-fr8x-session': uid } : {}),
        },
        body: JSON.stringify({
          orderId: checkoutState.orderId,
          utrReference: utrRef.trim(),
          paymentMethod: 'bank_transfer',
          itemType: 'subscription',
          planId: selectedPlanId,
          billingCycle,
          amount: checkoutState.displayAmount,
          currency: checkoutState.currency,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast(data?.error || 'Could not submit UTR reference.');
        return;
      }
      toast('Payment reference recorded as Pending Verification. Your plan activates once verified.');
      setCheckoutState(null);
      setSelectedPlanId(null);
      await loadTransactions();
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: string) => {
    const s = String(status || '').toLowerCase();
    if (s === 'paid' || s === 'captured' || s === 'waived_promotional') {
      return <span className="badge green" style={{ fontSize: '10.5px' }}>{s === 'waived_promotional' ? 'Waived / Active' : 'Paid & Verified'}</span>;
    }
    if (s === 'pending_verification' || s === 'pending_payment' || s === 'created' || s === 'processing') {
      return <span className="badge amber" style={{ fontSize: '10.5px' }}>{s.replaceAll('_', ' ')}</span>;
    }
    return <span className="badge red" style={{ fontSize: '10.5px' }}>{s || 'failed'}</span>;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1160px', margin: '0 auto' }}>
      {/* Header */}
      <div className="card" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <CreditCard size={18} style={{ color: '#1769AA' }} />
            <h1 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--text-primary, #172B4D)' }}>
              Workspace Subscriptions &amp; Billing
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary, #526579)' }}>
            Select a plan, review taxes &amp; order summary, and activate entitlements only upon server-verified payment.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="badge blue" style={{ fontSize: '11px', fontWeight: 700 }}>
            Active Plan: {(user?.plan || 'trial').toUpperCase()}
          </span>
          <div style={{ display: 'inline-flex', background: 'var(--surface-recessed, #F1F5F9)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-default, #E2E8F0)' }}>
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              style={{
                padding: '5px 12px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                background: billingCycle === 'monthly' ? '#1769AA' : 'transparent',
                color: billingCycle === 'monthly' ? '#FFFFFF' : '#344563',
              }}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              style={{
                padding: '5px 12px',
                borderRadius: '6px',
                border: 'none',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                background: billingCycle === 'annual' ? '#1769AA' : 'transparent',
                color: billingCycle === 'annual' ? '#FFFFFF' : '#344563',
              }}
            >
              Annual (Save 17%)
            </button>
          </div>
          <Link href="/profile" className="btn secondary sm" style={{ fontSize: '11px' }}>
            Back to Profile
          </Link>
        </div>
      </div>

      {/* Plan Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
        {PLAN_ORDER.map((planId) => {
          const plan = AUTHORITATIVE_SUBSCRIPTION_CATALOG[planId];
          const isCurrent = planId === currentCatalogId;
          const displayPrice = computePlanPriceINR(plan.basePriceINR);
          const features = PLAN_FEATURES[planId] || [];
          return (
            <div
              key={planId}
              className="card"
              style={{
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                border: isCurrent ? '1.5px solid #1769AA' : '1px solid var(--border-default, #E5EAF0)',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ fontSize: '14px', color: 'var(--text-primary, #172B4D)' }}>{plan.title}</strong>
                  {isCurrent && <span className="badge blue" style={{ fontSize: '10px' }}>CURRENT</span>}
                </div>
                <div style={{ margin: '10px 0 6px', fontSize: '24px', fontWeight: 800, color: '#1769AA' }}>
                  ₹{displayPrice.toLocaleString('en-IN')}
                  <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-secondary, #526579)' }}>
                    {' '}/ {billingCycle === 'annual' ? 'year' : `${plan.durationDays} days`}
                  </span>
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '11.5px', color: 'var(--text-secondary, #526579)', lineHeight: 1.45 }}>
                  {plan.description}
                </p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {features.map((feat) => (
                    <li key={feat} style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '11.5px', color: 'var(--text-primary, #243447)' }}>
                      <CheckCircle2 size={13} style={{ color: '#16A34A', flexShrink: 0, marginTop: '2px' }} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || submitting || plan.basePriceINR === 0}
                onClick={() => handleInitiateUpgrade(planId)}
                className={isCurrent ? 'btn secondary sm' : 'btn primary sm'}
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  minHeight: '38px',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              >
                {isCurrent ? (
                  'Current Active Plan'
                ) : plan.basePriceINR === 0 ? (
                  'Base Trial Tier'
                ) : (
                  <>
                    <span>Upgrade Subscription</span>
                    <ArrowRight size={13} />
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Security & Verification Notice */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11.5px', color: 'var(--text-secondary, #344563)' }}>
        <Lock size={15} style={{ color: '#1769AA', flexShrink: 0 }} />
        <span>
          <strong>Strict Payment Verification Policy:</strong> Initiating checkout records a <em>Pending Payment</em> order. Plan entitlements activate only after independent server-side cryptographic signature or webhook confirmation.
        </span>
      </div>

      {/* Transaction History */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Receipt size={16} style={{ color: '#1769AA' }} />
            <h2 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>Subscription &amp; Payment Ledger</h2>
          </div>
          <button type="button" className="btn secondary sm" onClick={loadTransactions} style={{ fontSize: '11px' }}>
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {loadingTx ? (
          <p style={{ fontSize: '12px', color: 'var(--text-secondary, #526579)' }}>Loading payment records…</p>
        ) : transactions.length === 0 ? (
          <p style={{ fontSize: '12px', color: 'var(--text-secondary, #526579)', margin: 0 }}>
            No subscription payment transactions recorded yet.
          </p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-default, #E5EAF0)', textAlign: 'left', color: 'var(--text-secondary, #526579)' }}>
                  <th style={{ padding: '8px' }}>Order / Ref</th>
                  <th style={{ padding: '8px' }}>Plan / Item</th>
                  <th style={{ padding: '8px' }}>Amount</th>
                  <th style={{ padding: '8px' }}>Gateway</th>
                  <th style={{ padding: '8px' }}>Status</th>
                  <th style={{ padding: '8px' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx.id} style={{ borderBottom: '1px solid var(--border-subtle, #F1F5F9)' }}>
                    <td style={{ padding: '8px', fontFamily: 'monospace', fontSize: '11px' }}>{tx.order_id}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{tx.item_title || tx.plan_id}</td>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{tx.currency} {Number(tx.amount || 0).toLocaleString('en-IN')}</td>
                    <td style={{ padding: '8px' }}>{tx.gateway}</td>
                    <td style={{ padding: '8px' }}>{statusBadge(tx.status)}</td>
                    <td style={{ padding: '8px', fontSize: '11px', color: 'var(--text-secondary, #526579)' }}>
                      {tx.created_at ? new Date(tx.created_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Checkout Modal */}
      {checkoutState && (
        <Modal
          isOpen={Boolean(checkoutState)}
          onClose={() => setCheckoutState(null)}
          title="Complete Subscription Payment"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '12.5px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--surface-recessed, #F8FAFC)', border: '1px solid var(--border-default, #E2E8F0)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span>Order Reference:</span>
                <strong style={{ fontFamily: 'monospace' }}>{checkoutState.orderId}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span>Plan:</span>
                <strong>{checkoutState.quote?.itemTitle}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#1769AA', fontWeight: 800, borderTop: '1px solid #E2E8F0', paddingTop: '8px', marginTop: '6px' }}>
                <span>Total Payable:</span>
                <span>{checkoutState.currency} {checkoutState.displayAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {checkoutState.gatewayReady && (
              <button
                type="button"
                className="btn primary"
                disabled={submitting}
                onClick={handleRazorpayCheckout}
                style={{ width: '100%', justifyContent: 'center', fontWeight: 700 }}
              >
                <CreditCard size={15} /> Pay Securely via Razorpay
              </button>
            )}

            <form onSubmit={handleSubmitUtr} style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border-default, #E2E8F0)', paddingTop: '12px' }}>
              <label style={{ fontSize: '11.5px', fontWeight: 600 }}>
                Bank Transfer / UPI UTR Reference (Pending Admin Verification)
              </label>
              <input
                className="input"
                placeholder="Enter 12-digit UTR or bank transaction ID"
                value={utrRef}
                onChange={(e) => setUtrRef(e.target.value)}
              />
              <button type="submit" className="btn secondary" disabled={submitting} style={{ justifyContent: 'center' }}>
                {submitting ? 'Submitting…' : 'Submit UTR for Verification'}
              </button>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
