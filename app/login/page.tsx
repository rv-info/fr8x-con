'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, getOrCreateDeviceId } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { isCorporateEmail } from '@/lib/utils';
import { sanitizeNextRedirect } from '@/lib/auth-redirect';
import { Lock, ArrowRight, AlertCircle, Wifi, WifiOff, KeyRound, X, ShieldAlert, Clock, Info, ShieldCheck, Mail, CheckCircle2, Smartphone, Download, Zap, Sparkles, Eye, EyeOff, Calendar, Shield, RefreshCw } from 'lucide-react';

// --- Password Strength Scorer (reused in reset modal) ---
type StrengthLevel = 'empty' | 'too_weak' | 'weak' | 'fair' | 'strong' | 'very_strong';
function calcPasswordStrength(pwd: string): { level: StrengthLevel; score: number; label: string; color: string } {
  if (!pwd) return { level: 'empty', score: 0, label: '', color: 'var(--text-secondary, #64748B)' };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { level: 'too_weak', score: 1, label: 'Too Weak', color: '#ef4444' };
  if (score === 2) return { level: 'weak', score: 2, label: 'Weak', color: '#f97316' };
  if (score === 3) return { level: 'fair', score: 3, label: 'Fair', color: '#eab308' };
  if (score === 4 || score === 5) return { level: 'strong', score: 4, label: 'Strong', color: '#22c55e' };
  return { level: 'very_strong', score: 5, label: 'Very Strong', color: '#16a34a' };
}

