import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function createClient() {
  let cookieStore: any = null;
  try {
    cookieStore = cookies();
  } catch {
    // Safe fallback when executed outside active Next.js request store (e.g. test scripts)
  }
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://haarbaqeuuirwkhmefev.supabase.co';
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    'placeholder';

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        try {
          return cookieStore ? cookieStore.getAll() : [];
        } catch {
          return [];
        }
      },
      setAll(cookiesToSet) {
        if (!cookieStore) return;
        try {
          cookiesToSet.forEach(({ name, value, options }: any) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // The `setAll` method was called from a Server Component.
          // This can be ignored if you have middleware refreshing user sessions.
        }
      },
    },
  });
}

/**
 * Privileged Admin Supabase Client using SUPABASE_SECRET_KEY.
 * ONLY available on the server and only when configured.
 */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secretKey) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || 'https://haarbaqeuuirwkhmefev.supabase.co';
  const { createClient: createSupabaseClient } = require('@supabase/supabase-js');
  const wsTransport = typeof WebSocket !== 'undefined' ? WebSocket : class SafeWebSocket {};
  return createSupabaseClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    realtime: { transport: wsTransport },
  });
}

export const createServerSupabaseClient = createClient;
export const getSupabaseAdminClient = createAdminClient;

/**
 * Returns the best available server-side Supabase client for database operations.
 * Prefers admin client with service role key if available, otherwise cookie-based server client,
 * or direct client.
 */
export function getDbClient(userToken?: string) {
  const admin = createAdminClient();
  if (admin) return admin;

  // Route handlers should use the signed-in user's Supabase cookies so RLS
  // sees the authenticated role. A bare anon client silently returns no rows
  // for policies scoped to `authenticated`.
  if (!userToken) {
    try {
      const requestCookies = cookies();
      const cookieNames = requestCookies.getAll().map(({ name }) => name);
      const hasSupabaseSession = cookieNames.some((name) => /^sb-[a-z0-9_-]+-auth-token(?:\.\d+)?$/i.test(name));
      const hasFr8xSession = cookieNames.includes('fr8x_session');
      if (hasFr8xSession && !hasSupabaseSession) {
        throw new Error('Shared database access is unavailable: configure SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY for FR8X server sessions.');
      }
      return createClient();
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Shared database access is unavailable:')) throw error;
      // Continue with the stateless fallback for scripts outside a request.
    }
  }

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://haarbaqeuuirwkhmefev.supabase.co';
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    'placeholder';
  const { createClient: createSupabaseClient } = require('@supabase/supabase-js');
  const wsTransport = typeof WebSocket !== 'undefined' ? WebSocket : class SafeWebSocket {};
  const options: any = {
    auth: { autoRefreshToken: false, persistSession: false },
    realtime: { transport: wsTransport },
  };
  if (userToken) {
    options.global = {
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
    };
  }
  return createSupabaseClient(url, publishableKey, options);
}
