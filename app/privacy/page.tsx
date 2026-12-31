import React from 'react';
import Link from 'next/link';
import { buildRouteMetadata } from '@/config/seo';
import { Footer } from '@/components/layout/Footer';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  ShieldCheck,
  Lock,
  FileText,
  AlertTriangle,
  Scale,
  Database,
  Eye,
  Server,
  UserCheck,
  Trash2,
  HelpCircle,
} from 'lucide-react';

export const metadata = buildRouteMetadata('privacy');

const cardStyle: React.CSSProperties = {
  background: 'var(--surface-primary, #FFFFFF)',
  border: '1px solid var(--border-subtle, #E5E7EB)',
  borderRadius: '10px',
  padding: '24px',
  boxShadow: 'none',
};

const iconBoxStyle: React.CSSProperties = {
  padding: '8px',
  borderRadius: '8px',
  background: 'var(--surface-secondary, #F9FAFB)',
  border: '1px solid var(--border-subtle, #E5E7EB)',
  color: 'var(--accent-primary, #006B68)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

export default function PrivacyPolicyPage() {
  const lastUpdated = '22 December 2026';
  const policyVersion = 'v4.1.0';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--app-bg, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontFamily: 'var(--font-family-primary)' }}>
      {/* Navigation Header */}
      <header
        className="legal-sticky-header"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
          background: 'rgba(255, 255, 255, 0.96)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          padding: '10px 16px',
        }}
      >
        <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'nowrap' }}>
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', flexShrink: 0 }}>
            <BrandLogo size={26} />
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 900, color: 'var(--accent-primary, #006B68)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              FR8X
            </div>
          </Link>

          <div className="legal-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--fr8x-font-size, 13px)', flexShrink: 0 }}>
            <Link
              href="/terms"
              style={{
                color: 'var(--accent-primary, #006B68)',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                textDecoration: 'none',
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid var(--border-default, #D9DEE5)',
                background: 'var(--surface-primary, #FFFFFF)',
                whiteSpace: 'nowrap',
              }}
            >
              <Scale size={14} /> <span className="legal-hide-xs">Master </span>Terms
            </Link>
            <Link
              href="/"
              style={{
                color: 'var(--text-primary, #1F2937)',
                fontWeight: 600,
                textDecoration: 'none',
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid var(--border-default, #D9DEE5)',
                background: 'var(--surface-secondary, #F9FAFB)',
                whiteSpace: 'nowrap',
              }}
            >
              ← App
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Header */}
      <div
        style={{
          background: 'var(--surface-primary, #FFFFFF)',
          borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
          padding: '32px 24px',
        }}
      >
        <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '4px 12px',
              borderRadius: '20px',
              background: 'var(--surface-secondary, #F9FAFB)',
              border: '1px solid var(--border-default, #D9DEE5)',
              color: 'var(--accent-primary, #006B68)',
              fontSize: 'var(--fr8x-font-size, 13px)',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '12px',
            }}
          >
            <ShieldCheck size={14} style={{ color: '#059669' }} />
            Privacy notice designed to comply with DPDPA 2023 &amp; DPDP Rules 2025
          </div>
          <h1 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 900, color: 'var(--text-primary, #1F2937)', letterSpacing: '-0.02em', lineHeight: 1.25, margin: '0 0 10px' }}>
            FR8X Privacy Policy &amp; Data Governance
          </h1>
          <p style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', maxWidth: '780px', lineHeight: 1.55, margin: 0 }}>
            Legal Entity: <strong style={{ color: 'var(--text-primary, #1F2937)' }}>FR8X Technology Private Limited</strong> (Mumbai, Maharashtra, India).
            Effective Date: <strong style={{ color: 'var(--text-primary, #1F2937)' }}>{lastUpdated}</strong> | Document Version: <strong style={{ color: 'var(--text-primary, #1F2937)' }}>{policyVersion}</strong>.
            Governs the <code>con.fr8x.in</code> web application, Android ecosystem (<code>com.fr8x.app</code>), and associated freight APIs.
          </p>
        </div>
      </div>

      {/* Main Content Area */}
      <main style={{ maxWidth: '1040px', margin: '0 auto', padding: '28px 24px 48px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Policy Section Navigation Quick Links */}
        <div style={cardStyle}>
          <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-secondary, #64748B)', margin: '0 0 12px' }}>
            Policy Navigation Directory
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '8px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
            {[
              { id: 'sec-1', label: '1. Privacy Policy & Notice' },
              { id: 'sec-2', label: '2. Registration Notice' },
              { id: 'sec-3', label: '3. Cookie & Local Storage' },
              { id: 'sec-4', label: '4. Retention & Deletion' },
              { id: 'sec-5', label: '5. Security Practices' },
              { id: 'sec-6', label: '6. User Rights Procedure' },
              { id: 'sec-7', label: '7. Acceptable Use Policy' },
              { id: 'sec-8', label: '8. Third-Party Processors' },
              { id: 'sec-9', label: '9. Breach Response' },
              { id: 'sec-10', label: '10. Children & Eligibility' },
              { id: 'sec-11', label: '11. Privacy Controls' },
              { id: 'sec-12', label: '12. Admin Data Access' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  background: 'var(--surface-secondary, #F9FAFB)',
                  color: 'var(--text-primary, #1F2937)',
                  border: '1px solid var(--border-subtle, #E5E7EB)',
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'block',
                }}
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>

        {/* Section 1: Main Privacy Policy & Data Protection Notice */}
        <section id="sec-1" style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
            <div style={iconBoxStyle}>
              <FileText size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>1. Privacy Policy &amp; Data Protection Notice</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Privacy notice under India&rsquo;s Digital Personal Data Protection Act, 2023 (DPDPA)</p>
            </div>
          </div>
          <p style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.6, margin: '0 0 16px' }}>
            FR8X Technology Private Limited operates an enterprise B2B platform connecting cargo shippers, freight forwarders, Non-Vessel Operating Common Carriers (NVOCCs), shipping lines, and logistics professionals. This notice explains what personal data we process, why we process it, who we share it with, how long we keep it, and the rights you have. Our platform is designed with privacy and access controls in mind.
          </p>

          <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', letterSpacing: '0.04em', margin: '0 0 10px' }}>
            Comprehensive Data Category &amp; Processing Matrix
          </h3>
          <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px' }}>
            <table className="table" style={{ width: '100%', textAlign: 'left', fontSize: 'var(--fr8x-font-size, 13px)', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--border-default, #D9DEE5)' }}>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Data Category</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Specific Data Elements</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Purpose &amp; Lawful Basis</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Visibility &amp; Sharing</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Statutory Retention</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>Account &amp; Corporate Identity</td>
                  <td style={{ padding: '10px 12px' }}>First name, last name, corporate email, mobile number, ISD code, designation, department</td>
                  <td style={{ padding: '10px 12px' }}>Contractual performance, authentication, One User One Login enforcement</td>
                  <td style={{ padding: '10px 12px' }}>Name &amp; company public in directory; email/phone restricted until connection accepted</td>
                  <td style={{ padding: '10px 12px' }}>Account duration + 180 days post-closure</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>Corporate &amp; KYC Records</td>
                  <td style={{ padding: '10px 12px' }}>Company name, CIN, GSTIN, PAN, IEC, MTO registration numbers, business address</td>
                  <td style={{ padding: '10px 12px' }}>Statutory compliance (Customs Act 1962, GST Act, PMLA), anti-fraud verification</td>
                  <td style={{ padding: '10px 12px' }}>Verified business badges public; underlying tax documents restricted to verified counterparties</td>
                  <td style={{ padding: '10px 12px' }}>7 Years (Mandatory statutory accounting/customs audit rule)</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>Freight Inquiry &amp; Auction Data</td>
                  <td style={{ padding: '10px 12px' }}>Origin/destination ports, container type (FCL/LCL), commodity, quotation values, bill of lading references</td>
                  <td style={{ padding: '10px 12px' }}>Marketplace operations, rate benchmarking, auction contract facilitation</td>
                  <td style={{ padding: '10px 12px' }}>Anonymized/aggregate rates published; specific shipment details visible only to auction participants</td>
                  <td style={{ padding: '10px 12px' }}>7 Years (Commercial contract limitation &amp; DGFT requirement)</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>Messages &amp; Communications</td>
                  <td style={{ padding: '10px 12px' }}>Direct message text, quotation notes, trade negotiation attachments</td>
                  <td style={{ padding: '10px 12px' }}>Facilitating commercial logistics contracts between connected counterparties</td>
                  <td style={{ padding: '10px 12px' }}>Private to participants of accepted connections, subject to platform access controls</td>
                  <td style={{ padding: '10px 12px' }}>Retained while connection active; purged 90 days after mutual deletion</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', fontWeight: 600 }}>Security &amp; Audit Logs</td>
                  <td style={{ padding: '10px 12px' }}>Hashed session tokens, IP address, user-agent, authentication timestamps, incident logs</td>
                  <td style={{ padding: '10px 12px' }}>Legitimate security interest, CERT-In compliance (Cyber Security Directions 2022)</td>
                  <td style={{ padding: '10px 12px' }}>Confidential internal security logs, access-restricted</td>
                  <td style={{ padding: '10px 12px' }}>180 Days (CERT-In statutory mandate for ICT logs)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2: Registration Privacy Notice */}
        <section id="sec-2" style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div style={iconBoxStyle}>
              <UserCheck size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>2. Registration Privacy Notice</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Presented during corporate account onboarding and profile provisioning</p>
            </div>
          </div>
          <p style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.6, margin: '0 0 10px' }}>
            When you register on FR8X, you are establishing a verified corporate membership. We require a valid corporate business email, designation, and company identity to prevent unauthorized commercial impersonation.
          </p>
          <ul style={{ paddingLeft: '20px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6, margin: 0 }}>
            <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Mandatory Fields:</strong> Corporate email, full name, mobile number, company name, designation, city, and country are required to create an active profile.</li>
            <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Optional Fields:</strong> Bio, profile avatar, statutory identifiers (GSTIN, IEC, PAN) may be furnished at registration or completed subsequently during KYC tier verification.</li>
            <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Contractual Agreement:</strong> Account registration concludes with mandatory digital acceptance of the <Link href="https://con.fr8x.in/terms" style={{ color: 'var(--accent-primary, #006B68)', fontWeight: 600, textDecoration: 'underline' }}>FR8X Master Terms of Service</Link>.</li>
          </ul>
        </section>

        {/* Section 3: Cookie & Local Storage Policy */}
        <section id="sec-3" style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div style={iconBoxStyle}>
              <Database size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>3. Cookie &amp; Similar Technologies Policy</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Audit of browser storage, sessions, and telemetry</p>
            </div>
          </div>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.6, margin: '0 0 12px' }}>
            FR8X does not use advertising cookies, cross-site behavioural trackers, or data-broker pixels. We use essential cookies needed to sign you in and keep the platform secure, functional browser storage for preferences and offline drafts, and a small number of third-party technologies from payment, hosting, font and image providers listed below. Because the cookies we set ourselves are essential to provide the service you request, we do not show a cookie consent banner; this section explains what is used and how you can control it.
          </p>
          <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', marginBottom: '12px' }}>
            <table className="table" style={{ width: '100%', textAlign: 'left', fontSize: 'var(--fr8x-font-size, 13px)', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--border-default, #D9DEE5)' }}>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Name / Pattern</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Provider</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Purpose</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Type</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Duration</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['sb-<project>-auth-token (and related Supabase auth cookies)', 'Supabase (first-party on our domain)', 'Keeps you signed in and refreshes your authentication session', 'Essential', 'Session / until sign-out or token expiry'],
                  ['fr8x_session', 'FR8X (first-party)', 'Platform session and security checks', 'Essential', 'Up to 2 hours'],
                  ['fr8x_godfather_session', 'FR8X (first-party)', 'Administrator session for authorised FR8X staff only', 'Essential', 'Session'],
                  ['Local storage preferences', 'FR8X (first-party, browser storage)', 'UI preferences such as theme, sidebar state and search filters', 'Functional', 'Until you clear browser storage'],
                  ['IndexedDB cache', 'FR8X (first-party, browser storage)', 'Offline drafts and cached directory/quotation data to improve performance', 'Functional', 'Until cleared by the app or your browser'],
                  ['Razorpay checkout cookies', 'Razorpay (third-party)', 'Payment processing, fraud prevention and checkout security when you pay', 'Essential for payments', 'Set by Razorpay; see Razorpay\u2019s cookie/privacy policy'],
                  ['Cloudflare cookies / Web Analytics beacon', 'Cloudflare (third-party)', 'Security, bot management, performance and aggregate usage measurement', 'Essential / functional', 'Set by Cloudflare; typically session to 30 minutes for analytics, security cookies may persist longer'],
                  ['Google Fonts (no cookie set by FR8X)', 'Google (third-party)', 'Font delivery; your IP address and browser details are sent to Google when fonts load', 'Functional', 'No FR8X cookie; Google may log the request'],
                  ['Unsplash images (no cookie set by FR8X)', 'Unsplash (third-party)', 'Images displayed on some pages; your IP address is sent to Unsplash when an image loads', 'Functional', 'No FR8X cookie; Unsplash may log the request'],
                ].map((row) => (
                  <tr key={row[0]} style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                    {row.map((cell, i) => (
                      <td key={i} style={{ padding: '10px 12px', fontWeight: i === 0 ? 600 : 400 }}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6, margin: '0 0 8px' }}>
            <strong style={{ color: 'var(--text-primary, #1F2937)' }}>About authentication cookies:</strong> Supabase authentication cookies are accessible to FR8X&rsquo;s own browser code by design, because the web app needs them to maintain your session. They are not HttpOnly cookies. They are protected by Secure and SameSite attributes and short-lived access tokens, and you should sign out on shared devices.
          </p>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6, margin: 0 }}>
            <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Your controls:</strong> you can block or delete cookies and site data in your browser settings, and clear local storage / IndexedDB at any time. Blocking essential cookies will prevent sign-in and some platform features from working. To withdraw consent for optional processing, or to object to any processing described here, use your account settings where available or email <code>privacy@fr8x.in</code> (see Section 6).
          </p>
        </section>

        {/* Section 4: Data Retention & Deletion Policy */}
        <section id="sec-4" style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div style={iconBoxStyle}>
              <Trash2 size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>4. Data Retention &amp; Deletion Policy</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Retention schedules and account deletion workflows</p>
            </div>
          </div>
          <p style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.6, margin: '0 0 12px' }}>
            FR8X does not retain personal or commercial data indefinitely. Retention periods below reflect applicable Indian commercial, tax, customs and cybersecurity requirements:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
            <div style={{ padding: '12px', borderLeft: '4px solid var(--accent-primary, #006B68)', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '0 8px 8px 0', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Statutory Tax &amp; Customs Records (7 Years):</strong> Invoices, shipping orders, bills of lading references, and GSTN/PAN records are preserved for 7 years pursuant to Section 36 of the Central Goods and Services Tax Act 2017 and Section 43 of the Indian Customs Act 1962.
            </div>
            <div style={{ padding: '12px', borderLeft: '4px solid #d97706', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '0 8px 8px 0', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Cybersecurity Logs (180 Days):</strong> In compliance with CERT-In directions under Section 70B of the Information Technology Act 2000, system access and authentication logs are retained for 180 days before deletion or anonymisation.
            </div>
            <div style={{ padding: '12px', borderLeft: '4px solid #059669', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '0 8px 8px 0', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Account Deletion Workflow:</strong> Members may initiate account closure via Settings or by submitting an authenticated request to <code>privacy@fr8x.in</code>. Personal profile fields, avatars, and direct messaging records are deleted within 30 days of verification, subject to mandatory statutory tax preservation.
            </div>
          </div>
        </section>

        {/* Section 5: Information Security & Data Protection Practices */}
        <section id="sec-5" style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div style={iconBoxStyle}>
              <Lock size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>5. Information Security &amp; Data Protection Practices</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Technical, organizational, and architectural safeguards</p>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '14px', background: 'var(--surface-secondary, #F9FAFB)' }}>
              <h4 style={{ fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={15} style={{ color: '#059669' }} /> Encryption in Transit &amp; At Rest
              </h4>
              <p style={{ color: 'var(--text-secondary, #64748B)', lineHeight: 1.5, margin: 0 }}>
                Connections to FR8X are encrypted in transit using TLS, with HSTS enabled. Data stored with our infrastructure providers is encrypted at rest by those providers. Passwords and one-time passcodes are handled using industry-standard hashing and are never stored in plain text by FR8X.
              </p>
            </div>
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '14px', background: 'var(--surface-secondary, #F9FAFB)' }}>
              <h4 style={{ fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Server size={15} style={{ color: 'var(--accent-primary, #006B68)' }} /> Access Controls &amp; Row-Level Security
              </h4>
              <p style={{ color: 'var(--text-secondary, #64748B)', lineHeight: 1.5, margin: 0 }}>
                We use authentication, role-based permissions and database access controls (including PostgreSQL Row Level Security where applicable) designed to limit each user to the data they are authorised to access.
              </p>
            </div>
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '14px', background: 'var(--surface-secondary, #F9FAFB)' }}>
              <h4 style={{ fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <AlertTriangle size={15} style={{ color: '#d97706' }} /> Upload Checks
              </h4>
              <p style={{ color: 'var(--text-secondary, #64748B)', lineHeight: 1.5, margin: 0 }}>
                Uploaded files are subject to type, size and security checks before they are made available to other users, and access to uploaded documents is restricted to authorised users.
              </p>
            </div>
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '14px', background: 'var(--surface-secondary, #F9FAFB)' }}>
              <h4 style={{ fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Eye size={15} style={{ color: '#7c3aed' }} /> Security Logging &amp; Log Minimisation
              </h4>
              <p style={{ color: 'var(--text-secondary, #64748B)', lineHeight: 1.5, margin: 0 }}>
                We keep security and audit logs to operate and protect the platform, limit access to those logs, and aim to avoid recording passwords, tokens and other secrets in logs.
              </p>
            </div>
          </div>
        </section>

        {/* Section 6: User Rights & Privacy Request Procedure */}
        <section id="sec-6" style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div style={iconBoxStyle}>
              <HelpCircle size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>6. User Rights &amp; Privacy Request Procedure</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Statutory data principal rights under Section 11–14 of DPDPA 2023</p>
            </div>
          </div>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.6, margin: '0 0 12px' }}>
            As a Data Principal under the Digital Personal Data Protection Act 2023, you have enforceable legal rights regarding your personal information:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginBottom: '12px' }}>
            <div style={{ padding: '12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Right to Access Summary:</strong> Request an auditable summary of personal data processed, identities of data fiduciaries/processors, and categories of data shared.
            </div>
            <div style={{ padding: '12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Right to Correction &amp; Erasure:</strong> Rectify inaccurate personal data or request deletion of data that has completed its designated statutory processing purpose.
            </div>
            <div style={{ padding: '12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Right of Grievance Redressal:</strong> You may raise a grievance with our Grievance Officer (contact below); we aim to acknowledge grievances within 72 hours.
            </div>
            <div style={{ padding: '12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Right to Withdraw Consent:</strong> Where we process your data based on consent, you may withdraw that consent at any time, as easily as you gave it, through your account settings where available or by emailing <code>privacy@fr8x.in</code>. Withdrawal does not affect processing already carried out, and some features may stop working if the data is needed to provide them. We may still retain data where the law requires it (see Section 4).
            </div>
            <div style={{ padding: '12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Right to Nominate:</strong> Designate a lawful representative to exercise rights on your behalf in the event of death or incapacity.
            </div>
          </div>
          <div style={{ padding: '14px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.55 }}>
            <strong>Privacy Contact &amp; Grievance Officer:</strong><br />
            Attn: Grievance Officer (Data Protection), FR8X Technology Private Limited<br />
            FR8X Technology Private Limited, Bandra Kurla Complex (BKC), Mumbai, Maharashtra 400051, India.<br />
            Direct Privacy Email: <code>privacy@fr8x.in</code> | Platform Support: <code>support@fr8x.in</code>
          </div>
        </section>

        {/* Section 7 to 12: Policies 7–12 */}
        <section id="sec-7" style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div>
            <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px' }}>7. User-Generated Content &amp; Acceptable Use Policy</h3>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: 0 }}>
              Users may not upload defamatory, deceptive, malicious, or unverified commercial rate content. Automated scraping, vulnerability scanning without authorization, multi-accounting, and rate manipulation are strictly prohibited and result in immediate account termination.
            </p>
          </div>

          <div id="sec-8" style={{ borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '16px' }}>
            <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px' }}>8. Third-Party Processors &amp; Data Sharing Disclosures</h3>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: '0 0 8px' }}>
              We share personal data with the service providers below only as needed to operate FR8X, under contracts that require them to protect the data and use it only for the services they provide to us. We do not sell personal data.
            </p>
            <ul style={{ paddingLeft: '20px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6, margin: '0 0 8px' }}>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Supabase</strong> — database, authentication and file storage. Account, profile, company/KYC, message and platform data.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Razorpay</strong> — payment processing. Name, contact details and transaction/payment data needed to process payments and prevent fraud. FR8X does not store full card details.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Nhost</strong> — GraphQL API hosting (Asia-Pacific, Mumbai region). Account and platform data processed through the API.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Vercel and Cloudflare</strong> — website hosting, content delivery, security and performance. IP address, browser/device details and request logs.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Transactional email providers (including ZeptoMail / SMTP email delivery)</strong> — one-time passcodes, security notices and account emails. Email address and message content.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Google Fonts</strong> — font delivery. IP address and browser details are sent to Google when fonts load.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Unsplash</strong> — images on some pages. IP address and browser details are sent to Unsplash when an image loads.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Exchange-rate data providers</strong> — currency conversion rates. No account data is shared; requests may include IP address.</li>
              <li><strong style={{ color: 'var(--text-primary, #1F2937)' }}>Cloudflare Web Analytics</strong> — aggregate, privacy-oriented usage measurement. Page views and technical details; not used for advertising.</li>
            </ul>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: 0 }}>
              <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Where data is processed:</strong> your data may be processed in India and in other countries where our providers operate (for example Singapore, the United States or the European Union for hosting, edge delivery, fonts and support). Cross-border transfers are made in accordance with Section 16 of the DPDPA 2023, unless a transfer is restricted by the Government of India, and subject to contractual safeguards with our providers.
            </p>
          </div>

          <div id="sec-9" style={{ borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '16px' }}>
            <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px' }}>9. Security Incident &amp; Data Breach Response Procedure</h3>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: 0 }}>
              If we become aware of a personal data breach, we will investigate and contain it, and notify the <strong style={{ color: 'var(--text-primary, #1F2937)' }}>Data Protection Board of India</strong>, affected users, and <strong style={{ color: 'var(--text-primary, #1F2937)' }}>CERT-In</strong> where required, within the timelines prescribed by applicable law (including CERT-In&rsquo;s reporting requirements for cybersecurity incidents).
            </p>
          </div>

          <div id="sec-10" style={{ borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '16px' }}>
            <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px' }}>10. Children &amp; Age Eligibility Notice</h3>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: 0 }}>
              FR8X is an exclusive B2B commercial logistics workspace. Individuals under 18 years of age are not permitted to register or conduct reverse auctions on the platform. We do not knowingly process data of minors.
            </p>
          </div>

          <div id="sec-11" style={{ borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '16px' }}>
            <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px' }}>11. Privacy Settings &amp; Communication Preferences</h3>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: 0 }}>
              Members can control presence broadcasts (online/offline indicator), directory searchability, and contact disclosure in their settings. Email addresses and mobile phone numbers remain shielded from unconnected members until a connection invitation is mutually accepted. You may withdraw consent for optional processing at any time in settings or by emailing <code>privacy@fr8x.in</code> (see Section 6).
            </p>
          </div>

          <div id="sec-12" style={{ borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '16px' }}>
            <h3 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: '0 0 6px' }}>12. Administrator &amp; Internal Data-Access Policy</h3>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.55, margin: 0 }}>
              FR8X personnel access production data only where needed for their role, following least-privilege principles and multi-factor authentication for administrative accounts. Administrative access is logged for security and accountability.
            </p>
          </div>
        </section>

        {/* Section 13: DPDPA mapping */}
        <section style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <div style={iconBoxStyle}>
              <Scale size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', margin: 0 }}>How this notice maps to DPDPA 2023</h2>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 0' }}>Summary of key DPDPA requirements and how FR8X addresses them</p>
            </div>
          </div>
          <div style={{ overflowX: 'auto', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px' }}>
            <table className="table" style={{ width: '100%', textAlign: 'left', fontSize: 'var(--fr8x-font-size, 13px)', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--border-default, #D9DEE5)' }}>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Statutory Clause</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Legal Requirement</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>Status</th>
                  <th style={{ padding: '10px 12px', fontWeight: 700 }}>How this is addressed</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>Section 5(1) DPDPA</td>
                  <td style={{ padding: '10px 12px' }}>Notice accompanying or preceding consent request with clear itemized purposes</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#059669', fontWeight: 600 }}>Implemented</span></td>
                  <td style={{ padding: '10px 12px' }}>Registration presents this notice and asks for acceptance before an account is created</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>Section 6 DPDPA</td>
                  <td style={{ padding: '10px 12px' }}>Consent must be free, specific, informed, unconditional, and unambiguous with clear affirmative action</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#059669', fontWeight: 600 }}>Implemented</span></td>
                  <td style={{ padding: '10px 12px' }}>Acceptance is by an affirmative action at registration; consent can be withdrawn as described in Section 6</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>Section 8(4) DPDPA</td>
                  <td style={{ padding: '10px 12px' }}>Reasonable security safeguards to prevent personal data breach</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#059669', fontWeight: 600 }}>Implemented</span></td>
                  <td style={{ padding: '10px 12px' }}>Access controls, encrypted connections, provider encryption at rest, upload checks and security logging (Section 5)</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>Section 8(6) DPDPA</td>
                  <td style={{ padding: '10px 12px' }}>Mandatory reporting of personal data breach to Data Protection Board and affected users</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--accent-primary, #006B68)', fontWeight: 600 }}>Operational SOP</span></td>
                  <td style={{ padding: '10px 12px' }}>Breach response procedure in Section 9, with notification within legally prescribed timelines</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>Section 8(7) DPDPA</td>
                  <td style={{ padding: '10px 12px' }}>Erase personal data upon purpose completion unless retention required by law</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#059669', fontWeight: 600 }}>Implemented</span></td>
                  <td style={{ padding: '10px 12px' }}>Account deletion workflow in Section 4; records the law requires us to keep are retained for the statutory period</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>Section 13 DPDPA</td>
                  <td style={{ padding: '10px 12px' }}>Appoint Grievance Officer with published contact details and redressal timeline</td>
                  <td style={{ padding: '10px 12px' }}><span style={{ padding: '2px 8px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#059669', fontWeight: 600 }}>Implemented</span></td>
                  <td style={{ padding: '10px 12px' }}>Grievance Officer contact published in Section 6; we aim to acknowledge within 72 hours</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Legal Disclaimer & Master Terms Link */}
        <div
          style={{
            background: 'var(--surface-secondary, #F9FAFB)',
            border: '1px solid var(--border-subtle, #E5E7EB)',
            borderRadius: '10px',
            padding: '20px',
            textAlign: 'center',
            fontSize: 'var(--fr8x-font-size, 13px)',
            color: 'var(--text-secondary, #64748B)',
          }}
        >
          <p style={{ margin: '0 0 8px' }}>
            This page is the current privacy and cookie policy of <strong style={{ color: 'var(--text-primary, #1F2937)' }}>FR8X Technology Private Limited</strong>.
            Commercial membership terms, auction rules, and liability limitations are independently governed by the{' '}
            <Link href="https://con.fr8x.in/terms" style={{ color: 'var(--accent-primary, #006B68)', fontWeight: 700, textDecoration: 'underline' }}>
              Master Terms of Service &amp; Commercial Agreement
            </Link>.
          </p>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: 0 }}>
            FR8X Technology Private Limited · Mumbai, Maharashtra, India · Privacy notice under DPDPA 2023 · Last updated 22 December 2026
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
