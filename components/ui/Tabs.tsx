'use client';

import React, { ReactNode } from 'react';

export interface TabItem {
  id: string;
  label: string;
  count?: number | string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'pill' | 'segmented';
  className?: string;
}

export function Tabs({ items, activeId, onChange, variant = 'pill', className = '' }: TabsProps) {
  return (
    <div
      role="tablist"
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '4px',
        padding: variant === 'segmented' ? '3px' : '2px',
        background: variant === 'segmented' ? 'var(--surface-secondary, #F0F2F5)' : 'transparent',
        borderRadius: variant === 'segmented' ? 'var(--radius-md, 8px)' : '0px',
        border: variant === 'segmented' ? '1px solid var(--border-default, #DCE1E7)' : 'none',
      }}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            disabled={item.disabled}
            onClick={() => !item.disabled && onChange(item.id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              height: '32px',
              padding: '0 12px',
              borderRadius: variant === 'segmented' ? 'var(--radius-sm, 6px)' : 'var(--radius-pill, 9999px)',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: isActive ? 600 : 500,
              background: isActive
                ? variant === 'segmented'
                  ? 'var(--surface-primary, #FFFFFF)'
                  : 'var(--accent-pale, #EBF5F4)'
                : 'transparent',
              color: item.disabled
                ? 'var(--text-disabled, #94A3B8)'
                : isActive
                ? variant === 'segmented'
                  ? 'var(--text-primary, #111827)'
                  : 'var(--accent-primary, #006B68)'
                : 'var(--text-secondary, #475569)',
              border: isActive
                ? '1px solid var(--border-default, #DCE1E7)'
                : '1px solid transparent',
              boxShadow: 'none',
              cursor: item.disabled ? 'not-allowed' : 'pointer',
              transition: 'background-color 120ms ease, color 120ms ease, border-color 120ms ease',
            }}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 600,
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  fontVariantNumeric: 'tabular-nums',
                  background: isActive ? 'var(--surface-secondary, #F0F2F5)' : 'var(--surface-recessed, #EBEEF2)',
                  color: 'var(--text-secondary, #475569)',
                }}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
