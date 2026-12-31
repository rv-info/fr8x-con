'use client';

import React, { useEffect } from 'react';

const CHUNK_ERROR_RE = /ChunkLoadError|Loading chunk \d+ failed|Loading CSS chunk \d+ failed|Failed to fetch dynamically imported module/i;

function isChunkLoadError(err: Error | null | undefined): boolean {
  if (!err) return false;
  return err.name === 'ChunkLoadError' || CHUNK_ERROR_RE.test(err.message || '');
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Controlled single-attempt reload for stale chunk errors after a deployment
    if (typeof window !== 'undefined' && isChunkLoadError(error)) {
      try {
        const key = `fr8x_global_chunk_reload_${window.location.pathname}`;
        const last = Number(sessionStorage.getItem(key) || '0');
        if (!last || Date.now() - last > 60_000) {
          sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
        }
      } catch {}
    }
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>FR8X System Exception</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: 0,
          backgroundColor: '#0a0f1d',
          color: '#ffffff',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            maxWidth: '480px',
            width: '90%',
            padding: '32px',
            background: '#131b2e',
            borderRadius: '16px',
            border: '1px solid #1e293b',
            boxShadow: 'none',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '50%',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              color: '#ef4444',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 'bold',
            }}
          >
            !
          </div>
          <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, margin: '0 0 8px', color: '#f8fafc' }}>
            System Core Exception
          </h2>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.5, margin: '0 0 24px' }}>
            The application encountered a critical root exception. Our resiliency shield has prevented data corruption.
          </p>
          {error?.digest && (
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontFamily: 'monospace', margin: '0 0 16px' }}>
              Ref: {error.digest}
            </p>
          )}
          <button
            onClick={() => reset()}
            style={{
              padding: '10px 24px',
              borderRadius: '8px',
              backgroundColor: '#0284c7',
              color: '#ffffff',
              border: 'none',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Reload Platform Core
          </button>
        </div>
      </body>
    </html>
  );
}
