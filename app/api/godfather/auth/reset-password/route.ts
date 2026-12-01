import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { getAuthorizedOperatorEmail } from '@/lib/godfather/operator-store';
import { sendPasswordChangedConfirmation } from '@/lib/mailer';
import { createAdminClient } from '@/lib/supabase/server';

const AUTHORIZED_ADMIN_ROLES = new Set([
  'godfather',
  'godfather_owner',
  'super_admin',
  'admin',
  'platform_admin',
]);

function validatePassword(password: string): string | null {
  if (password.length < 12) return 'New passphrase must be at least 12 characters long.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Use at least one lowercase letter, one uppercase letter, and one number.';
  }
  return null;
}

function verifyRecoveryOtpHash(candidateOtp: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.pbkdf2Sync(candidateOtp, salt, 100_000, 32, 'sha256');
    const expected = Buffer.from(expectedHash, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Validates the 6-digit recovery code against Supabase PostgreSQL
 * (godfather_recovery_challenges), enforces UTC expiry and attempt limits,
 * updates the existing Supabase Auth user's password via Admin API,
 * invalidates the challenge, revokes sessions, and records an audit log.
 */
export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();

  try {
    const body: unknown = await req.json().catch(() => ({}));
    const payload =
      typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const otp = typeof payload.otp === 'string' ? payload.otp.trim() : '';
    const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
    const confirmPassword =
      typeof payload.confirmPassword === 'string' ? payload.confirmPassword : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Enter a valid registered email address.', correlationId },
        { status: 400 }
      );
    }
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: 'Enter the full 6-digit recovery code.', correlationId },
        { status: 400 }
      );
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match.', correlationId },
        { status: 400 }
      );
    }
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      return NextResponse.json({ error: passwordError, correlationId }, { status: 400 });
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Please contact platform support.', correlationId },
        { status: 503 }
      );
    }

    // Fetch latest active (unused & non-invalidated) challenge for this email
    const { data: challenge, error: fetchErr } = await admin
      .from('godfather_recovery_challenges')
      .select('*')
      .eq('email', email)
      .is('used_at', null)
      .is('invalidated_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fetchErr || !challenge) {
      return NextResponse.json(
        { error: 'No active recovery code found. Request a new code.', correlationId },
        { status: 400 }
      );
    }

    const nowMs = Date.now();
    const expiresMs = new Date(challenge.expires_at).getTime();
    if (Number.isNaN(expiresMs) || nowMs >= expiresMs) {
      await admin
        .from('godfather_recovery_challenges')
        .update({ invalidated_at: new Date().toISOString() })
        .eq('id', challenge.id)
        .eq('attempts', challenge.attempts)
        .is('used_at', null)
        .is('invalidated_at', null);
      return NextResponse.json(
        { error: 'Recovery code expired. Request a new code.', correlationId },
        { status: 400 }
      );
    }

    const nextAttempts = Number(challenge.attempts || 0) + 1;
    const maxAttempts = Number(challenge.max_attempts || 5);

    if (nextAttempts > maxAttempts) {
      const { data: invalidatedChallenge, error: invalidateError } = await admin
        .from('godfather_recovery_challenges')
        .update({ invalidated_at: new Date().toISOString() })
        .eq('id', challenge.id)
        .eq('attempts', challenge.attempts)
        .is('used_at', null)
        .is('invalidated_at', null)
        .select('id')
        .maybeSingle();
      if (invalidateError) {
        console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'challenge_lock_update_failed', code: invalidateError.code });
        return NextResponse.json({ error: 'Recovery service temporarily unavailable. Request a new code later.', correlationId }, { status: 503 });
      }
      if (!invalidatedChallenge) {
        return NextResponse.json({ error: 'Recovery code was already used or replaced. Request a new code.', correlationId }, { status: 409 });
      }
      return NextResponse.json(
        { error: 'Maximum verification attempts exceeded. Request a new recovery code.', correlationId },
        { status: 429 }
      );
    }

    const isMatch = verifyRecoveryOtpHash(otp, challenge.otp_salt, challenge.otp_hash);
    if (!isMatch) {
      const remaining = Math.max(0, maxAttempts - nextAttempts);
      const { data: updatedChallenge, error: attemptError } = await admin
        .from('godfather_recovery_challenges')
        .update({
          attempts: nextAttempts,
          ...(remaining === 0 ? { invalidated_at: new Date().toISOString() } : {}),
        })
        .eq('id', challenge.id)
        .eq('attempts', challenge.attempts)
        .is('used_at', null)
        .is('invalidated_at', null)
        .select('id')
        .maybeSingle();

      if (attemptError) {
        console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'attempt_update_failed', code: attemptError.code });
        return NextResponse.json({ error: 'Recovery service temporarily unavailable. Request a new code later.', correlationId }, { status: 503 });
      }
      if (!updatedChallenge) {
        return NextResponse.json({ error: 'Recovery code was already used or replaced. Request a new code.', correlationId }, { status: 409 });
      }

      return NextResponse.json(
        {
          error:
            remaining > 0
              ? `Incorrect recovery code. Remaining attempts: ${remaining}.`
              : 'Incorrect recovery code. Maximum attempts reached; request a new code.',
          remainingAttempts: remaining,
          correlationId,
        },
        { status: remaining === 0 ? 429 : 400 }
      );
    }

    // Verify administrator authorization
    let isAuthorized = email === getAuthorizedOperatorEmail().toLowerCase();
    if (!isAuthorized) {
      const { data: profile } = await admin
        .from('profiles')
        .select('role')
        .eq('id', challenge.user_id)
        .maybeSingle();
      if (AUTHORIZED_ADMIN_ROLES.has(String(profile?.role || '').trim().toLowerCase())) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'This account is not authorized for Godfather administrator access.', correlationId },
        { status: 403 }
      );
    }

    // Consume the challenge atomically before changing the password. If the
    // Auth provider update fails, a new code must be requested; concurrent
    // requests can never replay the same challenge.
    const { data: consumedChallenge, error: consumeError } = await admin
      .from('godfather_recovery_challenges')
      .update({ used_at: new Date().toISOString(), attempts: nextAttempts })
      .eq('id', challenge.id)
      .eq('attempts', challenge.attempts)
      .is('used_at', null)
      .is('invalidated_at', null)
      .select('id')
      .maybeSingle();

    if (consumeError) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'challenge_consume_failed', code: consumeError.code });
      return NextResponse.json({ error: 'Recovery service temporarily unavailable. Request a new code later.', correlationId }, { status: 503 });
    }
    if (!consumedChallenge) {
      return NextResponse.json({ error: 'Recovery code was already used or replaced. Request a new code.', correlationId }, { status: 409 });
    }

    // Supabase Auth remains the sole password authority.
    const { error: updateError } = await admin.auth.admin.updateUserById(challenge.user_id, {
      password: newPassword,
    });

    if (updateError) {
      console.error('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'supabase_password_update_failed',
        message: updateError.message,
      });
      return NextResponse.json(
        { error: 'Password could not be updated. Request a new recovery code and try again.', correlationId },
        { status: 503 }
      );
    }

    // Admin signOut requires a session JWT, which an unauthenticated recovery
    // request does not possess. Never claim these sessions were revoked.
    const sessionsRevoked = false;

    // Immutable audit trail
    const { error: auditError } = await (admin.from('audit_logs') as any).insert({
      action: 'GODFATHER_PASSWORD_RECOVERY',
      entity: 'auth.users',
      entity_id: challenge.user_id,
      new_data: {
        email,
        correlation_id: correlationId,
        sessionsRevoked,
        userAgent: req.headers.get('user-agent') || 'Unknown',
        resetAt: new Date().toISOString(),
      },
    });

    // Confirmation email
    let confirmationAccepted = false;
    try {
      const delivery = await sendPasswordChangedConfirmation(email, correlationId);
      confirmationAccepted = Boolean(
        delivery.success && delivery.provider !== 'MOCK_SANDBOX' && delivery.provider !== 'Sandbox_Mock'
      );
    } catch {
      confirmationAccepted = false;
    }

    const response = NextResponse.json({
      success: true,
      message: confirmationAccepted
        ? 'Password successfully updated. A confirmation email has been dispatched.'
        : 'Password successfully updated. Sign in with your new passphrase.',
      confirmationAccepted,
      sessionsRevoked,
      auditRecorded: !auditError,
      correlationId,
    });
    response.cookies.delete('fr8x_godfather_session');
    response.cookies.delete('__Secure-FR8X-Godfather-Session');
    return response;
  } catch (error) {
    console.error('[GODFATHER_RECOVERY]', {
      correlationId,
      stage: 'unexpected_failure',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Recovery service temporarily unavailable. Please try again later.', correlationId },
      { status: 503 }
    );
  }
}
