import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { getAuthorizedOperatorEmail } from '@/lib/godfather/operator-store';
import { sendPasswordResetOtpEmail } from '@/lib/mailer';
import { createAdminClient } from '@/lib/supabase/server';
import { generateSecureOtp } from '@/lib/crypto';
import { otpStore } from '@/lib/otp-store';

const SEND_LIMIT = 5;
const SEND_WINDOW_SECONDS = 25 * 60 * 60;
const DEFAULT_TTL_SECONDS = 600; // 10 minutes

const AUTHORIZED_ADMIN_ROLES = new Set([
  'godfather',
  'godfather_owner',
  'super_admin',
  'admin',
  'platform_admin',
]);

function recoveryTtlSeconds(): number {
  const configuredValue = process.env.GODFATHER_RECOVERY_OTP_TTL_SECONDS;
  if (!configuredValue) return DEFAULT_TTL_SECONDS;
  const configured = Number(configuredValue);
  return Number.isInteger(configured) && configured >= 300 && configured <= 3600
    ? configured
    : DEFAULT_TTL_SECONDS;
}

function hashRecoveryOtp(otp: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(otp, salt, 100_000, 32, 'sha256').toString('hex');
  return { salt, hash };
}

/**
 * Generates a cryptographically secure 6-digit recovery OTP, persists only its
 * salted PBKDF2 hash in Supabase PostgreSQL (godfather_recovery_challenges),
 * invalidates prior active challenges, and dispatches the code to the
 * verified registered mailbox.
 */
export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();
  const genericMessage =
    'If an eligible administrator account exists, a recovery code will be sent to its registered mailbox.';

  try {
    const body: unknown = await req.json().catch(() => ({}));
    const email =
      typeof body === 'object' && body !== null && 'email' in body
        ? (body as { email?: unknown }).email
        : undefined;

    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: 'Enter a valid registered email address.' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const ttlSeconds = recoveryTtlSeconds();

    const sendLimit = await otpStore.recordOtpSend(
      `godfather-recovery:${normalizedEmail}`,
      SEND_LIMIT,
      SEND_WINDOW_SECONDS
    );
    if (!sendLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many recovery requests. Please try again later.', correlationId },
        { status: 429 }
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'auth_admin_unavailable' });
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Please contact platform support.', correlationId },
        { status: 503 }
      );
    }

    // Look up existing Supabase Auth user via profiles or generateLink
    let targetUserId: string | null = null;
    let isAuthorized = normalizedEmail === getAuthorizedOperatorEmail().toLowerCase();

    const { data: profileRow } = await admin
      .from('profiles')
      .select('id, role')
      .ilike('email', normalizedEmail)
      .maybeSingle();

    if (profileRow?.id) {
      targetUserId = profileRow.id;
      const dbRole = String(profileRow.role || '').trim().toLowerCase();
      if (AUTHORIZED_ADMIN_ROLES.has(dbRole)) {
        isAuthorized = true;
      }
    }

    // If profile didn't have id/email match, resolve via Supabase Auth admin link generation
    if (!targetUserId && isAuthorized) {
      const { data: linkData } = await admin.auth.admin.generateLink({
        type: 'recovery',
        email: normalizedEmail,
      });
      if (linkData?.user?.id) {
        targetUserId = linkData.user.id;
      }
    }

    if (!targetUserId || !isAuthorized) {
      // Do not reveal whether unrelated accounts exist
      return NextResponse.json({
        success: true,
        message: genericMessage,
        expiresIn: ttlSeconds,
        correlationId,
      });
    }

    // Single-active-challenge policy: invalidate any prior unused challenges for this email
    const nowIso = new Date().toISOString();
    const { error: invalidateError } = await admin
      .from('godfather_recovery_challenges')
      .update({ invalidated_at: nowIso })
      .eq('email', normalizedEmail)
      .is('used_at', null)
      .is('invalidated_at', null);
    if (invalidateError) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'prior_challenge_invalidation_failed', code: invalidateError.code });
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Please try again later.', correlationId },
        { status: 503 }
      );
    }

    const otp = generateSecureOtp(6);
    const { salt, hash } = hashRecoveryOtp(otp);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    const { error: insertErr } = await admin.from('godfather_recovery_challenges').insert({
      user_id: targetUserId,
      email: normalizedEmail,
      otp_salt: salt,
      otp_hash: hash,
      attempts: 0,
      max_attempts: 5,
      expires_at: expiresAt,
      correlation_id: correlationId,
    });

    if (insertErr) {
      console.error('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'challenge_insert_failed',
        code: insertErr.code,
        message: insertErr.message,
      });
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Please try again later.', correlationId },
        { status: 503 }
      );
    }

    const resetLink = `${req.nextUrl.origin}/godfather/reset-password?email=${encodeURIComponent(normalizedEmail)}`;
    const delivery = await sendPasswordResetOtpEmail(
      normalizedEmail,
      otp,
      correlationId,
      resetLink,
      Math.ceil(ttlSeconds / 60)
    );

    if (!delivery.success || delivery.provider === 'MOCK_SANDBOX' || delivery.provider === 'Sandbox_Mock') {
      await admin
        .from('godfather_recovery_challenges')
        .update({ invalidated_at: new Date().toISOString() })
        .eq('correlation_id', correlationId)
        .is('used_at', null)
        .is('invalidated_at', null);
      console.error('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'email_dispatch_failed',
        provider: delivery.provider || 'none',
      });
      return NextResponse.json(
        { error: 'Recovery email could not be dispatched. Please contact platform support.', correlationId },
        { status: 503 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Recovery code sent successfully to your registered administrator mailbox.',
      expiresIn: ttlSeconds,
      correlationId,
    });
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
