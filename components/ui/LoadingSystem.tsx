'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useDelayedLoading } from '@/lib/hooks/useDelayedLoading';
import './loading.css';

export interface Fr8xMarkLoaderProps {
  state?: 'loading' | 'complete';
  label?: string;
  className?: string;
}

/**
 * Authoritative FR8X full-page / blocking loader mark sourced from /fr8x-loader.svg.
 * Strictly bounded to 144 x 80 px with transparent background and navy motion trails.
 */
export function Fr8xMarkLoader({
  state = 'loading',
  label = 'FR8X loading',
  className = '',
}: Fr8xMarkLoaderProps) {
  return (
    <span className={`fr8x-mark-loader-box ${className}`.trim()} data-state={state}>
      <Image
        src="/fr8x-loader.svg"
        width={144}
        height={80}
        alt={label}
        className="fr8x-loader-image"
        unoptimized
        loading="eager"
        draggable={false}
      />
    </span>
  );
}

/**
 * Tracks real loading -> completion launch-exit -> unmount lifecycle.
 * Prevents flicker on fast (< delayMs) operations and never gets stuck.
 */
export function useLoaderLifecycle(active: boolean, delayMs = 180): 'idle' | 'loading' | 'exiting' {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'exiting'>(() =>
    active && delayMs === 0 ? 'loading' : 'idle'
  );
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    if (active) {
      // A new/continued request cancels the pending exit and restores the loader.
      if (phaseRef.current === 'exiting') {
        setPhase('loading');
        return;
      }
      if (phaseRef.current === 'loading') return;
      if (delayMs <= 0) {
        setPhase('loading');
        return;
      }
      const showTimer = window.setTimeout(() => {
        setPhase('loading');
      }, delayMs);
      return () => window.clearTimeout(showTimer);
    }

    if (phaseRef.current === 'loading') {
      setPhase('exiting');
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const exitMs = reduced ? 280 : 560;
      const hideTimer = window.setTimeout(() => {
        setPhase('idle');
      }, exitMs);
      return () => window.clearTimeout(hideTimer);
    }

    setPhase('idle');
  }, [active, delayMs]);

  return phase;
}

export type OrbSize = 'inline' | 'compact' | 'section' | 'page';

export interface AnimatedOrbProps {
  size?: OrbSize;
  tone?: 'default' | 'on-dark';
  className?: string;
}

export function AnimatedOrb({
  size = 'section',
  tone = 'default',
  className = '',
}: AnimatedOrbProps) {
  return (
    <span
      aria-hidden="true"
      className={`fr8x-orb fr8x-orb--${size} ${tone === 'on-dark' ? 'fr8x-orb--on-dark' : ''} ${className}`.trim()}
    >
      <span className="fr8x-orb-glow" />
      <span className="fr8x-orb-ring-outer" />
      <span className="fr8x-orb-ring-inner" />
      <span className="fr8x-orb-core" />
    </span>
  );
}

export type OrbLoaderVariant = 'page' | 'section' | 'inline' | 'refresh' | 'modal' | 'upload';

export interface OrbLoaderProps {
  variant?: OrbLoaderVariant;
  message?: string;
  stage?: string;
  active?: boolean;
  delayMs?: number;
  error?: string | null;
  onRetry?: () => void;
  /** Optional real measured progress (0-100). Never fabricated. */
  progress?: number;
  className?: string;
}

