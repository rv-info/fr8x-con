'use client';

import React, { useState, useEffect } from 'react';
import { ShieldCheck, Globe2, Activity, Box, Radio } from 'lucide-react';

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
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="logistics-hero-card"
      style={{
        width: '100%',
        height: '100%',
        minHeight: '560px',
        background: 'linear-gradient(145deg, #FFFFFF 0%, #F4F8FC 60%, #EAF3FB 100%)',
        border: '1px solid var(--border-default, #E5EAF0)',
        borderRadius: '16px',
        boxShadow: '0 20px 45px -15px rgba(23, 105, 170, 0.08), 0 1px 3px rgba(0, 0, 0, 0.03)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '32px 28px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background Ambient Radial Glow */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: '-10%',
          right: '-10%',
          width: '320px',
          height: '320px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(23, 105, 170, 0.08) 0%, rgba(23, 105, 170, 0) 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Header Section */}
      <div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: '20px',
            background: 'var(--accent-pale, #EAF3FB)',
            border: '1px solid rgba(23, 105, 170, 0.2)',
            marginBottom: '16px',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: '#16a34a',
              display: 'inline-block',
              boxShadow: '0 0 8px #16a34a',
            }}
          />
          <span
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--accent-primary, #1769AA)',
            }}
          >
            Realtime Freight Clearinghouse
          </span>
        </div>

        <h2
          style={{
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary, #243447)',
            lineHeight: 1.25,
            margin: '0 0 8px 0',
            fontFamily: 'Inter, Segoe UI, sans-serif',
          }}
        >
          Autonomous Logistics &amp; Dynamic Spot Auctions
        </h2>
        <p
          style={{
            fontSize: '11px',
            color: 'var(--text-secondary, #68778A)',
            lineHeight: 1.5,
            margin: 0,
            maxWidth: '320px',
          }}
        >
          Sub-second rate matching, cryptographically sealed carrier bids, and multi-currency global settlement.
        </p>
      </div>

      {/* Center 3D Isometric Viewport */}
      <div
        className="isometric-3d-scene"
        style={{
          width: '100%',
          height: '240px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          perspective: '1200px',
          perspectiveOrigin: '50% 40%',
          position: 'relative',
          margin: '12px 0',
        }}
      >
        {/* Isometric Grid Floor Plane */}
        <div
          className="isometric-grid-plane"
          style={{
            position: 'absolute',
            width: '280px',
            height: '280px',
            transform: 'rotateX(60deg) rotateZ(-45deg)',
            backgroundImage:
              'linear-gradient(to right, rgba(23, 105, 170, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(23, 105, 170, 0.1) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            borderRadius: '24px',
            pointerEvents: 'none',
          }}
        />

        {/* 3D Floating Container Assembly */}
        <div className="isometric-container-assembly">
          {/* Top Face */}
          <div className="face face-top">
            <div className="container-roof-ridge" />
            <div className="roof-accent-corner corner-tl" />
            <div className="roof-accent-corner corner-tr" />
            <div className="roof-accent-corner corner-bl" />
            <div className="roof-accent-corner corner-br" />
          </div>

          {/* Front Face */}
          <div className="face face-front">
            <div className="container-door-split">
              <div className="door-panel">
                <div className="lock-rod" />
                <span className="door-label">FR8X</span>
              </div>
              <div className="door-panel">
                <div className="lock-rod" />
                <span className="door-label">40HC</span>
              </div>
            </div>
            <div className="container-status-led" />
          </div>

          {/* Left/Side Face */}
          <div className="face face-left">
            <div className="container-corrugation" />
            <div className="side-badge">
              <span>ISO 6346</span>
              <span className="speed-dot" />
            </div>
          </div>

          {/* Container Ambient Drop Shadow */}
          <div className="container-shadow" />
        </div>

        {/* Floating Data Nodes orbiting the 3D Container */}
        <div className="floating-tag tag-ocean">
          <Globe2 size={11} className="tag-icon" />
          <span>FCL / LCL Spot Ocean</span>
        </div>

        <div className="floating-tag tag-air">
          <Activity size={11} className="tag-icon" />
          <span>Air Freight Priority</span>
        </div>

        <div className="floating-tag tag-ground">
          <Radio size={11} className="tag-icon" />
          <span>FTL / PTL Linehaul</span>
        </div>
      </div>

      {/* Bottom Live Metrics & Security Footer */}
      <div
        style={{
          borderTop: '1px solid var(--border-default, #E5EAF0)',
          paddingTop: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary, #68778A)' }}>
            <Activity size={12} color="var(--accent-primary, #1769AA)" />
            <span>Exchange Engine</span>
          </div>
          <span
            className="ui-tabular"
            style={{
              fontFamily: 'monospace',
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--accent-primary, #1769AA)',
              background: 'var(--accent-pale, #EAF3FB)',
              padding: '2px 8px',
              borderRadius: '4px',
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
            color: 'var(--text-secondary, #68778A)',
          }}
        >
          <ShieldCheck size={13} style={{ color: '#16a34a', flexShrink: 0 }} />
          <span>Continuous RLS Partitioning &amp; Zero-Trust Authorization</span>
        </div>
      </div>

      {/* Embedded High-Fidelity 3D Styles */}
      <style jsx>{`
        .isometric-container-assembly {
          position: relative;
          width: 140px;
          height: 100px;
          transform-style: preserve-3d;
          transform: rotateX(24deg) rotateY(-32deg) translateY(-8px);
          animation: float3D 6s ease-in-out infinite alternate;
          transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .isometric-3d-scene:hover .isometric-container-assembly {
          transform: rotateX(20deg) rotateY(-26deg) translateY(-14px) scale(1.04);
        }

        @keyframes float3D {
          0% {
            transform: rotateX(24deg) rotateY(-32deg) translateY(0px);
          }
          100% {
            transform: rotateX(22deg) rotateY(-35deg) translateY(-12px);
          }
        }

        .face {
          position: absolute;
          box-sizing: border-box;
          transform-style: preserve-3d;
        }

        /* Top Roof Face */
        .face-top {
          width: 140px;
          height: 80px;
          background: linear-gradient(135deg, #2575B8 0%, #1769AA 100%);
          transform: rotateX(90deg) translateZ(50px);
          border: 1px solid rgba(255, 255, 255, 0.4);
          box-shadow: inset 0 0 15px rgba(255, 255, 255, 0.2);
        }

        .container-roof-ridge {
          position: absolute;
          inset: 4px;
          background: repeating-linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.1) 0px,
            rgba(255, 255, 255, 0.1) 4px,
            transparent 4px,
            transparent 12px
          );
        }

        .roof-accent-corner {
          position: absolute;
          width: 10px;
          height: 10px;
          background: #EAF3FB;
          border: 1px solid #1769AA;
        }
        .corner-tl { top: 2px; left: 2px; }
        .corner-tr { top: 2px; right: 2px; }
        .corner-bl { bottom: 2px; left: 2px; }
        .corner-br { bottom: 2px; right: 2px; }

        /* Front Door Face */
        .face-front {
          width: 140px;
          height: 100px;
          background: linear-gradient(180deg, #1769AA 0%, #0F4C7E 100%);
          transform: translateZ(40px);
          border: 1px solid rgba(255, 255, 255, 0.25);
          display: flex;
          align-items: center;
          justifyContent: space-between;
          padding: 8px;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }

        .container-door-split {
          display: flex;
          width: 100%;
          height: 100%;
          gap: 4px;
        }

        .door-panel {
          flex: 1;
          background: linear-gradient(180deg, #135A94 0%, #0D3E68 100%);
          border: 1px solid rgba(255, 255, 255, 0.15);
          position: relative;
          display: flex;
          align-items: center;
          justifyContent: center;
        }

        .lock-rod {
          position: absolute;
          top: 6px;
          bottom: 6px;
          width: 3px;
          background: #C3D5E8;
          box-shadow: 0 0 3px rgba(0, 0, 0, 0.4);
        }
        .door-panel:first-child .lock-rod { right: 8px; }
        .door-panel:last-child .lock-rod { left: 8px; }

        .door-label {
          font-family: monospace;
          font-size: 9px;
          font-weight: 700;
          color: rgba(255, 255, 255, 0.85);
          letter-spacing: 1px;
        }

        .container-status-led {
          position: absolute;
          bottom: 6px;
          right: 6px;
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #22c55e;
          box-shadow: 0 0 6px #22c55e;
          animation: pulseLed 2s infinite ease-in-out;
        }

        @keyframes pulseLed {
          0%, 100% { opacity: 0.6; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.2); }
        }

        /* Left Face */
        .face-left {
          width: 80px;
          height: 100px;
          background: linear-gradient(180deg, #0E426E 0%, #092B48 100%);
          transform: rotateY(-90deg) translateZ(40px);
          border: 1px solid rgba(255, 255, 255, 0.15);
          padding: 6px;
          overflow: hidden;
          position: relative;
        }

        .container-corrugation {
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(
            90deg,
            rgba(0, 0, 0, 0.25) 0px,
            rgba(0, 0, 0, 0.25) 5px,
            rgba(255, 255, 255, 0.08) 5px,
            rgba(255, 255, 255, 0.08) 10px
          );
        }

        .side-badge {
          position: relative;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 2px 5px;
          background: rgba(0, 0, 0, 0.4);
          border-radius: 3px;
          color: #EAF3FB;
          font-family: monospace;
          font-size: 8px;
          letter-spacing: 0.5px;
        }

        .speed-dot {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: #60A5FA;
        }

        /* Ambient Ground Shadow */
        .container-shadow {
          position: absolute;
          width: 150px;
          height: 90px;
          background: radial-gradient(ellipse, rgba(15, 42, 68, 0.35) 0%, transparent 70%);
          transform: rotateX(90deg) translateZ(-65px);
          filter: blur(8px);
          border-radius: 50%;
        }

        /* Orbiting Badges */
        .floating-tag {
          position: absolute;
          display: flex;
          align-items: center;
          gap: 5px;
          padding: 5px 9px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.95);
          border: 1px solid var(--border-default, #E5EAF0);
          box-shadow: 0 8px 18px -4px rgba(23, 105, 170, 0.12), 0 2px 4px rgba(0, 0, 0, 0.04);
          font-size: 10px;
          font-weight: 600;
          color: var(--text-primary, #243447);
          backdrop-filter: blur(8px);
          pointer-events: none;
          white-space: nowrap;
          transition: transform 0.3s ease;
        }

        .tag-ocean {
          top: 15px;
          left: 10px;
          animation: bobOcean 5s ease-in-out infinite alternate;
        }

        .tag-air {
          bottom: 25px;
          right: 8px;
          animation: bobAir 4.5s ease-in-out infinite alternate;
        }

        .tag-ground {
          top: 35px;
          right: 15px;
          animation: bobGround 6s ease-in-out infinite alternate;
        }

        @keyframes bobOcean {
          0% { transform: translateY(0px); }
          100% { transform: translateY(-7px); }
        }
        @keyframes bobAir {
          0% { transform: translateY(0px); }
          100% { transform: translateY(-9px); }
        }
        @keyframes bobGround {
          0% { transform: translateY(0px); }
          100% { transform: translateY(-5px); }
        }

        @media (prefers-reduced-motion: reduce) {
          .isometric-container-assembly,
          .floating-tag,
          .container-status-led {
            animation: none !important;
          }
        }
      `}</style>
    </div>
  );
}
