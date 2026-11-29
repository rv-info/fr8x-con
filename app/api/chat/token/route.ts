/**
 * POST /api/chat/token
 * ─────────────────────────────────────────────────────────────────────────────
 * Authenticates the caller via FR8X's existing Supabase/fr8x_session guard and
 * mints a short-lived RS256 Hasura-compatible JWT for Nhost GraphQL + WSS.
 *
 * - Runs on Node.js & Cloudflare Workers (uses Web Crypto via `jose`).
 * - Never exposes NHOST_JWT_PRIVATE_KEY or NHOST_ADMIN_SECRET to clients.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { NextRequest, NextResponse } from 'next/server';
import { importPKCS8, SignJWT } from 'jose';
import { resolveCallerIdentity } from '@/lib/connections-backend';

export const dynamic = 'force-dynamic';

const TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes

export async function POST(req: NextRequest) {
  const caller = await resolveCallerIdentity(req);
  if (!caller.userId || caller.userId === 'guest') {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: active FR8X session required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const privateKeyPem = (process.env.NHOST_JWT_PRIVATE_KEY || '')
    .replace(/\\n/g, '\n')
    .replace(/^["']|["']$/g, '')
    .trim();
  const kid = (process.env.NHOST_JWT_KID || '').trim();

  if (!privateKeyPem || !kid) {
    return NextResponse.json(
      {
        success: false,
        configured: false,
        error: 'Nhost RS256 signing configuration is missing.',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const privateKey = await importPKCS8(privateKeyPem, 'RS256');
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
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT', kid })
      .setSubject(caller.userId)
      .setIssuedAt(nowSec)
      .setExpirationTime(expiresAtSec)
      .sign(privateKey);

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
    console.error('[API/chat/token] Failed to sign RS256 chat JWT:', err?.message || err);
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
