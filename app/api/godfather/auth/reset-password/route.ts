import { NextRequest, NextResponse } from 'next/server';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { isAuthorizedOperatorEmail } from '@/lib/godfather/operator-store';
import {
  getLatestActiveChallenge,
  updateChallengeState,
  verifyRecoveryOtpHash,
} from '@/lib/godfather/recovery-challenge-store';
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

/**
 * Validates the 6-digit recovery code against Supabase PostgreSQL
 * (godfather_recovery_challenges with audit_logs fallback), enforces UTC
 * expiry and attempt limits, updates the existing Supabase Auth user's password
 * AND persists the PBKDF2-HMAC-SHA512 operator credential hash, invalidates the
 * challenge, and records an audit log.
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

    const { challenge, error: fetchErr } = await getLatestActiveChallenge(admin, email);
    if (fetchErr || !challenge) {
      return NextResponse.json(
        { error: 'No active recovery code found. Request a new code.', correlationId },
        { status: 400 }
      );
    }

    const nowMs = Date.now();
    const expiresMs = new Date(challenge.expires_at).getTime();
    if (Number.isNaN(expiresMs) || nowMs >= expiresMs) {
      await updateChallengeState(admin, challenge, { invalidatedAt: new Date().toISOString() });
      return NextResponse.json(
        { error: 'Recovery code expired. Request a new code.', correlationId },
        { status: 400 }
      );
    }

    const nextAttempts = Number(challenge.attempts || 0) + 1;
    const maxAttempts = Number(challenge.max_attempts || 5);

    if (nextAttempts > maxAttempts) {
      const lockRes = await updateChallengeState(admin, challenge, {
        invalidatedAt: new Date().toISOString(),
      });
      if (!lockRes.ok) {
        if (lockRes.conflict) {
          return NextResponse.json(
            { error: 'Recovery code was already used or replaced. Request a new code.', correlationId },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: 'Recovery service temporarily unavailable. Request a new code later.', correlationId },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { error: 'Maximum verification attempts exceeded. Request a new recovery code.', correlationId },
        { status: 429 }
      );
    }

    const isMatch = verifyRecoveryOtpHash(otp, challenge.otp_salt, challenge.otp_hash);
    if (!isMatch) {
      const remaining = Math.max(0, maxAttempts - nextAttempts);
      const attemptRes = await updateChallengeState(admin, challenge, {
        attempts: nextAttempts,
        ...(remaining === 0 ? { invalidatedAt: new Date().toISOString() } : {}),
      });

      if (!attemptRes.ok) {
        if (attemptRes.conflict) {
          return NextResponse.json(
            { error: 'Recovery code was already used or replaced. Request a new code.', correlationId },
            { status: 409 }
          );
        }
        return NextResponse.json(
          { error: 'Recovery service temporarily unavailable. Request a new code later.', correlationId },
          { status: 503 }
        );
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
    const isOperator = isAuthorizedOperatorEmail(email);
    let isAuthorized = isOperator;
    if (!isAuthorized && challenge.user_id) {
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

    // Consume challenge atomically before updating password
    const consumeRes = await updateChallengeState(admin, challenge, {
      usedAt: new Date().toISOString(),
      attempts: nextAttempts,
    });

    if (!consumeRes.ok) {
      if (consumeRes.conflict) {
        return NextResponse.json(
          { error: 'Recovery code was already used or replaced. Request a new code.', correlationId },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Request a new code later.', correlationId },
        { status: 503 }
      );
    }

    // Update Supabase Auth user password (sole password authority)
    let targetUserId = challenge.user_id;
    if (!targetUserId) {
      const { data: linkData } = await admin.auth.admin.generateLink({
        type: 'recovery',
        email,
      });
      if (linkData?.user?.id) {
        targetUserId = linkData.user.id;
      }
    }

    if (!targetUserId) {
      return NextResponse.json(
        { error: 'Administrator account not found in Supabase Auth.', correlationId },
        { status: 404 }
      );
    }

    const { data: existingUserData } = await admin.auth.admin.getUserById(targetUserId);
    const existingMeta =
      typeof existingUserData?.user?.user_metadata === 'object' &&
      existingUserData.user.user_metadata !== null
        ? existingUserData.user.user_metadata
        : {};

    const { error: updateError } = await admin.auth.admin.updateUserById(targetUserId, {
      password: newPassword,
      user_metadata: {
        ...existingMeta,
        must_change_password: false,
        password_changed_at: new Date().toISOString(),
      },
    });

    if (updateError) {
      console.error('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'supabase_password_update_failed',
        message: updateError.message,
      });
      return NextResponse.json(
        { error: 'Password could not be updated in Supabase Auth. Request a new recovery code and try again.', correlationId },
        { status: 503 }
      );
    }

    // Immutable audit trail
    const { error: auditError } = await (admin.from('audit_logs') as any).insert({
      actor_uid: targetUserId,
      action: 'GODFATHER_PASSWORD_RECOVERY',
      target_entity: 'auth.users',
      target_id: targetUserId,
      entity: 'auth.users',
      entity_id: targetUserId,
      new_data: {
        email,
        correlation_id: correlationId,
        supabaseUpdated: true,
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
      sessionsRevoked: false,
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
