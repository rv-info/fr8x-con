'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import { Fr8xMarkLoader, useLoaderLifecycle } from '@/components/ui/LoadingSystem';

export default function RootPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const loaderPhase = useLoaderLifecycle(isLoading, 0);

  useEffect(() => {
    if (isLoading || loaderPhase !== 'idle') return;

    if (isAuthenticated) {
      router.replace('/feeds');
    } else {
      router.replace('/login');
    }
  }, [isAuthenticated, isLoading, loaderPhase, router]);

  useEffect(() => {
    if (isLoading || loaderPhase !== 'idle') return;
    const destination = isAuthenticated ? '/feeds' : '/login';
    const watchdog = window.setTimeout(() => {
      if (window.location.pathname === '/') window.location.replace(destination);
    }, 2000);
    return () => window.clearTimeout(watchdog);
  }, [isAuthenticated, isLoading, loaderPhase]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--surface-primary, #FFFFFF)',
        color: 'var(--fr8x-text, #1e293b)',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
        <Fr8xMarkLoader state={loaderPhase === 'exiting' ? 'complete' : 'loading'} label="Loading FR8X Workspace" />
        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, color: 'var(--fr8x-muted, #475569)', letterSpacing: '0.02em', marginTop: '4px' }}>
          Loading <span style={{ fontWeight: 'bold', color: 'var(--accent-primary, #006B68)', textTransform: 'uppercase' }}>FR8X</span> Workspace…
        </span>
        <a
          href="/login"
          style={{
            marginTop: '6px',
            fontSize: 'var(--fr8x-font-size, 13px)',
            color: 'var(--accent-primary, #006B68)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          Taking too long? Click here to sign in
        </a>
      </div>
    </div>
  );
}
