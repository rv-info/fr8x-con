'use client';

/**
 * components/people/RecommendedSection.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * "People You May Know" Recommendations Component
 * Displays explainable connection suggestions based on mutuals & trade lanes.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, MapPin, Building2, Users } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { ConnectionButton, ConnectionStatus } from './ConnectionButton';
import { isKycApproved } from '@/lib/trust-kyc';

export interface RecommendedMember {
  id: string;
  full_name: string;
  display_name: string;
  headline: string;
  company: string;
  location: string;
  avatar_url: string | null;
  is_verified: boolean;
  kyc_status?: string | null;
  has_golden_tick: boolean;
  mutual_count: number;
  score: number;
  primary_reason: string;
  connection_status: ConnectionStatus;
}

export function RecommendedSection() {
  const [recommendations, setRecommendations] = useState<RecommendedMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/people/recommendations?limit=4')
      .then(async (res) => {
        if (!res.ok) return [];
        const data = await res.json();
        return (data.data || []) as RecommendedMember[];
      })
      .then((recs) => setRecommendations(recs))
      .catch(() => setRecommendations([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '12px' }} aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="fr8x-skeleton-shimmer" style={{ height: '92px', borderRadius: '8px', border: '1px solid #E8E8E8' }} />
        ))}
      </div>
    );
  }

  if (recommendations.length === 0) {
    return (
      <div
        style={{
          padding: '24px 16px',
          textAlign: 'center',
          border: '1px solid var(--fr8x-hairline, #E8E8E8)',
          borderRadius: '8px',
          background: 'var(--bg-surface, #FFFFFF)',
          color: 'var(--text-secondary, #666666)',
          fontSize: 'var(--fr8x-font-size, 13px)',
        }}
      >
        <p style={{ margin: '0 0 8px', fontWeight: 600, color: 'var(--text-primary, #333333)' }}>
          No corridor recommendations yet
        </p>
        <p style={{ margin: 0 }}>
          Add your active trade lanes in your profile or browse members in Discover to build your network.
        </p>
      </div>
    );
  }

  return (
    <section className="people-recommended-section" aria-label="Recommended professionals">
      <div className="people-recommended-header" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <Sparkles size={16} style={{ color: 'var(--accent-primary, #006B68)' }} aria-hidden="true" />
        <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, margin: 0, color: 'var(--text-primary, #1F2937)' }}>People You May Know</h2>
      </div>

      <div
        className="people-recommended-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        {recommendations.map((person) => (
          <div
            key={person.id}
            className="person-card"
            style={{
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
              background: 'var(--surface-primary, #FFFFFF)',
              border: '1px solid var(--border-subtle, #E5E7EB)',
              borderRadius: '8px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <UserAvatar
                  name={person.full_name}
                  avatarUrl={person.avatar_url ?? undefined}
                  companyLogoUrl={(person as any).company_logo_url || (person as any).companyLogoUrl || undefined}
                  companyName={(person as any).company_name || person.company || undefined}
                  size={44}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Link
                    href={`/network/${person.id}`}
                    style={{ fontWeight: 600, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', textDecoration: 'none', lineHeight: 1.35, letterSpacing: '-0.005em' }}
                  >
                    {person.full_name}
                    {person.has_golden_tick && isKycApproved(person.kyc_status) && (
                      <span className="golden-tick-badge" title="Golden Tick" style={{ marginLeft: 4, color: 'var(--text-primary, #1F2937)' }}>★</span>
                    )}
                    {isKycApproved(person.kyc_status) && !person.has_golden_tick && (
                      <span className="verified-badge" title="Verified" style={{ marginLeft: 4, color: 'var(--accent-primary, #006B68)' }}>✓</span>
                    )}
                  </Link>
                  {person.headline && (
                    <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '2px 0 4px', lineHeight: 1.4 }}>
                      {person.headline}
                    </p>
                  )}
                  {person.location && (
                    <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.25rem', lineHeight: 1.3 }}>
                      <MapPin size={11} aria-hidden="true" style={{ color: 'var(--text-secondary, #64748B)' }} /> {person.location}
                    </p>
                  )}
                </div>
              </div>

              {/* Explainable recommendation badge */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 500,
                  padding: '3px 8px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--surface-elevated, #F8FAFC)',
                  color: 'var(--text-primary, #1F2937)',
                  border: '1px solid var(--border-subtle, #E5E7EB)',
                  marginBottom: '0.75rem',
                  lineHeight: 1,
                }}
              >
                <Users size={11} aria-hidden="true" style={{ color: 'var(--accent-primary, #006B68)' }} />
                <span>{person.primary_reason}</span>
              </div>
            </div>

            <ConnectionButton
              targetId={person.id}
              initialStatus={person.connection_status}
              size="sm"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
