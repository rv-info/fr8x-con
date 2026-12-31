'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  ChevronRight,
  X,
  HelpCircle,
  Send,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { createClient } from '@/lib/supabase/client';

export default function DedicatedGodfatherLoginPage() {
  const router = useRouter();
  const { validateCredentials, loginOperator, logoutOperator, loadRememberedOperator, rememberOperator, forgetOperator } = useGodfatherAuth();

  const [mode, setMode] = useState<'login' | 'first_login_otp' | 'change_initial_password' | 'forgot' | 'success'>('login');
  const [email, setEmail] = useState('tech@fr8x.in');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);

  const [errorMessage, setErrorMessage] = useState('');
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [targetNextUrl, setTargetNextUrl] = useState<string>('/godfather');
  const [activeSession, setActiveSession] = useState<{ email: string; role: string; displayName?: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // First-login OTP challenge state
  const [firstLoginChallengeToken, setFirstLoginChallengeToken] = useState('');
  const [firstLoginOtp, setFirstLoginOtp] = useState('');
  const [firstLoginCountdown, setFirstLoginCountdown] = useState(300);

  // Mandatory initial password change state
  const [initialNewPassword, setInitialNewPassword] = useState('');
  const [initialConfirmPassword, setInitialConfirmPassword] = useState('');
  const [showInitialNewPass, setShowInitialNewPass] = useState(false);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('tech@fr8x.in');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotNewPass, setShowForgotNewPass] = useState(false);
  const [showForgotConfirmPass, setShowForgotConfirmPass] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotTimer, setForgotTimer] = useState(0);
  const [hasRecoveryExpiry, setHasRecoveryExpiry] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotSuccessMessage, setForgotSuccessMessage] = useState('');
  const [smtpStatusMessage, setSmtpStatusMessage] = useState<string | null>(null);

  // Access request modal
  const [isAccessRequestOpen, setIsAccessRequestOpen] = useState(false);
  const [accessReqSent, setAccessReqSent] = useState(false);
  const [clearanceEmail, setClearanceEmail] = useState('tech@fr8x.in');
  const [clearanceJustification, setClearanceJustification] = useState('');
  const [clearanceTicketId, setClearanceTicketId] = useState<string | null>(null);
  const [clearanceError, setClearanceError] = useState('');
  const [clearanceSubmitting, setClearanceSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const reason = params.get('reason');
      if (reason === 'session_expired' || reason === 'inactivity') {
        setSessionNotice('Administrator session expired due to inactivity or idle timeout. Please sign in again.');
      } else if (reason === 'auth_required') {
        setSessionNotice('Privileged administrator authentication required to access sovereign console.');
      } else if (reason === 'not_found') {
        setSessionNotice('Requested console route not found or unauthenticated. Please sign in to access Godfather.');
      } else if (reason === 'unauthorized') {
        setSessionNotice('Privileged operator authentication required.');
      }

      const next = params.get('next');
      if (next) {
        // URLSearchParams has already decoded the value once.
        if (/^\/godfather(?:\/|$)/i.test(next) && !next.startsWith('//') && !next.includes('\\')) {
          setTargetNextUrl(next);
        }
      }
    }
  }, []);

  // Pre-flight check for active authenticated session
  useEffect(() => {
    let isMounted = true;
    fetch('/api/godfather/session')
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.authenticated && data.operator) {
          setActiveSession(data.operator);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const remembered = loadRememberedOperator();
    if (remembered) {
      setEmail(remembered);
      setRememberDevice(true);
    }
  }, [loadRememberedOperator]);

  useEffect(() => {
    if (forgotTimer > 0) {
      const t = setTimeout(() => setForgotTimer((s) => s - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [forgotTimer]);

  // First-login OTP real-time countdown timer
  useEffect(() => {
    if (mode === 'first_login_otp' && firstLoginCountdown > 0) {
      const timer = setTimeout(() => setFirstLoginCountdown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [mode, firstLoginCountdown]);

  /* ── Google OAuth Sign In ── */
  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setIsGoogleLoading(true);
    try {
      const supabase = createClient();
      const redirectNext = /^\/godfather(?:\/|$)/i.test(targetNextUrl) && !targetNextUrl.includes('\\') ? targetNextUrl : '/godfather';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectNext)}`,
        },
      });
      if (error) {
        setErrorMessage(error.message || 'Google sign-in could not be initiated.');
        setIsGoogleLoading(false);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to connect to Google authentication.');
      setIsGoogleLoading(false);
    }
  };

  /* ── Sign In (Credentials Verification) ── */
  const handleDirectSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!email || !password) {
      setErrorMessage('Please provide your operator email and password.');
      return;
    }

    const check = validateCredentials(email, password);
    if (!check.success) {
      setErrorMessage(check.error || 'Invalid credentials.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/godfather/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || 'Unable to sign in. Please check your credentials.');
        setIsSubmitting(false);
        return;
      }

      // Direct session established — enter Godfather Command Centre
      if (rememberDevice) {
        rememberOperator(email);
      } else {
        forgetOperator();
      }

      loginOperator(email, password);
      setMode('success');

      setTimeout(() => {
        window.location.href = targetNextUrl || '/godfather';
      }, 400);
    } catch {
      setErrorMessage('Failed to connect to authentication server.');
      setIsSubmitting(false);
    }
  };

  /* ── Mandatory First-Login Initial Password Change ── */
  const handleChangeInitialPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (initialNewPassword.length < 12 || !/[a-z]/.test(initialNewPassword) || !/[A-Z]/.test(initialNewPassword) || !/[0-9]/.test(initialNewPassword)) {
      setErrorMessage('Use at least 12 characters, including lowercase, uppercase, and a number.');
      return;
    }
    if (initialNewPassword === password) {
      setErrorMessage('New passphrase must be different from your initial passphrase.');
      return;
    }
    if (initialNewPassword !== initialConfirmPassword) {
      setErrorMessage('New passphrase and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/godfather/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: password,
          newPassword: initialNewPassword,
          confirmPassword: initialConfirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error || 'Failed to update initial passphrase.');
        setIsSubmitting(false);
        return;
      }

      if (rememberDevice) {
        rememberOperator(email);
      } else {
        forgetOperator();
      }
      loginOperator(email, initialNewPassword);
      setMode('success');

      setTimeout(() => {
        window.location.href = targetNextUrl || '/godfather';
      }, 400);
    } catch {
      setErrorMessage('Failed to connect to authentication server.');
      setIsSubmitting(false);
    }
  };

  /* ── First-Login OTP Verification ── */
  const handleVerifyFirstLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (firstLoginOtp.length !== 6) {
      setErrorMessage('Please enter the 6-digit verification code.');
      return;
    }

    if (firstLoginCountdown <= 0) {
      setErrorMessage('Code expired.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/godfather/auth/verify-first-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: firstLoginChallengeToken,
          otp: firstLoginOtp,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || 'Verification failed. Please check your code.');
        setIsSubmitting(false);
        return;
      }

      if (rememberDevice) {
        rememberOperator(email);
      } else {
        forgetOperator();
      }

      loginOperator(email, password);
      setMode('success');

      setTimeout(() => {
        window.location.href = targetNextUrl || '/godfather';
      }, 400);
    } catch {
      setErrorMessage('Failed to connect to authentication server.');
      setIsSubmitting(false);
    }
  };

  /* ── First-Login Resend OTP ── */
  const handleResendFirstLoginOtp = async () => {
    setErrorMessage('');
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/godfather/auth/resend-first-login-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken: firstLoginChallengeToken }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || 'Failed to resend verification code.');
        setIsSubmitting(false);
        return;
      }

      setFirstLoginCountdown(data.expiresIn || 300);
      setFirstLoginOtp('');
    } catch {
      setErrorMessage('Failed to connect to authentication server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ── Forgot Password: Send OTP to Email ── */
  const handleSendRecoveryOtp = async () => {
    setErrorMessage('');
    setSmtpStatusMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/godfather/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMessage(data.error || 'Recovery service temporarily unavailable. Please try again later.');
        return;
      }
      setForgotSent(true);
      setForgotOtp('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      const expiresIn = Number(data.expiresIn);
      setHasRecoveryExpiry(Number.isFinite(expiresIn) && expiresIn > 0);
      setForgotTimer(Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn : 0);
      setSmtpStatusMessage(data.message || 'If the account exists, recovery instructions will be sent to its registered mailbox.');
    } catch {
      setErrorMessage('Recovery service temporarily unavailable. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ── Forgot Password: Reset Password with OTP ── */
  const handleResetPassword = async () => {
    setErrorMessage('');
    if (forgotOtp.length < 6) {
      setErrorMessage('Please enter the full 6-digit recovery code.');
      return;
    }
    if (forgotTimer === 0 && hasRecoveryExpiry) {
      setErrorMessage('Recovery code expired. Request a new code.');
      return;
    }
    if (forgotNewPassword.length < 12 || !/[a-z]/.test(forgotNewPassword) || !/[A-Z]/.test(forgotNewPassword) || !/[0-9]/.test(forgotNewPassword)) {
      setErrorMessage('Use at least 12 characters, including lowercase, uppercase, and a number.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setErrorMessage('New passphrase and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/godfather/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail,
          otp: forgotOtp,
          newPassword: forgotNewPassword,
          confirmPassword: forgotConfirmPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setForgotSuccess(true);
        setForgotSuccessMessage(data.message || 'Password successfully updated. Sign in with your new passphrase.');
        setPassword(forgotNewPassword);
      } else {
        setErrorMessage(data.error || 'Password reset failed. Please verify your code.');
      }
    } catch {
      setErrorMessage('Password reset request failed. Please check network connectivity.');
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ── Access Request Clearance Submission ── */
  const handleClearanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setClearanceError('');
    setClearanceSubmitting(true);

    try {
      const res = await fetch('/api/godfather/auth/request-clearance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: clearanceEmail,
          justification: clearanceJustification,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setClearanceTicketId(data.ticketId || null);
        setAccessReqSent(true);
      } else {
        setClearanceError(data.error || 'Failed to submit clearance request.');
      }
    } catch {
      setClearanceError('Network connection error. Please try again.');
    } finally {
      setClearanceSubmitting(false);
    }
  };

  return (
    <div className="gfl-clean-root">
      <main className="gfl-clean-wrapper">
        <aside className="gfl-brand-panel" aria-label="FR8X Godfather administration">
          <div className="gfl-brand-lockup">
            <img src="/ART/LOGOS/logo_primary.svg" alt="" aria-hidden="true" />
            <div>
              <strong>FR8X</strong>
              <span>CONTROL SYSTEMS</span>
            </div>
          </div>

          <div className="gfl-brand-message">
            <span className="gfl-brand-eyebrow"><i /> AUTHORIZED ADMINISTRATORS</span>
            <h2>Godfather <br />Command Centre</h2>
            <p>Secure access to the tools that manage FR8X operations, marketplace activity, and platform governance.</p>

            <div className="gfl-brand-capabilities" aria-label="Console areas">
              <div><span>01</span><strong>Operations &amp; marketplace</strong></div>
              <div><span>02</span><strong>Rates, feeds &amp; auctions</strong></div>
              <div><span>03</span><strong>Access &amp; governance</strong></div>
            </div>
          </div>

          <div className="gfl-brand-footnote">
            <ShieldCheck aria-hidden="true" />
            <span>RESTRICTED ACCESS · FR8X ADMINISTRATION</span>
          </div>
        </aside>

        <section className="gfl-auth-panel" aria-label="Godfather sign in">
          <div className="gfl-clean-card">
            <div className="gfl-clean-brand-header">
              <p className="gfl-auth-eyebrow">FR8X ADMINISTRATION</p>
              <h1 className="gfl-clean-title">
                {mode === 'login' && 'Sign in to Godfather'}
                {mode === 'first_login_otp' && 'Verify your sign-in'}
                {mode === 'change_initial_password' && 'Set a new passphrase'}
                {mode === 'forgot' && 'Account recovery'}
                {mode === 'success' && 'Access verified'}
              </h1>
              <p className="gfl-clean-subtitle">Secure access for authorized FR8X administrators.</p>
            </div>

          {/* Alerts */}
          {sessionNotice && !errorMessage && (
            <div className="gfl-clean-alert" style={{ background: 'var(--surface-secondary, #F8FAFC)', borderColor: 'var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)' }}>
              <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'var(--accent-primary, #006B68)' }} />
              <span>{sessionNotice}</span>
            </div>
          )}

          {errorMessage && (
            <div className="gfl-clean-alert">
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Active Session Detected Banner */}
          {activeSession && mode === 'login' && !errorMessage && (
            <div
              className="gfl-clean-alert"
              style={{
                background: 'var(--surface-secondary, #F8FAFC)',
                borderColor: 'var(--border-default, #D9DEE5)',
                color: 'var(--accent-primary, #006B68)',
                flexDirection: 'column',
                alignItems: 'stretch',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: '600' }}>
                  Active session: Authenticated as {activeSession.displayName || activeSession.email}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = targetNextUrl || '/godfather';
                  }}
                  className="gfl-clean-btn gfl-clean-btn-primary"
                  style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)', padding: '0 12px', width: 'auto' }}
                >
                  <span>Continue to Console</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/godfather/session', { method: 'DELETE' }).catch(() => {});
                    logoutOperator();
                    setActiveSession(null);
                  }}
                  className="gfl-clean-btn gfl-clean-btn-outline"
                  style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)', padding: '0 12px', width: 'auto' }}
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {/* ── MODE 1: DIRECT SIGN IN ── */}
          {mode === 'login' && (
            <form onSubmit={handleDirectSignIn} className="gfl-clean-form">
              <div className="gfl-clean-field">
                <label htmlFor="gfl-op-email" className="gfl-clean-label">
                  Operator Email
                </label>
                <div className="gfl-clean-input-box">
                  <Mail className="gfl-clean-input-icon" />
                  <input
                    id="gfl-op-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tech@fr8x.in"
                    className="gfl-clean-input"
                    style={{ paddingLeft: '42px' }}
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="gfl-clean-field">
                <div className="gfl-clean-label-row">
                  <label htmlFor="gfl-op-pass" className="gfl-clean-label">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage('');
                      setMode('forgot');
                    }}
                    className="gfl-clean-text-link"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="gfl-clean-input-box">
                  <Lock className="gfl-clean-input-icon" />
                  <input
                    id="gfl-op-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••••••"
                    autoComplete="current-password"
                    className="gfl-clean-input gfl-clean-input-pr"
                    style={{ paddingLeft: '42px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="gfl-clean-eye-btn"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="gfl-clean-options-row">
                <label className="gfl-clean-checkbox-label">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="gfl-clean-checkbox"
                  />
                  <span>Remember on this browser</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="gfl-clean-btn gfl-clean-btn-primary"
              >
                {isSubmitting ? (
                  <>
                    <span className="gfl-clean-spinner" />
                    <span>Signing In…</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="gfl-clean-divider">
                <span>or continue with</span>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isSubmitting || isGoogleLoading}
                className="gfl-clean-btn gfl-clean-btn-google"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>{isGoogleLoading ? 'Redirecting to Google…' : 'Sign in with Google'}</span>
              </button>
            </form>
          )}

          {/* ── MODE: MANDATORY INITIAL PASSPHRASE CHANGE ── */}
          {mode === 'change_initial_password' && (
            <form onSubmit={handleChangeInitialPassword} className="gfl-clean-form">
              <div className="gfl-recovery-header" style={{ marginBottom: '12px' }}>
                <h2 className="gfl-recovery-title">Update Initial Passphrase</h2>
                <p className="gfl-recovery-desc">
                  For security, you must replace your initial passphrase before entering Godfather Command Centre.
                </p>
              </div>

              <div className="gfl-clean-field">
                <label className="gfl-clean-label">New Passphrase</label>
                <div className="gfl-clean-input-box">
                  <Lock className="gfl-clean-input-icon" />
                  <input
                    type={showInitialNewPass ? 'text' : 'password'}
                    required
                    value={initialNewPassword}
                    onChange={(e) => setInitialNewPassword(e.target.value)}
                    placeholder="Min. 12 chars (upper, lower, number)"
                    className="gfl-clean-input gfl-clean-input-pr"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowInitialNewPass(!showInitialNewPass)}
                    className="gfl-clean-eye-btn"
                  >
                    {showInitialNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="gfl-clean-field">
                <label className="gfl-clean-label">Confirm New Passphrase</label>
                <div className="gfl-clean-input-box">
                  <Lock className="gfl-clean-input-icon" />
                  <input
                    type="password"
                    required
                    value={initialConfirmPassword}
                    onChange={(e) => setInitialConfirmPassword(e.target.value)}
                    placeholder="Re-enter new passphrase"
                    className="gfl-clean-input"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !initialNewPassword || !initialConfirmPassword}
                className="gfl-clean-btn gfl-clean-btn-primary"
              >
                {isSubmitting ? (
                  <>
                    <span className="gfl-clean-spinner" />
                    <span>Updating Passphrase…</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Passphrase &amp; Enter Console</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* ── MODE: FIRST-TIME LOGIN OTP VERIFICATION ── */}
          {mode === 'first_login_otp' && (
            <form onSubmit={handleVerifyFirstLoginOtp} className="gfl-clean-form">
              <div style={{ textAlign: 'center', marginBottom: '16px' }}>
                <div
                  style={{
                    display: 'inline-flex',
                    padding: '10px',
                    borderRadius: '50%',
                    background: 'var(--surface-secondary, #F8FAFC)',
                    border: '1px solid var(--border-subtle, #E5E7EB)',
                    marginBottom: '8px',
                  }}
                >
                  <ShieldCheck className="w-6 h-6" style={{ color: 'var(--accent-primary, #006B68)' }} />
                </div>
                <h2
                  style={{
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    fontWeight: '700',
                    color: 'var(--text-primary, #1F2937)',
                    margin: '0 0 4px 0',
                  }}
                >
                  Enter the verification code
                </h2>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: 0 }}>
                  A verification code has been dispatched to your registered address.
                </p>
              </div>

              <div className="gfl-clean-field">
                <label htmlFor="gfl-first-login-otp" className="gfl-clean-label">
                  Verification Code
                </label>
                <div className="gfl-clean-input-box">
                  <KeyRound className="gfl-clean-input-icon" />
                  <input
                    id="gfl-first-login-otp"
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={firstLoginOtp}
                    onChange={(e) => setFirstLoginOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit code"
                    className="gfl-clean-input"
                    style={{
                      letterSpacing: '4px',
                      fontFamily: 'monospace',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      textAlign: 'center',
                    }}
                  />
                </div>
              </div>

              {/* Time Left Live Countdown */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  margin: '12px 0 16px 0',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: firstLoginCountdown > 0 ? '#f8fafc' : '#fef2f2',
                  border: `1px solid ${firstLoginCountdown > 0 ? '#e2e8f0' : '#fecaca'}`,
                }}
              >
                <span
                  style={{
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    fontWeight: '700',
                    fontFamily: 'monospace',
                    color: firstLoginCountdown > 0 ? '#0284c7' : '#dc2626',
                  }}
                >
                  TIME LEFT: {String(Math.floor(firstLoginCountdown / 60)).padStart(2, '0')}:
                  {String(firstLoginCountdown % 60).padStart(2, '0')}
                </span>
                {firstLoginCountdown <= 0 && (
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: '600', color: '#dc2626' }}>
                    Code expired.
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    firstLoginCountdown <= 0 ||
                    firstLoginOtp.length !== 6
                  }
                  className="gfl-clean-btn gfl-clean-btn-primary"
                  style={{ flex: 1 }}
                >
                  {isSubmitting ? 'Verifying…' : 'Verify'}
                </button>
                <button
                  type="button"
                  onClick={handleResendFirstLoginOtp}
                  disabled={isSubmitting}
                  className="gfl-clean-btn gfl-clean-btn-secondary"
                  style={{ width: 'auto', padding: '0 16px' }}
                >
                  Resend
                </button>
              </div>

              <div style={{ textAlign: 'center', marginTop: '14px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFirstLoginOtp('');
                    setErrorMessage('');
                  }}
                  className="gfl-clean-text-link"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* ── MODE 2: FORGOT PASSWORD RECOVERY ── */}
          {mode === 'forgot' && (
            <div className="gfl-clean-form">
              {forgotSuccess ? (
                <div className="gfl-recovery-success">
                  <div className="gfl-recovery-success-icon">
                    <CheckCircle2 className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="gfl-recovery-title">Passphrase Reset Complete</h3>
                  <p className="gfl-recovery-desc">
                    {forgotSuccessMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setForgotOtp('');
                      setForgotNewPassword('');
                      setForgotConfirmPassword('');
                      setForgotSent(false);
                      setForgotSuccess(false);
                      setForgotSuccessMessage('');
                      setErrorMessage('');
                    }}
                    className="gfl-clean-btn gfl-clean-btn-primary"
                  >
                    Proceed to Sign In
                  </button>
                </div>
              ) : (
                <>
                  <div className="gfl-recovery-header">
                    <h3 className="gfl-recovery-title">Account Recovery</h3>
                    <p className="gfl-recovery-desc">
                      Enter your operator email. A 6-digit recovery passkey will be dispatched to your registered mailbox.
                    </p>
                  </div>

                  <div className="gfl-clean-field">
                    <label className="gfl-clean-label">Registered Mailbox</label>
                    <div className="gfl-clean-input-box">
                      <Mail className="gfl-clean-input-icon" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="tech@fr8x.in"
                        className="gfl-clean-input"
                      />
                    </div>
                  </div>

                  {smtpStatusMessage && (
                    <div className="gfl-clean-info-banner">
                      <Mail className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                      <span>{smtpStatusMessage}</span>
                    </div>
                  )}

                  {!forgotSent ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!isSubmitting && forgotEmail) handleSendRecoveryOtp();
                      }}
                    >
                      <button
                        type="submit"
                        disabled={isSubmitting || !forgotEmail}
                        className="gfl-clean-btn gfl-clean-btn-primary"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="gfl-clean-spinner" />
                            <span>Dispatching Code…</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>Send Recovery Code</span>
                          </>
                        )}
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (forgotOtp.length === 6 && forgotNewPassword && forgotConfirmPassword && !isSubmitting) {
                          handleResetPassword();
                        }
                      }}
                    >
                      <div className="gfl-clean-field">
                        <label className="gfl-clean-label">Enter 6-Digit Code</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={forgotOtp}
                          onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="______"
                          className="gfl-clean-input gfl-clean-otp-input"
                          autoFocus
                        />
                        {hasRecoveryExpiry && forgotTimer > 0 && (
                          <p className="gfl-clean-help" role="status">
                            Code expires in {Math.floor(forgotTimer / 60)}:{String(forgotTimer % 60).padStart(2, '0')}.
                          </p>
                        )}
                        {hasRecoveryExpiry && forgotTimer === 0 && (
                          <p className="gfl-clean-help" role="status">This code may have expired. Request a new code if verification fails.</p>
                        )}
                      </div>

                      <div className="gfl-clean-field">
                        <label className="gfl-clean-label">New Passphrase</label>
                        <div className="gfl-clean-input-box">
                          <Lock className="gfl-clean-input-icon" />
                          <input
                            type={showForgotNewPass ? 'text' : 'password'}
                            value={forgotNewPassword}
                            onChange={(e) => setForgotNewPassword(e.target.value)}
                            placeholder="Min. 12 chars (upper, lower, number)"
                            className="gfl-clean-input gfl-clean-input-pr"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotNewPass(!showForgotNewPass)}
                            className="gfl-clean-eye-btn"
                          >
                            {showForgotNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="gfl-clean-field">
                        <label className="gfl-clean-label">Confirm New Passphrase</label>
                        <div className="gfl-clean-input-box">
                          <Lock className="gfl-clean-input-icon" />
                          <input
                            type={showForgotConfirmPass ? 'text' : 'password'}
                            value={forgotConfirmPassword}
                            onChange={(e) => setForgotConfirmPassword(e.target.value)}
                            placeholder="Re-enter new passphrase"
                            className="gfl-clean-input gfl-clean-input-pr"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotConfirmPass(!showForgotConfirmPass)}
                            className="gfl-clean-eye-btn"
                          >
                            {showForgotConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="gfl-recovery-actions">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={handleSendRecoveryOtp}
                          className={`gfl-clean-resend-link ${!hasRecoveryExpiry || forgotTimer === 0 ? 'active' : ''}`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {!hasRecoveryExpiry || forgotTimer === 0 ? 'Request a new code' : 'Resend code'}
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={forgotOtp.length < 6 || !forgotNewPassword || !forgotConfirmPassword || isSubmitting}
                        className="gfl-clean-btn gfl-clean-btn-primary"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="gfl-clean-spinner" />
                            <span>Resetting Passphrase…</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Reset Passphrase</span>
                          </>
                        )}
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setForgotSent(false);
                      setForgotOtp('');
                      setErrorMessage('');
                    }}
                    className="gfl-clean-btn gfl-clean-btn-outline"
                  >
                    ← Back to Sign In
                  </button>
                </>
              )}
            </div>
          )}

          {/* ── MODE 3: SUCCESS REDIRECT ── */}
          {mode === 'success' && (
            <div className="gfl-clean-success-pane">
              <div className="gfl-clean-success-icon">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="gfl-clean-success-title">Authenticated</h2>
              <p className="gfl-clean-success-sub">
                Operator credentials verified. Redirecting to sovereign console…
              </p>
              <div className="gfl-clean-progress-bar">
                <div className="gfl-clean-progress-bar-fill" />
              </div>
            </div>
          )}

            <div className="gfl-clean-card-footer">
              <button
                type="button"
                onClick={() => setIsAccessRequestOpen(true)}
                className="gfl-clean-footer-action"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Request administrator access</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Access Request Clearance Modal */}
      {isAccessRequestOpen && (
        <div className="gfl-overlay" onClick={() => setIsAccessRequestOpen(false)}>
          <div className="gfl-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gfl-modal-header">
              <div>
                <h3 className="gfl-modal-title">Request GODFATHER Clearance</h3>
                <p className="gfl-modal-sub">Direct dispatch to Security &amp; Compliance (tech@fr8x.in)</p>
              </div>
              <button
                onClick={() => {
                  setIsAccessRequestOpen(false);
                  setAccessReqSent(false);
                }}
                className="gfl-modal-close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {accessReqSent ? (
              <div className="gfl-modal-body text-center py-6">
                <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto mb-2" />
                <h4 className="font-bold text-slate-800 text-sm">Clearance Ticket Submitted</h4>
                {clearanceTicketId && (
                  <p className="text-xs font-mono font-bold text-blue-600 mt-1 mb-2">
                    Ticket ID: {clearanceTicketId}
                  </p>
                )}
                <p className="text-xs text-slate-500 mt-1">
                  Your request has been routed to <strong>tech@fr8x.in</strong>. Security officers will review within business hours.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsAccessRequestOpen(false);
                    setAccessReqSent(false);
                    setClearanceTicketId(null);
                    setClearanceJustification('');
                  }}
                  className="gfl-clean-btn gfl-clean-btn-outline mt-4"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleClearanceSubmit} className="gfl-modal-body">
                {clearanceError && (
                  <div className="gfl-clean-alert mb-3">
                    <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                    <span>{clearanceError}</span>
                  </div>
                )}
                <div className="gfl-clean-field">
                  <label className="gfl-clean-label">Your @fr8x.in Mailbox</label>
                  <input
                    type="email"
                    required
                    value={clearanceEmail}
                    onChange={(e) => setClearanceEmail(e.target.value)}
                    placeholder="operator@fr8x.in"
                    className="gfl-clean-input"
                  />
                </div>
                <div className="gfl-clean-field">
                  <label className="gfl-clean-label">Operational Justification</label>
                  <textarea
                    required
                    rows={3}
                    value={clearanceJustification}
                    onChange={(e) => setClearanceJustification(e.target.value)}
                    placeholder="Specify reason for privileged console clearance (min. 10 chars)…"
                    className="gfl-textarea"
                  />
                </div>
                <div className="gfl-modal-footer">
                  <button
                    type="button"
                    onClick={() => setIsAccessRequestOpen(false)}
                    className="gfl-clean-btn gfl-clean-btn-outline"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={clearanceSubmitting || !clearanceJustification.trim()}
                    className="gfl-clean-btn gfl-clean-btn-primary"
                  >
                    {clearanceSubmitting ? (
                      <>
                        <span className="gfl-clean-spinner" />
                        <span>Submitting…</span>
                      </>
                    ) : (
                      <span>Submit Clearance Request</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <style jsx global>{`
        .gfl-clean-root {
          min-height: 100vh;
          width: 100%;
          display: flex;
          flex-direction: column;
          background: radial-gradient(circle at 20% 10%, #e8f1fb 0%, #f4f7fb 45%, #edf2f7 100%);
          color: #172b4d;
          font-family: var(--fr8x-font-family);
        }
        .gfl-clean-topbar {
          width: 100%;
          padding: 12px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(8px);
          border-bottom: 1px solid #e2e8f0;
          box-sizing: border-box;
        }
        .gfl-topbar-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          letter-spacing: 0.04em;
          color: #1e293b;
        }
        .gfl-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 999px;
          background: #eef6ff;
          border: 1px solid #bfdbfe;
          color: #1769aa;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
        }
        .gfl-status-indicator {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #16a34a;
        }
        .gfl-topbar-divider {
          color: #94a3b8;
        }
        .gfl-topbar-node {
          color: #475569;
          font-family: var(--fr8x-font-family);
        }
        .gfl-topbar-clock {
          display: flex;
          align-items: center;
          gap: 14px;
          font-size: var(--fr8x-font-size, 13px);
          color: #475569;
        }
        .gfl-clock-live {
          font-family: var(--fr8x-font-family);
          font-weight: 700;
          color: #172b4d;
        }
        .gfl-runtime-health {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: var(--fr8x-font-size, 13px);
          color: #475569;
        }
        .gfl-runtime-health i {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #16a34a;
          margin-right: 4px;
        }
        .gfl-clean-wrapper {
          flex: 1;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 16px;
          box-sizing: border-box;
        }
        .gfl-clean-card {
          width: 100%;
          max-width: 440px;
          background: #ffffff;
          border: 1px solid #dbe4f0;
          border-radius: 16px;
          box-shadow: none;
          overflow: hidden;
        }
        .gfl-clean-card-stripe {
          height: 4px;
          width: 100%;
          background: linear-gradient(90deg, #1769aa 0%, #0284c7 50%, #0f172a 100%);
        }
        .gfl-clean-brand-header {
          padding: 24px 28px 16px;
          text-align: center;
          border-bottom: 1px solid #f1f5f9;
        }
        .gfl-clean-logo-badge {
          width: 52px;
          height: 52px;
          margin: 0 auto 10px;
          border-radius: 14px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .gfl-clean-title {
          margin: 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 800;
          letter-spacing: 0.06em;
          color: #0f172a;
        }
        .gfl-clean-subtitle {
          margin: 4px 0 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          letter-spacing: 0.08em;
          color: #526579;
        }
        .gfl-clean-alert {
          margin: 16px 28px 0;
          padding: 10px 12px;
          border-radius: 10px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 500;
          display: flex;
          align-items: flex-start;
          gap: 8px;
          line-height: 1.45;
        }
        .gfl-clean-form {
          padding: 22px 28px 24px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .gfl-clean-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .gfl-clean-label-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .gfl-clean-label {
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 600;
          color: #243b53;
        }
        .gfl-clean-text-link {
          background: none;
          border: none;
          padding: 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 600;
          color: #1769aa;
          text-decoration: underline;
          cursor: pointer;
        }
        .gfl-clean-input-box {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }
        .gfl-clean-input-icon {
          position: absolute;
          left: 12px;
          width: 16px;
          height: 16px;
          color: #64748b;
          pointer-events: none;
          z-index: 2;
        }
        .gfl-clean-input {
          width: 100%;
          height: 44px !important;
          padding: 0 14px 0 42px !important;
          font-size: 13px !important;
          color: #172b4d !important;
          background: #ffffff !important;
          border: 1px solid #cbd5e1 !important;
          border-radius: 10px !important;
          box-sizing: border-box;
        }
        .gfl-clean-input-pr {
          padding-right: 42px !important;
        }
        .gfl-clean-otp-input {
          padding-left: 14px !important;
          text-align: center;
          letter-spacing: 6px;
          font-size: 18px !important;
          font-weight: 700;
        }
        .gfl-clean-eye-btn {
          position: absolute;
          right: 6px;
          width: 34px;
          height: 34px;
          border: none;
          background: transparent;
          color: #64748b;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border-radius: 8px;
        }
        .gfl-clean-options-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .gfl-clean-checkbox-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: var(--fr8x-font-size, 13px);
          color: #344563;
          cursor: pointer;
        }
        .gfl-clean-checkbox {
          width: 16px;
          height: 16px;
          accent-color: #1769aa;
          cursor: pointer;
        }
        .gfl-clean-btn {
          width: 100%;
          height: 44px;
          border-radius: 10px;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          transition: all 0.15s ease;
          border: 1px solid transparent;
        }
        .gfl-clean-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .gfl-clean-btn-primary {
          background: linear-gradient(135deg, #1769aa 0%, #0e4d82 100%);
          color: #ffffff;
          box-shadow: none;
        }
        .gfl-clean-btn-outline {
          background: #ffffff;
          color: #1e293b;
          border-color: #cbd5e1;
        }
        .gfl-clean-btn-google {
          background: #ffffff;
          color: #172b4d;
          border-color: #cbd5e1;
        }
        .gfl-clean-btn-google:hover:not(:disabled) {
          background: #f8fafc;
          border-color: #94a3b8;
        }
        .gfl-clean-divider {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #64748b;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .gfl-clean-divider::before,
        .gfl-clean-divider::after {
          content: '';
          flex: 1;
          height: 1px;
          background: #e2e8f0;
        }
        .gfl-clean-card-footer {
          padding: 14px 28px;
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
          display: flex;
          justify-content: center;
        }
        .gfl-clean-footer-action {
          background: none;
          border: none;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 600;
          color: #1769aa;
          cursor: pointer;
        }
        .gfl-clean-page-footer {
          padding: 14px 24px;
          text-align: center;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 600;
          letter-spacing: 0.06em;
          color: #64748b;
        }
        .gfl-clean-spinner {
          width: 14px;
          height: 14px;
          border: 2px solid rgba(255, 255, 255, 0.4);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: gflSpin 0.8s linear infinite;
        }
        .gfl-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(15, 23, 42, 0.55);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .gfl-modal {
          width: 100%;
          max-width: 440px;
          background: #ffffff;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          box-shadow: none;
          overflow: hidden;
        }
        .gfl-modal-header {
          padding: 16px 20px;
          border-bottom: 1px solid #e2e8f0;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .gfl-modal-title {
          margin: 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          color: #0f172a;
        }
        .gfl-modal-sub {
          margin: 3px 0 0;
          font-size: var(--fr8x-font-size, 13px);
          color: #64748b;
        }
        .gfl-modal-close {
          background: #f1f5f9;
          border: none;
          border-radius: 8px;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: #334155;
        }
        .gfl-modal-body {
          padding: 18px 20px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .gfl-modal-footer {
          display: flex;
          gap: 10px;
          margin-top: 6px;
        }
        .gfl-textarea {
          width: 100%;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid #cbd5e1;
          font-size: var(--fr8x-font-size, 13px);
          box-sizing: border-box;
        }
        .gfl-clean-success-pane {
          padding: 32px 28px;
          text-align: center;
        }
        .gfl-clean-success-icon {
          display: inline-flex;
          margin-bottom: 10px;
        }
        .gfl-clean-success-title {
          margin: 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 800;
          color: #0f172a;
        }
        .gfl-clean-success-sub {
          margin: 6px 0 16px;
          font-size: var(--fr8x-font-size, 13px);
          color: #475569;
        }
        .gfl-clean-progress-bar {
          height: 4px;
          width: 100%;
          background: #e2e8f0;
          border-radius: 999px;
          overflow: hidden;
        }
        .gfl-clean-progress-bar-fill {
          height: 100%;
          width: 100%;
          background: #16a34a;
          animation: gflProgress 0.4s ease-out;
        }
        .gfl-recovery-header {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .gfl-recovery-title {
          margin: 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          color: #0f172a;
        }
        .gfl-recovery-desc {
          margin: 0;
          font-size: var(--fr8x-font-size, 13px);
          line-height: 1.45;
          color: #475569;
        }
        .gfl-clean-info-banner {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 10px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          color: #1e40af;
          font-size: var(--fr8x-font-size, 13px);
          line-height: 1.45;
        }
        .gfl-clean-info-banner svg {
          width: 16px;
          height: 16px;
          flex-shrink: 0;
          margin-top: 1px;
        }
        .gfl-recovery-actions {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          margin: 4px 0 8px;
        }
        .gfl-clean-resend-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: transparent;
          border: none;
          padding: 4px 0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 600;
          color: #1d4ed8;
          cursor: pointer;
        }
        .gfl-clean-resend-link:hover:not(:disabled) {
          color: #1e3a8a;
          text-decoration: underline;
        }
        .gfl-clean-resend-link:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .gfl-clean-resend-link svg {
          width: 14px;
          height: 14px;
          flex-shrink: 0;
        }
        @keyframes gflSpin {
          to { transform: rotate(360deg); }
        }
        @keyframes gflProgress {
          from { width: 0%; }
          to { width: 100%; }
        }
        @media (max-width: 640px) {
          .gfl-clean-topbar { padding: 10px 14px; }
          .gfl-clean-wrapper { padding: 20px 12px; }
          .gfl-clean-form { padding: 18px 18px 20px; }
          .gfl-clean-brand-header { padding: 20px 18px 14px; }
          .gfl-clean-card-footer { padding: 12px 18px; }
        }

        /* Full-height split layout: brand context at left, focused auth at right. */
        .gfl-clean-root {
          min-height: 100vh;
          min-height: 100dvh;
          display: block;
          background: #eef2f6;
          color: #12243a;
          font-family: var(--fr8x-font-family);
        }
        .gfl-clean-wrapper {
          width: 100%;
          min-height: 100vh;
          min-height: 100dvh;
          display: grid;
          grid-template-columns: minmax(0, 1.08fr) minmax(410px, 0.92fr);
          gap: 16px;
          align-items: stretch;
          padding: 16px;
        }
        .gfl-brand-panel {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          min-height: calc(100dvh - 32px);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: clamp(28px, 4.2vw, 64px);
          border-radius: 22px;
          color: #f7fbff;
          background:
            radial-gradient(ellipse at 8% 92%, rgba(37, 114, 174, 0.38), transparent 43%),
            linear-gradient(145deg, #0b1c30 0%, #102d49 58%, #163e64 100%);
        }
        /* Keep the dark brand surface readable even under global console typography rules. */
        .gfl-brand-panel .gfl-brand-lockup strong,
        .gfl-brand-panel .gfl-brand-message h2,
        .gfl-brand-panel .gfl-brand-capabilities strong {
          color: #ffffff !important;
          opacity: 1 !important;
          text-shadow: none;
        }
        .gfl-brand-panel .gfl-brand-lockup span,
        .gfl-brand-panel .gfl-brand-eyebrow,
        .gfl-brand-panel .gfl-brand-message > p,
        .gfl-brand-panel .gfl-brand-footnote {
          color: #d5e5f3 !important;
          opacity: 1 !important;
        }
        .gfl-brand-panel .gfl-brand-capabilities span {
          color: #a9c7df !important;
          opacity: 1 !important;
        }
        .gfl-brand-panel::before {
          content: '';
          position: absolute;
          inset: 0;
          z-index: -1;
          opacity: 0.07;
          background-image: url('/ART/LOGOS/logo_primary.svg');
          background-repeat: no-repeat;
          background-position: 105% 91%;
          background-size: min(42vw, 520px);
          filter: brightness(0) invert(1);
          pointer-events: none;
        }
        .gfl-brand-lockup {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          width: fit-content;
        }
        .gfl-brand-lockup img {
          width: 36px;
          height: 36px;
          object-fit: contain;
          filter: brightness(0) invert(1);
        }
        .gfl-brand-lockup div { display: grid; gap: 2px; }
        .gfl-brand-lockup strong {
          font-size: var(--fr8x-font-size, 13px);
          line-height: 1;
          letter-spacing: 0.14em;
        }
        .gfl-brand-lockup span {
          color: #9db6ce;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          letter-spacing: 0.16em;
        }
        .gfl-brand-message {
          width: min(100%, 580px);
          margin: 56px 0 48px;
        }
        .gfl-brand-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: #b8cbe0;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          letter-spacing: 0.16em;
        }
        .gfl-brand-eyebrow i {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #4f9ed4;
          box-shadow: none;
        }
        .gfl-brand-message h2 {
          margin: 22px 0 16px;
          color: #fff;
          font-size: clamp(34px, 4.3vw, 60px);
          font-weight: 650;
          letter-spacing: -0.045em;
          line-height: 1.04;
        }
        .gfl-brand-message > p {
          max-width: 440px;
          margin: 0;
          color: #c0d0df;
          font-size: var(--fr8x-font-size, 13px);
          line-height: 1.7;
        }
        .gfl-brand-capabilities {
          display: grid;
          max-width: 480px;
          margin-top: 42px;
          border-top: 1px solid rgba(204, 220, 235, 0.18);
        }
        .gfl-brand-capabilities > div {
          display: flex;
          align-items: center;
          gap: 14px;
          min-height: 52px;
          border-bottom: 1px solid rgba(204, 220, 235, 0.14);
        }
        .gfl-brand-capabilities span {
          color: #7f9cb8;
          font: 600 10px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        .gfl-brand-capabilities strong {
          color: #e6eef6;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 550;
          letter-spacing: 0.01em;
        }
        .gfl-brand-footnote {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #9db2c8;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          letter-spacing: 0.11em;
        }
        .gfl-brand-footnote svg { width: 15px; height: 15px; color: #8cb7d6; }
        .gfl-auth-panel {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(26px, 5vw, 72px);
          border: 1px solid #e0e6ed;
          border-radius: 22px;
          background: #fff;
          box-shadow: none;
        }
        .gfl-clean-card {
          width: 100%;
          max-width: 430px;
          overflow: visible;
          border: 0;
          border-radius: 0;
          background: transparent;
          box-shadow: none;
        }
        .gfl-clean-card-stripe { display: none; }
        .gfl-clean-brand-header {
          padding: 0 0 8px;
          border: 0;
          text-align: left;
        }
        .gfl-auth-eyebrow {
          margin: 0 0 10px;
          color: #53718e;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 700;
          letter-spacing: 0.14em;
        }
        .gfl-clean-title {
          color: #10243b;
          font-size: clamp(24px, 2.2vw, 30px);
          font-weight: 650;
          letter-spacing: -0.035em;
          line-height: 1.15;
        }
        .gfl-clean-subtitle {
          margin-top: 8px;
          color: #64788d;
          font-size: var(--fr8x-font-size, 13px);
          font-weight: 400;
          letter-spacing: 0;
          line-height: 1.55;
        }
        .gfl-clean-alert { margin: 18px 0 0; }
        .gfl-clean-form {
          gap: 16px;
          padding: 24px 0 0;
        }
        .gfl-clean-field { gap: 7px; }
        .gfl-clean-label { color: #263d54; font-size: var(--fr8x-font-size, 13px); font-weight: 650; }
        .gfl-clean-text-link { color: #1769aa; font-size: var(--fr8x-font-size, 13px); }
        .gfl-clean-input-box { min-height: 48px; }
        .gfl-clean-input {
          height: 48px !important;
          border-color: #ccd6e0 !important;
          border-radius: 9px !important;
          background: #fbfcfd !important;
          font-size: 14px !important;
          transition: border-color 150ms ease, background 150ms ease;
        }
        .gfl-clean-input:focus {
          outline: none;
          border-color: #2878ad !important;
          background: #fff !important;
          box-shadow: none;
        }
        .gfl-clean-btn {
          min-height: 48px;
          border-radius: 9px;
          font-size: var(--fr8x-font-size, 13px);
          transition: transform 150ms ease, background 150ms ease, border-color 150ms ease;
        }
        .gfl-clean-btn:active { transform: translateY(1px); }
        .gfl-clean-btn-primary {
          background: #1769aa;
          box-shadow: none;
        }
        .gfl-clean-btn-primary:hover:not(:disabled) {
          background: #10598f;
          box-shadow: none;
        }
        .gfl-clean-btn-outline, .gfl-clean-btn-google {
          border-color: #d4dde6;
          border-radius: 9px;
        }
        .gfl-clean-btn-outline:hover:not(:disabled), .gfl-clean-btn-google:hover:not(:disabled) {
          border-color: #9fb4c7;
          background: #f7f9fb;
        }
        .gfl-clean-divider { margin: 1px 0; color: #8797a7; font-size: var(--fr8x-font-size, 13px); letter-spacing: 0.08em; }
        .gfl-clean-divider::before, .gfl-clean-divider::after { background: #e4e9ee; }
        .gfl-clean-checkbox-label { color: #53677b; font-size: var(--fr8x-font-size, 13px); }
        .gfl-clean-checkbox { width: 15px; height: 15px; accent-color: #1769aa; }
        .gfl-clean-card-footer {
          justify-content: flex-start;
          margin-top: 24px;
          padding: 16px 0 0;
          border-top: 1px solid #e6ebf0;
          background: transparent;
        }
        .gfl-clean-footer-action { color: #526b82; font-size: var(--fr8x-font-size, 13px); }
        .gfl-clean-footer-action:hover { color: #1769aa; }
        .gfl-clean-success-pane { padding: 32px 0 12px; }
        .gfl-clean-success-title { color: #10243b; }
        .gfl-clean-success-sub { color: #64788d; }
        .gfl-recovery-title { color: #10243b; font-size: var(--fr8x-font-size, 13px); }
        .gfl-recovery-desc { color: #61768b; }
        .gfl-clean-info-banner { border-color: #d4e4f1; background: #f3f8fc; color: #315b7c; }
        .gfl-clean-input:focus-visible, .gfl-clean-btn:focus-visible, .gfl-clean-text-link:focus-visible,
        .gfl-clean-footer-action:focus-visible, .gfl-clean-eye-btn:focus-visible {
          outline: 3px solid rgba(40, 120, 173, 0.35);
          outline-offset: 2px;
        }
        @media (max-width: 920px) and (min-width: 761px) {
          .gfl-clean-wrapper { grid-template-columns: minmax(0, 0.78fr) minmax(390px, 1fr); }
          .gfl-brand-panel { padding: 30px; }
          .gfl-brand-message h2 { font-size: var(--fr8x-font-size, 13px); }
          .gfl-brand-message > p { font-size: var(--fr8x-font-size, 13px); }
          .gfl-brand-capabilities { margin-top: 28px; }
        }
        @media (max-width: 760px) {
          .gfl-clean-root { background: #fff; }
          .gfl-clean-wrapper {
            min-height: 100vh;
            min-height: 100dvh;
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 0;
            padding: 0;
          }
          .gfl-brand-panel {
            min-height: 0;
            padding: 18px 22px 19px;
            border-radius: 0;
          }
          .gfl-brand-panel::before {
            background-position: 110% 70%;
            background-size: 210px;
            opacity: 0.045;
          }
          .gfl-brand-lockup { gap: 9px; }
          .gfl-brand-lockup img { width: 29px; height: 29px; }
          .gfl-brand-lockup strong { font-size: var(--fr8x-font-size, 13px); }
          .gfl-brand-lockup span { font-size: var(--fr8x-font-size, 13px); }
          .gfl-brand-message { margin: 22px 0 0; }
          .gfl-brand-eyebrow { font-size: var(--fr8x-font-size, 13px); }
          .gfl-brand-message h2 { margin: 11px 0 7px; font-size: var(--fr8x-font-size, 13px); line-height: 1.08; }
          .gfl-brand-message h2 br { display: none; }
          .gfl-brand-message > p { max-width: 520px; font-size: var(--fr8x-font-size, 13px); line-height: 1.5; }
          .gfl-brand-capabilities, .gfl-brand-footnote { display: none; }
          .gfl-auth-panel {
            min-height: 0;
            align-items: flex-start;
            padding: 30px 22px 34px;
            border: 0;
            border-radius: 0;
            background: #fff;
            box-shadow: none;
          }
          .gfl-clean-card { max-width: 480px; margin: 0 auto; }
          .gfl-clean-title { font-size: var(--fr8x-font-size, 13px); }
          .gfl-clean-form { gap: 15px; padding-top: 20px; }
          .gfl-clean-input { height: 48px !important; font-size: 13px !important; }
          .gfl-clean-alert { margin-top: 16px; }
          .gfl-clean-card-footer { margin-top: 22px; }
        }
        @media (max-width: 380px) {
          .gfl-brand-panel { padding-right: 17px; padding-left: 17px; }
          .gfl-auth-panel { padding-right: 17px; padding-left: 17px; }
          .gfl-brand-message h2 { font-size: var(--fr8x-font-size, 13px); }
        }
        @media (max-height: 680px) and (min-width: 761px) {
          .gfl-clean-wrapper { padding: 10px; gap: 10px; }
          .gfl-brand-panel { min-height: calc(100dvh - 20px); padding-top: 28px; padding-bottom: 28px; }
          .gfl-brand-message { margin: 28px 0; }
          .gfl-brand-capabilities { margin-top: 22px; }
          .gfl-auth-panel { padding-top: 26px; padding-bottom: 26px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .gfl-clean-btn, .gfl-clean-input { transition: none; }
        }
      `}</style>
    </div>
  );
}
