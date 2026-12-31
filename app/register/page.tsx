'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { isCorporateEmail } from '@/lib/utils';
import { PlanTier } from '@/lib/types';
import {
  ShieldCheck,
  Building,
  User,
  CreditCard,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Clock,
  Eye,
  EyeOff,
  Mail,
  Scale,
  X,
  Calendar,
  Shield,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  MapPin,
  Building2,
  Check,
  Search,
} from 'lucide-react';
import SearchableDropdown, { DropdownOption } from '@/components/ui/SearchableDropdown';
import { usePlatformConfig, isAllFreeActive, getActiveMembershipPricing } from '@/lib/platform-config';
import { Country as CSC_Country, State as CSC_State, City as CSC_City } from 'country-state-city';
import {
  getAllGlobalISDCodes,
  getAllGlobalCountries,
  getStatesForCountry,
  getCitiesForState,
  getCitiesForCountry,
  getAllGlobalTimezones,
  GlobalISDEntry,
} from '@/lib/geo/global-geo';
import { getStatutoryProfile } from '@/lib/utils/statutory-kyc';

// --- Password Strength Scorer ---
type StrengthLevel = 'empty' | 'too_weak' | 'weak' | 'fair' | 'strong' | 'very_strong';
function calcPasswordStrength(pwd: string): { level: StrengthLevel; score: number; label: string; color: string; bg: string } {
  if (!pwd) return { level: 'empty', score: 0, label: '', color: 'var(--text-secondary, #64748B)', bg: '#e2e8f0' };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[a-z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { level: 'too_weak', score: 1, label: 'Too Weak', color: '#ef4444', bg: '#fee2e2' };
  if (score === 2) return { level: 'weak', score: 2, label: 'Weak', color: '#f97316', bg: '#ffedd5' };
  if (score === 3) return { level: 'fair', score: 3, label: 'Fair', color: '#eab308', bg: '#fef9c3' };
  if (score === 4 || score === 5) return { level: 'strong', score: 4, label: 'Strong', color: '#22c55e', bg: '#dcfce7' };
  return { level: 'very_strong', score: 5, label: 'Very Strong', color: '#16a34a', bg: '#bbf7d0' };
}

// --- Live Clock/Calendar Widget ---
function LiveClockPanel() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const safeNow = now || new Date(Date.UTC(2026, 9, 17, 10, 0, 0));
  const hh = now ? String(safeNow.getHours()).padStart(2,'0') : '10';
  const mm = now ? String(safeNow.getMinutes()).padStart(2,'0') : '00';
  const ss = now ? String(safeNow.getSeconds()).padStart(2,'0') : '00';
  const ampm = now ? (safeNow.getHours() >= 12 ? 'PM' : 'AM') : 'AM';
  const h12 = now ? (safeNow.getHours() % 12 || 12) : 10;
  const daysInMonth = now ? new Date(safeNow.getFullYear(), safeNow.getMonth()+1, 0).getDate() : 31;
  const firstDayOfMonth = now ? new Date(safeNow.getFullYear(), safeNow.getMonth(), 1).getDay() : 4;
  const calDays: (number|null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) calDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calDays.push(d);
  while (calDays.length % 7 !== 0) calDays.push(null);
  const displayDayName = now ? days[now.getDay()] : 'Saturday';
  const displayMonthName = now ? months[now.getMonth()] : 'October';
  const displayDateNum = now ? now.getDate() : 17;
  const displayYearNum = now ? now.getFullYear() : 2026;
  const displayTodayNum = now ? now.getDate() : 17;

  return (
    <div style={{
      width: '100%', height: '100%',
      background: 'var(--surface-primary, #FFFFFF)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '40px 28px', gap: '0', position: 'relative', overflow: 'hidden',
    }}>
      {/* Logo */}
      <div style={{ textAlign: 'center', marginBottom: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
        <img
          src="/ART/LOGOS/fr8x.svg"
          alt="FR8X"
          style={{ width: '28px', height: '28px', objectFit: 'contain', display: 'block', margin: '0 auto 2px' }}
        />
        <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 'bold', color: 'var(--text-primary, #1F2937)', letterSpacing: '0.04em', lineHeight: 1, textTransform: 'uppercase' }}>
          FR8X
        </div>
        <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.14em', color: 'var(--text-secondary, #64748B)', marginTop: '2px' }}>Enterprise Logistics Platform</div>
      </div>

      {/* Digital Clock */}
      <div style={{
        background: 'var(--app-bg, #FFFFFF)',
        border: '1px solid var(--border-subtle, #E5E7EB)',
        borderRadius: '16px',
        padding: '20px 32px',
        textAlign: 'center',
        marginBottom: '20px',
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '4px' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 900, color: 'var(--text-primary, #1F2937)', fontFamily: 'monospace', letterSpacing: '-0.02em', lineHeight: 1 }}>
            {String(h12).padStart(2,'0')}:{mm}
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--accent-primary, #006B68)', fontFamily: 'monospace' }}>{ampm}</span>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', fontFamily: 'monospace' }}>{ss}s</span>
          </div>
        </div>
        <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '6px', letterSpacing: '0.05em' }}>
          {displayDayName} · {displayMonthName} {displayDateNum}, {displayYearNum}
        </div>
      </div>

      {/* Mini Calendar */}
      <div style={{
        background: 'var(--surface-primary, #FFFFFF)',
        border: '1px solid var(--border-subtle, #E5E7EB)',
        borderRadius: '14px',
        padding: '16px',
        width: '100%',
        maxWidth: '260px',
        boxShadow: 'none',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '12px' }}>
          <Calendar size={14} color="var(--accent-primary, #006B68)" />
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            {displayMonthName} {displayYearNum}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px', textAlign: 'center' }}>
          {['S','M','T','W','T','F','S'].map((d,i) => (
            <div key={i} style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', padding: '3px 0', textTransform: 'uppercase' }}>{d}</div>
          ))}
          {calDays.map((d, i) => (
            <div key={i} style={{
              fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: d === displayTodayNum ? 800 : 500,
              color: d === displayTodayNum ? '#fff' : d ? 'var(--text-primary, #1F2937)' : 'transparent',
              background: d === displayTodayNum ? 'var(--accent-primary, #006B68)' : 'transparent',
              borderRadius: '4px', padding: '3px 0',
              transition: 'all 0.2s',
            }}>{d || ''}</div>
          ))}
        </div>
      </div>

      {/* Tagline */}
      <div style={{ marginTop: '28px', textAlign: 'center', maxWidth: '220px' }}>
        <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6, margin: 0, fontStyle: 'italic' }}>
          Trusted by freight professionals across 40+ countries for enterprise logistics procurement.
        </p>
      </div>
    </div>
  );
}

