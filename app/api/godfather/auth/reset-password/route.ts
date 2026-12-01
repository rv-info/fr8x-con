import { NextRequest, NextResponse } from 'next/server';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { getAuthorizedOperatorEmail } from '@/lib/godfather/operator-store';
import { sendPasswordChangedConfirmation } from '@/lib/mailer';
import { createClient, createAdminClient, getDbClient } from '@/lib/supabase/server';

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

async function isAuthorizedAdmin(userId: string, email: string, accessToken: string): Promise<boolean> {
  if (email === getAuthorizedOperatorEmail().toLowerCase()) return true;

  try {
    const db = getDbClient(accessToken);
    const { data, error } = await db
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();
    if (error) return false;
    return AUTHORIZED_ADMIN_ROLES.has(String(data?.role || '').trim().toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Verifies a Supabase Auth recovery OTP and changes the password on that same
 * existing Auth identity. There is no parallel process-local password store.
 */
export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();

  try {
    const body: unknown = await req.json().catch(() => ({}));
    const payload = typeof body === 'object' && body !== null
      ? body as Record<string, unknown>
      : {};
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const otp = typeof payload.otp === 'string' ? payload.otp.trim() : '';
    const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
    const confirmPassword = typeof payload.confirmPassword === 'string' ? payload.confirmPassword : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid registered email address.', correlationId }, { status: 400 });
    }
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: 'Enter the full 6-digit recovery code.', correlationId }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'Passwords do not match.', correlationId }, { status: 400 });
    }
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      return NextResponse.json({ error: passwordError, correlationId }, { status: 400 });
    }

    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: 'recovery',
    });

    if (error || !data.user || !data.session?.access_token) {
      const code = error && 'code' in error ? String(error.code || '') : '';
      const isExpired = code === 'otp_expired' || /expired/i.test(error?.message || '');
      const rateLimited = error?.status === 429 || code.includes('rate_limit');
      console.warn('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'otp_verification_rejected',
        authCode: rateLimited ? 'rate_limited' : isExpired ? 'otp_expired' : 'invalid_or_expired',
      });
      return NextResponse.json(
        {
          error: rateLimited
            ? 'Too many recovery attempts. Wait before trying again.'
            : isExpired
            ? 'Recovery code expired. Request a new code.'
            : 'Incorrect recovery code. If it has expired, request a new code.',
          correlationId,
        },
        { status: rateLimited ? 429 : 400 }
      );
    }

    const verifiedEmail = String(data.user.email || '').trim().toLowerCase();
    if (verifiedEmail !== email || !(await isAuthorizedAdmin(data.user.id, verifiedEmail, data.session.access_token))) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      console.warn('[GODFATHER_RECOVERY]', { correlationId, stage: 'verified_identity_not_authorized' });
      return NextResponse.json(
        { error: 'This account is not authorized for Godfather administrator access.', correlationId },
        { status: 403 }
      );
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) {
      console.error('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'supabase_password_update_failed',
        authCode: 'code' in updateError ? String(updateError.code || '') : 'auth_error',
      });
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      return NextResponse.json(
        { error: 'Supabase could not update the password. Request a new recovery code and try again.', correlationId },
        { status: 503 }
      );
    }

    const db = getDbClient(data.session.access_token);
    const { error: auditError } = await db.from('audit_logs').insert({
      actor_uid: data.user.id,
      action: 'GODFATHER_PASSWORD_RECOVERY',
      target_entity: 'auth.users',
      target_id: data.user.id,
      metadata: { correlation_id: correlationId, supabase_sessions_revocation_requested: true },
      user_agent: req.headers.get('user-agent') || 'Unknown',
    });
    if (auditError) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'audit_write_failed', code: auditError.code });
    }

    let sessionsRevoked = false;
    try {
      const { error: revokeError } = await supabase.auth.signOut({ scope: 'global' });
      sessionsRevoked = !revokeError;
    } catch {
      sessionsRevoked = false;
    }
    if (!sessionsRevoked) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'session_revocation_failed' });
    }

    let confirmationAccepted = false;
    try {
      const delivery = await sendPasswordChangedConfirmation(verifiedEmail, correlationId);
      confirmationAccepted = Boolean(
        delivery.success && delivery.provider !== 'MOCK_SANDBOX' && delivery.provider !== 'Sandbox_Mock'
      );
    } catch {
      confirmationAccepted = false;
    }

    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);

    const response = NextResponse.json({
      success: true,
      message: !sessionsRevoked
        ? 'Password successfully updated. This device was signed out, but other sessions could not all be revoked. Contact platform support.'
        : confirmationAccepted
        ? 'Password successfully updated. A confirmation email was accepted for delivery.'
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
