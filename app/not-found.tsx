'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';

export default function NotFoundPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    const pathname = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
    const isGodfatherPath = pathname.startsWith('/godfather') || pathname.startsWith('/godfatheron');

    // Fast seamless redirect to login or workspace
    const timer = setTimeout(() => {
      if (isGodfatherPath) {
        const gfAuth = typeof window !== 'undefined' && sessionStorage.getItem('fr8x_godfather_auth') === 'true';
        if (gfAuth) {
          router.replace('/godfather');
        } else if (pathname.includes('/login') || pathname.includes('/godfatheron')) {
          router.replace('/godfather/login');
        } else {
          router.replace('/godfather/login?reason=not_found');
        }
      } else {
        if (isAuthenticated) {
          router.replace('/feeds');
        } else {
          router.replace('/login?reason=not_found');
        }
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [isAuthenticated, isLoading, router]);

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0d1d31 0%, #152c4a 100%)',
        padding: '20px',
        color: '#fff',
        fontFamily: 'inherit',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '440px',
          background: 'var(--surface-primary, #FFFFFF)',
          borderRadius: '16px',
          boxShadow: 'none',
          overflow: 'hidden',
          textAlign: 'center',
          padding: '36px 28px',
        }}
      >
        <div style={{ marginBottom: '20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
          <img
            src="/ART/LOGOS/fr8x.svg"
            alt="FR8X"
            style={{
              width: '32px',
              height: '32px',
              margin: '0 auto 4px',
              objectFit: 'contain',
              display: 'block',
            }}
          />
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 'bold', color: 'var(--accent-primary, #006B68)', letterSpacing: '0.04em', textTransform: 'uppercase', lineHeight: 1 }}>
            FR8X
          </div>
          <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 'bold', margin: '6px 0 2px', color: 'var(--accent-primary, #006B68)' }}>
            <span style={{ fontWeight: 'bold', color: 'var(--accent-primary, #006B68)', textTransform: 'uppercase' }}>FR8X</span> Workspace
          </h2>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: 0, lineHeight: 1.5 }}>
            {isLoading
              ? 'Verifying session and security credentials…'
              : isAuthenticated
              ? 'Redirecting to your active freight workspace…'
              : 'Session unverified or page expired. Redirecting to login…'}
          </p>
        </div>

        {/* Loading Spinner */}
        <div style={{ display: 'flex', justifyContent: 'center', margin: '24px 0' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              border: '3px solid #e2e8f0',
              borderTopColor: '#0ea5e9',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
            }}
          />
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
          <Link
            href="/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              width: '100%',
              padding: '10px 16px',
              borderRadius: '8px',
              background: '#0284c7',
              color: '#ffffff',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 600,
              textDecoration: 'none',
              boxShadow: 'none',
            }}
          >
            <span>Proceed to Login</span>
            <ArrowRight size={15} />
          </Link>

          {isAuthenticated && (
            <Link
              href="/feeds"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                padding: '9px 16px',
                borderRadius: '8px',
                background: 'var(--surface-secondary, #F9FAFB)',
                color: 'var(--text-primary, #1F2937)',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <ShieldCheck size={15} style={{ color: '#0ea5e9' }} />
              <span>Go to Workspace Feeds</span>
            </Link>
          )}
        </div>

        <style jsx>{`
          @keyframes spin {
            to {
              transform: rotate(360deg);
            }
          }
        `}</style>
      </div>
    </div>
  );
}
