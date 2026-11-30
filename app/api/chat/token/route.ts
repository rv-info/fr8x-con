/**
 * POST /api/chat/token
 * ─────────────────────────────────────────────────────────────────────────────
 * Authenticates the caller via FR8X's existing Supabase/fr8x_session guard and
 * mints a short-lived HS256 Hasura-compatible JWT for Nhost GraphQL + WSS.
 *
 * - Runs on Node.js & Cloudflare Workers (uses Web Crypto via `jose`).
 * - Never exposes NHOST_CHAT_JWT_SECRET or NHOST_ADMIN_SECRET to clients.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import { verifySignedSessionToken } from '@/lib/crypto';
import { createClient as createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes

async function verifyAuthenticatedChatCaller(
  req: NextRequest
): Promise<{ userId: string; userEmail?: string } | null> {
  const authHeader = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();

  // 1. Cryptographically verify Supabase Auth session (cookie or Bearer JWT)
  try {
    const supabase = createSupabaseServerClient();
    const { data, error } =
      authHeader && authHeader.split('.').length === 3
        ? await supabase.auth.getUser(authHeader)
        : await supabase.auth.getUser();
    if (!error && data?.user?.id && data.user.id !== 'guest') {
      return {
        userId: data.user.id,
        userEmail: data.user.email || undefined,
      };
    }
  } catch {
    // Fall through to signed fr8x_session check
  }

  // 2. Cryptographically verify HMAC-SHA256 signed fr8x_session cookie/token
  const sessionToken = req.cookies.get('fr8x_session')?.value || authHeader;
  if (sessionToken && sessionToken.split('.').length === 2) {
    const verified = verifySignedSessionToken<{
      uid: string;
      email?: string;
      expiresAt?: string;
    }>(sessionToken);
    if (verified.valid && verified.payload?.uid && verified.payload.uid !== 'guest') {
      if (verified.payload.expiresAt && new Date() > new Date(verified.payload.expiresAt)) {
        return null;
      }
      return {
        userId: verified.payload.uid,
        userEmail: verified.payload.email || undefined,
      };
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  const caller = await verifyAuthenticatedChatCaller(req);
  if (!caller || !caller.userId || caller.userId === 'guest') {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: active FR8X session required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const rawSecret = (process.env.NHOST_CHAT_JWT_SECRET || '').trim();
  if (!rawSecret) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        error: 'NHOST_CHAT_JWT_SECRET is not configured in server secrets.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const secretKey = new TextEncoder().encode(rawSecret);
    const subdomain =
      process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN || 'rqkhnmhhbethgegaowhs';
    const nowSec = Math.floor(Date.now() / 1000);
    const expiresAtSec = nowSec + TOKEN_TTL_SECONDS;

    const token = await new SignJWT({
      sub: caller.userId,
      email: caller.userEmail || undefined,
      'https://hasura.io/jwt/claims': {
        'x-hasura-allowed-roles': ['user'],
        'x-hasura-default-role': 'user',
        'x-hasura-user-id': caller.userId,
      },
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(caller.userId)
      .setIssuer('fr8x-chat-bridge')
      .setAudience(subdomain)
      .setIssuedAt(nowSec)
      .setExpirationTime(expiresAtSec)
      .sign(secretKey);

    return NextResponse.json(
      {
        success: true,
        configured: true,
        token,
        expiresAt: expiresAtSec * 1000,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[API/chat/token] Failed to sign HS256 chat JWT:', err?.message || err);
    return NextResponse.json(
      {
        success: false,
        configured: true,
        error: 'Failed to mint chat authentication token.',
      },
      { status: 500 }
    );
  }
}