export function OrbLoader({
  variant = 'section',
  message = 'Waiting for server response…',
  stage,
  active = true,
  delayMs = 180,
  error = null,
  onRetry,
  progress,
  className = '',
}: OrbLoaderProps) {
  const visible = useDelayedLoading(active && !error, delayMs);
  const pagePhase = useLoaderLifecycle(variant === 'page' && active && !error, delayMs);

  if (error) {
    return (
      <div
        role="alert"
        className={`fr8x-loader-section ${className}`.trim()}
        style={{
          borderColor: 'rgba(185, 28, 28, 0.25)',
          background: '#FEF2F2',
          padding: variant === 'inline' || variant === 'refresh' ? '10px 14px' : undefined,
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#B91C1C', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)' }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              minHeight: '38px',
              borderRadius: '8px',
              border: 'none',
              background: '#26313A',
              color: '#FFFFFF',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  if (!active || !visible) {
    return null;
  }

  const orbSize: OrbSize =
    variant === 'page'
      ? 'page'
      : variant === 'section' || variant === 'modal'
        ? 'section'
        : variant === 'upload'
          ? 'compact'
          : 'inline';

  if (variant === 'inline') {
    return (
      <span
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={`fr8x-loader-inline ${className}`.trim()}
      >
        <AnimatedOrb size="inline" />
        <span>{message}</span>
      </span>
    );
  }

  if (variant === 'refresh') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={`fr8x-loader-refresh ${className}`.trim()}
      >
        <AnimatedOrb size="inline" />
        <span>{message}</span>
      </div>
    );
  }

  if (variant === 'upload') {
    const clamped = typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null;
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={`fr8x-loader-section ${className}`.trim()}
        style={{ padding: '16px' }}
      >
        <AnimatedOrb size="compact" />
        <p className="fr8x-loader-message">
          {message}
          {clamped !== null ? ` (${clamped}%)` : ''}
        </p>
        {stage && <p className="fr8x-loader-stage">{stage}</p>}
        {clamped !== null && (
          <div
            style={{
              width: '100%',
              maxWidth: '260px',
              height: '6px',
              borderRadius: '9999px',
              background: '#E2E8F0',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${clamped}%`,
                height: '100%',
                background: '#26313A',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        )}
      </div>
    );
  }

  if (variant === 'page') {
    if (pagePhase === 'idle') return null;
    const isExiting = pagePhase === 'exiting';
    return (
      <div
        role={isExiting ? undefined : 'status'}
        aria-live="polite"
        aria-busy={!isExiting}
        data-phase={pagePhase}
        className={`fr8x-loader-page ${className}`.trim()}
      >
        <Fr8xMarkLoader state={isExiting ? 'complete' : 'loading'} label={message} />
        {!isExiting && <p className="fr8x-loader-message">{message}</p>}
        {!isExiting && stage && <p className="fr8x-loader-stage">{stage}</p>}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`fr8x-loader-section ${className}`.trim()}
    >
      <AnimatedOrb size={orbSize} />
      <p className="fr8x-loader-message">{message}</p>
      {stage && <p className="fr8x-loader-stage">{stage}</p>}
    </div>
  );
}

export interface Fr8xBlockingLoaderOverlayProps {
  active: boolean;
  message?: string;
  stage?: string;
  delayMs?: number;
  darkBackdrop?: boolean;
  footer?: React.ReactNode;
}

/**
 * Full-page blocking loader overlay tied to real application loading state.
 * Unmounts immediately when `active` becomes false (never blocks ready UI with an exit timer).
 * Includes inline viewport-centering fallback so it stays centered even if external CSS fails to load.
 */
export function Fr8xBlockingLoaderOverlay({
  active,
  message = 'Connecting to your workspace…',
  stage,
  delayMs = 0,
  darkBackdrop = false,
  footer,
}: Fr8xBlockingLoaderOverlayProps) {
  const phase = useLoaderLifecycle(active, delayMs);
  if (!active || phase === 'idle') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-phase="loading"
      className="fr8x-loader-overlay-fixed"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        margin: 0,
        boxSizing: 'border-box',
        backgroundColor: darkBackdrop ? '#121212' : 'var(--bg-app, #FFFFFF)',
        color: darkBackdrop ? '#F2F2F2' : 'var(--text-primary, #202020)',
        fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)',
        fontSize: 'var(--fr8x-font-size, 13px)',
        lineHeight: 1.45,
        textAlign: 'center',
      }}
    >
      <div
        className={darkBackdrop ? 'fr8x-loader-surface-card' : undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          maxWidth: '420px',
          width: '100%',
        }}
      >
        <Fr8xMarkLoader state="loading" label={message} />
        <p className="fr8x-loader-message" style={{ margin: 0, fontWeight: 600 }}>{message}</p>
        {stage && <p className="fr8x-loader-stage" style={{ margin: 0, color: 'var(--text-secondary, #666666)' }}>{stage}</p>}
        {footer}
      </div>
    </div>
  );
}

/**
 * Restrained top route-transition bar shown only when a route transition takes
 * longer than 160ms, clearing immediately once the new route has painted.
 */
export function RouteTransitionBar() {
  const pathname = usePathname();
  const prevPathRef = useRef(pathname);
  const [transitioning, setTransitioning] = useState(false);
  const transitionTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const onNavigationIntent = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(target instanceof HTMLAnchorElement) || target.target || target.hasAttribute('download')) return;
      const destination = new URL(target.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.pathname === window.location.pathname) return;
      setTransitioning(true);
      if (transitionTimeoutRef.current !== null) window.clearTimeout(transitionTimeoutRef.current);
      // Guard against intercepted/cancelled links leaving the indicator active.
      transitionTimeoutRef.current = window.setTimeout(() => setTransitioning(false), 12_000);
    };
    document.addEventListener('click', onNavigationIntent, true);
    return () => {
      document.removeEventListener('click', onNavigationIntent, true);
      if (transitionTimeoutRef.current !== null) window.clearTimeout(transitionTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (prevPathRef.current === pathname) return;
    prevPathRef.current = pathname;
    const raf = window.requestAnimationFrame(() => {
      setTransitioning(false);
      if (transitionTimeoutRef.current !== null) {
        window.clearTimeout(transitionTimeoutRef.current);
        transitionTimeoutRef.current = null;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pathname]);

  const visible = useDelayedLoading(transitioning, 160);
  if (!visible) return null;

  return (
    <div className="fr8x-route-bar" role="status" aria-label="Navigating workspace">
      <div className="fr8x-route-bar-indicator" />
    </div>
  );
}
