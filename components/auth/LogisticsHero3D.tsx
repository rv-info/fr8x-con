'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';

export default function LogisticsHero3D() {
  const [mounted, setMounted] = useState(false);
  const [utcTime, setUtcTime] = useState('');

  useEffect(() => {
    setMounted(true);
    const updateTime = () => {
      const now = new Date();
      setUtcTime(
        now.toLocaleTimeString('en-US', {
          timeZone: 'UTC',
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }) + ' UTC'
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className="logistics-hero-showcase"
      style={{
        width: '100%',
        height: '100%',
        minHeight: '580px',
        background: 'var(--surface-primary, #FFFFFF)',
        border: '1px solid var(--border-default, #E2E8F0)',
        borderRadius: '16px',
        boxShadow: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '28px 28px 22px',
        position: 'relative',
        overflow: 'hidden',
        color: 'var(--text-primary, #0F172A)',
      }}
    >
      {/* TOP HEADER */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '4px 11px',
            borderRadius: '24px',
            background: '#EAF3FB',
            border: '1px solid rgba(23, 105, 170, 0.22)',
            marginBottom: '12px',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: '#10B981',
              display: 'inline-block',
            }}
          />
          <span
            style={{
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: '#1769AA',
            }}
          >
            REALTIME FREIGHT CLEARINGHOUSE
          </span>
        </div>

        <h2
          style={{
            fontSize: 'var(--fr8x-font-size, 13px)',
            fontWeight: 800,
            color: 'var(--text-primary, #0F172A)',
            lineHeight: 1.25,
            margin: '0 0 8px 0',
            letterSpacing: '-0.02em',
          }}
        >
          The Modern Operating System for Global Freight
        </h2>
        <p
          style={{
            fontSize: 'var(--fr8x-font-size, 13px)',
            color: 'var(--text-secondary, #64748B)',
            lineHeight: 1.5,
            margin: 0,
            maxWidth: '400px',
          }}
        >
          Sub-second container rate discovery, dynamic reverse spot auctions, and direct verified counterparty settlement.
        </p>
      </div>

      {/* CENTER: FR8X LOGIN PAGES SVG ILLUSTRATION */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          margin: '12px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1,
        }}
      >
        <img
          src="/ART/fr8x-login-hero.svg"
          alt="FR8X Global Freight Network"
          draggable={false}
          style={{
            width: '100%',
            maxWidth: '390px',
            height: 'auto',
            maxHeight: '340px',
            objectFit: 'contain',
            mixBlendMode: 'multiply',
            userSelect: 'none',
            display: 'block',
          }}
        />
      </div>

      {/* FOOTER: SYSTEM HEALTH & SECURITY ASSURANCE */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          borderTop: '1px solid var(--border-default, #E2E8F0)',
          paddingTop: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 'var(--fr8x-font-size, 13px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary, #64748B)', fontWeight: 500 }}>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#10B981',
                display: 'inline-block',
              }}
            />
            <span>Global Freight Exchange · Verified Network</span>
          </div>
          <span
            style={{
              fontFamily: 'monospace',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 700,
              color: '#1769AA',
              background: '#EAF3FB',
              padding: '2px 8px',
              borderRadius: '4px',
              border: '1px solid rgba(23, 105, 170, 0.2)',
            }}
          >
            {mounted && utcTime ? utcTime : '--:--:-- UTC'}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: 'var(--fr8x-font-size, 13px)',
            color: 'var(--text-secondary, #64748B)',
          }}
        >
          <ShieldCheck size={13} style={{ color: '#10B981', flexShrink: 0 }} />
          <span>Continuous RLS Partitioning · 256-Bit TLS Bank-Grade Encryption</span>
        </div>
      </div>
    </div>
  );
}
