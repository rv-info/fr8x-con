import { NextRequest, NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { generateCorrelationId } from '@/lib/godfather/utils/audit';
import {
  getAuthorizedOperatorEmail,
  authenticateOperatorCredentials,
} from '@/lib/godfather/operator-store';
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
    const body = await req.json().catch(() => ({}));
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';
    const normEmail = String(email).trim().toLowerCase();
    const authorizedEmail = getAuthorizedOperatorEmail();

    let operatorUid = 'gf-op-godfather';
    let operatorRole = 'godfather_owner';
    let operatorDisplayName = 'Chief Administrator';
    let authenticatedViaStore = false;

    // Path A: Existing operator-store credentials (preserves tech@fr8x.in + first-login OTP)
    if (normEmail === authorizedEmail) {
      const authResult = await authenticateOperatorCredentials(normEmail, String(password), ip);
      if (authResult.success) {
        if (authResult.firstLoginRequired) {
          if (authResult.emailPromise) {
            try {
              await authResult.emailPromise;
            } catch (mailErr: any) {
              console.error('[GodfatherAuthAPI] OTP email delivery error:', mailErr.message);
            }
          }
          return NextResponse.json({
            success: true,
            firstLoginRequired: true,
            challengeToken: authResult.challengeToken,
            email: authorizedEmail,
            expiresIn: authResult.expiresIn || 300,
            correlationId,
          });
        }
        authenticatedViaStore = true;
      } else if (authResult.isLocked) {
        return NextResponse.json(
          { error: authResult.error || 'Account temporarily locked due to repeated failed attempts.' },
          { status: 403 }
        );
      }
    }

    // Path B: Supabase Auth + verified administrator role in public.profiles
    if (!authenticatedViaStore) {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://haarbaqeuuirwkhmefev.supabase.co';
      const supabaseKey =
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        '';

      if (!supabaseKey) {
        return NextResponse.json(
          { error: 'Unable to sign in. Please check your credentials.' },
          { status: 401 }
        );
      }

      const supabase = createSupabaseClient(supabaseUrl, supabaseKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: normEmail,
        password: String(password),
      });

      if (authErr || !authData?.user) {
        return NextResponse.json(
          { error: 'Unable to sign in. Please check your credentials.' },
          { status: 401 }
        );
      }

      const accessToken = authData.session?.access_token;
      if (!accessToken) {
        return NextResponse.json(
          { error: 'Unable to establish a secure administrator session. Please try again.' },
          { status: 401 }
        );
      }

      let isAuthorizedAdmin = normEmail === authorizedEmail;
      let resolvedRole = isAuthorizedAdmin ? 'godfather_owner' : '';
      let resolvedName = authData.user.user_metadata?.full_name || authData.user.email || 'Administrator';

      try {
        const db = getDbClient(accessToken);
        const { data: profile } = await db
          .from('profiles')
          .select('role, display_name')
          .eq('id', authData.user.id)
          .maybeSingle();

        const dbRole = String(profile?.role || '').trim().toLowerCase();
        if (AUTHORIZED_ADMIN_ROLES.has(dbRole)) {
          isAuthorizedAdmin = true;
          resolvedRole = dbRole;
        }
        if (profile?.display_name) {
          resolvedName = profile.display_name;
        }
      } catch (dbErr) {
        console.warn('[GodfatherAuthAPI] Profile role check warning:', dbErr);
      }

      if (!isAuthorizedAdmin) {
        return NextResponse.json(
          { error: 'Access denied: This account does not hold Godfather administrator clearance.' },
          { status: 403 }
        );
      }

      operatorUid = authData.user.id;
      operatorRole = resolvedRole || 'godfather_owner';
      operatorDisplayName = resolvedName;
    }

    const sessionId = `SESS-${Date.now()}-${generateSecureToken(8).toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    serverSecurityStore.registerGodfatherSession(sessionId);

    const sessionPayload = {
      sessionId,
      uid: operatorUid,
      email: normEmail,
      role: operatorRole,
      issuedAt: Date.now(),
      expiresAt,
    };

    const signedSessionToken = createSignedSessionToken(sessionPayload);

    const response = NextResponse.json({
      success: true,
      message: 'Authentication successful',
      sessionId,
      operator: {
        uid: operatorUid,
        email: normEmail,
        displayName: operatorDisplayName,
        role: operatorRole,
      },
      correlationId,
      expiresAt,
    });

    const isHttps = req.nextUrl.protocol === 'https:' && process.env.NODE_ENV === 'production';

    response.cookies.set({
      name: 'fr8x_godfather_session',
      value: signedSessionToken,
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12,
    });

    if (isHttps) {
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
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Authentication processing error' },
      { status: 500 }
    );
  }
}
