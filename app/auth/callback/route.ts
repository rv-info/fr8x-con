import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getDbClient } from '@/lib/supabase/server';
import { getAuthorizedOperatorEmail } from '@/lib/godfather/operator-store';
import { createSignedSessionToken, generateSecureToken } from '@/lib/crypto';
import { serverSecurityStore } from '@/lib/server-auth-store';

const AUTHORIZED_ADMIN_ROLES = new Set([
  'godfather',
  'godfather_owner',
  'super_admin',
  'admin',
  'platform_admin',
]);

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext) return '/dashboard';
  // URLSearchParams has already decoded the query value once. Decoding again
  // turns a legitimate %2F path into a protocol-relative redirect.
  if (!rawNext.startsWith('/') || rawNext.startsWith('//') || rawNext.includes('\\')) return '/dashboard';
  return rawNext;
}

function isGodfatherPath(pathname: string): boolean {
  return /^\/godfather(?:\/|$)/i.test(pathname);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const isGodfatherTarget = isGodfatherPath(nextPath);

  if (!code) {
    return NextResponse.redirect(
      new URL(isGodfatherTarget ? '/godfather/login?reason=auth_required' : '/login?reason=auth_required', request.url)
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://haarbaqeuuirwkhmefev.supabase.co';
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  const response = NextResponse.redirect(new URL(nextPath, request.url));

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data?.user) {
    return NextResponse.redirect(
      new URL(isGodfatherTarget ? '/godfather/login?reason=unauthorized' : '/login?reason=auth_required', request.url)
    );
  }

  // If returning to Godfather Command Centre, verify server-side admin role in Supabase profiles
  if (isGodfatherTarget) {
    const userEmail = String(data.user.email || '').trim().toLowerCase();
    const authorizedEmail = getAuthorizedOperatorEmail();
    let isAuthorizedAdmin = Boolean(userEmail && userEmail === authorizedEmail);
    let resolvedRole = isAuthorizedAdmin ? 'godfather_owner' : '';

    if (!isAuthorizedAdmin) {
      try {
        const accessToken = data.session?.access_token;
        if (!accessToken) throw new Error('OAuth session is missing an access token.');
        const db = getDbClient(accessToken);
        const { data: profile } = await db
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        const dbRole = String(profile?.role || '').trim().toLowerCase();
        if (AUTHORIZED_ADMIN_ROLES.has(dbRole)) {
          isAuthorizedAdmin = true;
          resolvedRole = dbRole;
        }
      } catch (dbErr) {
        console.warn('[auth/callback] Profile role check failed:', dbErr);
      }
    }

    if (!isAuthorizedAdmin) {
      return NextResponse.redirect(new URL('/godfather/login?reason=unauthorized', request.url));
    }

    const sessionId = `SESS-${Date.now()}-${generateSecureToken(8).toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    serverSecurityStore.registerGodfatherSession(sessionId);

    const signedSessionToken = createSignedSessionToken({
      sessionId,
      uid: data.user.id || 'gf-op-godfather',
      email: userEmail,
      role: resolvedRole || 'godfather_owner',
      issuedAt: Date.now(),
      expiresAt,
    });

    const isHttps = request.nextUrl.protocol === 'https:' && process.env.NODE_ENV === 'production';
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
  }

  return response;
}
