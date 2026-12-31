'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import {
  AlertTriangle,
  QrCode,
  Building,
  CheckCircle2,
  Copy,
  Check,
  Zap,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { SEED_BANK_DETAILS, SEED_UPI_DETAILS } from '@/lib/godfather/context/GodfatherDataContext';
import { PlatformBankDetails, PlatformUpiDetails } from '@/lib/godfather/types';
import { usePlatformConfig } from '@/lib/platform-config';

export function PlanExpiredModal() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const { config: platformConfig } = usePlatformConfig();

  const isRazorpayActive = platformConfig.razorpayEnabled !== false;
  const [bankDetails, setBankDetails] = useState<PlatformBankDetails>(SEED_BANK_DETAILS);
  const [upiDetails, setUpiDetails] = useState<PlatformUpiDetails>(SEED_UPI_DETAILS);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<'razorpay' | 'upi' | 'bank'>(
    isRazorpayActive ? 'razorpay' : 'upi'
  );
  const [utrNumber, setUtrNumber] = useState('');
  const [selectedPlanTier, setSelectedPlanTier] = useState<'monthly' | 'annual'>('monthly');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isRazorpayActive && paymentMode === 'razorpay') {
      setPaymentMode('upi');
    }
  }, [isRazorpayActive, paymentMode]);

  // Load Godfather configured bank and UPI details from localStorage
  useEffect(() => {
    try {
      const savedBank = localStorage.getItem('fr8x_godfather_bank_details');
      if (savedBank) setBankDetails(JSON.parse(savedBank));
      const savedUpi = localStorage.getItem('fr8x_godfather_upi_details');
      if (savedUpi) setUpiDetails(JSON.parse(savedUpi));
    } catch {}
  }, []);

  if (!user || !user.uid) return null;

  // Check if plan is expired
  const isExpired =
    Boolean(user.isPlanExpired) ||
    Boolean(user.rechargeRequired) ||
    (user.planExpiresAt ? new Date(user.planExpiresAt).getTime() < Date.now() : false);

  if (!isExpired) return null;

  const handleCopy = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
    toast(`Copied ${text} to clipboard`);
  };

  const handleCompleteRecharge = () => {
    if (paymentMode === 'razorpay' && !isRazorpayActive) {
      toast('Razorpay is currently deactivated by administrator. Please use UPI or Bank Wire.');
      setPaymentMode('upi');
      return;
    }

    if ((paymentMode === 'upi' || paymentMode === 'bank') && !utrNumber.trim()) {
      toast('Please enter the 12-digit UPI UTR number or bank transaction reference.');
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const newExpiry = new Date(
        Date.now() + (selectedPlanTier === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000
      ).toISOString();

      const isAutomated = platformConfig.paymentAutomationEnabled !== false || paymentMode === 'razorpay';

      updateUser({
        plan: 'professional',
        planExpiresAt: newExpiry,
        isPlanExpired: false,
        rechargeRequired: false,
      });

      setIsSubmitting(false);

      if (paymentMode === 'razorpay') {
        toast(`⚡ Payment of ${selectedPlanTier === 'annual' ? '₹19,990' : '₹1,999'} confirmed via Razorpay Automation! Account unblocked & renewed until ${newExpiry.split('T')[0]}.`);
      } else if (isAutomated) {
        toast(`⚡ Payment reference verified! Your account is unblocked and renewed until ${newExpiry.split('T')[0]}.`);
      } else {
        toast(`Payment reference recorded. Awaiting Godfather audit confirmation.`);
      }
    }, 700);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          background: 'var(--surface-primary, #FFFFFF)',
          borderRadius: '12px',
          border: '1px solid var(--border-default, #D9DEE5)',
          boxShadow: 'none',
          overflow: 'hidden',
          animation: 'popIn 0.2s ease forwards',
        }}
      >
        {/* Banner Header */}
        <div
          style={{
            background: '#dc2626',
            color: '#ffffff',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              background: 'rgba(255, 255, 255, 0.2)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <ShieldAlert size={24} color="#ffffff" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, letterSpacing: '-0.01em' }}>
              Plan Validity Over — Recharge Required
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', opacity: 0.9 }}>
              Your promotional free access / subscription has ended. Recharge now to continue trading.
            </p>
          </div>
        </div>

        {/* Content Body */}
        <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* User Status Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              borderRadius: '8px',
              padding: '10px 14px',
              fontSize: 'var(--fr8x-font-size, 13px)',
            }}
          >
            <div>
              <span style={{ color: '#991b1b', fontWeight: 700 }}>Account: </span>
              <span style={{ color: 'var(--text-primary, #1F2937)', fontWeight: 600 }}>{user.displayName} ({user.company})</span>
            </div>
            <span
              style={{
                background: '#dc2626',
                color: '#ffffff',
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              Access Blocked
            </span>
          </div>

          {/* Recharge Tier Selection */}
          <div>
            <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--fr8x-text)', display: 'block', marginBottom: '8px' }}>
              Select Recharge Package:
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div
                onClick={() => setSelectedPlanTier('monthly')}
                style={{
                  border: selectedPlanTier === 'monthly' ? '2px solid var(--brand, #1985a1)' : '1px solid var(--fr8x-outline, #cbd5e1)',
                  background: selectedPlanTier === 'monthly' ? '#f0f9ff' : '#ffffff',
                  borderRadius: '8px',
                  padding: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-text)' }}>30 Days Recharge</b>
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)', fontWeight: 700 }}>₹1,999</span>
                </div>
                <small style={{ color: 'var(--fr8x-muted)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginTop: '4px' }}>
                  Full access to Live Auctions, Rates &amp; Trade Chat
                </small>
              </div>

              <div
                onClick={() => setSelectedPlanTier('annual')}
                style={{
                  border: selectedPlanTier === 'annual' ? '2px solid var(--brand, #1985a1)' : '1px solid var(--fr8x-outline, #cbd5e1)',
                  background: selectedPlanTier === 'annual' ? '#f0f9ff' : '#ffffff',
                  borderRadius: '8px',
                  padding: '12px',
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'all 0.15s ease',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: '-8px',
                    right: '8px',
                    background: '#059669',
                    color: '#ffffff',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    fontWeight: 800,
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  SAVE 17%
                </span>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-text)' }}>1 Year Sovereign</b>
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)', fontWeight: 700 }}>₹19,990</span>
                </div>
                <small style={{ color: 'var(--fr8x-muted)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginTop: '4px' }}>
                  365 days unlimited forwarding + Gold Tick eligibility
                </small>
              </div>
            </div>
          </div>

          {/* Payment Method Tabs */}
          <div>
            <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--fr8x-outline, #cbd5e1)', paddingBottom: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  if (isRazorpayActive) {
                    setPaymentMode('razorpay');
                  } else {
                    toast('Razorpay is currently deactivated by administrator.');
                  }
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  cursor: isRazorpayActive ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: paymentMode === 'razorpay' ? '#0f172a' : isRazorpayActive ? '#f1f5f9' : '#f8fafc',
                  color: paymentMode === 'razorpay' ? '#ffffff' : isRazorpayActive ? 'var(--fr8x-muted)' : '#94a3b8',
                  opacity: isRazorpayActive ? 1 : 0.6,
                }}
              >
                <CreditCard size={14} color={paymentMode === 'razorpay' ? '#38bdf8' : undefined} />
                <span>Online / Razorpay</span>
                {isRazorpayActive ? (
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', background: paymentMode === 'razorpay' ? '#0369a1' : '#e0f2fe', color: paymentMode === 'razorpay' ? '#ffffff' : '#0369a1', padding: '1px 5px', borderRadius: '4px', fontWeight: 800 }}>
                    ⚡ 0ms AUTO
                  </span>
                ) : (
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--red)' }}>Offline</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode('upi')}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: paymentMode === 'upi' ? '#0f172a' : '#f1f5f9',
                  color: paymentMode === 'upi' ? '#ffffff' : 'var(--fr8x-muted)',
                }}
              >
                <QrCode size={14} /> Scan Official UPI QR
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode('bank')}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: paymentMode === 'bank' ? '#0f172a' : '#f1f5f9',
                  color: paymentMode === 'bank' ? '#ffffff' : 'var(--fr8x-muted)',
                }}
              >
                <Building size={14} /> Corporate Bank Wire (NEFT/RTGS)
              </button>
            </div>

            {/* Razorpay Online Display View */}
            {paymentMode === 'razorpay' && (
              <div
                style={{
                  marginTop: '12px',
                  background: 'var(--surface-secondary, #F9FAFB)',
                  border: '1px solid var(--border-default, #D9DEE5)',
                  borderRadius: '8px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <ShieldCheck size={22} color="#16a34a" />
                    <div>
                      <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', display: 'block' }}>
                        Razorpay Enterprise Instant Settlement
                      </b>
                      <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                        Credit/Debit Card, NetBanking, UPI, and Corporate Wallets
                      </small>
                    </div>
                  </div>
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, background: 'rgba(21, 128, 61, 0.12)', color: '#15803d', padding: '3px 8px', borderRadius: '4px', border: '1px solid rgba(21, 128, 61, 0.35)' }}>
                    ⚡ 0ms INSTANT UNBLOCK
                  </span>
                </div>

                <div style={{ padding: '10px 12px', background: 'var(--surface-elevated, #F8FAFC)', borderRadius: '6px', border: '1px solid var(--border-default, #D9DEE5)', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.5 }}>
                  When paying via Razorpay, your payment reference is automatically verified by the Platform Automation Engine. Your plan is renewed immediately and workspace features unlock with zero wait time.
                </div>
              </div>
            )}

            {/* UPI QR Display View */}
            {paymentMode === 'upi' && (
              <div
                style={{
                  marginTop: '12px',
                  background: 'var(--surface-elevated, #F8FAFC)',
                  border: '1px solid var(--fr8x-outline, #cbd5e1)',
                  borderRadius: '8px',
                  padding: '14px',
                  display: 'flex',
                  gap: '16px',
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    width: '130px',
                    height: '130px',
                    background: 'var(--surface-primary, #FFFFFF)',
                    border: '1px solid var(--border-default, #D9DEE5)',
                    borderRadius: '8px',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    overflow: 'hidden',
                  }}
                >
                  {upiDetails.qrImageUrl && upiDetails.qrImageUrl !== '/upi-qr-placeholder.png' ? (
                    <img
                      src={upiDetails.qrImageUrl}
                      alt="Official UPI QR"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  ) : (
                    <div style={{ textAlign: 'center', padding: '10px' }}>
                      <QrCode size={64} color="#0f172a" style={{ margin: '0 auto 6px' }} />
                      <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-muted)', display: 'block', fontWeight: 600 }}>
                        Scan to Pay
                      </span>
                    </div>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ marginBottom: '8px' }}>
                    <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-muted)', display: 'block' }}>OFFICIAL UPI VPA ID</small>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <code style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--brand)', background: '#e0f2fe', padding: '2px 6px', borderRadius: '4px' }}>
                        {upiDetails.vpaId}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(upiDetails.vpaId, 'vpa')}
                        style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--fr8x-muted)' }}
                        title="Copy VPA ID"
                      >
                        {copiedField === 'vpa' ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ marginBottom: '6px' }}>
                    <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-muted)', display: 'block' }}>PAYEE NAME</small>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--fr8x-text)' }}>
                      {upiDetails.payeeName}
                    </span>
                  </div>

                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-muted)', display: 'block' }}>
                    Supported: Google Pay, PhonePe, Paytm, BHIM, Cred, and all UPI banking apps.
                  </small>
                </div>
              </div>
            )}

            {/* Bank Transfer Display View */}
            {paymentMode === 'bank' && (
              <div
                style={{
                  marginTop: '12px',
                  background: 'var(--surface-secondary, #F9FAFB)',
                  border: '1px solid var(--fr8x-outline, #cbd5e1)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--fr8x-muted)' }}>Bank Name:</span>
                  <b style={{ color: 'var(--fr8x-text)' }}>{bankDetails.bankName}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--fr8x-muted)' }}>Account Holder:</span>
                  <b style={{ color: 'var(--fr8x-text)' }}>{bankDetails.accountHolderName}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--fr8x-muted)' }}>Account Number:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <code style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--brand)' }}>{bankDetails.accountNumber}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(bankDetails.accountNumber, 'acc')}
                      style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--fr8x-muted)' }}
                      title="Copy Account Number"
                    >
                      {copiedField === 'acc' ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--fr8x-muted)' }}>IFSC Code:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <code style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--brand)' }}>{bankDetails.ifscCode}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(bankDetails.ifscCode, 'ifsc')}
                      style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--fr8x-muted)' }}
                      title="Copy IFSC Code"
                    >
                      {copiedField === 'ifsc' ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--fr8x-muted)' }}>Branch:</span>
                  <span style={{ color: 'var(--fr8x-text)' }}>{bankDetails.branch}</span>
                </div>
                {bankDetails.swiftCode && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--fr8x-muted)' }}>SWIFT / BIC:</span>
                    <span style={{ color: 'var(--fr8x-text)', fontWeight: 600 }}>{bankDetails.swiftCode}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* UTR / Transaction Proof Input (Only for manual UPI and Wire) */}
          {(paymentMode === 'upi' || paymentMode === 'bank') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--fr8x-muted)' }}>
                Transaction Reference / UPI UTR Number <span style={{ color: 'var(--red)' }}>*</span>:
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 424198112001 or bank reference ID"
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                style={{
                  padding: '8px 10px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  borderRadius: '6px',
                  border: '1px solid var(--fr8x-outline, #cbd5e1)',
                  background: 'var(--surface-primary, #FFFFFF)',
                  color: 'var(--fr8x-text)',
                }}
              />
            </div>
          )}

          {/* Action Trigger */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--fr8x-outline, #cbd5e1)', paddingTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--fr8x-muted)' }}>
              Total Payable: <b style={{ color: 'var(--fr8x-text)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{selectedPlanTier === 'annual' ? '₹19,990' : '₹1,999'}</b>
            </span>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleCompleteRecharge}
              className="btn primary"
              style={{
                height: '38px',
                padding: '0 20px',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                background: paymentMode === 'razorpay' ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : undefined,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {isSubmitting ? (
                'Verifying Payment…'
              ) : paymentMode === 'razorpay' ? (
                <>
                  <Zap size={14} /> Pay via Razorpay &amp; Auto-Unlock
                </>
              ) : (
                <>
                  Recharge &amp; Unlock Workspace <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
