import { NextRequest, NextResponse } from 'next/server';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { sendPasswordResetOtpEmail } from '@/lib/mailer';
import { createAdminClient } from '@/lib/supabase/server';
import { otpStore } from '@/lib/otp-store';

const SEND_LIMIT = 3;
const SEND_WINDOW_SECONDS = 25 * 60 * 60;
function recoveryTtlSeconds(): number | null {
  const configuredValue = process.env.GODFATHER_RECOVERY_OTP_TTL_SECONDS;
  if (!configuredValue) return null;
  const configured = Number(configuredValue);
  return Number.isInteger(configured) && configured >= 300 && configured <= 3600 ? configured : null;
}

function isNotFoundError(error: { code?: string; status?: number; message?: string }): boolean {
  return error.code === 'user_not_found' || error.status === 404 || /user not found/i.test(error.message || '');
}

/**
 * Creates a Supabase Auth recovery OTP for the existing account and delivers
 * it through FR8X's transactional mail service. Supabase remains the source
 * of truth for the OTP hash, expiry, replay prevention, and verification.
 */
export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();
  const genericMessage = 'If an account exists for this email address, a recovery code will be sent to its registered mailbox.';

  try {
    const body: unknown = await req.json().catch(() => ({}));
    const email = typeof body === 'object' && body !== null && 'email' in body
      ? (body as { email?: unknown }).email
      : undefined;

    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: 'Enter a valid registered email address.' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const ttlSeconds = recoveryTtlSeconds();
    if (ttlSeconds === null) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'recovery_ttl_not_configured' });
      return NextResponse.json(
        { error: 'Recovery service is not configured. Please contact platform support.', correlationId },
        { status: 503 }
      );
    }

    const sendLimit = await otpStore.recordOtpSend(
      `godfather-recovery:${normalizedEmail}`,
      SEND_LIMIT,
      SEND_WINDOW_SECONDS
    );
    // Supabase Auth owns OTP expiry and verification; the shared limiter protects
    // the external FR8X email sender against multi-isolate resend abuse.
    if (process.env.NODE_ENV === 'production' && !sendLimit.persistent) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'rate_limit_store_unavailable' });
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Please contact platform support.', correlationId },
        { status: 503 }
      );
    }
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

    const { data, error } = await admin.auth.admin.generateLink({
      type: 'recovery',
      email: normalizedEmail,
      options: { redirectTo: `${req.nextUrl.origin}/godfather/reset-password` },
    });

    if (error) {
      if (isNotFoundError(error)) {
        return NextResponse.json({ success: true, message: genericMessage, correlationId });
      }
      if (error.status === 429 || error.code?.includes('rate_limit')) {
        return NextResponse.json(
          { error: 'Too many recovery requests. Please wait before trying again.', correlationId },
          { status: 429 }
        );
      }
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'auth_challenge_create_failed', code: error.code });
      return NextResponse.json(
        { error: 'Recovery service temporarily unavailable. Please try again later.', correlationId },
        { status: 503 }
      );
    }

    const otp = data?.properties?.email_otp;
    if (!otp || !data.user?.id) {
      console.error('[GODFATHER_RECOVERY]', { correlationId, stage: 'auth_challenge_missing' });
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
      console.error('[GODFATHER_RECOVERY]', {
        correlationId,
        stage: 'email_dispatch_not_accepted',
        provider: delivery.provider,
      });
      return NextResponse.json(
        { error: 'Recovery email could not be accepted for delivery. Please try again later.', correlationId },
        { status: 503 }
      );
    }

    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    return NextResponse.json({
      success: true,
      message: 'Recovery email accepted by the mail provider. Check the registered mailbox.',
      expiresAt,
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
