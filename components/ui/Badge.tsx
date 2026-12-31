'use client';

import React, { ReactNode } from 'react';

export type BadgeTone = 'success' | 'info' | 'warning' | 'review' | 'inactive';

export interface StatusBadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const TONE_MAP: Record<BadgeTone, { bg: string; color: string; border: string }> = {
  success: {
    bg: 'var(--accent-success-pale, #ECFDF3)',
    color: 'var(--accent-success, #067647)',
    border: 'rgba(6, 118, 71, 0.22)',
  },
  info: {
    bg: 'var(--accent-info-pale, #EFF8FF)',
    color: 'var(--accent-info, #175CD3)',
    border: 'rgba(23, 92, 211, 0.22)',
  },
  warning: {
    bg: 'var(--accent-warning-pale, #FFFAEB)',
    color: 'var(--accent-warning, #B54708)',
    border: 'rgba(181, 71, 8, 0.22)',
  },
  review: {
    bg: 'var(--accent-danger-pale, #FEF3F2)',
    color: 'var(--accent-danger, #B42318)',
    border: 'rgba(180, 35, 24, 0.22)',
  },
  inactive: {
    bg: 'var(--accent-neutral-pale, #F2F4F7)',
    color: 'var(--text-secondary, #475569)',
    border: 'var(--border-default, #DCE1E7)',
  },
};

export function StatusBadge({ tone = 'inactive', children, dot = false, className = '', style }: StatusBadgeProps) {
  const palette = TONE_MAP[tone];
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '3px 10px',
        borderRadius: '9999px',
        fontSize: 'var(--fr8x-font-size, 13px)',
        fontWeight: 600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        backgroundColor: palette.bg,
        color: palette.color,
        border: `1px solid ${palette.border}`,
        whiteSpace: 'nowrap',
        lineHeight: 1.25,
        ...style,
      }}
    >
      {dot && (
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: palette.color,
            flexShrink: 0,
          }}
        />
      )}
      {children}
    </span>
  );
}
