'use client';

import React, { useEffect, useId, useRef, ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
  headerActions?: ReactNode;
  style?: React.CSSProperties;
  zIndex?: number;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxWidth = '920px',
  isFullScreen = false,
  onToggleFullScreen,
  headerActions,
  style,
  zIndex,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';

    const getFocusable = () => Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) || []).filter((element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
    requestAnimationFrame(() => (getFocusable()[0] || dialogRef.current)?.focus());

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) {
          e.preventDefault();
          dialogRef.current?.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !dialogRef.current?.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="modalbg"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{
        backgroundColor: 'rgba(32, 36, 43, 0.38)',
        backdropFilter: 'blur(3px)',
        overscrollBehavior: 'contain',
        ...(isFullScreen ? { padding: 0 } : {}),
        ...(zIndex ? { zIndex } : {}),
      }}
    >
      <div
        ref={dialogRef}
        className={`modal ${isFullScreen ? 'is-fullscreen' : ''}`}
        tabIndex={-1}
        style={{
          maxWidth: isFullScreen ? '100vw' : maxWidth,
          width: isFullScreen ? '100vw' : '100%',
          height: isFullScreen ? '100vh' : undefined,
          maxHeight: isFullScreen ? '100vh' : '92vh',
          borderRadius: isFullScreen ? 0 : 'var(--radius-modal, 12px)',
          margin: isFullScreen ? 0 : undefined,
          display: isFullScreen ? 'flex' : undefined,
          flexDirection: isFullScreen ? 'column' : undefined,
          background: 'var(--surface-primary, #FFFFFF)',
          border: isFullScreen ? 'none' : '1px solid var(--border-default, #DCE1E7)',
          boxShadow: 'none',
          ...style,
        }}
      >
        <div
          className="modalhead"
          style={{
            flexShrink: 0,
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle, #EAECEF)',
          }}
        >
          <b id={titleId} style={{ fontSize: 'var(--fr8x-font-size, 14px)', fontWeight: 600, color: 'var(--text-primary, #111827)' }}>{title}</b>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {headerActions}
            <button
              type="button"
              className="close"
              onClick={onClose}
              aria-label="Close modal"
              title="Close"
              style={{
                width: '32px',
                height: '32px',
                padding: 0,
                borderRadius: 'var(--radius-md, 8px)',
                border: '1px solid var(--border-default, #DCE1E7)',
                background: 'var(--surface-primary, #FFFFFF)',
                color: 'var(--text-secondary, #475569)',
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>
        <div
          className="modalbody"
          style={{
            ...(isFullScreen || style?.display === 'flex'
              ? { flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', minHeight: 0 }
              : {}),
          }}
        >
          {children}
        </div>
        {footer && <div className="modalfoot" style={{ flexShrink: 0 }}>{footer}</div>}
      </div>
    </div>
  );
}
