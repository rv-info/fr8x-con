import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SafeCacheManager } from '../lib/cache/safe-cache.ts';
import { redis } from '../lib/redis.ts';
import { resolveAuctionLifecycleStatus } from '../lib/auctions/lifecycle.ts';

describe('SafeCacheManager', () => {
  let cache;

  beforeEach(() => {
    cache = new SafeCacheManager();
  });

  it('stores and retrieves values and tracks hits/misses', () => {
    cache.set('profile:a', { name: 'Alice' }, 60, 'u1');
    assert.deepEqual(cache.get('profile:a'), { name: 'Alice' });
    assert.equal(cache.get('profile:missing'), null);
    const stats = cache.getStats();
    assert.equal(stats.hits, 1);
    assert.equal(stats.misses, 1);
    assert.equal(stats.size, 1);
    assert.equal(stats.userKeysTracked, 1);
  });

  it('strips sensitive contact and credential fields', () => {
    cache.set(
      'profile:s',
      { name: 'Bob', email: 'b@x.com', phone: '123', mobile: '456', password: 'pw', token: 'tok', secret: 'sec' },
      60
    );
    const out = cache.get('profile:s');
    assert.deepEqual(out, { name: 'Bob' });
  });

  it('enforces non-positive TTL by removing existing entry', () => {
    cache.set('k', 'v', 60);
    cache.set('k', 'v2', 0);
    assert.equal(cache.get('k'), null);
  });

  it('enforces MAX_ENTRIES (1000) with FIFO eviction and cleans user tracking', () => {
    for (let i = 0; i < 1005; i++) {
      cache.set(`item:${i}`, i, 60, `u:${i}`);
    }
    const stats = cache.getStats();
    assert.equal(stats.size, 1000);
    assert.equal(stats.userKeysTracked, 1000);
    assert.equal(cache.get('item:0'), null);
    assert.equal(cache.get('item:4'), null);
    assert.equal(cache.get('item:5'), 5);
    assert.equal(cache.get('item:1004'), 1004);
  });

  it('evicts expired entries on get and prevents TTL bypass', async () => {
    cache.set('short', 'val', 0.05);
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(cache.get('short'), null);
    assert.equal(cache.getStats().size, 0);
  });

  it('invalidates only targeted user entries', () => {
    cache.set('profile:1', { id: 1 }, 60, 'u1');
    cache.set('profile:2', { id: 2 }, 60, 'u2');
    cache.invalidateUser('u1');
    assert.equal(cache.get('profile:1'), null);
    assert.deepEqual(cache.get('profile:2'), { id: 2 });
  });
});

describe('redis (Upstash REST POST & fallback)', () => {
  const originalFetch = globalThis.fetch;
  const origUrl = process.env.UPSTASH_REDIS_REST_URL;
  const origTok = process.env.UPSTASH_REDIS_REST_TOKEN;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (origUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = origUrl;
    if (origTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = origTok;
  });

  it('uses POST JSON body without URL-encoding payload on SET/GET', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example-redis.test';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-placeholder';

    const calls = [];
    const store = new Map();
    globalThis.fetch = async (url, init) => {
      const cmd = JSON.parse(init.body);
      calls.push({ url, method: init.method, cmd });
      if (cmd[0] === 'SET') {
        store.set(cmd[1], cmd[2]);
        return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
      }
      if (cmd[0] === 'GET') {
        return new Response(JSON.stringify({ result: store.get(cmd[1]) ?? null }), { status: 200 });
      }
      return new Response(JSON.stringify({ result: null }), { status: 200 });
    };

    const payload = { route: 'INNSA->USNYC', note: 'hello world & more/stuff' };
    await redis.setCache('rates', 'test1', payload, 120);
    const got = await redis.getCache('rates', 'test1');

    assert.deepEqual(got, payload);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, 'https://example-redis.test');
    assert.equal(calls[0].cmd[0], 'SET');
    assert.equal(calls[0].cmd[2], JSON.stringify(payload));
  });

  it('treats invalid JSON from Redis as cache miss (not raw corrupt string)', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example-redis.test';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-placeholder';
    const before = redis.getCacheStats();
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ result: '{not-valid-json' }), { status: 200 });

    const got = await redis.getCache('rates', 'corrupt');
    const after = redis.getCacheStats();
    assert.equal(got, null);
    assert.ok(after.errors > before.errors);
    assert.ok(after.misses > before.misses);
  });

  it('falls back to in-memory limiter (does NOT fail open) when Redis returns error', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example-redis.test';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-placeholder';
    globalThis.fetch = async () => new Response('upstream error', { status: 500 });

    const r1 = await redis.checkRateLimit({ action: 't', identifier: 'ip-fail', limit: 2, windowSeconds: 60 });
    const r2 = await redis.checkRateLimit({ action: 't', identifier: 'ip-fail', limit: 2, windowSeconds: 60 });
    const r3 = await redis.checkRateLimit({ action: 't', identifier: 'ip-fail', limit: 2, windowSeconds: 60 });
    assert.equal(r1.allowed, true);
    assert.equal(r1.degraded, true);
    assert.equal(r2.allowed, true);
    assert.equal(r3.allowed, false);
    assert.equal(r3.remaining, 0);
  });

  it('handles Upstash HTTP 200 JSON { error } payloads cleanly', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example-redis.test';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-placeholder';
    const before = redis.getCacheStats();
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ error: 'ERR wrong number of arguments' }), { status: 200 });

    const got = await redis.getCache('rates', 'err');
    const after = redis.getCacheStats();
    assert.equal(got, null);
    assert.ok(after.errors > before.errors);
  });
});

