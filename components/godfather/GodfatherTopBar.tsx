'use client';

import React, { useState, useEffect } from 'react';
import { Search, Bell, ShieldCheck, ShieldAlert, Command, Menu, LogOut, Radio, Clock } from 'lucide-react';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { CommandPalette } from './CommandPalette';
import { NotificationDrawer } from './NotificationDrawer';

interface GodfatherTopBarProps {
  activeTitle?: string;
  onMobileMenuClick?: () => void;
}

function LiveClock() {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
          timeZone: 'Asia/Kolkata',
        }) + ' IST'
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: 'var(--fr8x-font-size, 13px)',
        fontFamily: 'Consolas, Monaco, monospace',
        color: 'var(--text-secondary, #64748B)',
        background: 'var(--surface-secondary, #F9FAFB)',
        border: '1px solid var(--border-subtle, #E5E7EB)',
        padding: '3px 8px',
        borderRadius: '5px',
        whiteSpace: 'nowrap',
      }}
    >
      <Clock style={{ width: '13px', height: '13px', color: 'var(--text-secondary, #64748B)' }} />
      <span style={{ fontWeight: 700 }}>{time}</span>
    </div>
  );
}

export function GodfatherTopBar({ activeTitle = 'Overview Dashboard', onMobileMenuClick }: GodfatherTopBarProps) {
  const { operator, isStepUpValid, requestStepUpVerification, logoutOperator } = useGodfatherAuth();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <>
      <div className="gf-tricolore-ribbon" />

      <header
        className="gf-topbar"
        style={{
          height: '48px',
          background: 'var(--surface-primary, #FFFFFF)',
          borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          position: 'sticky',
          top: '3px',
          zIndex: 30,
          gap: '12px',
        }}
      >
        {/* Left: Mobile Toggle + Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          {onMobileMenuClick && (
            <button
              onClick={onMobileMenuClick}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '4px',
                borderRadius: '5px',
                color: 'var(--text-secondary, #64748B)',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
              }}
              aria-label="Toggle Navigation"
            >
              <Menu style={{ width: '18px', height: '18px' }} />
            </button>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
            <span style={{ color: 'var(--text-secondary, #64748B)', fontFamily: 'Consolas, Monaco, monospace', fontWeight: 800, fontSize: 'var(--fr8x-font-size, 13px)' }}>
              GODFATHER /
            </span>
            <h1 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {activeTitle}
            </h1>
          </div>
        </div>

        {/* Center: Command Search */}
        <div style={{ flex: 1, maxWidth: '460px', margin: '0 12px' }}>
          <button
            type="button"
            onClick={() => setIsCommandOpen(true)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '5px 10px',
              borderRadius: '6px',
              background: 'var(--surface-secondary, #F9FAFB)',
              border: '1px solid var(--border-subtle, #E5E7EB)',
              fontSize: 'var(--fr8x-font-size, 13px)',
              color: 'var(--text-secondary, #64748B)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              <Search style={{ width: '14px', height: '14px', color: 'var(--text-secondary, #64748B)', flexShrink: 0 }} />
              <span style={{ color: 'var(--text-secondary, #64748B)', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                Search users, companies, auctions, rates, audit records...
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                fontFamily: 'Consolas, monospace',
                fontSize: 'var(--fr8x-font-size, 13px)',
                background: 'var(--surface-primary, #FFFFFF)',
                border: '1px solid var(--border-default, #D9DEE5)',
                padding: '1px 5px',
                borderRadius: '4px',
                color: 'var(--text-secondary, #64748B)',
                fontWeight: 800,
                flexShrink: 0,
              }}
            >
              <Command style={{ width: '10px', height: '10px' }} />
              <span>K</span>
            </div>
          </button>
        </div>

        {/* Right: Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {/* Live Clock */}
          <LiveClock />

          {/* Secured Node Status */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontFamily: 'Consolas, monospace',
              color: '#047857',
              background: '#ecfdf5',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              padding: '3px 8px',
              borderRadius: '5px',
              fontWeight: 800,
            }}
          >
            <Radio style={{ width: '13px', height: '13px', color: '#059669' }} />
            <span>SECURED</span>
          </div>

          {/* Step-Up Status */}
          <button
            type="button"
            onClick={() => requestStepUpVerification('Manual Privilege Refresh')}
            style={{
              fontSize: 'var(--fr8x-font-size, 13px)',
              padding: '3px 8px',
              borderRadius: '5px',
              border: `1px solid ${isStepUpValid ? '#86efac' : '#fde047'}`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontWeight: 800,
              background: isStepUpValid ? '#f0fdf4' : '#fefce8',
              color: isStepUpValid ? '#15803d' : '#854d0e',
              cursor: 'pointer',
            }}
            title={isStepUpValid ? 'Privileged authorization active' : 'Click to perform Step-Up elevation'}
          >
            {isStepUpValid ? (
              <>
                <ShieldCheck style={{ width: '13px', height: '13px', color: '#16a34a' }} />
                <span style={{ fontFamily: 'Consolas, monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>ELEVATED</span>
              </>
            ) : (
              <>
                <ShieldAlert style={{ width: '13px', height: '13px', color: '#ca8a04' }} />
                <span style={{ fontFamily: 'Consolas, monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>STEP-UP</span>
              </>
            )}
          </button>

          {/* Notifications */}
          <button
            type="button"
            onClick={() => setIsNotifOpen(true)}
            style={{
              position: 'relative',
              color: 'var(--text-secondary, #64748B)',
              padding: '5px',
              borderRadius: '5px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-label="Platform Alerts"
          >
            <Bell style={{ width: '16px', height: '16px' }} />
            <span
              style={{
                position: 'absolute',
                top: '3px',
                right: '3px',
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                background: '#d97706',
                border: '1.5px solid #ffffff',
              }}
            />
          </button>

          {/* Operator Identity & Logout */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              paddingLeft: '8px',
              borderLeft: '1px solid var(--border-subtle, #E5E7EB)',
            }}
          >
            <div
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '6px',
                background: '#0f172a',
                color: '#ffffff',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 'var(--fr8x-font-size, 13px)',
                flexShrink: 0,
              }}
            >
              {operator.displayName.charAt(0)}
            </div>
            <span
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                color: 'var(--text-primary, #1F2937)',
                fontFamily: 'Consolas, monospace',
                maxWidth: '120px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {operator.email}
            </span>
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/godfather/session', { method: 'DELETE' }).catch(() => {});
                logoutOperator();
                window.location.href = '/godfather/login';
              }}
              style={{
                padding: '4px 6px',
                borderRadius: '5px',
                color: 'var(--text-secondary, #64748B)',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s',
              }}
              title="Terminate Sovereign Session (Logout)"
            >
              <LogOut style={{ width: '15px', height: '15px' }} />
            </button>
          </div>
        </div>
      </header>

      <CommandPalette isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} />
      <NotificationDrawer isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} />
    </>
  );
}