// --- Shared Live Clock Panel ---
function LiveClockPanel() {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    setMounted(true);
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const currentTime = mounted && now ? now : new Date(Date.UTC(2026, 9, 17, 10, 0, 0));
  const mm = mounted && now ? String(currentTime.getMinutes()).padStart(2,'0') : '00';
  const ss = mounted && now ? String(currentTime.getSeconds()).padStart(2,'0') : '00';
  const ampm = mounted && now ? (currentTime.getHours() >= 12 ? 'PM' : 'AM') : 'AM';
  const h12 = mounted && now ? (currentTime.getHours() % 12 || 12) : 10;
  const daysInMonth = mounted && now ? new Date(currentTime.getFullYear(), currentTime.getMonth()+1, 0).getDate() : 31;
  const firstDayOfMonth = mounted && now ? new Date(currentTime.getFullYear(), currentTime.getMonth(), 1).getDay() : 4;
  const calDays: (number|null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) calDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calDays.push(d);
  while (calDays.length % 7 !== 0) calDays.push(null);

  return (
    <div
      suppressHydrationWarning
      style={{
        width: '100%',
        height: '100%',
        background: 'var(--surface-primary, #FFFFFF)',
        border: '1px solid var(--border-default, #E0E1E3)',
        borderRadius: '18px',
        boxShadow: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 20px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          background: 'var(--surface-card, #F6F6F6)',
          border: '1px solid var(--border-default, #E0E1E3)',
          borderRadius: '14px',
          padding: '16px 22px',
          textAlign: 'center',
          marginBottom: '16px',
          width: '100%',
          maxWidth: '240px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '4px' }}>
          <span
            className="ui-tabular"
            style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #26313A)', fontFamily: 'monospace', letterSpacing: '-0.02em', lineHeight: 1 }}
          >
            {mounted ? `${String(h12).padStart(2, '0')}:${mm}` : '--:--'}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--accent-primary, #26313A)', fontFamily: 'monospace' }}>{mounted ? ampm : '--'}</span>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, color: 'var(--text-secondary, #646E78)', fontFamily: 'monospace' }}>{mounted ? `${ss}s` : '--'}</span>
          </div>
        </div>
        <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #646E78)', marginTop: '6px' }}>
          {mounted && now ? `${days[now.getDay()]} · ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}` : 'Saturday · October 17, 2026'}
        </div>
      </div>
      <div
        style={{
          background: 'var(--surface-primary, #FFFFFF)',
          border: '1px solid var(--border-default, #E0E1E3)',
          borderRadius: '14px',
          padding: '14px',
          width: '100%',
          maxWidth: '240px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '10px' }}>
          <Calendar size={13} color="var(--accent-primary, #26313A)" />
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #26313A)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {mounted && now ? `${months[now.getMonth()]} ${now.getFullYear()}` : 'October 2026'}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px', textAlign: 'center' }}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <div key={i} style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #646E78)', padding: '2px 0' }}>
              {d}
            </div>
          ))}
          {calDays.map((d, i) => {
            const todayNum = mounted && now ? now.getDate() : 17;
            return (
            <div
              key={i}
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: d === todayNum ? 700 : 500,
                color: d === todayNum ? '#F8FAFC' : d ? 'var(--text-primary, #26313A)' : 'transparent',
                background: d === todayNum ? 'var(--accent-primary, #26313A)' : 'transparent',
                borderRadius: '6px',
                padding: '3px 0',
                transition: 'all 0.2s',
              }}
            >
              {d || ''}
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const { login, loginWithCredentials, sendPasswordReset, loadRememberedEmail, resetPasswordWithOtp } = auth;
  const { toast } = useToast();

  const [identifier, setIdentifier] = useState(''); // uid or email
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);
  const [remember, setRemember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginStage, setLoginStage] = useState<'idle' | 'verifying' | 'connecting' | 'success'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [sessionNoticeTone, setSessionNoticeTone] = useState<'warning' | 'info'>('info');
  const [redirectTarget, setRedirectTarget] = useState<string>('/feeds');
  const [gatewayStatus, setGatewayStatus] = useState<'checking' | 'online' | 'backend_unavailable' | 'browser_offline'>('checking');
  const [isBlocked, setIsBlocked] = useState(false);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);

  // Forgot password modal state
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'otp'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);
  const [resetError, setResetError] = useState('');
  const [isResetSubmitting, setIsResetSubmitting] = useState(false);
  const [resetResendCooldown, setResetResendCooldown] = useState(0);



  // Countdown timer for password reset OTP 60-second resend cooldown
  useEffect(() => {
    if (resetResendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResetResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resetResendCooldown]);

  // First-login OTP challenge state (AUTH-01)
  const [isFirstLoginModalOpen, setIsFirstLoginModalOpen] = useState(false);
  const [firstLoginChallengeToken, setFirstLoginChallengeToken] = useState('');
  const [firstLoginOtp, setFirstLoginOtp] = useState('');
  const [firstLoginMaskedEmail, setFirstLoginMaskedEmail] = useState('');
  const [firstLoginError, setFirstLoginError] = useState('');
  const [firstLoginLoading, setFirstLoginLoading] = useState(false);
  const [firstLoginCooldown, setFirstLoginCooldown] = useState(0);

  useEffect(() => {
    if (firstLoginCooldown <= 0) return;
    const timer = setInterval(() => {
      setFirstLoginCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [firstLoginCooldown]);

  // Force immediate cache purge and SW update on login page so users never see stale UI
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ('caches' in window) {
        caches.keys().then((keys) => {
          keys.forEach((key) => {
            if (key !== 'fr8x-cache-v6.0.0') {
              caches.delete(key).catch(() => {});
            }
          });
        }).catch(() => {});
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            reg.update().catch(() => {});
          }
        }).catch(() => {});
      }
    }
  }, []);

  // Verify real browser + backend gateway connectivity
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let isMounted = true;

    const verifyGateway = async () => {
      if (!navigator.onLine) {
        if (isMounted) setGatewayStatus('browser_offline');
        return;
      }
      if (isMounted) setGatewayStatus('checking');
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const res = await fetch('/api/health', { method: 'GET', cache: 'no-store', signal: controller.signal });
        clearTimeout(timer);
        if (isMounted) {
          setGatewayStatus(res.ok ? 'online' : 'backend_unavailable');
        }
      } catch {
        if (isMounted) {
          setGatewayStatus(navigator.onLine ? 'backend_unavailable' : 'browser_offline');
        }
      }
    };

    verifyGateway();
    const handleOnline = () => verifyGateway();
    const handleOffline = () => {
      if (isMounted) setGatewayStatus('browser_offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      isMounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Read URL reason and safe ?next= redirect parameter
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const reason = params.get('reason');
      if (reason === 'session_expired' || reason === 'inactivity') {
        setSessionNoticeTone('warning');
        setSessionNotice('Your session has expired due to inactivity. Please sign in again to continue.');
      } else if (reason === 'concurrent_device_login') {
        setSessionNoticeTone('warning');
        setSessionNotice("Your account was accessed from another device. For your security, FR8X allows only one active session per user, so this device has been signed out. If this wasn't you, please reset your password immediately.");
      } else if (reason === 'not_found') {
        setSessionNoticeTone('info');
        setSessionNotice('Requested page not found or unauthenticated. Please sign in to access the workspace.');
      } else if (reason === 'unauthorized' || reason === 'auth_required') {
        setSessionNoticeTone('info');
        setSessionNotice('Authentication required. Please sign in with your enterprise credentials.');
      }
      const safeNext = sanitizeNextRedirect(params.get('next'), '/feeds');
      setRedirectTarget(safeNext);
      const emailParam = params.get('email');
      if (emailParam) {
        setIdentifier(emailParam.trim());
      }
    }
  }, []);

  // Auto-redirect if already authenticated (prevents forced manual refresh / flash)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const activeUid = localStorage.getItem('fr8x_active_user_uid') || localStorage.getItem('fr8x_user_uid');
      if (activeUid && (auth?.isAuthenticated || document.cookie.includes('fr8x_session='))) {
        router.replace(redirectTarget);
      }
    }
  }, [auth?.isAuthenticated, router, redirectTarget]);

  // Prefetch destination route on mount and reset stuck spinner on bfcache restore
  useEffect(() => {
    try {
      router.prefetch(redirectTarget);
    } catch {}
    const onPageShow = () => {
      setIsLoading(false);
      setLoginStage('idle');
    };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      setIsLoading(false);
      setLoginStage('idle');
    };
  }, [router, redirectTarget]);

  // Restore remembered email on mount (password is never stored)
  useEffect(() => {
    try {
      const getSaved = loadRememberedEmail || (auth as any)?.loadRemembered;
      if (typeof getSaved === 'function') {
        const savedEmail = getSaved();
        if (savedEmail) {
          setIdentifier(savedEmail);
          setRemember(true);
        }
      }
    } catch {
      // Safe fallback if localStorage is blocked or unavailable
    }
  }, [loadRememberedEmail, auth]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return; // Prevent duplicate login submissions while authentication is in progress
    setErrorMessage('');
    setIsBlocked(false);

    const id = identifier.trim();
    if (!id || !password) {
      setErrorMessage('Please enter your User ID (or corporate email) and password.');
      return;
    }

    // If looks like email, validate format
    if (id.includes('@') && !isCorporateEmail(id)) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }

    setIsLoading(true);
    setLoginStage('verifying');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);

    let serverFailed = false;
    let res: Response | null = null;
    let json: any = null;

    try {
      res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: id, password, deviceId: getOrCreateDeviceId() }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      json = await res.json().catch(() => null);
    } catch {
      clearTimeout(timeoutId);
      serverFailed = true;
    }

    // Low-network recovery: if server proxy timed out or failed to reach, try direct Supabase auth
    if (serverFailed || !res || (res.status >= 500 && (!json || json.code === 'AUTH_TIMEOUT'))) {
      if (id.includes('@') && typeof loginWithCredentials === 'function') {
        try {
          const directRes = await loginWithCredentials(id, password, remember);
          if (directRes && directRes.success) {
            setLoginStage('success');
            setIsLoading(false);
            toast('Logged in successfully via low-network secure connection.');

            try {
              router.replace(redirectTarget);
            } catch {}

            setTimeout(() => {
              if (typeof window !== 'undefined' && window.location.pathname === '/login') {
                window.location.assign(redirectTarget);
              }
            }, 800);
            return;
          }
        } catch {
          // fall through to general failure
        }
      }
    }

    if (serverFailed || !res || !json) {
      setIsLoading(false);
      setLoginStage('idle');
      setErrorMessage('Unable to reach authentication server. Please check your network connection and retry.');
      return;
    }

    if (res.ok && json.success) {
      // AUTH-01: Intercept first-login 2FA challenge
      if (json.firstLoginRequired) {
        setIsLoading(false);
        setLoginStage('idle');
        setFirstLoginChallengeToken(json.challengeToken || '');
        setFirstLoginMaskedEmail(json.maskedEmail || json.email || id);
        setFirstLoginOtp('');
        setFirstLoginError('');
        setFirstLoginCooldown(60);
        setIsFirstLoginModalOpen(true);
        toast('First-time authentication challenge sent to your corporate email.');
        return;
      }

      setLoginStage('connecting');
      // Server authenticated — hand off verified profile to client session
      const loggedIn = login(id, remember, json, password);
      if (loggedIn) {
        setLoginStage('success');
        // Record login incident into Godfather client audit ledger
        try {
          const existingAudit = JSON.parse(localStorage.getItem('fr8x_gf_audit_logs') || '[]');
          const auditEntry = {
            actionId: `ACT-LOG-${Date.now()}`,
            actorUid: json.uid || id,
            actorEmail: json.email || id,
            actorName: json.displayName || id,
            actorRole: 'user',
            targetType: 'user',
            targetId: json.email || id,
            targetLabel: json.company || json.companyName || json.email || id,
            actionType: 'USER_LOGIN',
            reason: 'User authenticated into FR8X Workspace. Master Terms & Compliance Policy binding reaffirmed.',
            beforeSnapshot: null,
            afterSnapshot: {
              loginAt: new Date().toISOString(),
              email: json.email,
              company: json.company,
              sessionId: json.sessionId,
            },
            correlationId: `GF-LOG-${Date.now()}`,
            createdAt: new Date().toISOString(),
          };
          localStorage.setItem('fr8x_gf_audit_logs', JSON.stringify([auditEntry, ...existingAudit].slice(0, 500)));
        } catch {}

        toast(`Logged in successfully to FR8X Workspace as ${json.displayName || id}.`);
        if (json.token && json.refreshToken) {
          try {
            const { createClient } = await import('@/lib/supabase/client');
            const supabase = createClient();
            await Promise.race([
              supabase.auth.setSession({
                access_token: json.token,
                refresh_token: json.refreshToken,
              }),
              new Promise((resolve) => setTimeout(resolve, 2000)),
            ]);
          } catch {}
        }
        // Navigate directly without racing router.refresh() against router.push()
        try {
          router.replace(redirectTarget);
        } catch {}

        // Fallback guarantee: if client router navigation stalls, navigate directly
        setTimeout(() => {
          if (typeof window !== 'undefined' && window.location.pathname === '/login') {
            window.location.assign(redirectTarget);
            // Fallback contract: window.location.assign('/feeds'); router.replace('/feeds');
          }
        }, 800);

        setTimeout(() => {
          setIsLoading(false);
          setLoginStage('idle');
        }, 1500);
      } else {
        setIsLoading(false);
        setLoginStage('idle');
        setErrorMessage('Session initialization failed. Please try again.');
      }
    } else {
      setIsLoading(false);
      setLoginStage('idle');
      if (json.isPendingVerification) {
        setPendingVerificationEmail(json.email || (id.includes('@') ? id : null));
        setErrorMessage(json.error || 'Your account is pending email verification. Please check your email for your 15-minute verification link.');
        return;
      }

      if (json.isBlocked || res.status === 403) {
        setIsBlocked(true);
        if (json.passwordResetRequired) {
          const userTargetEmail = json.email || (id.includes('@') ? id : '');
          setErrorMessage(
            json.error ||
              'Security Lock: 3 invalid attempts detected. A password reset OTP has been dispatched from the server to your registered email.'
          );
          setResetEmail(userTargetEmail);
          setResetStep('otp');
          setResetError('');
          setIsForgotModalOpen(true);
          toast('Password reset OTP dispatched from server. Please check your email.');
        } else {
          setErrorMessage(json.error || 'ACCOUNT BLOCKED. CONTACT PLATFORM ADMINISTRATOR.');
        }
      } else {
        const remainingMsg =
          typeof json.attemptsRemaining === 'number'
            ? ` (${json.attemptsRemaining} attempt${json.attemptsRemaining === 1 ? '' : 's'} remaining)`
            : '';
        setErrorMessage((json.error || 'Invalid credentials.') + remainingMsg);
      }
    }
  };

  const handleVerifyFirstLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firstLoginOtp.trim().length < 6) {
      setFirstLoginError('Please enter the full 6-digit verification code.');
      return;
    }
    setFirstLoginLoading(true);
    setFirstLoginError('');
    try {
      const res = await fetch('/api/auth/verify-first-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: firstLoginChallengeToken,
          otp: firstLoginOtp.trim(),
        }),
      });
      const data = await res.json();
      setFirstLoginLoading(false);
      if (res.ok && data.success) {
        setIsFirstLoginModalOpen(false);
        const loggedIn = login(identifier.trim(), remember, data);
        if (loggedIn) {
          toast('First-time authentication verified! Welcome to FR8X Workspace.');
          // Navigate directly without racing router.refresh() against router.push()
        try {
          router.replace(redirectTarget);
        } catch {}

        // Fallback guarantee: if client router navigation stalls, navigate directly
        setTimeout(() => {
          if (typeof window !== 'undefined' && window.location.pathname === '/login') {
            window.location.assign(redirectTarget);
          }
        }, 800);

        setTimeout(() => {
          setIsLoading(false);
          setLoginStage('idle');
        }, 1500);
        } else {
          setFirstLoginError('Session initialization failed. Please try again.');
        }
      } else {
        setFirstLoginError(data.error || 'Verification code invalid or expired.');
      }
    } catch {
      setFirstLoginLoading(false);
      setFirstLoginError('Unable to connect to authentication server.');
    }
  };

  const handleResendFirstLoginOtp = async () => {
    if (firstLoginCooldown > 0 || firstLoginLoading) return;
    setFirstLoginError('');
    try {
      const res = await fetch('/api/auth/resend-first-login-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken: firstLoginChallengeToken }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFirstLoginCooldown(60);
        toast('New verification code dispatched to your email.');
      } else {
        setFirstLoginError(data.error || 'Failed to resend code.');
      }
    } catch {
      setFirstLoginError('Unable to reach server to resend code.');
    }
  };

  const openForgotModal = () => {
    if (!resetEmail && identifier.trim() && identifier.includes('@')) {
      setResetEmail(identifier.trim());
    }
    setResetError('');
    setResetStep('request');
    setIsForgotModalOpen(true);
  };

  const handleRequestResetOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!resetEmail.trim()) {
      setResetError('Please enter your corporate email address.');
      return;
    }

    setResetError('');
    setIsResetSubmitting(true);
    try {
      const fbReset = await sendPasswordReset(resetEmail.trim());
      if (fbReset.success) {
        toast(fbReset.message || `Password reset instructions dispatched to ${resetEmail}.`);
        setResetStep('otp');
        setResetResendCooldown(60);
        return;
      }
      setResetError(fbReset.error || 'Failed to dispatch password reset email.');
    } catch (err: any) {
      setResetError(err.message || 'Unable to contact authentication service.');
    } finally {
      setIsResetSubmitting(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resetResendCooldown > 0 || isResetSubmitting || !resetEmail.trim()) return;
    await handleRequestResetOtp();
  };

  const handleVerifyOtpAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');

    if (!resetOtp.trim() || resetOtp.trim().length !== 6) {
      setResetError('Please enter a valid 6-digit verification code.');
      return;
    }
    if (!resetNewPassword || resetNewPassword.length < 8) {
      setResetError('New password must be at least 8 characters long.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('Passwords do not match. Please re-enter.');
      return;
    }

    setIsResetSubmitting(true);
    try {
      const result = await resetPasswordWithOtp(
        resetEmail.trim(),
        resetOtp.trim(),
        resetNewPassword.trim()
      );

      if (!result.success) {
        setResetError(result.error || 'Invalid or expired OTP code.');
        setIsResetSubmitting(false);
        return;
      }

      toast('Password reset successfully! You can now sign in.');
      setIsForgotModalOpen(false);
      setIsBlocked(false);
      setIdentifier(resetEmail.trim());
      setPassword('');
      setErrorMessage('');
      setSessionNotice('Password successfully reset! Please sign in with your new password.');
      setResetOtp('');
      setResetNewPassword('');
      setResetConfirmPassword('');
      setResetStep('request');
      setResetResendCooldown(0);
    } catch (err: any) {
      setResetError(err.message || 'Password reset failed.');
    } finally {
      setIsResetSubmitting(false);
    }
  };

  return (
    <div
      className="login-page-shell"
      style={{
        minHeight: '100svh',
        background: 'var(--app-bg, #F7F9FC)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        position: 'relative',
        isolation: 'isolate',
        overflow: 'hidden auto',
      }}
    >
      <div className="login-artwork" aria-hidden="true" />
      <div
        className="login-composition"
        style={{
          width: '100%',
          maxWidth: '440px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <div style={{ flex: 1, minWidth: 0, maxWidth: '440px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div
          className="login-card"
          style={{
            width: '100%',
            overflow: 'hidden',
            background: 'rgba(255, 255, 255, 0.42)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            border: '1px solid rgba(255, 255, 255, 0.55)',
            borderRadius: '16px',
            boxShadow: 'none',
          }}
        >

        {/* Header */}
        <div
          className="login-card-header"
          style={{
            padding: '26px 24px 18px',
            background: 'transparent',
            borderBottom: '1px solid rgba(23, 43, 77, 0.10)',
            textAlign: 'center',
          }}
        >
          <div className="login-brand-lockup" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', margin: '0 auto 8px' }}>
            <img
              src="/ART/LOGOS/fr8x.svg"
              className="login-brand-logo"
              onError={(e) => {
                e.currentTarget.src = '/ART/LOGOS/logo_primary.svg';
                // Fallback alias: /FR8X ICON.png
              }}
              alt="FR8X"
              style={{
                width: '42px',
                height: '42px',
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <div className="login-brand-wordmark" style={{ fontWeight: 800, color: '#172B4D', letterSpacing: '0.05em', textTransform: 'uppercase', lineHeight: 1.1 }}>
              FR8X
            </div>
          </div>
          <h1 className="login-title" style={{ fontWeight: 700, margin: 0, color: '#172B4D', lineHeight: 1.25 }}>
            Sign In to Workspace
          </h1>
          <p className="login-subtitle" style={{ color: '#344563', margin: '5px 0 0', lineHeight: 1.45, fontWeight: 500 }}>
            Enterprise Freight Forwarding &amp; Reverse Auctions
          </p>
        </div>

        {/* Body */}
        <div className="login-card-body" style={{ padding: '22px 24px' }}>
          {sessionNotice && !errorMessage && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: sessionNoticeTone === 'warning' ? 'rgba(245, 240, 227, 0.92)' : 'rgba(234, 240, 244, 0.92)',
                border:
                  sessionNoticeTone === 'warning'
                    ? '1px solid rgba(195, 154, 72, 0.45)'
                    : '1px solid rgba(23, 105, 170, 0.30)',
                color: sessionNoticeTone === 'warning' ? '#78350F' : '#172B4D',
                fontSize: 'var(--fr8x-font-size, 13px)',
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                fontWeight: 500,
                lineHeight: 1.45,
                wordBreak: 'break-word',
              }}
            >
              {sessionNoticeTone === 'warning' ? (
                <Clock size={15} style={{ flexShrink: 0, marginTop: '2px', color: '#A47E32' }} />
              ) : (
                <Info size={15} style={{ flexShrink: 0, marginTop: '2px', color: '#5C86A4' }} />
              )}
              <span>{sessionNotice}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              aria-live="assertive"
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: '#FEF2F2',
                border: '1px solid rgba(185, 28, 28, 0.28)',
                color: '#B91C1C',
                fontSize: 'var(--fr8x-font-size, 13px)',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                fontWeight: 600,
                lineHeight: 1.45,
                wordBreak: 'break-word',
              }}
            >
              {isBlocked ? (
                <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px', color: '#B91C1C' }} />
              ) : (
                <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '2px', color: '#B91C1C' }} />
              )}
              <span>{errorMessage}</span>
            </div>
          )}

          {pendingVerificationEmail && (
            <div
              role="status"
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'var(--accent-info-pale, #EAF0F4)',
                border: '1px solid rgba(127, 166, 194, 0.38)',
                color: 'var(--text-primary, #26313A)',
                fontSize: 'var(--fr8x-font-size, 13px)',
                marginBottom: '16px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Mail size={15} style={{ color: 'var(--accent-primary, #26313A)', flexShrink: 0 }} />
                <span>Need a fresh 15-minute verification link?</span>
              </div>
              <Link
                href={`/verify-email?email=${encodeURIComponent(pendingVerificationEmail)}`}
                style={{
                  fontWeight: 600,
                  color: 'var(--accent-primary, #26313A)',
                  textDecoration: 'underline',
                  whiteSpace: 'nowrap',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                }}
              >
                Resend Verification Link →
              </Link>
            </div>
          )}

          <form onSubmit={handleLogin}>
            {/* User ID / Email */}
            <div className="field" style={{ marginBottom: '14px' }}>
              <label htmlFor="login-identifier" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, color: '#243B53', display: 'block', marginBottom: '5px' }}>
                User ID or Corporate Email
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Mail
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '14px',
                    color: '#526579',
                    pointerEvents: 'none',
                    zIndex: 2,
                  }}
                />
                <input
                  id="login-identifier"
                  type="text"
                  className="input login-input-field"
                  placeholder="name@company.com or User ID"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  style={{
                    width: '100%',
                    height: '44px',
                    paddingLeft: '40px',
                    paddingRight: '14px',
                    borderRadius: '10px',
                    border: '1px solid rgba(23, 43, 77, 0.22)',
                    backgroundColor: 'rgba(255, 255, 255, 0.86)',
                    color: '#172B4D',
                    transition: 'all 0.2s ease',
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div className="field" style={{ marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                <label htmlFor="login-password" style={{ fontWeight: 600, color: '#243B53' }}>
                  Password
                </label>
                <button
                  type="button"
                  onClick={openForgotModal}
                  aria-haspopup="dialog"
                  aria-expanded={isForgotModalOpen}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#1769AA',
                    fontWeight: 600,
                    padding: '2px 4px',
                    cursor: 'pointer',
                    textDecoration: 'underline',
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Lock
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '14px',
                    color: '#526579',
                    pointerEvents: 'none',
                    zIndex: 2,
                  }}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input login-input-field"
                  placeholder="Enter your account password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => setIsCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                  onKeyUp={(e) => setIsCapsLockOn(Boolean(e.getModifierState?.('CapsLock')))}
                  onBlur={() => setIsCapsLockOn(false)}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  required
                  style={{
                    width: '100%',
                    height: '44px',
                    paddingLeft: '40px',
                    paddingRight: '46px',
                    borderRadius: '10px',
                    border: '1px solid rgba(23, 43, 77, 0.22)',
                    backgroundColor: 'rgba(255, 255, 255, 0.86)',
                    color: '#172B4D',
                    transition: 'all 0.2s ease',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '4px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#344563',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '38px',
                    height: '38px',
                    padding: 0,
                    borderRadius: '8px',
                  }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {isCapsLockOn && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    marginTop: '6px',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    fontWeight: 600,
                    color: '#B45309',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <AlertCircle size={13} />
                  <span>Caps Lock is on</span>
                </div>
              )}
            </div>

            {/* Remember Me + Verified Gateway Connectivity */}
            <div className="login-remember-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
              <label htmlFor="remember-device" style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 500, color: '#243B53', cursor: 'pointer', margin: 0, userSelect: 'none' }}>
                <input
                  id="remember-device"
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#1769AA' }}
                />
                <span>Remember this device</span>
              </label>
              <span
                role="status"
                aria-live="polite"
                className="gateway-status-pill"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 600,
                  color:
                    gatewayStatus === 'online'
                      ? '#059669'
                      : gatewayStatus === 'checking'
                      ? '#64748B'
                      : '#D97706',
                  background:
                    gatewayStatus === 'online'
                      ? 'rgba(16, 185, 129, 0.08)'
                      : 'rgba(245, 158, 11, 0.08)',
                  padding: '3px 8px',
                  borderRadius: '12px',
                  border:
                    gatewayStatus === 'online'
                      ? '1px solid rgba(16, 185, 129, 0.2)'
                      : '1px solid rgba(245, 158, 11, 0.2)',
                }}
              >
                {gatewayStatus === 'online' ? (
                  <>
                    <Wifi size={11} /> Gateway Online
                  </>
                ) : gatewayStatus === 'browser_offline' ? (
                  <>
                    <WifiOff size={11} /> Browser Offline
                  </>
                ) : gatewayStatus === 'backend_unavailable' ? (
                  <>
                    <WifiOff size={11} /> Gateway Unavailable
                  </>
                ) : (
                  <>
                    <RefreshCw size={11} style={{ animation: 'spin 1.2s linear infinite' }} /> Verifying Gateway…
                  </>
                )}
              </span>
            </div>

            <button
              type="submit"
              className="btn primary login-submit-btn"
              aria-live="polite"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                minHeight: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #1769AA 0%, #0E4D82 100%)',
                color: '#FFFFFF',
                fontWeight: 700,
                border: 'none',
                boxShadow: 'none',
                cursor: isLoading ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <RefreshCw size={15} style={{ animation: 'spin 0.8s linear infinite' }} />
                  <span>
                    {loginStage === 'connecting'
                      ? 'Connecting to Workspace…'
                      : loginStage === 'success'
                      ? 'Redirecting…'
                      : 'Verifying Credentials…'}
                  </span>
                </>
              ) : (
                <>
                  <span>Sign in to Workspace</span> <ArrowRight size={15} />
                </>
              )}
            </button>

            <div className="login-terms-notice" style={{ marginTop: '14px', textAlign: 'center', fontSize: 'var(--fr8x-font-size, 13px)', color: '#526579', lineHeight: 1.5 }}>
              By signing in, you confirm compliance with the{' '}
              <Link href="/terms" target="_blank" style={{ color: '#1769AA', fontWeight: 600, textDecoration: 'underline' }}>
                Master Terms of Service
              </Link>
              , One User One Login Policy, and{' '}
              <Link href="/privacy" target="_blank" style={{ color: '#1769AA', fontWeight: 600, textDecoration: 'underline' }}>
                Privacy Policy
              </Link>
              .
            </div>
          </form>
        </div>

        {/* Footer */}
        <div
          className="login-card-footer"
          style={{
            padding: '15px 24px',
            background: 'transparent',
            borderTop: '1px solid rgba(23, 43, 77, 0.10)',
            textAlign: 'center',
            fontSize: 'var(--fr8x-font-size, 13px)',
            color: '#344563',
            fontWeight: 500,
          }}
        >
          New freight organization?{' '}
          <Link href="/register" style={{ color: '#1769AA', fontWeight: 700, textDecoration: 'underline' }}>
            Register Company
          </Link>

          <div
            style={{
              marginTop: '8px',
              fontSize: 'var(--fr8x-font-size, 13px)',
              color: '#526579',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <ShieldCheck size={14} style={{ color: '#059669' }} />
            <span>256-Bit TLS Bank-Grade Encrypted · Zero-Trust Isolated</span>
          </div>
        </div>
      </div>


      {/* Forgot Password Modal with OTP Workflow */}
      {isForgotModalOpen && (
        <div className="gf-modal-overlay gf-modal-backdrop">
          <div className="gf-modal-card" style={{ width: '92vw', maxWidth: '440px' }}>
            <div className="gf-modal-header">
              <div className="gf-modal-title flex items-center gap-2">
                <KeyRound className="lucide w-4 h-4 text-sky-600" />
                <span>
                  {resetStep === 'otp'
                    ? 'Verify OTP & Reset Password'
                    : 'Reset Account Password'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsForgotModalOpen(false);
                  setResetError('');
                  setResetStep('request');
                }}
                className="gf-modal-close-btn close-red-box"
              >
                <X className="lucide w-4 h-4" />
              </button>
            </div>

            {resetStep === 'request' ? (
              <form onSubmit={handleRequestResetOtp} style={{ padding: '16px' }} className="space-y-3">
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', margin: 0, lineHeight: 1.4 }}>
                  Enter your registered corporate email. A secure 6-digit password reset OTP will be dispatched from the server.
                </p>

                {resetError && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid #f0c8ce',
                      color: 'var(--red)',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                    }}
                  >
                    {resetError}
                  </div>
                )}

                <div className="field">
                  <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    Verified Corporate Email
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="input"
                    style={{ width: '100%', height: '34px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotModalOpen(false);
                      setResetError('');
                    }}
                    className="btn secondary sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isResetSubmitting || !resetEmail.trim()}
                    className="btn primary sm"
                  >
                    {isResetSubmitting ? 'Dispatching…' : 'Send Reset Code'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtpAndReset} style={{ padding: '16px' }} className="space-y-3">
                <div
                  style={{
                    padding: '8px 12px',
                    background: 'var(--surface-secondary, #F9FAFB)',
                    border: '1px solid var(--border-default, #D9DEE5)',
                    borderRadius: '6px',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    color: 'var(--accent-primary, #006B68)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    lineHeight: 1.4,
                  }}
                >
                  <Mail size={15} style={{ flexShrink: 0, color: 'var(--accent-primary, #006B68)' }} />
                  <span>
                    A 6-digit OTP was dispatched from the server to <strong>{resetEmail || 'your email'}</strong>. Enter it below to unlock your account.
                  </span>
                </div>

                {resetError && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid #f0c8ce',
                      color: 'var(--red)',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                    }}
                  >
                    {resetError}
                  </div>
                )}

                <div className="field">
                  <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    6-Digit Verification OTP Code <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                    className="input"
                    style={{
                      width: '100%',
                      height: '36px',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      fontWeight: 700,
                      letterSpacing: '3px',
                      textAlign: 'center',
                    }}
                    autoFocus
                  />
                </div>

                <div className="field">
                  <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    New Password <span className="req">*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showResetNewPassword ? 'text' : 'password'}
                      required
                      placeholder="At least 8 characters"
                      value={resetNewPassword}
                      onChange={(e) => setResetNewPassword(e.target.value)}
                      className="input"
                      style={{ width: '100%', height: '34px', fontSize: 'var(--fr8x-font-size, 13px)', paddingRight: '36px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetNewPassword(!showResetNewPassword)}
                      style={{
                        position: 'absolute',
                        right: '6px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-secondary, #64748B)',
                        padding: '2px',
                      }}
                      aria-label={showResetNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showResetNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                  {/* Password strength bar */}
                  {resetNewPassword.length > 0 && (
                    <div style={{ marginTop: '5px' }}>
                      <div style={{ height: '4px', borderRadius: '2px', background: 'var(--border-subtle, #E5E7EB)', overflow: 'hidden' }}>
                        <div style={{
                          height: '100%',
                          width: `${(calcPasswordStrength(resetNewPassword).score / 5) * 100}%`,
                          background: calcPasswordStrength(resetNewPassword).color,
                          borderRadius: '2px', transition: 'width 0.3s, background 0.3s',
                        }} />
                      </div>
                      <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: calcPasswordStrength(resetNewPassword).color }}>
                        {calcPasswordStrength(resetNewPassword).label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, display: 'block', marginBottom: '4px' }}>
                    Confirm New Password <span className="req">*</span>
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showResetConfirmPassword ? 'text' : 'password'}
                      required
                      placeholder="Re-enter new password"
                      value={resetConfirmPassword}
                      onChange={(e) => setResetConfirmPassword(e.target.value)}
                      className="input"
                      style={{ width: '100%', height: '34px', fontSize: 'var(--fr8x-font-size, 13px)', paddingRight: '36px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetConfirmPassword(!showResetConfirmPassword)}
                      style={{
                        position: 'absolute',
                        right: '6px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-secondary, #64748B)',
                        padding: '2px',
                      }}
                      aria-label={showResetConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showResetConfirmPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setResetStep('request');
                        setResetError('');
                      }}
                      style={{ background: 'none', border: 'none', color: 'var(--brand)', fontSize: 'var(--fr8x-font-size, 13px)', cursor: 'pointer', padding: 0 }}
                    >
                      Change Email
                    </button>
                    <button
                      type="button"
                      onClick={handleResendResetOtp}
                      disabled={resetResendCooldown > 0 || isResetSubmitting}
                      className="btn secondary sm"
                      style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px', height: '26px' }}
                    >
                      {resetResendCooldown > 0 ? `Resend in ${resetResendCooldown}s` : 'Resend Code'}
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotModalOpen(false);
                        setResetError('');
                        setResetStep('request');
                      }}
                      className="btn secondary sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isResetSubmitting ||
                        resetOtp.length !== 6 ||
                        resetNewPassword.length < 8 ||
                        !resetConfirmPassword ||
                        resetNewPassword !== resetConfirmPassword
                      }
                      className="btn primary sm"
                    >
                      {isResetSubmitting ? 'Verifying…' : 'Verify & Reset Password'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* First-Login 2FA Challenge Modal (AUTH-01) */}
      {isFirstLoginModalOpen && (
        <div className="gf-modal-overlay gf-modal-backdrop">
          <div className="gf-modal-card" style={{ width: '92vw', maxWidth: '440px' }}>
            <div className="gf-modal-header">
              <div className="gf-modal-title flex items-center gap-2">
                <ShieldCheck className="lucide w-4 h-4 text-emerald-600" />
                <span>First-Time Sign-In Verification</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsFirstLoginModalOpen(false);
                  setFirstLoginError('');
                  setFirstLoginOtp('');
                }}
                className="gf-modal-close-btn close-red-box"
              >
                <X className="lucide w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleVerifyFirstLogin} style={{ padding: '20px' }}>
              <div style={{ marginBottom: '16px' }}>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  To secure your enterprise workspace account, a 6-digit verification code has been dispatched to{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>{firstLoginMaskedEmail}</strong>.
                </p>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Please enter the code below to complete first-time account authorization.
                </p>
              </div>

              {firstLoginError && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    color: '#ef4444',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    marginBottom: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <AlertCircle className="lucide w-4 h-4 shrink-0" />
                  <span>{firstLoginError}</span>
                </div>
              )}

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, marginBottom: '6px' }}>
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={firstLoginOtp}
                  onChange={(e) => setFirstLoginOtp(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="e.g. 123456"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    letterSpacing: '4px',
                    textAlign: 'center',
                    fontWeight: 600,
                  }}
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={handleResendFirstLoginOtp}
                  disabled={firstLoginCooldown > 0 || firstLoginLoading}
                  className="btn secondary sm"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px' }}
                >
                  {firstLoginCooldown > 0 ? `Resend in ${firstLoginCooldown}s` : 'Resend Code'}
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsFirstLoginModalOpen(false);
                      setFirstLoginError('');
                      setFirstLoginOtp('');
                    }}
                    className="btn secondary sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={firstLoginLoading || firstLoginOtp.trim().length !== 6}
                    className="btn primary sm"
                  >
                    {firstLoginLoading ? 'Verifying…' : 'Verify & Sign In'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}



      </div>
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        .login-artwork {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          width: 100%;
          height: 100%;
          background: url(/ART/fr8x-login-background.svg) center / contain no-repeat;
          opacity: 0.4;
        }
        .login-page-shell .login-card {
          background: rgba(255, 255, 255, 0.42) !important;
          background-color: rgba(255, 255, 255, 0.42) !important;
          border: 1px solid rgba(255, 255, 255, 0.55) !important;
          box-shadow: none;
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .login-page-shell .login-input-field {
          background-color: #FFFFFF !important;
          border: 1.5px solid #94A3B8 !important;
          color: #172B4D !important;
          border-radius: 8px !important;
          font-family: "Calibri Light", Calibri, Carlito, "Segoe UI", Arial, sans-serif !important;
          font-size: var(--fr8x-font-size, 14px) !important;
        }
        .login-page-shell .login-input-field::placeholder {
          color: #64748B !important;
          opacity: 1 !important;
        }
        .login-page-shell .login-input-field:focus {
          border-color: #1769AA !important;
          box-shadow: 0 0 0 3px rgba(23, 105, 170, 0.14) !important;
          background-color: #FFFFFF !important;
          outline: none !important;
        }
        html:not([data-theme='dark']) .login-page-shell button.login-submit-btn {
          background: #1769AA !important;
          background-color: #1769AA !important;
          color: #FFFFFF !important;
          border: 1px solid #0E4D82 !important;
          border-radius: 8px !important;
          font-family: var(--fr8x-font-family, "Calibri Light", Calibri, Carlito, "Segoe UI", Arial, sans-serif) !important;
          font-size: var(--fr8x-font-size, 14px) !important;
          font-weight: 700 !important;
        }
        html:not([data-theme='dark']) .login-page-shell button.login-submit-btn:hover:not(:disabled) {
          background: #12588F !important;
          background-color: #12588F !important;
        }
        .login-page-shell .login-card-header,
        .login-page-shell .login-card-body,
        .login-page-shell .login-card-footer {
          background: transparent !important;
          background-color: transparent !important;
        }
        html[data-theme='dark'] .login-page-shell {
          background: var(--bg-app, #0B1018) !important;
          color: var(--text-primary, #F1F5F9) !important;
        }
        html[data-theme='dark'] .login-page-shell .login-card {
          background: rgba(20, 29, 41, 0.92) !important;
          background-color: rgba(20, 29, 41, 0.92) !important;
          border: 1px solid var(--border-default, #2C3A4D) !important;
          color: var(--text-primary, #F1F5F9) !important;
        }
        html[data-theme='dark'] .login-page-shell .login-brand-wordmark,
        html[data-theme='dark'] .login-page-shell .login-title,
        html[data-theme='dark'] .login-page-shell label {
          color: var(--text-primary, #F1F5F9) !important;
        }
        html[data-theme='dark'] .login-page-shell .gfl-clean-input-box {
          background: var(--bg-input, #101A27) !important;
          border-color: var(--border-default, #2C3A4D) !important;
        }
        html[data-theme='dark'] .login-page-shell .login-subtitle,
        html[data-theme='dark'] .login-page-shell .login-terms-notice,
        html[data-theme='dark'] .login-page-shell .login-card-footer {
          color: var(--text-secondary, #B8C4D4) !important;
        }
        html[data-theme='dark'] .login-page-shell .login-input-field {
          background: var(--bg-input, #101A27) !important;
          border-color: var(--border-default, #2C3A4D) !important;
          color: var(--text-primary, #F1F5F9) !important;
        }
        html[data-theme='dark'] .login-page-shell .login-input-field:focus {
          background: var(--bg-surface-2, #1A2533) !important;
          border-color: var(--accent-primary, #38A8F5) !important;
        }
        html[data-theme='dark'] .login-page-shell .login-input-field::placeholder {
          color: var(--text-muted, #96A5B9) !important;
        }
        @media (max-width: 640px) {
          .login-page-shell {
            min-height: 100svh !important;
            align-items: center !important;
            padding: max(16px, env(safe-area-inset-top)) 12px max(16px, env(safe-area-inset-bottom)) !important;
            box-sizing: border-box !important;
          }
          .login-page-shell .login-card {
            background: rgba(255, 255, 255, 0.44) !important;
            background-color: rgba(255, 255, 255, 0.44) !important;
            border-color: rgba(255, 255, 255, 0.58) !important;
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
          }
          html[data-theme='dark'] .login-page-shell .login-card {
            background: rgba(20, 29, 41, 0.94) !important;
            background-color: rgba(20, 29, 41, 0.94) !important;
            border-color: var(--border-default, #2C3A4D) !important;
          }
          .login-page-shell .login-card-header,
          .login-page-shell .login-card-body,
          .login-page-shell .login-card-footer {
            background: transparent !important;
            background-color: transparent !important;
          }
          .login-composition { max-width: 440px !important; padding: 0 !important; gap: 0 !important; }
          .login-card { border-radius: 14px !important; box-shadow: none; }
          .login-card-body { padding: 16px !important; }
          .login-card-header { padding: 16px !important; text-align: left !important; }
          .login-brand-lockup { flex-direction: row !important; justify-content: flex-start !important; gap: 8px !important; margin: 0 0 10px !important; }
          .login-brand-logo {
            width: 32px !important;
            height: 32px !important;
          }
          .login-brand-lockup > div { font-size: 18px !important; }
          .login-title { font-size: 20px !important; line-height: 1.25 !important; }
          .login-subtitle { margin-top: 3px !important; font-size: 11px !important; line-height: 1.4 !important; }
          .login-card-body .field { margin-bottom: 12px !important; }
          .login-card-body label { font-size: var(--fr8x-font-size, 14px) !important; }
          .login-input-field {
            font-size: var(--fr8x-font-size, 14px) !important;
            height: 44px !important;
          }
          .login-card-body .field > div:first-child > button { min-height: 36px; padding-inline: 6px !important; font-size: var(--fr8x-font-size, 14px) !important; }
          .login-submit-btn {
            min-height: 44px !important;
            height: 44px !important;
            font-size: var(--fr8x-font-size, 14px) !important;
          }
          .login-remember-row {
            flex-direction: row !important;
            align-items: center !important;
            justify-content: space-between !important;
            gap: 8px 12px !important;
            margin-bottom: 16px !important;
          }
          .gateway-status-pill {
            font-size: 11px !important;
            min-height: 28px;
            padding: 3px 8px !important;
          }
          .login-terms-notice { margin-top: 12px !important; font-size: 11px !important; line-height: 1.5 !important; }
          .login-card-footer { padding: 12px 16px !important; font-size: 11px !important; }
        }
        @media (max-width: 380px) {
          .login-page-shell { padding-inline: 8px !important; }
          .login-card-header { padding: 14px !important; }
          .login-card-body { padding: 14px !important; }
          .login-remember-row {
            flex-direction: row !important;
            align-items: center !important;
            flex-wrap: wrap !important;
            gap: 4px 8px !important;
          }
        }
      `,
        }}
      />
    </div>
  );
}
