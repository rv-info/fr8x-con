'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff, Download, RefreshCw } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Lightweight PWA lifecycle host mounted once in AppShell:
 * - Controlled service-worker update prompt (never forces reload mid-form).
 * - Non-intrusive offline indicator (does not replay sensitive writes).
 * - Optional desktop/Android install prompt hook (dispatches via window event).
 * - Graceful iOS standalone detection.
 */
export function PwaLifecycleHost() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOffline(!navigator.onLine);

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    setIsInstalled(Boolean(standalone));

    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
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
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        window.removeEventListener('beforeinstallprompt', onBeforeInstall);
        window.removeEventListener('appinstalled', onAppInstalled);
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        void activeReg;
      };
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Expose safe user-initiated install event for settings/profile menus
  useEffect(() => {
    const onInstallTrigger = async () => {
      if (!installPrompt) return;
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallPrompt(null);
      }
    };
    window.addEventListener('fr8x:pwa-install', onInstallTrigger);
    return () => window.removeEventListener('fr8x:pwa-install', onInstallTrigger);
  }, [installPrompt]);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10150,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 14px',
            borderRadius: 8,
            background: '#FFFFFF',
            border: '1px solid #E8E8E8',
            color: '#263238',
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          <WifiOff size={14} aria-hidden="true" />
          <span>You&rsquo;re offline. Live data requires connectivity.</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11.5, fontWeight: 600 }}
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
            bottom: 16,
            right: 16,
            zIndex: 10160,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 8,
            background: '#FFFFFF',
            border: '1px solid #E8E8E8',
            color: '#263238',
            fontSize: 12.5,
          }}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>A new version of FR8X is available.</span>
          <button
            type="button"
            className="btn-primary"
            onClick={applyUpdate}
            style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11.5, fontWeight: 600 }}
          >
            Update Now
          </button>
          <button
            type="button"
            onClick={() => setUpdateDismissed(true)}
            style={{ padding: '4px 8px', borderRadius: 6, fontSize: 11.5 }}
          >
            Later
          </button>
        </div>
      )}

      {installPrompt && !isInstalled && !waitingWorker && (
        <div
          style={{
            position: 'fixed',
            bottom: 16,
            left: 16,
            zIndex: 10140,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            borderRadius: 8,
            background: '#FFFFFF',
            border: '1px solid #E8E8E8',
            color: '#263238',
            fontSize: 12,
          }}
        >
          <button
            type="button"
            className="btn-primary"
            onClick={() => window.dispatchEvent(new Event('fr8x:pwa-install'))}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 6, fontSize: 12, fontWeight: 600 }}
          >
            <Download size={13} aria-hidden="true" />
            <span>Install FR8X</span>
          </button>
        </div>
      )}
    </>
  );
}
