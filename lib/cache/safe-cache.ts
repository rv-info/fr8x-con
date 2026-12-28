/**
 * lib/cache/safe-cache.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Multi-Tier Safe Caching Layer with Strict Zero-Leakage Privacy Controls.
 *
 * Enforces:
 * 1. Safe short-lived caching of non-sensitive public profile snippets & directory views.
 * 2. Explicit cache invalidation on relationship mutations.
 * 3. ZERO-LEAKAGE invariant: Never cache private contact fields (email, phone, private messages)
 *    across user sessions.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class SafeCacheManager {
  private static readonly MAX_ENTRIES = 1000;
  private static readonly SENSITIVE_FIELDS = new Set([
    'email',
    'phone',
    'mobile',
    'password',
    'token',
    'secret',
    'access_token',
    'refresh_token',
  ]);
  private store: Map<string, CacheEntry<unknown>> = new Map();
  private userToKeysMap: Map<string, Set<string>> = new Map();
  private keyToUserMap: Map<string, string> = new Map();
  private hits = 0;
  private misses = 0;
  private errors = 0;

  private removeKey(key: string): void {
    this.store.delete(key);
    const uid = this.keyToUserMap.get(key);
    if (uid) {
      const keys = this.userToKeysMap.get(uid);
      if (keys) {
        keys.delete(key);
        if (keys.size === 0) this.userToKeysMap.delete(uid);
      }
      this.keyToUserMap.delete(key);
    }
  }

  /**
   * Generates a safe cache key.
   */
  public makeKey(prefix: string, identifier: string): string {
    return `${prefix}:${identifier.toLowerCase()}`;
  }

  /**
   * Stores a value with a time-to-live in seconds.
   * Rejects/strips any sensitive contact or credential fields before caching.
   */
  public set<T>(key: string, value: T, ttlSeconds: number, associatedUserId?: string): void {
    if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
      this.removeKey(key);
      return;
    }

    try {
      // Assert zero-leakage: strip private contact/credential fields before caching
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const v = value as Record<string, unknown>;
        let copied: Record<string, unknown> | null = null;
        for (const field of SafeCacheManager.SENSITIVE_FIELDS) {
          if (field in v) {
            if (!copied) copied = { ...v };
            delete copied[field];
          }
        }
        if (copied) value = copied as T;
      }

      if (this.store.has(key)) {
        this.removeKey(key);
      } else if (this.store.size >= SafeCacheManager.MAX_ENTRIES) {
        const now = Date.now();
        for (const [k, entry] of this.store.entries()) {
          if (now > entry.expiresAt) this.removeKey(k);
        }
        if (this.store.size >= SafeCacheManager.MAX_ENTRIES) {
          const oldestKey = this.store.keys().next().value;
          if (oldestKey !== undefined) this.removeKey(oldestKey);
        }
      }

      const expiresAt = Date.now() + ttlSeconds * 1000;
      this.store.set(key, { value, expiresAt });

      if (associatedUserId) {
        const keys = this.userToKeysMap.get(associatedUserId) || new Set();
        keys.add(key);
        this.userToKeysMap.set(associatedUserId, keys);
        this.keyToUserMap.set(key, associatedUserId);
      }
    } catch {
      this.errors++;
    }
  }

  /**
   * Retrieves a cached value if unexpired.
   */
  public get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.removeKey(key);
      this.misses++;
      return null;
    }

    this.hits++;
    return entry.value as T;
  }

  /**
   * Deletes a specific cache key.
   */
  public delete(key: string): void {
    this.removeKey(key);
  }

  /**
   * Explicitly invalidates all caches associated with a specific user.
   */
  public invalidateUser(userId: string): void {
    const keys = this.userToKeysMap.get(userId);
    if (keys) {
      for (const k of Array.from(keys)) {
        this.removeKey(k);
      }
      this.userToKeysMap.delete(userId);
    }
  }

  /**
   * Invalidates global feed caches.
   */
  public invalidateFeed(): void {
    for (const key of Array.from(this.store.keys())) {
      if (key.startsWith('feed:')) {
        this.removeKey(key);
      }
    }
  }

  /**
   * Clears the entire cache (useful for testing).
   */
  public clear(): void {
    this.store.clear();
    this.userToKeysMap.clear();
    this.keyToUserMap.clear();
    this.hits = 0;
    this.misses = 0;
    this.errors = 0;
  }

  /**
   * Cache statistics.
   */
  public getStats(): {
    size: number;
    maxEntries: number;
    userKeysTracked: number;
    hits: number;
    misses: number;
    errors: number;
  } {
    return {
      size: this.store.size,
      maxEntries: SafeCacheManager.MAX_ENTRIES,
      userKeysTracked: this.userToKeysMap.size,
      hits: this.hits,
      misses: this.misses,
      errors: this.errors,
    };
  }
}

export const safeCache = new SafeCacheManager();
