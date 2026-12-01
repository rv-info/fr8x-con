import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import { isAuthorizedOperatorEmail } from '@/lib/godfather/operator-store';
import { getDbClient } from '@/lib/supabase/server';
import { createSignedSessionToken, generateSecureToken } from '@/lib/crypto';
import { serverSecurityStore } from '@/lib/server-auth-store';

const AUTHORIZED_ADMIN_ROLES = new Set([
  'godfather',
  'godfather_owner',
  'super_admin',
  'admin',
  'platform_admin',
]);

export async function POST(req: NextRequest) {
  const correlationId = generateCorrelationId();
  try {
    const body: unknown = await req.json().catch(() => ({}));
    const payload = typeof body === 'object' && body !== null ? body as Record<string, unknown> : {};
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const password = typeof payload.password === 'string' ? payload.password : '';

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.', correlationId }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) {
      console.error('[GodfatherAuthAPI]', { correlationId, stage: 'supabase_auth_configuration_missing' });
      return NextResponse.json({ error: 'Authentication service temporarily unavailable.', correlationId }, { status: 503 });
    }

    const isOperator = isAuthorizedOperatorEmail(email);
    const supabase = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });

    if (authError || !authData.user || !authData.session?.access_token) {
      // Log only provider diagnostics and the correlation ID. Never log the
      // submitted email, password, tokens, or raw provider error message.
      console.warn('[GodfatherAuthAPI]', {
        correlationId,
        stage: 'supabase_password_login_rejected',
        providerErrorCode: authError?.code || null,
        providerStatus: authError?.status || null,
        providerErrorName: authError?.name || null,
        userReturned: Boolean(authData.user),
        sessionReturned: Boolean(authData.session?.access_token),
      });
      return NextResponse.json(
        { error: 'Unable to sign in. Please check your credentials.', correlationId },
        { status: 401 }
      );
    }

    const uid = authData.user.id;
    let isAuthorizedAdmin = isOperator;
    let role = isAuthorizedAdmin ? 'godfather_owner' : '';
    let displayName = authData.user.user_metadata?.full_name || authData.user.email || 'Administrator';
    const requiresPasswordChange = authData.user.user_metadata?.must_change_password === true;

    try {
      const db = getDbClient(authData.session.access_token);
      const { data: profile, error } = await db
        .from('profiles')
        .select('role, display_name')
        .eq('id', authData.user.id)
        .maybeSingle();
      if (!error && profile) {
        const profileRole = String(profile.role || '').trim().toLowerCase();
        if (AUTHORIZED_ADMIN_ROLES.has(profileRole)) {
          isAuthorizedAdmin = true;
          role = profileRole;
        }
        if (profile.display_name) displayName = profile.display_name;
      }
    } catch (error) {
      console.warn('[GodfatherAuthAPI]', {
        correlationId,
        stage: 'profile_authorization_lookup_failed',
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }

    if (!isAuthorizedAdmin) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      return NextResponse.json(
        { error: 'Access denied: This account does not hold Godfather administrator clearance.', correlationId },
        { status: 403 }
      );
    }

    const sessionId = `SESS-${Date.now()}-${generateSecureToken(8).toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    serverSecurityStore.registerGodfatherSession(sessionId);

    const signedSessionToken = createSignedSessionToken({
      sessionId,
      uid,
      email,
      role: role || 'godfather_owner',
      issuedAt: Date.now(),
      expiresAt,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Authentication successful',
      sessionId,
      requiresPasswordChange,
      operator: {
        uid,
        email,
        displayName,
        role: role || 'godfather_owner',
      },
      correlationId,
      expiresAt,
    });

    const secure = req.nextUrl.protocol === 'https:' && process.env.NODE_ENV === 'production';
    response.cookies.set({
      name: 'fr8x_godfather_session',
      value: signedSessionToken,
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    if (secure) {
      response.cookies.set({
        name: '__Secure-FR8X-Godfather-Session',
        value: signedSessionToken,
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 12,
      });
    }
    return response;
  } catch (error) {
    console.error('[GodfatherAuthAPI]', {
      correlationId,
      stage: 'unexpected_failure',
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      { error: 'Authentication service temporarily unavailable.', correlationId },
      { status: 500 }
    );
  }
}
