import React from 'react';

export function RouteLoadingSkeleton({ label = 'Loading workspace...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      style={{ padding: '20px', maxWidth: '1280px', margin: '0 auto' }}
    >
      <div
        style={{
          height: '24px',
          width: '220px',
          borderRadius: '6px',
          background: 'linear-gradient(90deg, #F1F5F9 25%, #E2E8F0 50%, #F1F5F9 75%)',
          marginBottom: '16px',
        }}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '16px' }}>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            style={{
              height: '88px',
              borderRadius: '8px',
              border: '1px solid #E2E8F0',
              background: '#F8FAFC',
            }}
          />
        ))}
      </div>
      <div
        style={{
          height: '260px',
          borderRadius: '8px',
          border: '1px solid #E2E8F0',
          background: '#FFFFFF',
        }}
      />
    </div>
  );
}
