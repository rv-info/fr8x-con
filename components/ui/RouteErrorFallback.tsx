'use client';

import React, { useEffect } from 'react';

export function RouteErrorFallback({
  error,
  reset,
  title = 'Unable to load this section',
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
}) {
  useEffect(() => {
    console.error('[RouteErrorBoundary]', error?.digest || 'no-digest', error);
  }, [error]);

  return (
    <div
      role="alert"
      style={{
        maxWidth: '520px',
        margin: '48px auto',
        padding: '24px',
        borderRadius: '10px',
        border: '1px solid #FECACA',
        background: '#FEF2F2',
        color: '#7F1D1D',
        fontFamily: "'Calibri Light', Calibri, Arial, sans-serif",
      }}
    >
      <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, margin: '0 0 8px' }}>{title}</h2>
      <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', margin: '0 0 14px', lineHeight: 1.5 }}>
        A temporary error occurred while rendering this view. Your saved data remains safe.
        {error?.digest ? ` Reference ID: ${error.digest}` : ''}
      </p>
      <button
        type="button"
        onClick={reset}
        style={{
          minHeight: '40px',
          padding: '8px 16px',
          borderRadius: '6px',
          border: '1px solid #DC2626',
          background: '#DC2626',
          color: '#FFFFFF',
          fontSize: 'var(--fr8x-font-size, 13px)',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        Try Again
      </button>
    </div>
  );
}
