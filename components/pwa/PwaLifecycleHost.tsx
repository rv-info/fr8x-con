'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff, Download, RefreshCw, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PWA_DISMISS_DATE_KEY = 'fr8x_pwa_install_last_date';

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isNativeAppContext(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean };
    __FR8X_NATIVE__?: boolean;
  };
  if (w.Capacitor?.isNativePlatform?.()) return true;
  if (w.__FR8X_NATIVE__ === true) return true;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true;
  return Boolean(standalone);
}

/**
 * Lightweight PWA lifecycle host mounted once in AppShell:
 * - Controlled service-worker update prompt (never forces reload mid-form).
 * - Non-intrusive offline indicator (does not replay sensitive writes).
 * - Dismissible install banner positioned safely above mobile bottom navigation.
 * - Automatically suppressed in standalone PWA mode and native WebViews.
 */
export function PwaLifecycleHost() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOffline(!navigator.onLine);
    setIsInstalled(isNativeAppContext());

    try {
      const lastDate = window.localStorage.getItem(PWA_DISMISS_DATE_KEY);
      if (lastDate === getTodayKey()) {
        setInstallDismissed(true);
      }
    } catch {}

    const mq = window.matchMedia?.('(max-width: 900px)');
    const syncViewport = () => setIsMobileViewport(Boolean(mq?.matches));
    syncViewport();
    mq?.addEventListener?.('change', syncViewport);

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e: Event) => {
      if (isNativeAppContext()) return;
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
      window.dispatchEvent(new CustomEvent('fr8x:pwa-install-available', { detail: true }));
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      window.dispatchEvent(new CustomEvent('fr8x:pwa-install-available', { detail: false }));
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    let activeReg: ServiceWorkerRegistration | null = null;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        activeReg = reg;
        if (reg.waiting) setWaitingWorker(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const next = reg.installing;
          if (!next) return;
          next.addEventListener('statechange', () => {
            if (next.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(next);
              setUpdateDismissed(false);
            }
          });
        });
      }).catch(() => {});

      const onControllerChange = () => {
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

      return () => {
        mq?.removeEventListener?.('change', syncViewport);
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onAppInstalled);
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        void activeReg;
      };
    }

    return () => {
      mq?.removeEventListener?.('change', syncViewport);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Expose safe user-initiated install event for drawer/settings/profile menus
  useEffect(() => {
    const onInstallTrigger = async () => {
      if (!installPrompt || isNativeAppContext()) return;
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
        window.dispatchEvent(new CustomEvent('fr8x:pwa-install-available', { detail: false }));
      }
    };
    window.addEventListener('fr8x:pwa-install', onInstallTrigger);
    return () => window.removeEventListener('fr8x:pwa-install', onInstallTrigger);
  }, [installPrompt]);

  const dismissInstallBanner = () => {
    setInstallDismissed(true);
    try {
      window.localStorage.setItem(PWA_DISMISS_DATE_KEY, getTodayKey());
    } catch {}
  };

  // Auto-hide install banner after 1 minute (60s) of display so it does not keep nagging
  useEffect(() => {
    if (!installPrompt || isInstalled || installDismissed) return;
    const timer = window.setTimeout(() => {
      setInstallDismissed(true);
      try {
        window.localStorage.setItem(PWA_DISMISS_DATE_KEY, getTodayKey());
      } catch {}
    }, 60_000);
    return () => window.clearTimeout(timer);
  }, [installPrompt, isInstalled, installDismissed]);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  const mobileSafeBottom = isMobileViewport
    ? 'calc(var(--mobile-nav-height, 60px) + env(safe-area-inset-bottom, 0px) + 10px)'
    : '16px';

  return (
    <>
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: mobileSafeBottom,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 920,
            maxWidth: 'calc(100vw - 24px)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 14px',
            borderRadius: 8,
            background: 'var(--surface-primary, #FFFFFF)',
            border: '1px solid var(--border-default, #E8E8E8)',
            color: 'var(--text-primary, #263238)',
            fontSize: 'var(--fr8x-font-size, 13px)',
            fontWeight: 500,
          }}
        >
          <WifiOff size={14} aria-hidden="true" />
          <span>You&rsquo;re offline. Live data requires connectivity.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ padding: '4px 10px', borderRadius: 6, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}
          >
            Retry
          </button>
        </div>
      )}

      {waitingWorker && !updateDismissed && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: mobileSafeBottom,
            right: isMobileViewport ? 12 : 16,
            left: isMobileViewport ? 12 : 'auto',
            zIndex: 925,
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 8,
            padding: '10px 14px',
            borderRadius: 8,
            background: 'var(--surface-primary, #FFFFFF)',
            border: '1px solid var(--border-default, #E8E8E8)',
            color: 'var(--text-primary, #263238)',
            fontSize: 'var(--fr8x-font-size, 13px)',
          }}
        >
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>A new version of FR8X is available.</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn-primary"
              onClick={applyUpdate}
              style={{ padding: '4px 10px', borderRadius: 6, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}
            >
              Update Now
            </button>
            <button
              type="button"
              onClick={() => setUpdateDismissed(true)}
              style={{ padding: '4px 8px', borderRadius: 6, fontSize: 'var(--fr8x-font-size, 13px)' }}
            >
              Later
            </button>
          </div>
        </div>
      )}

      {installPrompt && !isInstalled && !waitingWorker && !installDismissed && (
        <div
          role="region"
          aria-label="Install FR8X app"
          style={{
            position: 'fixed',
            bottom: mobileSafeBottom,
            left: isMobileViewport ? 12 : 16,
            right: isMobileViewport ? 12 : 'auto',
            maxWidth: isMobileViewport ? 'none' : 340,
            zIndex: 920,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 8,
            background: 'var(--surface-primary, #FFFFFF)',
            border: '1px solid var(--border-default, #E8E8E8)',
            color: 'var(--text-primary, #263238)',
            fontSize: 'var(--fr8x-font-size, 13px)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <strong style={{ fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.2 }}>Install FR8X</strong>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #5F6B75)' }}>Access FR8X as an app</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.dispatchEvent(new Event('fr8x:pwa-install'))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 6, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}
            >
              <Download size={13} aria-hidden="true" />
              <span>Install</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss install banner"
              title="Close"
              onClick={dismissInstallBanner}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, padding: 0, borderRadius: 6 }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
