/**
 * FR8X Client Logout Cleanup Utility
 * ====================================
 * Purges user-scoped browser storage, sessionStorage, Cache API entries,
 * and stale Supabase auth keys on logout so a subsequent login never inherits
 * history, cached feeds/rates/jobs/nexus data, or conflicting session tokens.
 */

const PRESERVED_LOCAL_KEYS = new Set([
  'fr8x_device_id',
  'fr8x_user_status',
  'fr8x_theme',
]);

export interface LogoutCleanupOptions {
  /** Also clear Godfather operator session keys (default: false for regular user logout) */
  includeGodfather?: boolean;
  /** Optional status value to persist after cleanup (default: 'offline') */
  statusAfterLogout?: string;
}

/**
 * Removes all account-scoped state from localStorage, sessionStorage, and Cache API.
 * Safe to call multiple times and across tabs when handling a BroadcastChannel LOGOUT event.
 */
export function purgeClientHistoryOnLogout(options: LogoutCleanupOptions = {}): void {
  if (typeof window === 'undefined') return;

  const { includeGodfather = false, statusAfterLogout = 'offline' } = options;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (PRESERVED_LOCAL_KEYS.has(key)) continue;

      const isGodfatherKey = key.startsWith('fr8x_godfather_');
      if (isGodfatherKey && !includeGodfather) continue;

      const isAppOrAuthKey =
        key.startsWith('fr8x_') ||
        key.startsWith('sb-') ||
        key.includes('supabase.auth.token') ||
        key.startsWith('nhost');

      if (isAppOrAuthKey) {
        keysToRemove.push(key);
      }
    }

    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }

    if (statusAfterLogout) {
      window.localStorage.setItem('fr8x_user_status', statusAfterLogout);
    }
  } catch {
    // Ignore storage access errors (e.g. restricted private browsing modes)
  }

  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }

  try {
    if ('caches' in window && typeof window.caches.keys === 'function') {
      void window.caches
        .keys()
        .then((names) =>
          Promise.all(names.map((name) => window.caches.delete(name)))
        )
        .catch(() => {});
    }
  } catch {
    // Ignore Cache API errors
  }
}

/**
 * Replaces the current browser history entry and redirects to the login route
 * so pressing Back after logout cannot resurface stale authenticated pages.
 */
export function replaceHistoryWithLogin(targetPath: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.history.replaceState(null, '', targetPath);
  } catch {
    // Ignore history API restrictions
  }
  try {
    window.location.replace(targetPath);
  } catch {
    window.location.href = targetPath;
  }
}
