import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { createAdminClient } from '@/lib/supabase/server';
import { sendPasswordChangedConfirmation } from '@/lib/mailer';

function validateNewPassword(password: string): string | null {
  if (password.length < 12) return 'New passphrase must be at least 12 characters long.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Use at least one lowercase letter, one uppercase letter, and one number.';
  }
  return null;
}

/**
 * Changes the authenticated Godfather administrator's password in Supabase Auth
 * after verifying the current password, and clears `must_change_password`.
 */
export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();

  try {
    const auth = authenticateGodfatherOperator(req);
    if (!auth.authenticated || !auth.operator) {
      return (
        auth.errorResponse ||
        NextResponse.json({ error: 'Unauthorized', correlationId }, { status: 401 })
      );
    }

    const body: unknown = await req.json().catch(() => ({}));
    const payload =
      typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
    const currentPassword =
      typeof payload.currentPassword === 'string' ? payload.currentPassword : '';
    const newPassword =
      typeof payload.newPassword === 'string' ? payload.newPassword : '';
    const confirmPassword =
      typeof payload.confirmPassword === 'string' ? payload.confirmPassword : '';

    if (!currentPassword || !newPassword || !confirmPassword) {
      return NextResponse.json(
        { error: 'Current password, new password, and confirmation are required.', correlationId },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { error: 'New password and confirmation do not match.', correlationId },
        { status: 400 }
      );
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: 'New password must be different from the current password.', correlationId },
        { status: 400 }
      );
    }

    const passwordError = validateNewPassword(newPassword);
    if (passwordError) {
      return NextResponse.json({ error: passwordError, correlationId }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY;

    const admin = createAdminClient();
    if (!supabaseUrl || !supabaseKey || !admin) {
      return NextResponse.json(
        { error: 'Authentication service temporarily unavailable.', correlationId },
        { status: 503 }
      );
    }

    const email = auth.operator.email.trim().toLowerCase();
    const supabase = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: verifyData, error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });

    if (verifyError || !verifyData.user) {
      return NextResponse.json(
        { error: 'Current password is incorrect.', correlationId },
        { status: 401 }
      );
    }

    const targetUserId = verifyData.user.id;
    const existingMeta =
      typeof verifyData.user.user_metadata === 'object' && verifyData.user.user_metadata !== null
        ? verifyData.user.user_metadata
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
      console.error('[GODFATHER_AUTH]', {
        correlationId,
        stage: 'change_password_failed',
        message: updateError.message,
      });
      return NextResponse.json(
        { error: 'Unable to update password in Supabase Auth.', correlationId },
        { status: 503 }
      );
    }

    await (admin.from('audit_logs') as any).insert({
      actor_uid: targetUserId,
      action: 'GODFATHER_PASSWORD_CHANGED',
      target_entity: 'auth.users',
      target_id: targetUserId,
      entity: 'auth.users',
      entity_id: targetUserId,
      new_data: {
        email,
        correlation_id: correlationId,
        changedAt: new Date().toISOString(),
      },
    });

    let confirmationAccepted = false;
    try {
      const delivery = await sendPasswordChangedConfirmation(email, correlationId);
      confirmationAccepted = Boolean(
        delivery.success &&
          delivery.provider !== 'MOCK_SANDBOX' &&
          delivery.provider !== 'Sandbox_Mock'
      );
    } catch {
      confirmationAccepted = false;
    }

    return NextResponse.json({
      success: true,
      message: confirmationAccepted
        ? 'Password updated successfully. A confirmation email has been sent.'
        : 'Password updated successfully.',
      confirmationAccepted,
      correlationId,
    });
  } catch (error) {
    console.error('[GODFATHER_AUTH]', {
      correlationId,
      stage: 'change_password_unexpected_error',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Authentication service temporarily unavailable.', correlationId },
      { status: 500 }
    );
  }
}
