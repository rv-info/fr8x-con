'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Activity, Gavel, TrendingUp, Users, ArrowUpRight, CheckCircle2, Lock } from 'lucide-react';

export default function LogisticsHero3D() {
  const [mounted, setMounted] = useState(false);
  const [utcTime, setUtcTime] = useState('');
  const [activeLaneIndex, setActiveLaneIndex] = useState(0);

  const corridors = [
    {
      route: 'INNSA → AEJEA',
      origin: 'Nhava Sheva, IN',
      dest: 'Jebel Ali, UAE',
      mode: 'Ocean FCL 20DV',
      carrier: 'Maersk Line',
      rate: '$780',
      change: '-4.8%',
      trend: 'down',
      status: 'Live Bidding',
      tagColor: '#10B981',
    },
    {
      route: 'INMAA → SGSIN',
      origin: 'Chennai, IN',
      dest: 'Singapore, SG',
      mode: 'Ocean FCL 40HC',
      carrier: 'ONE Network',
      rate: '$1,240',
      change: '-3.2%',
      trend: 'down',
      status: 'Verified Best',
      tagColor: '#0EA5E9',
    },
    {
      route: 'INBOM → DEFRA',
      origin: 'Mumbai, IN',
      dest: 'Frankfurt, DE',
      mode: 'Air Cargo Priority',
      carrier: 'Lufthansa Cargo',
      rate: '$1.95/kg',
      change: 'Spot Locked',
      trend: 'neutral',
      status: 'Direct Route',
      tagColor: '#F59E0B',
    },
  ];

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
    const laneTimer = setInterval(() => {
      setActiveLaneIndex((prev) => (prev + 1) % corridors.length);
    }, 4000);

    return () => {
      clearInterval(timer);
      clearInterval(laneTimer);
    };
  }, []);

  return (
    <div
      className="logistics-hero-showcase"
      style={{
        width: '100%',
        height: '100%',
        minHeight: '620px',
        background: 'linear-gradient(165deg, #0B132B 0%, #1C2541 45%, #0B132B 100%)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '16px',
        boxShadow: '0 25px 50px -12px rgba(11, 19, 43, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '32px 28px',
        position: 'relative',
        overflow: 'hidden',
        color: '#FFFFFF',
      }}
    >
      {/* Ambient background glow effects */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-20%',
          right: '-10%',
          width: '320px',
          height: '320px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(14, 165, 233, 0.22) 0%, rgba(14, 165, 233, 0) 70%)',
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: '-15%',
          left: '-10%',
          width: '300px',
          height: '300px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(16, 185, 129, 0.15) 0%, rgba(16, 185, 129, 0) 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* TOP HEADER */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 12px',
            borderRadius: '24px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            marginBottom: '16px',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: '#10B981',
              display: 'inline-block',
              boxShadow: '0 0 10px #10B981',
            }}
          />
          <span
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#34D399',
            }}
          >
            REALTIME FREIGHT CLEARINGHOUSE
          </span>
        </div>

        <h2
          style={{
            fontSize: '22px',
            fontWeight: 800,
            color: '#F8FAFC',
            lineHeight: 1.25,
            margin: '0 0 10px 0',
            letterSpacing: '-0.02em',
          }}
        >
          The Modern Operating System for Global Freight
        </h2>
        <p
          style={{
            fontSize: '12px',
            color: '#94A3B8',
            lineHeight: 1.55,
            margin: 0,
            maxWidth: '380px',
          }}
        >
          Sub-second container rate discovery, dynamic reverse spot auctions, and direct verified counterparty settlement.
        </p>
      </div>

      {/* CENTER: LIVE CORRIDOR BENCHMARKS & PLATFORM PULSE */}
      <div style={{ position: 'relative', zIndex: 1, margin: '20px 0' }}>
        <div
          style={{
            background: 'rgba(15, 23, 42, 0.75)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '12px',
            padding: '16px',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '12px',
              paddingBottom: '10px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Activity size={13} style={{ color: '#38BDF8' }} />
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#E2E8F0', letterSpacing: '0.04em' }}>
                LIVE CORRIDOR INTELLIGENCE
              </span>
            </div>
            <span
              style={{
                fontSize: '10px',
                fontWeight: 700,
                color: '#34D399',
                background: 'rgba(16, 185, 129, 0.12)',
                padding: '2px 8px',
                borderRadius: '10px',
                border: '1px solid rgba(16, 185, 129, 0.25)',
              }}
            >
              LIVE FEED
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {corridors.map((c, i) => {
              const isActive = activeLaneIndex === i;
              return (
                <div
                  key={c.route}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: isActive ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                    border: isActive ? '1px solid rgba(56, 189, 248, 0.4)' : '1px solid rgba(255, 255, 255, 0.04)',
                    transition: 'all 0.3s ease',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#F1F5F9', fontFamily: 'monospace' }}>
                        {c.route}
                      </span>
                      <span
                        style={{
                          fontSize: '9.5px',
                          color: c.tagColor,
                          fontWeight: 600,
                          background: 'rgba(255, 255, 255, 0.06)',
                          padding: '1px 5px',
                          borderRadius: '4px',
                        }}
                      >
                        {c.mode}
                      </span>
                    </div>
                    <div style={{ fontSize: '10px', color: '#94A3B8', marginTop: '2px' }}>
                      {c.origin} → {c.dest} · <span style={{ color: '#CBD5E1' }}>{c.carrier}</span>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#38BDF8', fontFamily: 'monospace' }}>
                      {c.rate}
                    </div>
                    <div style={{ fontSize: '9.5px', fontWeight: 600, color: '#34D399', marginTop: '2px' }}>
                      {c.change}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3 CORE ENTERPRISE VALUE PILLARS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                background: 'rgba(14, 165, 233, 0.15)',
                border: '1px solid rgba(14, 165, 233, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '1px',
              }}
            >
              <Gavel size={14} style={{ color: '#38BDF8' }} />
            </div>
            <div>
              <b style={{ fontSize: '12px', color: '#F1F5F9', display: 'block', fontWeight: 700 }}>
                Dynamic Reverse Spot Auctions
              </b>
              <span style={{ fontSize: '11px', color: '#94A3B8', lineHeight: 1.4, display: 'block' }}>
                Verified carriers bid downward in sealed real-time rounds, cutting freight procurement costs.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '1px',
              }}
            >
              <TrendingUp size={14} style={{ color: '#34D399' }} />
            </div>
            <div>
              <b style={{ fontSize: '12px', color: '#F1F5F9', display: 'block', fontWeight: 700 }}>
                Global i-Rate Tariff Matrix
              </b>
              <span style={{ fontSize: '11px', color: '#94A3B8', lineHeight: 1.4, display: 'block' }}>
                Benchmark ocean and air rates with live multi-currency interbank forex conversion.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                background: 'rgba(168, 85, 247, 0.15)',
                border: '1px solid rgba(168, 85, 247, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '1px',
              }}
            >
              <Users size={14} style={{ color: '#C084FC' }} />
            </div>
            <div>
              <b style={{ fontSize: '12px', color: '#F1F5F9', display: 'block', fontWeight: 700 }}>
                100% KYC &amp; DGFT Verified Network
              </b>
              <span style={{ fontSize: '11px', color: '#94A3B8', lineHeight: 1.4, display: 'block' }}>
                Direct trade communication (Nexus) exclusively between legally audited freight organizations.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER: SYSTEM HEALTH & SECURITY ASSURANCE */}
      <div
        style={{
          borderTop: '1px solid rgba(255, 255, 255, 0.1)',
          paddingTop: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#94A3B8' }}>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#10B981',
                display: 'inline-block',
              }}
            />
            <span>Exchange Engine SLA 99.98%</span>
          </div>
          <span
            style={{
              fontFamily: 'monospace',
              fontSize: '11px',
              fontWeight: 700,
              color: '#38BDF8',
              background: 'rgba(56, 189, 248, 0.1)',
              padding: '2px 8px',
              borderRadius: '4px',
              border: '1px solid rgba(56, 189, 248, 0.2)',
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
            fontSize: '10.5px',
            color: '#94A3B8',
          }}
        >
          <ShieldCheck size={13} style={{ color: '#34D399', flexShrink: 0 }} />
          <span>Continuous RLS Partitioning · 256-Bit TLS Bank-Grade Encryption</span>
        </div>
      </div>
    </div>
  );
}
