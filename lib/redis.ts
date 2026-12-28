/**
 * lib/redis.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * FR8X Secondary Infrastructure Layer: Upstash Redis & In-Memory Fallback.
 *
 * Strictly secondary: used ONLY for:
 *   - fr8x:ratelimit:* (Rate limiting for auth, mutations, search)
 *   - fr8x:cache:* (Transient query caches, invalidated on authoritative writes)
 *   - fr8x:lock:* (Distributed transactional locks & concurrency prevention)
 *   - fr8x:counter:* (Metrics, attempts, telemetry counters)
 *
 * PostgreSQL remains the single authoritative persistent data source.
 * Redis is NEVER the authoritative source for profile or business data.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
  totalLimit: number;
  degraded?: boolean;
}

// In-memory fallback storage for environments without Redis configured
class InMemoryRedisFallback {
  private store = new Map<string, { value: any; expiresAt?: number }>();

  async get<T = any>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  async set(key: string, value: any, exSeconds?: number): Promise<void> {
    const expiresAt = exSeconds ? Date.now() + exSeconds * 1000 : undefined;
    this.store.set(key, { value, expiresAt });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async incr(key: string, exSeconds?: number): Promise<number> {
    const current = (await this.get<number>(key)) || 0;
    const next = current + 1;
    await this.set(key, next, exSeconds);
    return next;
  }
}

const memoryFallback = new InMemoryRedisFallback();
const cacheStats = { hits: 0, misses: 0, errors: 0 };

function getUpstashCredentials() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return { url, token };
}

async function upstashCommand(command: string[]): Promise<any> {
  const { url, token } = getUpstashCredentials();
  if (!url || !token) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1500);

  try {
    const res = await fetch(url.replace(/\/$/, ''), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      cacheStats.errors++;
      return null;
    }
    const data = await res.json();
    if (data && typeof data === 'object' && 'error' in data && data.error) {
      cacheStats.errors++;
      console.warn('[Redis] Upstash command returned error:', String(data.error));
      return null;
    }
    return data?.result;
  } catch (err: any) {
    clearTimeout(timer);
    cacheStats.errors++;
    console.warn('[Redis] Upstash command error:', err.message);
    return null;
  }
}

export const redis = {
  getCacheStats() {
    return { ...cacheStats };
  },

  // ─── CACHE ─────────────────────────────────────────────────────────────────
  async getCache<T = any>(resource: string, id: string): Promise<T | null> {
    const key = `fr8x:cache:${resource}:${id}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      const res = await upstashCommand(['GET', key]);
      if (res !== null && res !== undefined) {
        if (typeof res === 'string') {
          try {
            const parsed = JSON.parse(res) as T;
            cacheStats.hits++;
            return parsed;
          } catch {
            cacheStats.errors++;
            cacheStats.misses++;
            return null;
          }
        }
        cacheStats.hits++;
        return res as T;
      }
      cacheStats.misses++;
      return null;
    }

    const hit = await memoryFallback.get<T>(key);
    if (hit !== null) cacheStats.hits++;
    else cacheStats.misses++;
    return hit;
  },

  async setCache(resource: string, id: string, value: any, ttlSeconds = 300): Promise<void> {
    const key = `fr8x:cache:${resource}:${id}`;
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      await upstashCommand(['SET', key, serialized, 'EX', String(ttlSeconds)]);
      return;
    }

    await memoryFallback.set(key, value, ttlSeconds);
  },

  async invalidateCache(resource: string, id: string): Promise<void> {
    const key = `fr8x:cache:${resource}:${id}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      await upstashCommand(['DEL', key]);
      return;
    }

    await memoryFallback.del(key);
  },

  // ─── RATE LIMITING ─────────────────────────────────────────────────────────
  async checkRateLimit(opts: {
    action: string;
    identifier: string;
    limit: number;
    windowSeconds: number;
  }): Promise<RateLimitResult> {
    const { action, identifier, limit, windowSeconds } = opts;
    const key = `fr8x:ratelimit:${action}:${identifier}`;
    const { url, token } = getUpstashCredentials();

    let current = 0;
    let degraded = false;
    if (url && token) {
      const count = await upstashCommand(['INCR', key]);
      if (typeof count === 'number' && Number.isFinite(count)) {
        if (count === 1) {
          upstashCommand(['EXPIRE', key, String(windowSeconds)]).catch(() => {});
        }
        current = count;
      } else {
        // Fail safely to isolate-local limiter instead of failing open to count=1
        degraded = true;
        current = await memoryFallback.incr(key, windowSeconds);
      }
    } else {
      degraded = true;
      current = await memoryFallback.incr(key, windowSeconds);
    }

    const remaining = Math.max(0, limit - current);
    return {
      allowed: current <= limit,
      remaining,
      resetSeconds: windowSeconds,
      totalLimit: limit,
      degraded,
    };
  },

  // ─── DISTRIBUTED LOCKS ─────────────────────────────────────────────────────
  isDistributedConfigured(): boolean {
    const { url, token } = getUpstashCredentials();
    return Boolean(url && token);
  },

  async acquireOwnedLock(
    resource: string,
    id: string,
    ttlSeconds = 30,
    options?: { requireDistributed?: boolean }
  ): Promise<string | null> {
    const key = `fr8x:lock:${resource}:${id}`;
    const ownerToken =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `lock_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      const res = await upstashCommand(['SET', key, ownerToken, 'NX', 'EX', String(ttlSeconds)]);
      return res === 'OK' ? ownerToken : null;
    }

    if (options?.requireDistributed) {
      return null;
    }

    const existing = await memoryFallback.get<string>(key);
    if (existing) return null;
    await memoryFallback.set(key, ownerToken, ttlSeconds);
    return ownerToken;
  },

  async releaseOwnedLock(resource: string, id: string, ownerToken: string): Promise<boolean> {
    if (!ownerToken) return false;
    const key = `fr8x:lock:${resource}:${id}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      const script =
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";
      const res = await upstashCommand(['EVAL', script, '1', key, ownerToken]);
      return res === 1;
    }

    const existing = await memoryFallback.get<string>(key);
    if (existing !== ownerToken) return false;
    await memoryFallback.del(key);
    return true;
  },

  async acquireLock(resource: string, id: string, ttlSeconds = 30): Promise<boolean> {
    const key = `fr8x:lock:${resource}:${id}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      const res = await upstashCommand(['SET', key, 'locked', 'NX', 'EX', String(ttlSeconds)]);
      return res === 'OK';
    }

    const existing = await memoryFallback.get(key);
    if (existing) return false;
    await memoryFallback.set(key, 'locked', ttlSeconds);
    return true;
  },

  async releaseLock(resource: string, id: string): Promise<void> {
    const key = `fr8x:lock:${resource}:${id}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      await upstashCommand(['DEL', key]);
      return;
    }

    await memoryFallback.del(key);
  },

  // ─── COUNTERS ──────────────────────────────────────────────────────────────
  async incrementCounter(metric: string, period = 'daily', ttlSeconds = 86400): Promise<number> {
    const key = `fr8x:counter:${metric}:${period}`;
    const { url, token } = getUpstashCredentials();

    if (url && token) {
      const count = await upstashCommand(['INCR', key]);
      if (count === 1) {
        await upstashCommand(['EXPIRE', key, String(ttlSeconds)]);
      }
      return count || 1;
    }

    return memoryFallback.incr(key, ttlSeconds);
  },
};