describe('resolveAuctionLifecycleStatus', () => {
  it('preserves terminal states', () => {
    assert.equal(resolveAuctionLifecycleStatus({ status: 'Cancelled' }), 'Cancelled');
    assert.equal(resolveAuctionLifecycleStatus({ status: 'Closed' }), 'Closed');
    assert.equal(resolveAuctionLifecycleStatus({ status: 'Awarded' }), 'Awarded');
    assert.equal(resolveAuctionLifecycleStatus({ status: 'Expired' }), 'Expired');
  });

  it('transitions published paid auction Draft -> Live -> Expired by time', () => {
    const base = {
      status: 'Draft',
      is_published: true,
      payment_status: 'paid',
      start_date: '2026-12-28',
      start_time: '10:00',
      timezone: 'UTC',
      duration_minutes: 60,
    };
    assert.equal(resolveAuctionLifecycleStatus(base, new Date('2026-12-28T09:59:00Z')), 'Draft');
    assert.equal(resolveAuctionLifecycleStatus(base, new Date('2026-12-28T10:30:00Z')), 'Live');
    assert.equal(resolveAuctionLifecycleStatus(base, new Date('2026-12-28T11:01:00Z')), 'Expired');
  });

  it('keeps unpaid or unpublished auctions in Draft', () => {
    assert.equal(
      resolveAuctionLifecycleStatus({ status: 'Draft', is_published: false, payment_status: 'paid' }),
      'Draft'
    );
    assert.equal(
      resolveAuctionLifecycleStatus({ status: 'Draft', is_published: true, payment_status: 'unpaid' }),
      'Draft'
    );
  });
});

describe('redis distributed token-owned locks', () => {
  const originalFetch = globalThis.fetch;
  const origUrl = process.env.UPSTASH_REDIS_REST_URL;
  const origTok = process.env.UPSTASH_REDIS_REST_TOKEN;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (origUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = origUrl;
    if (origTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = origTok;
  });

  it('prevents an expired owner from deleting another worker live lock via CAS', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example-redis.test';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-placeholder';

    const store = new Map();
    globalThis.fetch = async (_url, init) => {
      const cmd = JSON.parse(init.body);
      if (cmd[0] === 'SET' && cmd.includes('NX')) {
        if (store.has(cmd[1])) return new Response(JSON.stringify({ result: null }), { status: 200 });
        store.set(cmd[1], cmd[2]);
        return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
      }
      if (cmd[0] === 'EVAL') {
        const key = cmd[3];
        const expected = cmd[4];
        if (store.get(key) === expected) {
          store.delete(key);
          return new Response(JSON.stringify({ result: 1 }), { status: 200 });
        }
        return new Response(JSON.stringify({ result: 0 }), { status: 200 });
      }
      return new Response(JSON.stringify({ result: null }), { status: 200 });
    };

    const tokenA = await redis.acquireOwnedLock('cron', 'test-cas', 5);
    assert.ok(tokenA && typeof tokenA === 'string');

    // Concurrent worker B cannot acquire while A holds it
    const blocked = await redis.acquireOwnedLock('cron', 'test-cas', 5);
    assert.equal(blocked, null);

    // Simulate lock expiry and takeover by worker B
    store.delete('fr8x:lock:cron:test-cas');
    const tokenB = await redis.acquireOwnedLock('cron', 'test-cas', 5);
    assert.ok(tokenB && tokenB !== tokenA);

    // Slow worker A attempts release -> MUST return false and keep B's lock alive
    const releasedByA = await redis.releaseOwnedLock('cron', 'test-cas', tokenA);
    assert.equal(releasedByA, false);
    assert.equal(store.get('fr8x:lock:cron:test-cas'), tokenB);

    // Worker B releases its own lock -> succeeds
    const releasedByB = await redis.releaseOwnedLock('cron', 'test-cas', tokenB);
    assert.equal(releasedByB, true);
    assert.equal(store.has('fr8x:lock:cron:test-cas'), false);
  });

  it('fails closed when requireDistributed is true and Redis is unconfigured', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const tok = await redis.acquireOwnedLock('cron', 'req-dist', 5, { requireDistributed: true });
    assert.equal(tok, null);
  });
});

describe('auction route & cron security contracts', () => {
  it('GET /api/auctions performs no lifecycle mutations', () => {
    const src = fs.readFileSync('app/api/auctions/route.ts', 'utf8');
    const getStart = src.indexOf('export async function GET');
    const getEnd = src.indexOf('export async function POST');
    const getBody = src.slice(getStart, getEnd > getStart ? getEnd : undefined);
    assert.ok(!getBody.includes('updateAuctionLifecycleStatus'));
    assert.ok(!/\.update\s*\(|\.insert\s*\(|\.upsert\s*\(|\.delete\s*\(/.test(getBody));
  });

  it('POST /api/cron/auctions-lifecycle enforces auth, owned locks, budget, and deterministic cursor', () => {
    const src = fs.readFileSync('app/api/cron/auctions-lifecycle/route.ts', 'utf8');
    assert.ok(src.includes('CRON_SECRET'));
    assert.ok(src.includes('acquireOwnedLock'));
    assert.ok(src.includes('releaseOwnedLock'));
    assert.ok(src.includes('EXECUTION_BUDGET_MS'));
    assert.ok(src.includes("order('updated_at'") && src.includes("order('id'"));
    assert.ok(src.includes('updateAuctionLifecycleStatus(row.id, nextStatus, row.status)'));
  });
});