// --- T&C Modal ---
function TnCModal({
  onAccept,
  onDecline,
  onClose,
  initialChecked = false,
}: {
  onAccept: () => void;
  onDecline: () => void;
  onClose?: () => void;
  initialChecked?: boolean;
}) {
  const [hasRead, setHasRead] = useState(initialChecked);
  const [checked, setChecked] = useState(initialChecked);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (isNearBottom) setHasRead(true);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px',
    }}>
      <div style={{
        width: '100%', maxWidth: '720px',
        background: 'var(--surface-primary, #FFFFFF)',
        borderRadius: '20px',
        boxShadow: 'none',
        display: 'flex', flexDirection: 'column',
        maxHeight: '90vh',
        overflow: 'hidden',
      }}>
        {/* Modal Header */}
        <div style={{
          background: 'var(--surface-primary, #FFFFFF)',
          borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
          padding: '20px 24px',
          display: 'flex', alignItems: 'center', gap: '12px',
          flexShrink: 0,
        }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Scale size={20} color="#0284c7" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)' }}>FR8X Master Terms of Service & Commercial Agreement</div>
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '2px' }}>Review platform terms, commercial rules & trade compliance</div>
          </div>
          <Link href="/terms" target="_blank" style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-default, #D9DEE5)', background: 'var(--surface-secondary, #F9FAFB)' }}>
            Full Page ↗
          </Link>
          <button
            type="button"
            onClick={onClose || onDecline}
            title="Close"
            style={{
              background: 'var(--surface-secondary, #F9FAFB)',
              border: '1px solid var(--border-subtle, #E5E7EB)',
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary, #64748B)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Scrollable T&C Body */}
        <div
          onScroll={handleScroll}
          style={{
            flex: 1, overflowY: 'auto', padding: '24px',
            fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.7,
            background: 'var(--surface-primary, #FFFFFF)',
          }}
        >
          {!hasRead && !checked && (
            <div style={{ padding: '10px 14px', background: '#fef9c3', border: '1px solid #fde047', borderRadius: '8px', marginBottom: '16px', fontSize: 'var(--fr8x-font-size, 13px)', color: '#92400e' }}>
              ℹ Please review the terms below and tick the checkbox to accept.
            </div>
          )}
          <TnCBodyText />
        </div>

        {/* Footer */}
        <div style={{
          borderTop: '1px solid var(--border-subtle, #E5E7EB)',
          padding: '16px 24px',
          background: 'var(--surface-primary, #FFFFFF)',
          flexShrink: 0,
        }}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', marginBottom: '14px' }}>
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => {
                setChecked(e.target.checked);
                setHasRead(true);
              }}
              style={{ width: '16px', height: '16px', marginTop: '1px', flexShrink: 0, accentColor: 'var(--accent-primary, #006B68)', cursor: 'pointer' }}
            />
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.5 }}>
              I have read and understood the FR8X Master Terms of Service, Commercial Agreement, Trade Compliance Policy, and Privacy Policy, and I agree to be legally bound by them on behalf of the corporate entity I represent.
            </span>
          </label>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={onDecline}
              style={{
                height: '40px', padding: '0 20px', borderRadius: '8px',
                border: '1px solid var(--border-interactive, #D1D5DB)', background: 'var(--surface-primary, #FFFFFF)',
                color: '#ef4444', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)',
                cursor: 'pointer',
              }}
            >
              Decline
            </button>
            <button
              type="button"
              disabled={!checked}
              onClick={onAccept}
              style={{
                height: '40px', padding: '0 26px', borderRadius: '8px',
                border: 'none',
                background: checked ? 'linear-gradient(135deg, #0ea5e9, #0284c7)' : '#94a3b8',
                color: '#fff', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)',
                cursor: checked ? 'pointer' : 'not-allowed',
                boxShadow: 'none',
                transition: 'all 0.2s',
                display: 'flex', alignItems: 'center', gap: '8px',
              }}
            >
              <ShieldCheck size={16} /> Accept Terms
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TnCBodyText() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {[
        { title: '1. Definitions & Acceptance', body: 'These Terms constitute a binding agreement between FR8X Technology Private Limited and your corporate entity. By accepting, you confirm legal authority to bind your organization, that you are 18+, and that your entity is duly incorporated and in good standing.' },
        { title: '2. Platform Services', body: 'FR8X provides B2B freight forwarding, reverse auction, rate intelligence, and trade document services. FR8X is a marketplace facilitator; all transport contracts are between the Client and the selected service provider.' },
        { title: '3. One User, One Login Policy', body: 'Each individual may hold only one active account across all organizations. Multi-accounting for any purpose—including circumventing bid limits or auction access—is a material breach and may result in permanent suspension without refund.' },
        { title: '4. Bid Fee Structure & Payment', body: 'Trial: Free/2 days; bid ₹300. Professional: ₹1,500/mo; bid ₹300. Premium: ₹3,000/mo; bid ₹180 (40% off). All bid fees are non-refundable once submitted. Subscriptions are billed monthly in advance.' },
        { title: '5. International Trade Compliance & Sanctions', body: 'Users must comply with DGFT/FTP, Customs Act 1962, FEMA, PMLA, UNSC/OFAC/EU/UK sanctions, SCOMET export controls, Anti-Bribery Acts (IPC, FCPA, UK Bribery Act), IATA DGR, IMDG Code, and IMO SOLAS. Suspicious activity will be reported to authorities.' },
        { title: '6. Anti-Fraud & KYC', body: 'All entities must provide accurate KYC (CIN, PAN, GSTIN, IEC). False registration is fraud under IPC Sections 420/467/468/471. Rate manipulation and bid rigging are prohibited under the Competition Act 2002.' },
        { title: '7. Data Privacy & Security', body: 'Data is processed under India DPDPA 2023, IT Act 2000, GDPR (EU/UK). Registration data is encrypted AES-256-GCM. Sessions use signed JWTs. Communications secured via TLS 1.3. No data sale to third parties.' },
        { title: '8. Intellectual Property', body: 'All platform IP, trademarks, and data are exclusively owned by FR8X Technology Private Limited under the Indian Copyright Act 1957 and Trade Marks Act 1999. Reverse engineering, scraping, or unauthorized redistribution is prohibited.' },
        { title: '9. Limitation of Liability & Indemnification', body: "FR8X's aggregate liability shall not exceed 3 months' subscription fees. Users indemnify FR8X against claims arising from their breach, fraud, or violation of applicable law. FR8X is not liable for cargo loss, indirect damages, or force majeure events." },
        { title: '10. Governing Law & Dispute Resolution', body: 'Indian domestic disputes: Indian law, arbitration under Arbitration & Conciliation Act 1996 (Mumbai seat). International disputes: ICC Rules, Singapore seat. Emergency injunctive relief available in courts of competent jurisdiction.' },
        { title: '11. Account Termination', body: 'FR8X may terminate accounts immediately for breach, fraud, non-payment, or regulatory obligation. Data retention follows the Privacy Policy and applicable law. Deletion requests: support@fr8x.in.' },
        { title: '12. Amendments', body: 'FR8X may amend these Terms with 15 days notice via registered email. Continued use constitutes acceptance. Refusing amended terms requires cessation of use and account closure request.' },
      ].map((section) => (
        <div key={section.title}>
          <div style={{ fontWeight: 700, color: 'var(--text-primary, #1F2937)', marginBottom: '4px', fontSize: 'var(--fr8x-font-size, 13px)' }}>{section.title}</div>
          <div style={{ color: 'var(--text-secondary, #64748B)', lineHeight: 1.7 }}>{section.body}</div>
        </div>
      ))}
      <div style={{ marginTop: '8px', padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--border-default, #D9DEE5)', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>
        <strong>Contact:</strong> support@fr8x.in<br />
        FR8X Technology Private Limited, Mumbai, Maharashtra, India. Effective September 2026 · Version 3.1
      </div>
    </div>
  );
}



// Structured Global Logistics Hubs & Commercial Port Cities by Country
const COUNTRY_CITY_MAP: Record<string, string[]> = {
  India: [
    'Mumbai', 'Delhi NCR', 'Bengaluru', 'Chennai', 'Kolkata', 'Hyderabad',
    'Pune', 'Ahmedabad', 'Surat', 'Nhava Sheva (JNPT)', 'Mundra', 'Cochin',
    'Visakhapatnam', 'Tuticorin', 'Kandla', 'Jaipur', 'Ludhiana', 'Indore'
  ],
  'United Arab Emirates': [
    'Dubai', 'Abu Dhabi', 'Sharjah', 'Jebel Ali', 'Ajman', 'Ras Al Khaimah', 'Fujairah'
  ],
  'United States': [
    'New York', 'Los Angeles', 'Chicago', 'Houston', 'Long Beach', 'Seattle',
    'Miami', 'Atlanta', 'Savannah', 'Norfolk', 'Dallas', 'Oakland'
  ],
  Singapore: [
    'Singapore (Jurong)', 'Singapore (Pasir Panjang)', 'Singapore (Keppel)', 'Changi'
  ],
  Netherlands: [
    'Rotterdam', 'Amsterdam', 'The Hague', 'Utrecht', 'Eindhoven', 'Tilburg', 'Venlo'
  ],
  Germany: [
    'Hamburg', 'Bremen', 'Frankfurt', 'Berlin', 'Munich', 'Duisburg', 'Cologne', 'Stuttgart'
  ],
  'United Kingdom': [
    'London', 'Southampton', 'Felixstowe', 'Liverpool', 'Manchester', 'Birmingham', 'Leeds'
  ],
  'Saudi Arabia': [
    'Riyadh', 'Jeddah', 'Dammam', 'King Abdullah Port', 'Jubail', 'Yanbu'
  ],
  China: [
    'Shanghai', 'Ningbo', 'Shenzhen', 'Guangzhou', 'Qingdao', 'Tianjin', 'Xiamen', 'Dalian'
  ],
  'Hong Kong': [
    'Hong Kong (Kwai Tsing)', 'Hong Kong Island', 'Kowloon'
  ],
  Japan: [
    'Tokyo', 'Yokohama', 'Osaka', 'Kobe', 'Nagoya'
  ],
  Australia: [
    'Sydney', 'Melbourne', 'Brisbane', 'Fremantle', 'Adelaide'
  ],
  'South Korea': [
    'Busan', 'Seoul', 'Incheon', 'Gwangyang'
  ],
  Malaysia: [
    'Port Klang', 'Tanjung Pelepas', 'Penang', 'Kuala Lumpur'
  ],
  Vietnam: [
    'Ho Chi Minh City', 'Haiphong', 'Da Nang', 'Cai Mep'
  ],
  Indonesia: [
    'Jakarta (Tanjung Priok)', 'Surabaya', 'Belawan'
  ],
  Thailand: [
    'Bangkok', 'Laem Chabang', 'Rayong'
  ],
  Qatar: [
    'Doha', 'Hamad Port', 'Ras Laffan'
  ],
  France: [
    'Le Havre', 'Marseille', 'Paris', 'Dunkirk', 'Lyon'
  ],
  Spain: [
    'Valencia', 'Barcelona', 'Algeciras', 'Madrid', 'Bilbao'
  ],
  Italy: [
    'Genoa', 'Trieste', 'Gioia Tauro', 'Milan', 'Naples'
  ],
};

// Pre-established ISD Dialing Codes with fixture configurations
const ISD_CODES = [
  { code: '+91', country: 'India', flag: '🇮🇳', length: 10, pattern: '^[6-9]\\d{9}$' },
  { code: '+1', country: 'United States / Canada', flag: '🇺🇸', length: 10, pattern: '^\\d{10}$' },
  { code: '+971', country: 'United Arab Emirates', flag: '🇦🇪', length: 9, pattern: '^\\d{9}$' },
  { code: '+65', country: 'Singapore', flag: '🇸🇬', length: 8, pattern: '^\\d{8}$' },
  { code: '+44', country: 'United Kingdom', flag: '🇬🇧', length: 10, pattern: '^\\d{10}$' },
  { code: '+49', country: 'Germany', flag: '🇩🇪', length: 11, pattern: '^\\d{10,11}$' },
  { code: '+31', country: 'Netherlands', flag: '🇳🇱', length: 9, pattern: '^\\d{9}$' },
  { code: '+966', country: 'Saudi Arabia', flag: '🇸🇦', length: 9, pattern: '^\\d{9}$' },
  { code: '+86', country: 'China', flag: '🇨🇳', length: 11, pattern: '^\\d{11}$' },
  { code: '+852', country: 'Hong Kong', flag: '🇭🇰', length: 8, pattern: '^\\d{8}$' },
  { code: '+81', country: 'Japan', flag: '🇯🇵', length: 10, pattern: '^\\d{10}$' },
  { code: '+61', country: 'Australia', flag: '🇦🇺', length: 9, pattern: '^\\d{9}$' },
  { code: '+82', country: 'South Korea', flag: '🇰🇷', length: 10, pattern: '^\\d{10}$' },
  { code: '+60', country: 'Malaysia', flag: '🇲🇾', length: 10, pattern: '^\\d{9,10}$' },
  { code: '+84', country: 'Vietnam', flag: '🇻🇳', length: 10, pattern: '^\\d{9,10}$' },
  { code: '+62', country: 'Indonesia', flag: '🇮🇩', length: 11, pattern: '^\\d{10,11}$' },
  { code: '+66', country: 'Thailand', flag: '🇹🇭', length: 9, pattern: '^\\d{9}$' },
  { code: '+974', country: 'Qatar', flag: '🇶🇦', length: 8, pattern: '^\\d{8}$' },
  { code: '+33', country: 'France', flag: '🇫🇷', length: 9, pattern: '^\\d{9}$' },
  { code: '+34', country: 'Spain', flag: '🇪🇸', length: 9, pattern: '^\\d{9}$' },
  { code: '+39', country: 'Italy', flag: '🇮🇹', length: 10, pattern: '^\\d{10}$' },
];

