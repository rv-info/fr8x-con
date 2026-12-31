'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useNetwork } from '@/lib/context/NetworkContext';
import { presenceService } from '@/lib/presence/presenceService';
import { ChevronDown, Check, WifiOff, RefreshCw, X } from 'lucide-react';

export interface NetworkStatusPillProps {
  isOpen?: boolean;
  onToggle?: () => void;
  onClose?: () => void;
}

export function NetworkStatusPill({ isOpen: controlledIsOpen, onToggle, onClose }: NetworkStatusPillProps = {}) {
  const { isOnline, tier, isSyncing, pendingCount, measuredLatency, isLowBandwidth } = useNetwork();
  const [presence, setPresence] = useState<'active' | 'away' | 'offline'>('active');
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const toggleOpen = () => {
    if (onToggle) onToggle();
    else setInternalIsOpen(!internalIsOpen);
  };

  const closeOpen = () => {
    if (onClose) onClose();
    else setInternalIsOpen(false);
  };

  const [alignRight, setAlignRight] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Subscribe to real-time presence service
  useEffect(() => {
    const unsubscribe = presenceService.subscribe((status) => {
      if (status === 'away') {
        setPresence('away');
      } else if (status === 'offline') {
        setPresence('offline');
      } else {
        setPresence('active');
      }
    });
    return unsubscribe;
  }, []);

  // Viewport collision awareness: determine if popover should anchor left or right
  useEffect(() => {
    if (isOpen && popoverRef.current) {
      const rect = popoverRef.current.getBoundingClientRect();
      const popoverWidth = 250;
      // If anchoring to the left would push popover past the right edge, anchor to the right
      if (typeof window !== 'undefined' && rect.left + popoverWidth > window.innerWidth - 12) {
        setAlignRight(true);
      } else {
        setAlignRight(false);
      }
    }
  }, [isOpen]);

  // Close popover on outside click and Escape key
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        closeOpen();
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeOpen();
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleSelectStatus = (newStatus: 'active' | 'away' | 'offline') => {
    setPresence(newStatus);
    presenceService.setStatus(newStatus);
    closeOpen();
  };

  // Determine current display mode:
  // If the browser/device is disconnected, availability is always Offline
  const effectiveStatus: 'active' | 'away' | 'offline' = !isOnline ? 'offline' : presence;

  const statusLabel =
    effectiveStatus === 'active' ? 'Online' : effectiveStatus === 'away' ? 'Away' : 'Offline';

  const dotColor =
    !isOnline
      ? 'var(--text-secondary, #68778A)'
      : effectiveStatus === 'active'
      ? '#16a34a'
      : effectiveStatus === 'away'
      ? '#f59e0b'
      : 'var(--text-secondary, #68778A)';

  const dotGlow =
    effectiveStatus === 'active' && isOnline
      ? '0 0 6px rgba(22, 163, 74, 0.45)'
      : 'none';

  const pillBg = 'var(--surface-primary, #FFFFFF)';
  const pillBorder = 'var(--border-default, #E5EAF0)';
  const pillText = 'var(--text-primary, #243447)';

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }} ref={popoverRef}>
      <button
        type="button"
        className="net-pill-btn"
        onClick={toggleOpen}
        title={`Status: ${statusLabel}${isLowBandwidth ? ' · Data Saver Active' : ''} · Click to switch`}
        aria-expanded={isOpen}
        aria-haspopup="true"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '6px',
          padding: '0 8px',
          height: '32px',
          minWidth: '76px',
          flexShrink: 0,
          boxSizing: 'border-box',
          borderRadius: '8px',
          background: pillBg,
          border: `1px solid ${pillBorder}`,
          color: pillText,
          fontSize: 'var(--fr8x-font-size, 13px)',
          fontFamily: "'Calibri Light', Calibri, Arial, sans-serif",
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          lineHeight: 1,
          whiteSpace: 'nowrap',
        }}
      >
        {isSyncing ? (
          <RefreshCw size={11} className="spin-fast" style={{ color: pillText, flexShrink: 0 }} />
        ) : !isOnline ? (
          <WifiOff size={11} style={{ color: '#526174', flexShrink: 0 }} />
        ) : (
          <span
            style={{
              display: 'inline-block',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: dotColor,
              boxShadow: 'none',
              flexShrink: 0,
            }}
          />
        )}
        <span className="net-pill-text" style={{ flexShrink: 0, lineHeight: 1 }}>{statusLabel}</span>
        <ChevronDown size={11} style={{ color: '#526174', flexShrink: 0 }} />
      </button>

      {/* Screen Backdrop for mobile modal containment (does not block header controls) */}
      {isOpen && (
        <div
          className="net-pill-backdrop mobile-only"
          onClick={closeOpen}
          style={{
            position: 'fixed',
            inset: 0,
            top: '50px',
            backgroundColor: 'rgba(23, 43, 43, 0.15)',
            backdropFilter: 'blur(1px)',
            zIndex: 1099,
          }}
        />
      )}

      {isOpen && (
        <div
          className="net-pill-popover"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: alignRight ? 'auto' : 0,
            right: alignRight ? 0 : 'auto',
            width: '280px',
            minWidth: '280px',
            maxWidth: 'calc(100vw - 20px)',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--surface-primary, #FFFFFF)',
            borderRadius: '8px',
            boxShadow: 'none',
            border: '1px solid var(--border-default, #E5EAF0)',
            zIndex: 1100,
            padding: '8px',
            fontSize: 'var(--fr8x-font-size, 13px)',
            fontFamily: "var(--font-family-primary)",
            boxSizing: 'border-box',
          }}
        >
          {/* Header: Clean title & spacious Red X close button */}
          <div
            style={{
              padding: '8px 10px',
              borderBottom: '1px solid var(--border-subtle, #E5EAF0)',
              marginBottom: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--surface-elevated, #F8FAFC)',
              borderRadius: '6px',
              flexShrink: 0,
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0, flex: 1 }}>
              <span
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  textTransform: 'uppercase',
                  fontWeight: 700,
                  color: 'var(--text-primary, #243447)',
                  letterSpacing: '0.04em',
                  whiteSpace: 'nowrap',
                  lineHeight: 1.2,
                }}
              >
                Availability Status
              </span>
              {isOnline && (
                <span
                  style={{
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    color: 'var(--accent-primary, #1769AA)',
                    fontWeight: 600,
                    textTransform: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '2px',
                    lineHeight: 1.2,
                  }}
                >
                  ⚡ High-Speed
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={closeOpen}
              className="close-red-box sm"
              aria-label="Close status popover"
              title="Close"
              style={{ flexShrink: 0 }}
            >
              <X size={10} />
            </button>
          </div>

          {/* Syncing or Offline notice if present */}
          {(!isOnline || isSyncing || pendingCount > 0) && (
            <div
              style={{
                padding: '6px 8px',
                background: 'var(--surface-elevated, #F8FAFC)',
                borderRadius: '6px',
                border: '1px solid var(--border-subtle, #E5E7EB)',
                fontSize: 'var(--fr8x-font-size, 13px)',
                color: 'var(--text-primary, #1F2937)',
                marginBottom: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                flexShrink: 0,
              }}
            >
              {isSyncing ? (
                <>
                  <RefreshCw size={12} className="spin-fast" style={{ color: 'var(--accent-primary, #006B68)' }} />
                  <span>Syncing pending edits...</span>
                </>
              ) : !isOnline ? (
                <>
                  <WifiOff size={12} style={{ color: 'var(--text-secondary, #64748B)' }} />
                  <span>Offline mode · Edits queued</span>
                </>
              ) : pendingCount > 0 ? (
                <>
                  <RefreshCw size={12} style={{ color: 'var(--accent-primary, #006B68)' }} />
                  <span>{pendingCount} offline changes saved</span>
                </>
              ) : null}
            </div>
          )}

          {/* Options Container: Enforced Strict Vertical Layout */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            {/* 1. Online Option */}
            <button
              type="button"
              className="net-status-option-btn"
              onClick={() => handleSelectStatus('active')}
              disabled={!isOnline}
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: '6px',
                border: effectiveStatus === 'active' ? '1px solid var(--accent-primary, #006B68)' : '1px solid var(--border-subtle, #E5E7EB)',
                background: effectiveStatus === 'active' ? 'var(--surface-elevated, #F8FAFC)' : 'var(--surface-primary, #FFFFFF)',
                cursor: !isOnline ? 'not-allowed' : 'pointer',
                opacity: !isOnline ? 0.5 : 1,
                textAlign: 'left',
                transition: 'all 0.15s ease',
                boxSizing: 'border-box',
                minHeight: '44px',
              }}
              onMouseEnter={(e) => {
                if (effectiveStatus !== 'active' && isOnline) {
                  e.currentTarget.style.background = 'var(--surface-elevated, #F8FAFC)';
                  e.currentTarget.style.borderColor = 'var(--accent-primary, #006B68)';
                }
              }}
              onMouseLeave={(e) => {
                if (effectiveStatus !== 'active') {
                  e.currentTarget.style.background = 'var(--surface-primary, #FFFFFF)';
                  e.currentTarget.style.borderColor = 'var(--border-subtle, #E5E7EB)';
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: 'var(--accent-primary, #006B68)',
                    boxShadow: 'none',
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.2 }}>Online</div>
                  <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.25, whiteSpace: 'normal', wordBreak: 'break-word', marginTop: '2px' }}>
                    Online & available for trade
                  </div>
                </div>
              </div>
              {effectiveStatus === 'active' && <Check size={14} style={{ color: 'var(--accent-primary, #006B68)', flexShrink: 0, marginLeft: '6px' }} />}
            </button>

            {/* 2. Away Option */}
            <button
              type="button"
              className="net-status-option-btn"
              onClick={() => handleSelectStatus('away')}
              disabled={!isOnline}
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: '6px',
                border: effectiveStatus === 'away' ? '1px solid #B7791F' : '1px solid var(--border-subtle, #E5E7EB)',
                background: effectiveStatus === 'away' ? 'rgba(183, 121, 31, 0.12)' : 'var(--surface-primary, #FFFFFF)',
                cursor: !isOnline ? 'not-allowed' : 'pointer',
                opacity: !isOnline ? 0.5 : 1,
                textAlign: 'left',
                transition: 'all 0.15s ease',
                boxSizing: 'border-box',
                minHeight: '44px',
              }}
              onMouseEnter={(e) => {
                if (effectiveStatus !== 'away' && isOnline) {
                  e.currentTarget.style.background = 'var(--surface-elevated, #F8FAFC)';
                  e.currentTarget.style.borderColor = '#B7791F';
                }
              }}
              onMouseLeave={(e) => {
                if (effectiveStatus !== 'away') {
                  e.currentTarget.style.background = 'var(--surface-primary, #FFFFFF)';
                  e.currentTarget.style.borderColor = 'var(--border-subtle, #E5E7EB)';
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#B7791F',
                    boxShadow: 'none',
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.2 }}>Away</div>
                  <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.25, whiteSpace: 'normal', wordBreak: 'break-word', marginTop: '2px' }}>
                    Temporarily away
                  </div>
                </div>
              </div>
              {effectiveStatus === 'away' && <Check size={14} style={{ color: '#B7791F', flexShrink: 0, marginLeft: '6px' }} />}
            </button>

            {/* 3. Appear Offline Option */}
            <button
              type="button"
              className="net-status-option-btn"
              onClick={() => handleSelectStatus('offline')}
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: '6px',
                border: effectiveStatus === 'offline' ? '1px solid var(--border-strong, #C5CBD3)' : '1px solid var(--border-subtle, #E5E7EB)',
                background: effectiveStatus === 'offline' ? 'var(--surface-elevated, #F8FAFC)' : 'var(--surface-primary, #FFFFFF)',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'all 0.15s ease',
                boxSizing: 'border-box',
                minHeight: '44px',
              }}
              onMouseEnter={(e) => {
                if (effectiveStatus !== 'offline') {
                  e.currentTarget.style.background = 'var(--surface-elevated, #F8FAFC)';
                  e.currentTarget.style.borderColor = 'var(--border-hover, #B8C1CC)';
                }
              }}
              onMouseLeave={(e) => {
                if (effectiveStatus !== 'offline') {
                  e.currentTarget.style.background = 'var(--surface-primary, #FFFFFF)';
                  e.currentTarget.style.borderColor = 'var(--border-subtle, #E5E7EB)';
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: 'var(--text-secondary, #64748B)',
                    boxShadow: 'none',
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.2 }}>Appear Offline</div>
                  <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.25, whiteSpace: 'normal', wordBreak: 'break-word', marginTop: '2px' }}>
                    Appear offline to network
                  </div>
                </div>
              </div>
              {effectiveStatus === 'offline' && <Check size={14} style={{ color: 'var(--text-secondary, #64748B)', flexShrink: 0, marginLeft: '6px' }} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
