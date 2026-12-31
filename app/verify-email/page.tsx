'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Mail,
  RefreshCw,
  Clock,
  Building2,
  Lock,
  Headphones,
  KeyRound,
} from 'lucide-react';

interface VerifiedUserData {
  uid: string;
  email: string;
  displayName: string;
  company: string;
  companyId: string;
  role: string;
  status: string;
  email_verified: boolean;
}

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const emailParam = searchParams.get('email') || '';

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<VerifiedUserData | null>(null);
  const [isAlreadyVerified, setIsAlreadyVerified] = useState(false);

  // Error page tab: 'otp' | 'resend'
  const [errorTab, setErrorTab] = useState<'otp' | 'resend'>('otp');

  // OTP verification state
  const [otpEmail, setOtpEmail] = useState(emailParam);
  const [otpCode, setOtpCode] = useState('');
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  // Resend Verification Email state
  const [resendEmail, setResendEmail] = useState(emailParam);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Countdown timer for resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setErrorCode('TOKEN_MISSING');
      setMessage('No verification security token was provided. Please use the direct link sent to your corporate email.');
      return;
    }

    async function verify() {
      try {
        const res = await fetch(
          `/api/auth/verify-email?token=${encodeURIComponent(token!)}${emailParam ? `&email=${encodeURIComponent(emailParam)}` : ''}`
        );
        const data = await res.json();

        if (res.ok && data.success) {
          setStatus('success');
          setIsAlreadyVerified(Boolean(data.alreadyVerified));
          setMessage(
            data.alreadyVerified
              ? 'Your corporate email address is verified and your workspace is fully active.'
              : data.message || 'Your corporate credentials have been successfully authenticated.'
          );
          if (data.user) {
            setVerifiedUser(data.user);
          }
        } else {
          // If token was already used but user is active
          if (data.code === 'TOKEN_ALREADY_USED' && data.user?.email_verified) {
            setStatus('success');
            setIsAlreadyVerified(true);
            setMessage('Your corporate account is already verified and active.');
            setVerifiedUser(data.user);
          } else {
            setStatus('error');
            setErrorCode(data.code || 'VERIFICATION_FAILED');
            setMessage(data.error || 'This verification link is invalid or has expired (links remain active for 15 minutes).');
            if (data.user) {
              setVerifiedUser(data.user);
            }
          }
        }
      } catch {
        setStatus('error');
        setErrorCode('NETWORK_ERROR');
        setMessage('Network error while validating your verification link. Please check your internet connection.');
      }
    }

    verify();
  }, [token, emailParam]);

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);

    const email = otpEmail.trim().toLowerCase();
    const code = otpCode.trim();

    if (!email || !email.includes('@')) {
      setOtpError('Please enter your registered corporate email address.');
      return;
    }
    if (!code || code.length !== 6 || !/^\d{6}$/.test(code)) {
      setOtpError('Please enter the 6-digit verification code from your email.');
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: code, email }),
      });
      const data = await res.json();
      setIsVerifyingOtp(false);

      if (res.ok && data.success) {
        setStatus('success');
        setIsAlreadyVerified(false);
        setMessage(data.message || 'Your email has been successfully verified!');
        if (data.user) setVerifiedUser(data.user);
      } else {
        setOtpError(data.error || 'Invalid or expired OTP code. Please request a new verification email.');
      }
    } catch {
      setIsVerifyingOtp(false);
      setOtpError('Network error. Please check your connection and try again.');
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendMessage(null);
    setResendError(null);

    const targetEmail = resendEmail.trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setResendError('Please enter a valid corporate email address.');
      return;
    }

    setIsResending(true);
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json();
      setIsResending(false);

      if (res.ok && data.success) {
        setResendMessage(data.message || `A new verification link and OTP valid for 15 minutes has been sent to ${targetEmail}.`);
        setResendCooldown(60);
        // Auto-switch to OTP tab so user can immediately enter their fresh code
        setOtpEmail(targetEmail);
        setOtpCode('');
        setOtpError(null);
        setTimeout(() => setErrorTab('otp'), 1500);
      } else {
        setResendError(data.error || 'Failed to resend verification link. Please try again or contact support.');
        if (data.retryAfterSeconds) {
          setResendCooldown(data.retryAfterSeconds);
        }
      }
    } catch {
      setIsResending(false);
      setResendError('Network error while requesting a new verification email.');
    }
  };

  const handleProceedToWorkspace = () => {
    // Navigate directly into feeds workspace with full session activation
    window.location.href = '/feeds';
  };


  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--surface-primary, #FFFFFF)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '560px',
          background: 'var(--surface-primary, #FFFFFF)',
          borderRadius: '16px',
          border: '1px solid var(--border-subtle, #E5E7EB)',
          boxShadow: 'none',
          padding: '44px 36px',
          textAlign: 'center',
        }}
      >
        {/* Brand Header */}
        <div style={{ marginBottom: '28px' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              textDecoration: 'none',
              marginBottom: '12px',
            }}
          >
            <img
              src="/ART/LOGOS/fr8x.svg"
              alt="FR8X"
              style={{
                width: '32px',
                height: '32px',
                margin: '0 auto 4px',
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <div
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 'bold',
                color: 'var(--accent-primary, #006B68)',
                letterSpacing: '0.04em',
                lineHeight: 1,
                textTransform: 'uppercase',
              }}
            >
              FR8X
            </div>
            <div
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.14em',
                color: 'var(--text-secondary, #64748B)',
                marginTop: '5px',
              }}
            >
              FR8X Freight Platform
            </div>
          </Link>
        </div>

        {/* LOADING STATE */}
        {status === 'loading' && (
          <div style={{ padding: '36px 0' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: 'var(--surface-secondary, #F9FAFB)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 20px',
              }}
            >
              <Loader2 className="animate-spin" size={34} color="#0284c7" />
            </div>
            <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 8px' }}>
              Authenticating Security Token...
            </h2>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: 0, lineHeight: 1.5 }}>
              Validating single-use cryptographic credentials and provisioning your enterprise freight workspace.
            </p>
          </div>
        )}

        {/* SUCCESS / MATURE EXECUTIVE WELCOME STATE */}
        {status === 'success' && (
          <div style={{ textAlign: 'left' }}>
            {/* Status Pill */}
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  borderRadius: '20px',
                  backgroundColor: '#ecfdf5',
                  color: '#059669',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                }}
              >
                <ShieldCheck size={16} /> Certified Enterprise Partner
              </span>
            </div>

            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h1
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 800,
                  color: 'var(--text-primary, #1F2937)',
                  letterSpacing: '-0.02em',
                  margin: '0 0 10px 0',
                  lineHeight: 1.3,
                }}
              >
                {isAlreadyVerified
                  ? 'Welcome Back to FR8X Enterprise'
                  : 'Email Verified · Welcome to FR8X'}
              </h1>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6, margin: 0 }}>
                {verifiedUser ? (
                  <>
                    Your corporate credentials for <strong>{verifiedUser.displayName}</strong> at{' '}
                    <strong>{verifiedUser.company}</strong> are authenticated. Your organization workspace is
                    active and provisioned for live freight operations.
                  </>
                ) : (
                  message
                )}
              </p>
            </div>

            {/* Enterprise Verified Credentials Dossier */}
            <div
              style={{
                backgroundColor: 'var(--surface-secondary, #F9FAFB)',
                border: '1px solid var(--border-subtle, #E5E7EB)',
                borderRadius: '12px',
                padding: '20px 22px',
                marginBottom: '26px',
              }}
            >
              <div
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  color: 'var(--text-secondary, #64748B)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Building2 size={14} color="#0284c7" /> Enterprise Organization Dossier
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                <div>
                  <div style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', marginBottom: '2px' }}>Organization</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary, #1F2937)' }}>
                    {verifiedUser?.company || 'Company not provided'}
                  </div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', marginBottom: '2px' }}>Corporate Email</div>
                  <div
                    style={{
                      fontWeight: 600,
                      color: 'var(--text-primary, #1F2937)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    {verifiedUser?.email || emailParam} <CheckCircle2 size={14} color="#16a34a" />
                  </div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', marginBottom: '2px' }}>Workspace Access</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary, #1F2937)', textTransform: 'capitalize' }}>
                    {verifiedUser?.role ? verifiedUser.role.replace('_', ' ') : 'Corporate Admin'}
                  </div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', marginBottom: '2px' }}>Security Session</div>
                  <div
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent-primary, #006B68)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Lock size={12} /> Authenticated
                  </div>
                </div>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              onClick={handleProceedToWorkspace}
              style={{
                width: '100%',
                height: '48px',
                borderRadius: '10px',
                background: '#0284c7',
                color: '#ffffff',
                border: 'none',
                fontWeight: 600,
                fontSize: 'var(--fr8x-font-size, 13px)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: 'none',
                transition: 'all 0.15s ease',
              }}
            >
              Enter Enterprise Freight Workspace <ArrowRight size={18} />
            </button>

            {/* Concierge & Relationship Desk Box */}
            <div
              style={{
                marginTop: '24px',
                padding: '16px 18px',
                backgroundColor: 'var(--surface-primary, #FFFFFF)',
                border: '1px solid var(--border-subtle, #E5E7EB)',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
              }}
            >
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--surface-secondary, #F9FAFB)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              >
                <Headphones size={17} color="#0284c7" />
              </div>
              <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Dedicated Corporate Partner Desk:</strong> Need custom rate
                matrix integrations, carrier bidding setups, or team member invitations? Contact your dedicated
                operations manager at{' '}
                <a href="mailto:support@fr8x.in" style={{ color: 'var(--accent-primary, #006B68)', textDecoration: 'none', fontWeight: 600 }}>
                  support@fr8x.in
                </a>
                .
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <Link
                href="/login"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', textDecoration: 'none', fontWeight: 500 }}
              >
                Sign in with another corporate account &rarr;
              </Link>
            </div>
          </div>
        )}

        {/* ERROR / EXPIRED STATE */}
        {status === 'error' && (
          <div>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.1)',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <AlertCircle size={34} />
            </div>

            <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 8px', textAlign: 'center' }}>
              {errorCode === 'TOKEN_EXPIRED'
                ? 'Verification Link Expired'
                : errorCode === 'TOKEN_ALREADY_USED'
                ? 'Link Already Used'
                : errorCode === 'TOKEN_MISSING'
                ? 'Enter Your Verification Code'
                : 'Verification Notice'}
            </h2>

            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.5, margin: '0 0 20px', textAlign: 'center' }}>
              {errorCode === 'TOKEN_MISSING'
                ? 'Use the 6-digit OTP from your email, or request a fresh link below.'
                : message}
            </p>

            {/* Tab switcher */}
            <div
              style={{
                display: 'flex',
                background: 'var(--surface-secondary, #F9FAFB)',
                borderRadius: '10px',
                padding: '4px',
                marginBottom: '16px',
                gap: '4px',
              }}
            >
              {[
                { id: 'otp' as const, label: 'Enter OTP Code', icon: <KeyRound size={14} /> },
                { id: 'resend' as const, label: 'Resend Link', icon: <Mail size={14} /> },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setErrorTab(tab.id)}
                  style={{
                    flex: 1,
                    height: '36px',
                    borderRadius: '7px',
                    border: 'none',
                    background: errorTab === tab.id ? '#ffffff' : 'transparent',
                    color: errorTab === tab.id ? '#0284c7' : '#64748b',
                    fontWeight: errorTab === tab.id ? 700 : 500,
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    boxShadow: 'none',
                    transition: 'all 0.15s ease',
                  }}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* OTP Tab */}
            {errorTab === 'otp' && (
              <div
                style={{
                  background: 'var(--surface-secondary, #F9FAFB)',
                  border: '1px solid var(--border-subtle, #E5E7EB)',
                  borderRadius: '12px',
                  padding: '20px',
                  textAlign: 'left',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <KeyRound size={16} color="#0284c7" />
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>
                    Verify with 6-Digit OTP
                  </span>
                </div>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '0 0 14px 0', lineHeight: 1.5 }}>
                  Enter the 6-digit code from your verification email (valid for 15 minutes).
                </p>

                <form onSubmit={handleOtpVerify}>
                  <div style={{ marginBottom: '10px' }}>
                    <input
                      type="email"
                      value={otpEmail}
                      onChange={(e) => setOtpEmail(e.target.value)}
                      placeholder="Your registered email (e.g. name@company.com)"
                      required
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-default, #D9DEE5)',
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        outline: 'none',
                        boxSizing: 'border-box',
                        background: 'var(--surface-primary, #FFFFFF)',
                      }}
                    />
                  </div>
                  <div style={{ marginBottom: '12px' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit code e.g. 476582"
                      required
                      style={{
                        width: '100%',
                        height: '48px',
                        padding: '0 14px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-default, #D9DEE5)',
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        fontWeight: 700,
                        letterSpacing: '0.18em',
                        outline: 'none',
                        boxSizing: 'border-box',
                        background: 'var(--surface-primary, #FFFFFF)',
                        textAlign: 'center',
                      }}
                    />
                  </div>

                  {otpError && (
                    <div
                      style={{
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        color: '#b91c1c',
                        background: '#fee2e2',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        marginBottom: '12px',
                      }}
                    >
                      {otpError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isVerifyingOtp || otpCode.length !== 6}
                    style={{
                      width: '100%',
                      height: '44px',
                      borderRadius: '8px',
                      background: otpCode.length === 6 ? '#0284c7' : '#94a3b8',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 600,
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      cursor: otpCode.length === 6 ? 'pointer' : 'not-allowed',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    {isVerifyingOtp ? (
                      <><Loader2 className="animate-spin" size={16} /> Verifying...</>
                    ) : (
                      <><ShieldCheck size={16} /> Verify Account</>
                    )}
                  </button>
                </form>

                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '12px 0 0', textAlign: 'center' }}>
                  OTP expired?{' '}
                  <button
                    onClick={() => setErrorTab('resend')}
                    style={{ background: 'none', border: 'none', color: 'var(--accent-primary, #006B68)', fontWeight: 600, cursor: 'pointer', fontSize: 'var(--fr8x-font-size, 13px)', padding: 0 }}
                  >
                    Request a new one →
                  </button>
                </p>
              </div>
            )}

            {/* Resend Tab */}
            {errorTab === 'resend' && (
              <div
                style={{
                  background: 'var(--surface-secondary, #F9FAFB)',
                  border: '1px solid var(--border-subtle, #E5E7EB)',
                  borderRadius: '12px',
                  padding: '20px',
                  textAlign: 'left',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <Mail size={16} color="#0284c7" />
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>
                    Request Fresh Verification Email
                  </span>
                </div>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '0 0 14px 0', lineHeight: 1.45 }}>
                  Enter your registered corporate email to receive a new verification link and OTP (valid 15 min).
                </p>

                <form onSubmit={handleResend}>
                  <div style={{ marginBottom: '12px' }}>
                    <input
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-default, #D9DEE5)',
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        outline: 'none',
                        boxSizing: 'border-box',
                        background: 'var(--surface-primary, #FFFFFF)',
                      }}
                    />
                  </div>

                  {resendError && (
                    <div
                      style={{
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        color: '#b91c1c',
                        background: '#fee2e2',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        marginBottom: '12px',
                      }}
                    >
                      {resendError}
                    </div>
                  )}

                  {resendMessage && (
                    <div
                      style={{
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        color: '#15803d',
                        background: '#dcfce7',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        marginBottom: '12px',
                      }}
                    >
                      {resendMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isResending || resendCooldown > 0}
                    style={{
                      width: '100%',
                      height: '42px',
                      borderRadius: '8px',
                      background: resendCooldown > 0 ? '#94a3b8' : '#0284c7',
                      color: '#ffffff',
                      border: 'none',
                      fontWeight: 600,
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    {isResending ? (
                      <><Loader2 className="animate-spin" size={16} /> Sending...</>
                    ) : resendCooldown > 0 ? (
                      <><Clock size={16} /> Resend in {resendCooldown}s</>
                    ) : (
                      <><RefreshCw size={16} /> Resend Verification Email</>
                    )}
                  </button>
                </form>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px' }}>
              <Link
                href="/login"
                style={{
                  flex: 1,
                  height: '42px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '8px',
                  border: '1px solid var(--border-default, #D9DEE5)',
                  background: 'var(--surface-primary, #FFFFFF)',
                  color: 'var(--text-primary, #1F2937)',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Sign In
              </Link>
              <Link
                href="/register"
                style={{
                  flex: 1,
                  height: '42px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '8px',
                  background: '#0ea5e9',
                  color: '#ffffff',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Register Account
              </Link>
            </div>
          </div>
        )}

        <div style={{ textAlign: 'center', marginTop: '28px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
          Protected by FR8X Cryptographic Authority &bull; password@fr8x.in &bull; support@fr8x.in
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--surface-secondary, #F9FAFB)',
          }}
        >
          <Loader2 className="animate-spin" size={32} color="#0284c7" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
