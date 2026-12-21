/**
 * FR8X LiveSync Engine
 * ====================
 * Lightweight, zero-polling, server-friendly synchronization engine for the four
 * primary workspace tabs:
 *   - `feeds`  (`posts` table -> /api/feed)
 *   - `rates`  (`rates` table -> /api/rates?limit=50&offset=0)
 *   - `jobs`   (`jobs` table  -> /api/jobs)
 *   - `nexus`  (`posts`, `reviews`, `cases` tables -> /api/nexus)
 *
 * Design invariants (low server impact):
 * 1. Single Shared WebSocket Channel (`fr8x_workspace_live_sync`):
 *    One Supabase Realtime subscription fans out invalidation events to all four
 *    domains instead of opening separate channels per tab.
 * 2. Debounced Coalescing (default 600ms):
 *    Bursts (e.g. bulk rate uploads or multi-row updates) collapse into a single
 *    bounded HTTP refresh per domain.
 * 3. Visibility-Aware Gating + Cooldown:
 *    Never refreshes in background/hidden tabs. When a user returns to the tab,
 *    dirty domains flush immediately; otherwise focus refreshes respect a 30s
 *    cooldown to protect Edge/Supabase quotas.
 * 4. In-Flight Deduplication:
 *    Prevents overlapping fetches for the same domain.
 * 5. Cross-Tab Broadcast (`BroadcastChannel('fr8x_workspace_sync')`):
 *    Local mutations in one tab notify sibling tabs instantly without polling.
 * 6. Zero-Payload Trust:
 *    Realtime payloads are treated purely as invalidation signals; data is always
 *    re-fetched through RLS-authenticated API routes.
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { createClient as getSupabaseBrowserClient } from '@/lib/supabase/client';

export type LiveSyncDomain = 'feeds' | 'rates' | 'jobs' | 'nexus';

export type LiveSyncHandlers = Partial<Record<LiveSyncDomain, () => Promise<void> | void>>;

export interface LiveSyncOptions {
  /** Debounce window to coalesce bursts of DB events into a single refresh (ms). Default: 600 */
  debounceMs?: number;
  /** Minimum cooldown between focus/visibility-triggered refreshes when not marked dirty (ms). Default: 30000 */
  focusCooldownMs?: number;
}

const CHANNEL_NAME = 'fr8x_workspace_live_sync';
const BROADCAST_CHANNEL_NAME = 'fr8x_workspace_sync';

export const LIVE_SYNC_ENGINE_NAME = 'FR8X LiveSync Engine';

/**
 * Notify sibling browser tabs (and the current tab) that a workspace domain changed.
 * Safe to call after any create/update/delete mutation.
 */
export function notifyLiveSyncUpdate(domain: LiveSyncDomain): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('fr8x_livesync_invalidate', { detail: { domain } }));
  } catch {}
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.postMessage({ type: 'INVALIDATE', domain, ts: Date.now() });
      bc.close();
    }
  } catch {}
}

export class FR8XLiveSyncEngine {
  private readonly debounceMs: number;
  private readonly focusCooldownMs: number;
  private channel: RealtimeChannel | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private handlers: LiveSyncHandlers = {};
  private timers = new Map<LiveSyncDomain, ReturnType<typeof setTimeout>>();
  private inFlight = new Set<LiveSyncDomain>();
  private dirtyWhileHidden = new Set<LiveSyncDomain>();
  private lastRefreshedAt = new Map<LiveSyncDomain, number>();
  private lastFocusCheckAt = 0;
  private disposed = false;

  constructor(options: LiveSyncOptions = {}) {
    this.debounceMs = options.debounceMs ?? 600;
    this.focusCooldownMs = options.focusCooldownMs ?? 30_000;
  }