export default function RegisterPage() {
  const router = useRouter();
  const { register, login, allUsers } = useAuth();
  const { toast } = useToast();

  // T&C Modal State
  const [showTnCModal, setShowTnCModal] = useState(false);

  // Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isdCode, setIsdCode] = useState('+91');
  const [mobileNumber, setMobileNumber] = useState('');
  const [designation, setDesignation] = useState('');
  const [preferredContact, setPreferredContact] = useState<'tradeChat' | 'email' | 'mobile'>('tradeChat');
  const [timezone, setTimezone] = useState('');
  const [country, setCountry] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [state, setState] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [countryList, setCountryList] = useState<
    { code: string; name: string; flag: string; phonecode: string }[]
  >([]);
  const [city, setCity] = useState('');
  const [cityList, setCityList] = useState<
    { name: string; state?: string; postalCode?: string }[]
  >([]);
  const [postalCode, setPostalCode] = useState('');
  const [isCustomCity, setIsCustomCity] = useState(false);
  const [customCity, setCustomCity] = useState('');
  const [isLoadingCities, setIsLoadingCities] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  // Password strength
  const passwordStrength = calcPasswordStrength(password);

  // Complete Global Geography Datasets (All 250 Countries, 418 Timezones, Global States & Cities)
  const globalIsdEntries: GlobalISDEntry[] = React.useMemo(() => getAllGlobalISDCodes(), []);
  const globalCountries = React.useMemo(() => getAllGlobalCountries(), []);
  const globalTimezones = React.useMemo(() => getAllGlobalTimezones(), []);

  const isdOptions: DropdownOption[] = React.useMemo(() => {
    return globalIsdEntries.map((isd) => ({
      value: isd.code,
      label: `${isd.isoCode} ${isd.code} (${isd.country})`,
      flag: isd.flag,
      subLabel: `${isd.country} · ISO: ${isd.isoCode}`,
    }));
  }, [globalIsdEntries]);

  const timezoneOptions: DropdownOption[] = React.useMemo(() => {
    return globalTimezones.map((tz) => ({
      value: tz.value,
      label: tz.label,
      subLabel: tz.region,
    }));
  }, [globalTimezones]);

  const countryOptions: DropdownOption[] = React.useMemo(() => {
    return globalCountries.map((c) => ({
      value: c.name,
      label: `${c.name} (${c.isoCode})`,
      flag: c.flag,
      subLabel: c.phonecode ? `Dial: +${c.phonecode}` : c.currency || '',
    }));
  }, [globalCountries]);

  const stateOptions: DropdownOption[] = React.useMemo(() => {
    const states = getStatesForCountry(countryCode);
    if (!states || states.length === 0) {
      return [{ value: country, label: `National Capital / Territory (${country})` }];
    }
    return [
      { value: '', label: 'Select State' },
      ...states.map((s) => ({
        value: s.name,
        label: s.name,
        subLabel: s.isoCode,
      })),
    ];
  }, [countryCode, country]);

  const cityOptions: DropdownOption[] = React.useMemo(() => {
    if (state) {
      const states = getStatesForCountry(countryCode);
      const matchedState = states.find(
        (s) => s.name.toLowerCase() === state.toLowerCase() || s.isoCode.toLowerCase() === state.toLowerCase()
      );
      if (matchedState) {
        const stateCities = getCitiesForState(countryCode, matchedState.isoCode);
        if (stateCities && stateCities.length > 0) {
          return [
            ...stateCities.map((c) => ({ value: c.name, label: c.name })),
            { value: '__other__', label: '+ Enter Custom City / Port…' },
          ];
        }
      }
    }
    const countryCities = getCitiesForCountry(countryCode);
    if (countryCities && countryCities.length > 0) {
      return [
        ...countryCities.slice(0, 500).map((c) => ({ value: c.name, label: c.name })),
        { value: '__other__', label: '+ Enter Custom City / Port…' },
      ];
    }
    const fallbackList = COUNTRY_CITY_MAP[country] || ['Mumbai', 'Delhi NCR', 'Bengaluru'];
    return [
      ...fallbackList.map((c) => ({ value: c, label: c })),
      { value: '__other__', label: '+ Enter Custom City / Port…' },
    ];
  }, [countryCode, state, country]);



  // Business Card & Multi-Jurisdiction Statutory Profile
  const [companyName, setCompanyName] = useState('');
  const [companyId, setCompanyId] = useState(`CMP-${Math.floor(10000 + Math.random() * 90000)}`);
  const [registeredAddress, setRegisteredAddress] = useState('');
  const [gstn, setGstn] = useState('');
  const [pan, setPan] = useState('');
  const [iecCode, setIecCode] = useState('');
  const [mtoNumber, setMtoNumber] = useState('');

  // Master Company Autocomplete & Non-Blocking Duplicate Prevention State
  const [companySearchResults, setCompanySearchResults] = useState<any[]>([]);
  const [selectedExistingCompany, setSelectedExistingCompany] = useState<any | null>(null);
  const [duplicateAdvisory, setDuplicateAdvisory] = useState<any | null>(null);
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);

  const statutoryProfile = React.useMemo(() => {
    return getStatutoryProfile(country || countryCode || 'India');
  }, [country, countryCode]);

  // Platform Commerce Config & Dynamic Godfather Membership Pricing
  const { config } = usePlatformConfig();
  const membershipPricing = React.useMemo(() => getActiveMembershipPricing(config), [config]);
  const isFreePlatformMode = membershipPricing.isFree;
  const [showCommercialBreakdown, setShowCommercialBreakdown] = useState(false);

  // Plan Selection
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>('premium');

  // Verification Card
  const [step, setStep] = useState<'form' | 'verify_pending'>('form');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  // Legal Acceptance
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Fetch 250 global countries on mount
  useEffect(() => {
    fetch('/api/geo/countries')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.countries) && data.countries.length > 0) {
          setCountryList(data.countries);
        }
      })
      .catch((err) => console.error('Failed to load global countries:', err));
  }, []);

  // Fetch cities when countryCode changes
  useEffect(() => {
    if (!countryCode) {
      setIsLoadingCities(false);
      return;
    }
    let isMounted = true;
    setIsLoadingCities(true);
    fetch(`/api/geo/cities?country=${encodeURIComponent(countryCode)}&limit=250`)
      .then((res) => res.json())
      .then((data) => {
        if (isMounted) {
          if (data.success && Array.isArray(data.cities) && data.cities.length > 0) {
            setCityList(data.cities);
            const matched = data.cities.find((c: any) => c.name.toLowerCase() === city.toLowerCase());
            if (matched && matched.postalCode && !postalCode) {
              setPostalCode(matched.postalCode);
            }
          }
          setIsLoadingCities(false);
        }
      })
      .catch(() => {
        if (isMounted) setIsLoadingCities(false);
      });

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countryCode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live Company Typeahead Search & Non-Blocking Duplicate Advisory
  useEffect(() => {
    if (!companyName.trim()) {
      setCompanySearchResults([]);
      setDuplicateAdvisory(null);
      return;
    }

    const timer = setTimeout(() => {
      fetch(
        `/api/companies/search?q=${encodeURIComponent(companyName.trim())}&address=${encodeURIComponent(
          registeredAddress || ''
        )}&city=${encodeURIComponent(city || '')}&country=${encodeURIComponent(country || '')}`
      )
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setCompanySearchResults(data.companies || []);
            if (data.duplicateAdvisory && data.duplicateAdvisory.isPotentialDuplicate) {
              setDuplicateAdvisory(data.duplicateAdvisory);
            } else {
              setDuplicateAdvisory(null);
            }
          }
        })
        .catch(() => {});
    }, 250);

    return () => clearTimeout(timer);
  }, [companyName, registeredAddress, city, country]);

  const handleSelectExistingCompany = (comp: any) => {
    setCompanyName(comp.legalName);
    setCompanyId(comp.id);
    setSelectedExistingCompany(comp);
    setIsCompanyDropdownOpen(false);

    if (comp.registeredAddress && !registeredAddress) {
      setRegisteredAddress(comp.registeredAddress);
    }
    if (comp.country && (!country || country !== comp.country)) {
      handleCountryChange(comp.country);
    }
    if (comp.city && (!city || city !== comp.city)) {
      setCity(comp.city);
    }
    if (comp.postalCode && !postalCode) {
      setPostalCode(comp.postalCode);
    }
    if (comp.gstn && !gstn) {
      setGstn(comp.gstn);
    }
    if (comp.pan && !pan) {
      setPan(comp.pan);
    }
    toast(`✓ Linked to registered entity: ${comp.legalName} (${comp.city}, ${comp.country})`);
  };

  const handleGstnChange = (val: string) => {
    const upper = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    setGstn(upper);
    // Indian GSTN: Characters 3 to 12 (0-indexed indices 2 to 11) is the entity's 10-char PAN
    if (upper.length >= 10) {
      const computedPan = upper.slice(2, 12);
      setPan(computedPan);
    }
  };

  const handleCountryChange = (val: string) => {
    setCountry(val);
    const found =
      countryList.find((c) => c.name.toLowerCase() === val.toLowerCase()) ||
      CSC_Country.getAllCountries().find((c) => c.name.toLowerCase() === val.toLowerCase());
    if (found) {
      const code = 'code' in found ? found.code : found.isoCode;
      setCountryCode(code);
      const phone = 'phonecode' in found ? found.phonecode : (found as any).phonecode;
      if (phone) {
        setIsdCode(phone.startsWith('+') ? phone : `+${phone}`);
      }
      const states = CSC_State.getStatesOfCountry(code);
      if (states.length > 0) {
        const defaultState = code === 'IN' ? (states.find(s => s.isoCode === 'PB')?.name || states[0].name) : states[0].name;
        setState(defaultState);
        const sObj = states.find(s => s.name === defaultState);
        if (sObj) {
          setStateCode(sObj.isoCode);
          const cList = CSC_City.getCitiesOfState(code, sObj.isoCode);
          if (cList && cList.length > 0) {
            const defC = sObj.isoCode === 'PB' ? (cList.find(c => c.name === 'Ludhiana')?.name || cList[0].name) : cList[0].name;
            setCity(defC);
            if (defC === 'Ludhiana') setPostalCode('141001');
          }
        }
      } else {
        setState('');
        setStateCode('');
      }
    } else {
      const code = val.slice(0, 2).toUpperCase();
      setCountryCode(code);
    }
  };

  const handleStateChange = (val: string) => {
    setState(val);
    const states = CSC_State.getStatesOfCountry(countryCode);
    const matched = states.find(
      (s) => s.name.toLowerCase() === val.toLowerCase() || s.isoCode.toLowerCase() === val.toLowerCase()
    );
    if (matched) {
      setStateCode(matched.isoCode);
      const cities = CSC_City.getCitiesOfState(countryCode, matched.isoCode);
      if (cities && cities.length > 0) {
        const defaultCity = matched.isoCode === 'PB'
          ? (cities.find(c => c.name === 'Ludhiana')?.name || cities[0].name)
          : cities[0].name;
        setCity(defaultCity);
        setIsCustomCity(false);
        if (defaultCity === 'Ludhiana') {
          setPostalCode('141001');
        }
      }
    }
  };


  const handleCitySelect = (selectedCityName: string) => {
    if (selectedCityName === '__other__') {
      setIsCustomCity(true);
      setCustomCity('');
      setPostalCode('');
    } else {
      setCity(selectedCityName);
      setIsCustomCity(false);
      const foundCity = cityList.find((c) => c.name === selectedCityName);
      if (foundCity && foundCity.postalCode) {
        setPostalCode(foundCity.postalCode);
      } else {
        fetch(`/api/geo/postal?country=${encodeURIComponent(countryCode)}&city=${encodeURIComponent(selectedCityName)}`)
          .then((res) => res.json())
          .then((data) => {
            if (data.success && data.data?.postalCode) {
              setPostalCode(data.data.postalCode);
            }
          })
          .catch(() => {});
      }
    }
  };

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!firstName.trim() || !lastName.trim() || !companyName.trim()) {
      setErrorMessage('Please fill in all mandatory account and legal business fields.');
      return;
    }

    if (!isCorporateEmail(email)) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }

    // Strict One User, One Login: verify email uniqueness across verified active accounts
    const cleanEmail = email.trim().toLowerCase();
    const existingUser = allUsers.find(
      (u) => u.email.trim().toLowerCase() === cleanEmail && u.isVerified
    );
    if (existingUser) {
      const isSameCompany =
        existingUser.company.trim().toLowerCase() === companyName.trim().toLowerCase();
      if (isSameCompany) {
        setErrorMessage(
          `An account with this corporate email (${email}) is already registered and verified in ${existingUser.company}. Multi-accounting in the same organization is prohibited under the One User, One Login policy. Please sign in instead.`
        );
      } else {
        setErrorMessage(
          `This corporate email (${email}) is already associated with another verified organization (${existingUser.company}). Multi-accounting across organizations is strictly prohibited under the One User, One Login policy. Each individual is permitted only one active login account.`
        );
      }
      return;
    }

    // Mobile validation & fixture enforcement
    const cleanDigits = mobileNumber.replace(/\D/g, '');
    if (!cleanDigits) {
      setErrorMessage('Please enter your mobile contact number.');
      return;
    }

    if (isdCode === '+91') {
      if (cleanDigits.length !== 10) {
        setErrorMessage('Indian mobile number fixture requires exactly 10 digits.');
        return;
      }
      if (!/^[6-9]\d{9}$/.test(cleanDigits)) {
        setErrorMessage('Indian mobile number must start with 6, 7, 8, or 9.');
        return;
      }
    } else if (cleanDigits.length < 7) {
      setErrorMessage('Please enter a valid international mobile phone number.');
      return;
    }

    const fullMobile = `${isdCode}${cleanDigits}`;

    // Strict One User, One Login: verify mobile phone uniqueness against verified accounts
    const existingMobileUser = allUsers.find(
      (u) => u.mobile && u.mobile.replace(/[^0-9+]/g, '') === fullMobile.replace(/[^0-9+]/g, '') && u.isVerified && u.email.trim().toLowerCase() !== cleanEmail
    );
    if (existingMobileUser) {
      setErrorMessage(
        `This mobile phone number (${fullMobile}) is already associated with an active account (${existingMobileUser.email}). Multi-accounting is prohibited under the One User, One Login policy.`
      );
      return;
    }

    if (!termsAccepted) {
      setErrorMessage('You must review and accept the FR8X Commercial & Compliance Terms.');
      return;
    }

    setIsSubmitting(true);
    try {
      const resolvedRegAddress = registeredAddress.trim() || `${(isCustomCity ? customCity : city) || ''}, ${state || ''}, ${country || 'India'}`.trim().replace(/^,\s*|,\s*$/g, '');
      const regResult = await register(
        {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: cleanEmail,
          company: companyName.trim(),
          companyId,
          mobile: fullMobile,
          isdCode: isdCode || '+91',
          whatsappSameAsMobile: true,
          designation: designation || 'Freight Procurement Manager',
          position: designation || 'Manager',
          department: 'Logistics & Supply Chain',
          country: country || 'India',
          state: state || '',
          district: state || '',
          city: (isCustomCity ? customCity : city) || '',
          area: (isCustomCity ? customCity : city) || '',
          postalCode: postalCode || '',
          address: resolvedRegAddress,
          formattedAddress: resolvedRegAddress,
          registeredAddress: registeredAddress.trim(),
          timezone: timezone || 'Asia/Kolkata',
          gstn: gstn.trim(),
          pan: pan.trim(),
          iec: iecCode.trim(),
          mto: mtoNumber.trim(),
          role: 'company_admin',
          plan: isFreePlatformMode ? 'premium' : selectedPlan,
          termsAccepted: true,
          termsAcceptedAt: new Date().toISOString(),
          termsVersion: 'v3.2',
        },
        password || 'Password@123'
      );

      setIsSubmitting(false);

      if (!regResult.success) {
        setErrorMessage(regResult.error || 'Registration failed. Please check your details.');
        return;
      }

      // Record digital legal acceptance incident in Godfather Security & Event stream
      fetch('/api/auth/record-incident', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'TERMS_DIGITALLY_ACCEPTED',
          userEmail: cleanEmail,
          uid: regResult.user?.uid,
          company: companyName.trim(),
          details: `Digitally signed & accepted FR8X Master Terms of Service & Commercial Agreement (v3.2) during corporate registration for ${companyName.trim()}. Plan: ${isFreePlatformMode ? 'Premium (Complimentary Sovereign Access)' : selectedPlan} [Pricing Mode: ${membershipPricing.mode.toUpperCase()}${membershipPricing.isDiscounted ? ` - ${membershipPricing.discountPercent}% OFF` : ''}].`,
          termsVersion: 'v3.2',
          plan: isFreePlatformMode ? 'premium' : selectedPlan,
          promotionalMode: membershipPricing.mode,
        }),
      }).catch(() => {});

      // Record immutable entry in Godfather client audit trail
      try {
        const existingAudit = JSON.parse(localStorage.getItem('fr8x_gf_audit_logs') || '[]');
        const auditEntry = {
          actionId: `ACT-TNC-${Date.now()}`,
          actorUid: regResult.user?.uid || cleanEmail,
          actorEmail: cleanEmail,
          actorName: `${firstName} ${lastName}`.trim(),
          actorRole: 'user',
          targetType: 'user',
          targetId: cleanEmail,
          targetLabel: companyName.trim(),
          actionType: 'TERMS_DIGITALLY_ACCEPTED',
          reason: 'Digitally accepted & agreed to FR8X Master Terms of Service (v3.2) during corporate registration',
          beforeSnapshot: { termsAccepted: false },
          afterSnapshot: {
            termsAccepted: true,
            termsAcceptedAt: new Date().toISOString(),
            termsVersion: 'v3.2',
            company: companyName.trim(),
            plan: isFreePlatformMode ? 'premium' : selectedPlan,
            promotionalMode: membershipPricing.mode,
            discountPercent: membershipPricing.discountPercent,
          },
          correlationId: `GF-TNC-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        localStorage.setItem('fr8x_gf_audit_logs', JSON.stringify([auditEntry, ...existingAudit].slice(0, 500)));
      } catch {}

      // Advance to Email-link verification notice screen
      setStep('verify_pending');
      setResendCooldown(60);
      setResendMessage(null);
      setResendError(null);
      toast(`Account successfully registered for ${cleanEmail}!`);

      // Dispatch initial verification link to user's corporate inbox
      fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      }).catch(() => {});
    } catch (err: any) {
      setIsSubmitting(false);
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    }
  };

  const handleResendVerification = async () => {
    setResendMessage(null);
    setResendError(null);
    setIsResending(true);

    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      setIsResending(false);

      if (res.ok && data.success) {
        setResendMessage(data.message || `A fresh 15-minute verification link has been sent to ${email}.`);
        setResendCooldown(60);
      } else {
        setResendError(data.error || 'Failed to resend verification email.');
        if (data.retryAfterSeconds) {
          setResendCooldown(data.retryAfterSeconds);
        }
      }
    } catch {
      setIsResending(false);
      setResendError('Network error while requesting verification email.');
    }
  };

  return (
    <>
      {/* T&C Modal Popup */}
      {showTnCModal && (
        <TnCModal
          initialChecked={termsAccepted}
          onAccept={() => {
            setTermsAccepted(true);
            setShowTnCModal(false);
          }}
          onDecline={() => {
            setTermsAccepted(false);
            setShowTnCModal(false);
          }}
          onClose={() => setShowTnCModal(false)}
        />
      )}

    <div
      style={{
        minHeight: '100vh',
        background: 'var(--app-bg, #FFFFFF)',
        display: 'flex',
        flexDirection: 'row',
        minWidth: 0,
      }}
    >
      {/* LEFT PANEL — Clock & Calendar */}
      <div style={{
        width: '280px',
        minWidth: '280px',
        position: 'sticky',
        top: 0,
        height: '100vh',
        flexShrink: 0,
        display: 'none',
        borderRight: '1px solid var(--border-subtle, #E5E7EB)',
        background: 'var(--surface-primary, #FFFFFF)',
      }} className="reg-left-panel">
        <LiveClockPanel />
      </div>

      {/* RIGHT PANEL — Registration Form */}
      <div style={{ flex: 1, minWidth: 0, padding: '30px 16px 60px', display: 'flex', justifyContent: 'center', background: 'transparent' }}>
      <div className="reg-container">
        {/* Header Branding */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              textDecoration: 'none',
              marginBottom: '10px',
            }}
          >
            <img
              src="/ART/LOGOS/fr8x.svg"
              alt="FR8X"
              style={{
                width: '32px',
                height: '32px',
                margin: '0 auto 4px',
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <div
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 'bold',
                color: 'var(--accent-primary, #006B68)',
                letterSpacing: '0.04em',
                lineHeight: 1,
                textTransform: 'uppercase',
              }}
            >
              FR8X
            </div>
            <div
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: 'var(--brand, #0284c7)',
                marginTop: '3px',
              }}
            >
              Enterprise Logistics Platform
            </div>
          </Link>
          <h1 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, margin: '4px 0 0', color: 'var(--ink)', fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif", textTransform: 'uppercase', letterSpacing: '0.3px' }}>
            Enterprise Freight Entity Registration
          </h1>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', margin: '4px 0 0', fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif" }}>
            {isFreePlatformMode
              ? 'Corporate KYC validation, corporate email verification, and 100% complimentary Premium Enterprise access.'
              : 'Corporate KYC validation, corporate email verification, and plan provisioning.'}
          </p>
        </div>

        {errorMessage && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '4px',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid #f0c8ce',
              color: 'var(--red)',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '220px' }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
            {errorMessage.includes('Please sign in instead') && (
              <Link
                href={`/login?email=${encodeURIComponent(email || '')}`}
                className="btn primary sm"
                style={{ flexShrink: 0, textDecoration: 'none', fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px 12px' }}
              >
                Sign In Now →
              </Link>
            )}
          </div>
        )}

        {step === 'form' ? (
          <form onSubmit={handleInitialSubmit}>
            {/* One User, One Login Policy Banner */}
            <div
              style={{
                padding: '8px 12px',
                borderRadius: '4px',
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#059669',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
                marginBottom: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                lineHeight: 1.4,
              }}
            >
              <ShieldCheck size={16} style={{ flexShrink: 0, color: '#16a34a' }} />
              <span>
                <strong>One User, One Login Policy:</strong> Each logistics professional is permitted strictly one active account. Multi-accounting across different organizations or within the same organization is strictly prohibited.
              </span>
            </div>

            {/* Card 1: Account and Contact Card */}
            <div className="reg-section" style={{ position: 'relative', overflow: 'visible', zIndex: 40 }}>
              <div className="reg-section-head">
                <span className="reg-section-title">
                  <User size={15} color="var(--brand)" /> 1. Account & Contact Details
                </span>
                <span className="reg-section-sub">Professional Corporate Identity</span>
              </div>
              <div className="reg-section-body" style={{ position: 'relative', overflow: 'visible' }}>
                {/* Row 1: First Name, Last Name, Designation */}
                <div className="reg-grid-3">
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">
                        First Name <span className="req" style={{ color: 'var(--red, #dc2626)' }}>*</span>
                      </span>
                    </label>
                    <input
                      className="reg-input"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="e.g. John"
                      required
                    />
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">
                        Last Name <span className="req" style={{ color: 'var(--red, #dc2626)' }}>*</span>
                      </span>
                    </label>
                    <input
                      className="reg-input"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="e.g. Doe"
                      required
                    />
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">Designation / Title</span>
                    </label>
                    <input
                      className="reg-input"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Freight Procurement Manager"
                    />
                  </div>
                </div>

                {/* Row 2: Email, Password, Mobile Contact */}
                <div className="reg-grid-3" style={{ marginTop: '12px' }}>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">
                        Professional Corporate Email <span className="req" style={{ color: 'var(--red, #dc2626)' }}>*</span>
                      </span>
                    </label>
                    <input
                      type="email"
                      className="reg-input"
                      placeholder="name@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">
                        Account Password <span className="req" style={{ color: 'var(--red, #dc2626)' }}>*</span>
                      </span>
                    </label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="reg-input"
                        placeholder="Create strong password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        style={{ paddingRight: '52px', boxSizing: 'border-box' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                          position: 'absolute',
                          right: '8px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--text-secondary, #64748B)',
                          display: 'flex',
                          alignItems: 'center',
                          padding: '4px',
                        }}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {/* Password Strength Bar */}
                    {password.length > 0 && (
                      <div style={{ marginTop: '6px' }}>
                        <div style={{ height: '5px', borderRadius: '3px', background: 'var(--border-subtle, #E5E7EB)', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${(passwordStrength.score / 5) * 100}%`,
                            background: passwordStrength.score <= 1 ? '#ef4444'
                              : passwordStrength.score === 2 ? '#f97316'
                              : passwordStrength.score === 3 ? '#eab308'
                              : passwordStrength.score === 4 ? '#22c55e'
                              : '#16a34a',
                            borderRadius: '3px',
                            transition: 'width 0.3s ease, background 0.3s ease',
                          }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: passwordStrength.color }}>
                            {passwordStrength.label}
                          </span>
                          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                            {password.length >= 8 ? '' : `${8 - password.length} more chars`}
                          </span>
                        </div>
                        {passwordStrength.level === 'too_weak' || passwordStrength.level === 'weak' ? (
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '2px' }}>
                            Add uppercase, numbers &amp; symbols to strengthen
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">
                        Mobile Contact <span className="req" style={{ color: 'var(--red, #dc2626)' }}>*</span>
                      </span>
                      {isdCode === '+91' && (
                        <span className="reg-label-extra" style={{ color: 'var(--brand)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                          10 Digits
                        </span>
                      )}
                    </label>
                    <div className="reg-mobile-group">
                      <div style={{ width: '92px', flexShrink: 0 }}>
                        <SearchableDropdown
                          options={isdOptions}
                          value={isdCode}
                          onChange={(newCode) => {
                            setIsdCode(newCode);
                            if (newCode === '+91' && mobileNumber.length > 10) {
                              setMobileNumber(mobileNumber.slice(0, 10));
                            }
                          }}
                          triggerHeight="38px"
                          triggerStyle={{
                            borderTopRightRadius: 0,
                            borderBottomRightRadius: 0,
                            borderRight: 'none',
                            padding: '0 6px 0 8px',
                            background: 'var(--surface-secondary, #F9FAFB)',
                          }}
                          renderTriggerValue={(opt, val) => (
                            <span style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif", display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>{opt?.flag || '🌐'}</span>
                              <span>{val || isdCode}</span>
                            </span>
                          )}
                          popoverMinWidth="290px"
                          showClear={false}
                          searchPlaceholder="Search country or code…"
                          maxHeight={300}
                        />
                      </div>
                      <input
                        className="reg-input"
                        type="tel"
                        placeholder={
                          isdCode === '+91'
                            ? '10-digit mobile (e.g. 9876543210)'
                            : 'Mobile number'
                        }
                        maxLength={isdCode === '+91' ? 10 : 14}
                        value={mobileNumber}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '');
                          setMobileNumber(isdCode === '+91' ? digits.slice(0, 10) : digits.slice(0, 14));
                        }}
                        required
                        style={{
                          borderTopLeftRadius: 0,
                          borderBottomLeftRadius: 0,
                          flex: 1,
                          minWidth: 0,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Row 3: Time Zone (IANA) full-width */}
                <div className="reg-grid-1" style={{ marginTop: '12px' }}>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">Time Zone (IANA)</span>
                    </label>
                    <SearchableDropdown
                      options={timezoneOptions}
                      value={timezone}
                      onChange={setTimezone}
                      searchPlaceholder="Search time zone…"
                      triggerHeight="38px"
                      maxHeight={300}
                    />
                  </div>
                </div>

                {/* Row 4: Country and State */}
                <div className="reg-grid-2" style={{ marginTop: '12px' }}>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">Country of Registration</span>
                    </label>
                    <SearchableDropdown
                      options={countryOptions}
                      value={country}
                      onChange={handleCountryChange}
                      searchPlaceholder="Search country…"
                      triggerHeight="38px"
                      maxHeight={300}
                    />
                  </div>

                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">State / Province</span>
                    </label>
                    <SearchableDropdown
                      options={stateOptions}
                      value={state}
                      onChange={handleStateChange}
                      placeholder="Select State"
                      searchPlaceholder="Search"
                      triggerHeight="38px"
                      maxHeight={300}
                    />
                  </div>
                </div>

                {/* Row 5: City and Postal Code */}
                <div className="reg-grid-2" style={{ marginTop: '12px' }}>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">City / Port Center</span>
                      {isLoadingCities && <span className="reg-label-extra" style={{ color: 'var(--brand)' }}>Loading…</span>}
                    </label>
                    {!isCustomCity ? (
                      <SearchableDropdown
                        options={cityOptions}
                        value={city}
                        onChange={handleCitySelect}
                        searchPlaceholder="Search city…"
                        allowCustom
                        triggerHeight="38px"
                        maxHeight={300}
                      />
                    ) : (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          className="reg-input"
                          placeholder="Enter your registered city…"
                          value={customCity}
                          onChange={(e) => setCustomCity(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn secondary sm"
                          onClick={() => {
                            setIsCustomCity(false);
                            const fallback =
                              cityList[0]?.name ||
                              COUNTRY_CITY_MAP[country]?.[0] ||
                              'Mumbai';
                            setCity(fallback);
                          }}
                          style={{ whiteSpace: 'nowrap', fontSize: 'var(--fr8x-font-size, 13px)', height: '38px', padding: '0 12px', borderRadius: '4px', fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif", fontWeight: 700 }}
                        >
                          Preset List
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">Postal Code / PIN Code</span>
                    </label>
                    <input
                      className="reg-input"
                      placeholder="e.g. 141001, 400001, 10001"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* Card 2: Legal Business Card */}
            <div className="reg-section" style={{ position: 'relative', overflow: 'visible', zIndex: 30 }}>
              <div className="reg-section-head">
                <span className="reg-section-title">
                  <Building size={15} color="var(--brand)" /> 2. Legal Entity & Compliance Card
                </span>
                <span className="reg-section-sub">
                  {statutoryProfile.flag} {statutoryProfile.countryName} Jurisdiction · {statutoryProfile.regulatoryAuthorities}
                </span>
              </div>
              <div className="reg-section-body" style={{ position: 'relative', overflow: 'visible' }}>
                {/* Row 1: Legal Company Name and System Company ID with Location-Indicated Search & Non-Blocking Duplicate Advisory */}
                <div className="reg-grid-2">
                  <div className="reg-field" style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label className="reg-label" style={{ margin: 0 }}>
                        <span className="reg-label-text">
                          Legal Company Name <span className="req" style={{ color: 'var(--red, #dc2626)' }}>*</span>
                        </span>
                      </label>
                      {selectedExistingCompany && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExistingCompany(null);
                            setCompanyId(`CMP-${Math.floor(10000 + Math.random() * 90000)}`);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--accent-primary, #006B68)',
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          Change / Unlink
                        </button>
                      )}
                    </div>

                    <div style={{ position: 'relative' }}>
                      <input
                        className="reg-input"
                        placeholder="Search existing company or type new entity…"
                        value={companyName}
                        onChange={(e) => {
                          setCompanyName(e.target.value);
                          setIsCompanyDropdownOpen(true);
                          if (selectedExistingCompany && e.target.value !== selectedExistingCompany.legalName) {
                            setSelectedExistingCompany(null);
                          }
                        }}
                        onFocus={() => setIsCompanyDropdownOpen(true)}
                        required
                        style={{ paddingRight: '40px', boxSizing: 'border-box' }}
                      />
                      <Search
                        size={14}
                        color="#94a3b8"
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>

                    {/* Autocomplete Dropdown with Location Indication */}
                    {isCompanyDropdownOpen && (companySearchResults.length > 0 || (companyName.trim().length >= 2 && !selectedExistingCompany)) && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          left: 0,
                          right: 0,
                          zIndex: 99999,
                          background: 'var(--surface-primary, #FFFFFF)',
                          border: '1.5px solid #0284c7',
                          borderRadius: '6px',
                          boxShadow: 'none',
                          maxHeight: '260px',
                          overflowY: 'auto',
                        }}
                      >
                        <div
                          style={{
                            padding: '6px 10px',
                            background: 'var(--surface-secondary, #F9FAFB)',
                            borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            fontWeight: 800,
                            color: 'var(--text-secondary, #64748B)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <span>Verified Registered Entities (Select with Location)</span>
                          <button
                            type="button"
                            onClick={() => setIsCompanyDropdownOpen(false)}
                            style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #64748B)', cursor: 'pointer', padding: 0 }}
                          >
                            <X size={12} />
                          </button>
                        </div>

                        {companySearchResults.map((comp) => (
                          <div
                            key={comp.id}
                            onClick={() => handleSelectExistingCompany(comp)}
                            style={{
                              padding: '8px 12px',
                              borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                              transition: 'background 0.15s ease',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = '#f0f9ff')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>
                                {comp.legalName}
                              </span>
                              {comp.verified && (
                                <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 6px' }}>
                                  VERIFIED
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <MapPin size={11} style={{ flexShrink: 0 }} />
                              <span>{comp.locationLabel}</span>
                              {comp.registeredAddress && (
                                <span style={{ color: 'var(--text-secondary, #64748B)' }}>· {comp.registeredAddress}</span>
                              )}
                            </div>
                          </div>
                        ))}

                        {companyName.trim() && (
                          <div
                            onClick={() => {
                              setSelectedExistingCompany(null);
                              setIsCompanyDropdownOpen(false);
                            }}
                            style={{
                              padding: '8px 12px',
                              background: 'var(--surface-secondary, #F9FAFB)',
                              borderTop: '1px solid var(--border-subtle, #E5E7EB)',
                              fontSize: 'var(--fr8x-font-size, 13px)',
                              fontWeight: 600,
                              color: 'var(--accent-primary, #006B68)',
                              cursor: 'pointer',
                            }}
                          >
                            + Register as New Distinct Entity / Branch: &ldquo;{companyName.trim()}&rdquo;
                          </div>
                        )}
                      </div>
                    )}

                    {/* Selected Entity Confirmation Badge */}
                    {selectedExistingCompany && (
                      <div
                        style={{
                          marginTop: '6px',
                          padding: '6px 10px',
                          background: 'rgba(16, 185, 129, 0.1)',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          borderRadius: '4px',
                          fontSize: 'var(--fr8x-font-size, 13px)',
                          color: '#059669',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <CheckCircle2 size={13} color="#16a34a" />
                        <span>
                          Linked to Registered Entity: <b>{selectedExistingCompany.legalName}</b> (📍 {selectedExistingCompany.locationLabel})
                        </span>
                      </div>
                    )}

                    {/* Non-Blocking Duplicate Prevention Advisory Banner */}
                    {duplicateAdvisory && duplicateAdvisory.isPotentialDuplicate && !selectedExistingCompany && (
                      <div
                        style={{
                          marginTop: '6px',
                          padding: '8px 12px',
                          background: 'rgba(217, 119, 6, 0.1)',
                          border: '1px solid #fde68a',
                          borderRadius: '6px',
                          fontSize: 'var(--fr8x-font-size, 13px)',
                          color: '#d97706',
                          lineHeight: 1.4,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, marginBottom: '2px' }}>
                          <AlertTriangle size={13} color="#d97706" />
                          <span>Duplicate Prevention Notice (Advisory Only — Non-Blocking)</span>
                        </div>
                        <div>{duplicateAdvisory.advisoryMessage}</div>
                        {duplicateAdvisory.matchedCompanies && duplicateAdvisory.matchedCompanies[0] && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => handleSelectExistingCompany(duplicateAdvisory.matchedCompanies[0])}
                              style={{
                                background: '#d97706',
                                color: '#ffffff',
                                border: 'none',
                                padding: '3px 8px',
                                borderRadius: '4px',
                                fontSize: 'var(--fr8x-font-size, 13px)',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              Link with {duplicateAdvisory.matchedCompanies[0].legalName}
                            </button>
                            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#b45309' }}>
                              You can proceed with registration if this is a distinct branch or separate corporate entity.
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">System Company ID (Generated / Linked)</span>
                    </label>
                    <input className="reg-input" value={companyId} readOnly />
                  </div>
                </div>

                {/* Row 2: Registered Corporate Address full-width */}
                <div className="reg-grid-1" style={{ marginTop: '12px' }}>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">Registered Corporate Address</span>
                    </label>
                    <input
                      className="reg-input"
                      placeholder="Head office or registered statutory address…"
                      value={registeredAddress}
                      onChange={(e) => setRegisteredAddress(e.target.value)}
                    />
                  </div>
                </div>

                {/* Row 3: 4 Multi-Jurisdiction Country-Adaptive Columns */}
                <div className="reg-grid-4" style={{ marginTop: '12px' }}>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">{statutoryProfile.primaryTaxId.shortLabel}</span>
                    </label>
                    <input
                      className="reg-input"
                      placeholder={statutoryProfile.primaryTaxId.placeholder}
                      value={gstn}
                      onChange={(e) => {
                        if (statutoryProfile.countryCode === 'IN') {
                          handleGstnChange(e.target.value);
                        } else {
                          const val = statutoryProfile.primaryTaxId.uppercase ? e.target.value.toUpperCase() : e.target.value;
                          setGstn(val);
                        }
                      }}
                    />
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">{statutoryProfile.corporateReg.shortLabel}</span>
                      {statutoryProfile.countryCode === 'IN' && gstn && pan && (
                        <span className="reg-label-extra" style={{ color: '#16a34a' }}>
                          (Auto)
                        </span>
                      )}
                    </label>
                    <input
                      className="reg-input"
                      placeholder={statutoryProfile.corporateReg.placeholder}
                      value={pan}
                      onChange={(e) => {
                        const val = statutoryProfile.corporateReg.uppercase ? e.target.value.toUpperCase() : e.target.value;
                        setPan(val);
                      }}
                    />
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">{statutoryProfile.tradeCustomsCode.shortLabel}</span>
                    </label>
                    <input
                      className="reg-input"
                      placeholder={statutoryProfile.tradeCustomsCode.placeholder}
                      value={iecCode}
                      onChange={(e) => {
                        const val = statutoryProfile.tradeCustomsCode.uppercase ? e.target.value.toUpperCase() : e.target.value;
                        setIecCode(val);
                      }}
                    />
                  </div>
                  <div className="reg-field">
                    <label className="reg-label">
                      <span className="reg-label-text">{statutoryProfile.logisticsLicense.shortLabel}</span>
                    </label>
                    <input
                      className="reg-input"
                      placeholder={statutoryProfile.logisticsLicense.placeholder}
                      value={mtoNumber}
                      onChange={(e) => {
                        const val = statutoryProfile.logisticsLicense.uppercase ? e.target.value.toUpperCase() : e.target.value;
                        setMtoNumber(val);
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Membership & Access Tier */}
            <div className="reg-section" style={{ position: 'relative', overflow: 'visible', zIndex: 20 }}>
              <div className="reg-section-head">
                <span className="reg-section-title">
                  <CreditCard size={15} color="var(--brand)" /> 3. Membership & Access Tier
                </span>
                <span className="reg-section-sub" style={{ color: isFreePlatformMode ? '#059669' : membershipPricing.isDiscounted ? '#0284c7' : 'var(--mut)', fontWeight: (isFreePlatformMode || membershipPricing.isDiscounted) ? 700 : 500 }}>
                  {isFreePlatformMode ? '100% Free Platform Access Active' : membershipPricing.isDiscounted ? `Special Promotion: ${membershipPricing.discountPercent}% Off Active` : 'Enterprise Membership Options'}
                </span>
              </div>
              <div className="reg-section-body" style={{ position: 'relative', overflow: 'visible' }}>
                {isFreePlatformMode ? (
                  /* 100% Free Sovereign Access Card */
                  <div
                    style={{
                      padding: '18px 20px',
                      borderRadius: '8px',
                      background: 'rgba(16, 185, 129, 0.1)',
                      border: '1.5px solid #86efac',
                      boxShadow: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            background: '#dcfce7',
                            color: '#15803d',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase',
                          }}
                        >
                          100% Free Platform Access Active
                        </span>
                        <span
                          style={{
                            background: 'rgba(217, 119, 6, 0.1)',
                            color: '#d97706',
                            border: '1px solid #fde68a',
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: '4px',
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase',
                          }}
                        >
                          Sovereign Admin Waiver
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', textDecoration: 'line-through' }}>₹3,000/mo</span>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 900, color: '#15803d' }}>₹0 / Free Access</span>
                      </div>
                    </div>

                    <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px', fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif" }}>
                      Complimentary Premium Enterprise Tier Included
                    </h3>
                    <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', margin: '0 0 14px', lineHeight: 1.5, fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif" }}>
                      The Godfather Sovereign Administration has enabled 100% free open access across FR8X. All newly registered freight forwarders, shippers, and logistics entities receive complete, unrestricted Premium Enterprise access with zero subscription fees, zero tender bidding fees, and no credit card required.
                    </p>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', background: 'var(--surface-primary, #FFFFFF)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                        <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>Unrestricted Reverse RFQs</div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '1px' }}>Publish container tenders & bid across all air and sea lanes for ₹0.</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', background: 'var(--surface-primary, #FFFFFF)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                        <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>Real-Time Spot Tariffs</div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '1px' }}>Instant search across verified carrier tariffs and historical market rates.</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', background: 'var(--surface-primary, #FFFFFF)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                        <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>Golden Verified Entity Status</div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '1px' }}>Complimentary verified partner badge issued upon KYC approval.</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', background: 'var(--surface-primary, #FFFFFF)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.35)' }}>
                        <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>Zero Credit Card Required</div>
                          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '1px' }}>Immediate platform access upon email verification with no billing forms.</div>
                        </div>
                      </div>
                    </div>

                    {/* Collapsible toggle for standard commercial pricing */}
                    <div style={{ borderTop: '1px solid rgba(16, 185, 129, 0.35)', paddingTop: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#166534', fontWeight: 600 }}>
                        Automatic Entitlement: <strong>Premium Enterprise Tier (₹0 / 100% Free)</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCommercialBreakdown(!showCommercialBreakdown)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--accent-primary, #006B68)',
                          fontSize: 'var(--fr8x-font-size, 13px)',
                          fontWeight: 700,
                          cursor: 'pointer',
                          padding: '2px 4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          textDecoration: 'underline',
                        }}
                      >
                        {showCommercialBreakdown ? 'Hide standard commercial schedule' : 'View standard commercial schedule (currently 100% waived)'}
                      </button>
                    </div>

                    {showCommercialBreakdown && (
                      <div className="reg-plan-grid" style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px dashed #cbd5e1' }}>
                        {/* Standard Trial */}
                        <div className="reg-plan-card" style={{ border: '1px solid var(--border-subtle, #E5E7EB)', background: 'var(--surface-primary, #FFFFFF)', opacity: 0.85 }}>
                          <div>
                            <div className="reg-plan-header">
                              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Trial Tier</b>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#16a34a', background: '#dcfce7', padding: '1px 6px', borderRadius: '3px' }}>WAIVED</span>
                            </div>
                            <div className="reg-plan-price">
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-secondary, #64748B)' }}>₹0</span>
                              <small style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px', display: 'block' }}>Standard {membershipPricing.trialDays}-Day Evaluation</small>
                            </div>
                          </div>
                          <ul className="reg-plan-features">
                            <li>Standard reverse auctions</li>
                            <li>Standard bid posting (₹{membershipPricing.bidFee}/bid)</li>
                          </ul>
                        </div>

                        {/* Standard Professional */}
                        <div className="reg-plan-card" style={{ border: '1px solid var(--border-subtle, #E5E7EB)', background: 'var(--surface-primary, #FFFFFF)', opacity: 0.85 }}>
                          <div>
                            <div className="reg-plan-header">
                              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Professional Tier</b>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#16a34a', background: '#dcfce7', padding: '1px 6px', borderRadius: '3px' }}>100% WAIVED</span>
                            </div>
                            <div className="reg-plan-price">
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-secondary, #64748B)', textDecoration: 'line-through' }}>₹{membershipPricing.stdPro.toLocaleString()}/mo</span>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#15803d', marginLeft: '6px' }}>₹0</span>
                              <small style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px', display: 'block' }}>Standard rate during paid commercial cycle</small>
                            </div>
                          </div>
                          <ul className="reg-plan-features">
                            <li>Full platform & market rates access</li>
                            <li>Standard bid posting (₹{membershipPricing.bidFee}/bid)</li>
                          </ul>
                        </div>

                        {/* Standard Premium */}
                        <div className="reg-plan-card" style={{ border: '1.5px solid #16a34a', background: 'rgba(16, 185, 129, 0.1)' }}>
                          <div>
                            <div className="reg-plan-header">
                              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Premium Enterprise Tier</b>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#16a34a', background: '#dcfce7', padding: '1px 6px', borderRadius: '3px' }}>ACTIVE (₹0)</span>
                            </div>
                            <div className="reg-plan-price">
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-secondary, #64748B)', textDecoration: 'line-through' }}>₹{membershipPricing.stdPremium.toLocaleString()}/mo</span>
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 900, color: '#15803d', marginLeft: '6px' }}>₹0 / Free</span>
                              <small style={{ color: '#166534', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px', display: 'block', fontWeight: 600 }}>Golden Verified Tick + Zero Bid Fees Included</small>
                            </div>
                          </div>
                          <ul className="reg-plan-features">
                            <li><b>Golden Verified Partner Badge (✓)</b></li>
                            <li><b>100% Bid Fee Waiver (₹0 vs ₹{membershipPricing.bidFee})</b></li>
                            <li>Priority placement on reverse RFQs</li>
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Standard / Promotional Plan Selection Cards */
                  <div>
                    {membershipPricing.isDiscounted && (
                      <div
                        style={{
                          background: 'linear-gradient(135deg, #f0f9ff 0%, #ecfdf5 100%)',
                          border: '1.5px solid #7dd3fc',
                          borderRadius: '8px',
                          padding: '12px 16px',
                          marginBottom: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Sparkles size={16} color="#0284c7" />
                          <div>
                            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--accent-primary, #006B68)' }}>
                              {membershipPricing.campaignHeadline}
                            </div>
                            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                              {membershipPricing.campaignDescription}
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            background: '#0284c7',
                            color: '#ffffff',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontWeight: 800,
                            fontSize: 'var(--fr8x-font-size, 13px)',
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase',
                          }}
                        >
                          {membershipPricing.promoBadgeText}
                        </span>
                      </div>
                    )}

                    <div className="reg-plan-grid">
                      {/* Trial */}
                      <div
                        onClick={() => setSelectedPlan('trial')}
                        className="reg-plan-card"
                        style={{
                          border: selectedPlan === 'trial' ? '2px solid var(--brand)' : '1px solid var(--fr8x-outline)',
                          background: selectedPlan === 'trial' ? '#f0f6ff' : '#ffffff',
                          cursor: 'pointer',
                        }}
                      >
                        <div>
                          <div className="reg-plan-header">
                            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Trial Tier</b>
                          </div>
                          <div className="reg-plan-price">
                            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--ink)', lineHeight: '1.2' }}>
                              Free
                            </span>
                            <small style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px', display: 'block' }}>
                              {membershipPricing.trialDays}-Day Guided Access · Single trial per company
                            </small>
                          </div>
                        </div>
                        <ul className="reg-plan-features">
                          <li>Standard reverse auctions</li>
                          <li>Standard bid posting (₹{membershipPricing.bidFee}/bid)</li>
                        </ul>
                      </div>

                      {/* Professional */}
                      <div
                        onClick={() => setSelectedPlan('professional')}
                        className="reg-plan-card"
                        style={{
                          border: selectedPlan === 'professional' ? '2px solid var(--brand)' : '1px solid var(--fr8x-outline)',
                          background: selectedPlan === 'professional' ? '#f0f6ff' : '#ffffff',
                          cursor: 'pointer',
                        }}
                      >
                        <div>
                          <div className="reg-plan-header">
                            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Professional Tier</b>
                            {membershipPricing.isDiscounted && (
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--accent-primary, #006B68)', background: '#e0f2fe', padding: '1px 6px', borderRadius: '3px', border: '1px solid var(--border-default, #D9DEE5)' }}>
                                {membershipPricing.discountPercent}% OFF
                              </span>
                            )}
                          </div>
                          <div className="reg-plan-price">
                            {membershipPricing.isDiscounted && (
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', textDecoration: 'line-through', marginRight: '6px' }}>
                                ₹{membershipPricing.stdPro.toLocaleString()}
                              </span>
                            )}
                            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--brand)', lineHeight: '1.2' }}>
                              ₹{membershipPricing.currentPro.toLocaleString()} <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontWeight: 500 }}>/month</small>
                            </span>
                            <small style={{ color: membershipPricing.isDiscounted ? '#0369a1' : 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px', display: 'block' }}>
                              {membershipPricing.isDiscounted ? `${membershipPricing.discountPercent}% Promotional Discount Applied` : 'Inclusive of all applicable taxes'}
                            </small>
                          </div>
                        </div>
                        <ul className="reg-plan-features">
                          <li>Full platform & spot tariff access</li>
                          <li>Standard bid posting (₹{membershipPricing.bidFee}/bid)</li>
                        </ul>
                      </div>

                      {/* Premium */}
                      <div
                        onClick={() => setSelectedPlan('premium')}
                        className="reg-plan-card"
                        style={{
                          border: selectedPlan === 'premium' ? '2px solid var(--gold)' : '1px solid var(--fr8x-outline)',
                          background: selectedPlan === 'premium' ? '#fffdf7' : '#ffffff',
                          cursor: 'pointer',
                        }}
                      >
                        <div>
                          <div className="reg-plan-header">
                            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Premium Enterprise Tier</b>
                            <span className="badge amber" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 6px', fontWeight: 700 }}>
                              {membershipPricing.isDiscounted ? `${membershipPricing.discountPercent}% OFF` : 'Recommended'}
                            </span>
                          </div>
                          <div className="reg-plan-price">
                            {membershipPricing.isDiscounted && (
                              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', textDecoration: 'line-through', marginRight: '6px' }}>
                                ₹{membershipPricing.stdPremium.toLocaleString()}
                              </span>
                            )}
                            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--gold)', lineHeight: '1.2' }}>
                              ₹{membershipPricing.currentPremium.toLocaleString()} <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontWeight: 500 }}>/month</small>
                            </span>
                            <small style={{ color: membershipPricing.isDiscounted ? '#b45309' : 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px', display: 'block' }}>
                              {membershipPricing.isDiscounted ? `Golden Verified Badge + ${membershipPricing.discountPercent}% Discount` : 'Golden Verified Badge + 40% Bid Discount'}
                            </small>
                          </div>
                        </div>
                        <ul className="reg-plan-features">
                          <li>
                            <b>Golden Verified Partner Badge (✓)</b>
                          </li>
                          <li>
                            <b>40% Bid Fee Discount: ₹{membershipPricing.premiumBidFee}/bid (vs ₹{membershipPricing.bidFee})</b>
                          </li>
                          <li>Priority placement on reverse RFQs</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Legal Acceptance Checkbox & Popup Link */}
            <div
              className="reg-section"
              style={{
                position: 'relative',
                overflow: 'visible',
                zIndex: 10,
                background: termsAccepted ? '#f0fdf4' : '#f8fafc',
                padding: '12px 14px',
                border: termsAccepted ? '1px solid #86efac' : '1px solid var(--border-default, #D9DEE5)',
                borderRadius: '6px',
                transition: 'all 0.2s',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', margin: 0 }}>
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  style={{
                    width: '18px',
                    height: '18px',
                    marginTop: '2px',
                    flexShrink: 0,
                    accentColor: 'var(--accent-primary, #006B68)',
                    cursor: 'pointer',
                  }}
                />
                <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 6px', lineHeight: 1.5, color: 'var(--text-primary, #1F2937)' }}>
                  <span>I confirm legal authority to represent <b>{companyName || 'this corporate entity'}</b> and agree to the</span>
                  <a
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: 'var(--accent-primary, #1769AA)',
                      fontWeight: 600,
                      textDecoration: 'underline',
                      display: 'inline',
                    }}
                  >
                    FR8X Master Terms of Service &amp; Commercial Agreement
                  </a>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowTnCModal(true);
                    }}
                    style={{
                      background: 'var(--surface-primary, #FFFFFF)',
                      border: '1px solid var(--border-default, #E0E1E3)',
                      borderRadius: '6px',
                      padding: '3px 9px',
                      minHeight: '26px',
                      color: 'var(--accent-primary, #26313A)',
                      fontWeight: 600,
                      textDecoration: 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    [Preview Terms Modal ↗]
                  </button>
                </span>
              </label>
              {termsAccepted && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', marginLeft: '28px' }}>
                  <ShieldCheck size={13} color="#16a34a" />
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#16a34a', fontWeight: 600 }}>
                    Master Terms accepted for {companyName || 'this corporate entity'}
                  </span>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn primary"
              disabled={isSubmitting || !termsAccepted}
              style={{
                width: '100%',
                height: '42px',
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 700,
                letterSpacing: '0.3px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                borderRadius: '4px',
                background: 'var(--brand)',
                color: '#ffffff',
              }}
            >
              {isSubmitting ? 'Submitting Registration…' : (
                <>
                  CREATE ACCOUNT &amp; VERIFY EMAIL <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        ) : (
          /* Card 4: Email-Link Verification Screen */
          <div className="card" style={{ maxWidth: '480px', margin: '0 auto', textAlign: 'center', padding: '36px 28px' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: '#e0f2fe',
                color: 'var(--accent-primary, #006B68)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 18px',
                boxShadow: 'none',
              }}
            >
              <Mail size={32} />
            </div>

            <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--fr8x-text)', margin: '0 0 8px' }}>
              Verify Your Email Address
            </h2>

            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink-secondary)', margin: '0 0 20px', lineHeight: 1.5 }}>
              We have dispatched a single-use verification link to:
              <br />
              <strong style={{ color: 'var(--text-primary, #1F2937)', wordBreak: 'break-all' }}>{email}</strong>
            </p>

            <div
              style={{
                background: 'var(--surface-secondary, #F9FAFB)',
                border: '1px solid var(--border-subtle, #E5E7EB)',
                borderRadius: '10px',
                padding: '16px',
                textAlign: 'left',
                marginBottom: '24px',
                fontSize: 'var(--fr8x-font-size, 13px)',
                color: 'var(--text-primary, #1F2937)',
                lineHeight: 1.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: 'var(--accent-primary, #006B68)', marginBottom: '6px' }}>
                <Clock size={16} /> 15-Minute Expiration Notice
              </div>
              <div>
                Click the <strong>Verify Email Address</strong> button inside the email within 15 minutes to confirm your account and activate your workspace.
                You can also enter your 6-digit code or paste the direct link. If you do not see the email in your inbox, please check your <strong>Spam / Junk</strong> folder.
              </div>
            </div>

            {/* Resend Verification Email Section */}
            <div style={{ marginBottom: '20px' }}>
              {resendError && (
                <div
                  style={{
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    color: '#b91c1c',
                    background: '#fee2e2',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    marginBottom: '12px',
                    textAlign: 'left',
                  }}
                >
                  {resendError}
                </div>
              )}

              {resendMessage && (
                <div
                  style={{
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    color: '#15803d',
                    background: '#dcfce7',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    marginBottom: '12px',
                    textAlign: 'left',
                  }}
                >
                  {resendMessage}
                </div>
              )}

              <button
                type="button"
                className="btn secondary"
                disabled={isResending || resendCooldown > 0}
                onClick={handleResendVerification}
                style={{
                  width: '100%',
                  height: '42px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                }}
              >
                {isResending ? (
                  <>Sending new link...</>
                ) : resendCooldown > 0 ? (
                  <>
                    <Clock size={15} /> Resend Link in {resendCooldown}s
                  </>
                ) : (
                  <>
                    <Mail size={15} /> Resend Verification Email
                  </>
                )}
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <Link
                href="/login"
                className="btn primary"
                style={{
                  width: '100%',
                  height: '40px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textDecoration: 'none',
                }}
              >
                Proceed to Sign In <ArrowRight size={15} style={{ marginLeft: '6px' }} />
              </Link>

              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setErrorMessage('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--brand)',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  padding: '6px 0',
                }}
              >
                ← Back to Edit Registration Details
              </button>
            </div>
          </div>
        )}

        <div style={{ textAlign: 'center', marginTop: '16px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
          Already registered?{' '}
          <Link href="/login" style={{ color: 'var(--brand)', fontWeight: 700 }}>
            Sign In
          </Link>
        </div>
      </div>
      </div>{/* end right panel */}
    </div>
    <style>{`
      @media (min-width: 900px) {
        .reg-left-panel { display: flex !important; }
      }
    `}</style>
    </>
  );
}