  public start(handlers: LiveSyncHandlers): () => void {
    this.handlers = handlers;
    this.disposed = false;

    if (typeof window === 'undefined') {
      return () => {};
    }

    const supabase = getSupabaseBrowserClient();

    // 1. Single shared Supabase Realtime channel for feeds, rates, jobs, and nexus
    this.channel = supabase
      .channel(CHANNEL_NAME)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        () => {
          this.schedule('feeds');
          this.schedule('nexus');
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rates' },
        () => {
          this.schedule('rates');
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'jobs' },
        () => {
          this.schedule('jobs');
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reviews' },
        () => {
          this.schedule('nexus');
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cases' },
        () => {
          this.schedule('nexus');
        }
      )
      .subscribe();

    // 2. Cross-tab BroadcastChannel listener
    try {
      if ('BroadcastChannel' in window) {
        this.broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
        this.broadcastChannel.onmessage = (event) => {
          const domain = event.data?.domain as LiveSyncDomain | undefined;
          if (domain && this.handlers[domain]) {
            this.schedule(domain);
          }
        };
      }
    } catch {}

    // 3. Same-tab mutation event listener
    const handleLocalInvalidate = (event: Event) => {
      const domain = (event as CustomEvent<{ domain?: LiveSyncDomain }>).detail?.domain;
      if (domain && this.handlers[domain]) {
        this.schedule(domain);
      }
    };

    // 4. Visibility & focus handler (flushes dirty domains immediately; respects cooldown otherwise)
    const handleVisibleOrFocus = () => {
      if (this.disposed || document.visibilityState !== 'visible') return;

      if (this.dirtyWhileHidden.size > 0) {
        const pending = Array.from(this.dirtyWhileHidden);
        this.dirtyWhileHidden.clear();
        for (const domain of pending) {
          this.run(domain);
        }
        this.lastFocusCheckAt = Date.now();
        return;
      }

      const now = Date.now();
      if (now - this.lastFocusCheckAt < this.focusCooldownMs) return;
      this.lastFocusCheckAt = now;

      (Object.keys(this.handlers) as LiveSyncDomain[]).forEach((domain) => {
        const last = this.lastRefreshedAt.get(domain) ?? 0;
        if (now - last >= this.focusCooldownMs) {
          this.run(domain);
        }
      });
    };

    window.addEventListener('fr8x_livesync_invalidate', handleLocalInvalidate);
    window.addEventListener('focus', handleVisibleOrFocus);
    document.addEventListener('visibilitychange', handleVisibleOrFocus);

    return () => {
      this.dispose(supabase, handleLocalInvalidate, handleVisibleOrFocus);
    };
  }

  public schedule(domain: LiveSyncDomain): void {
    if (this.disposed || !this.handlers[domain]) return;

    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      this.dirtyWhileHidden.add(domain);
      return;
    }

    const existing = this.timers.get(domain);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      this.timers.delete(domain);
      this.run(domain);
    }, this.debounceMs);

    this.timers.set(domain, timer);
  }

  private run(domain: LiveSyncDomain): void {
    if (this.disposed) return;
    const handler = this.handlers[domain];
    if (!handler || this.inFlight.has(domain)) return;

    this.inFlight.add(domain);
    this.lastRefreshedAt.set(domain, Date.now());

    Promise.resolve()
      .then(() => handler())
      .catch(() => {
        // Keep last successfully loaded client state on transient errors
      })
      .finally(() => {
        this.inFlight.delete(domain);
      });
  }

  private dispose(
    supabase: ReturnType<typeof getSupabaseBrowserClient>,
    handleLocalInvalidate: (event: Event) => void,
    handleVisibleOrFocus: () => void
  ): void {
    this.disposed = true;

    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.dirtyWhileHidden.clear();
    this.inFlight.clear();

    window.removeEventListener('fr8x_livesync_invalidate', handleLocalInvalidate);
    window.removeEventListener('focus', handleVisibleOrFocus);
    document.removeEventListener('visibilitychange', handleVisibleOrFocus);

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.close();
      } catch {}
      this.broadcastChannel = null;
    }

    if (this.channel) {
      void supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
