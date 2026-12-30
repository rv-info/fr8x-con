'use client';

import React from 'react';
import Link from 'next/link';
import { AUTHORITATIVE_SUBSCRIPTION_CATALOG } from '@/lib/billing/subscription-catalog';

const SUBSCRIPTION_PLAN_IDS = ['sub_trial', 'sub_pro', 'sub_premium', 'sub_enterprise'] as const;

interface ProfileSubscriptionSectionProps {
  currentPlan?: string;
}

export function ProfileSubscriptionSection({ currentPlan }: ProfileSubscriptionSectionProps) {
  const normalizedPlan = (currentPlan || 'trial').toLowerCase();

  return (
    <section className="card profile-subscription-card" aria-labelledby="profile-subscription-pricing">
      <div className="profile-subscription-head">
        <div>
          <h3 id="profile-subscription-pricing" className="profile-subscription-title">
            Subscription plans &amp; pricing
          </h3>
          <p className="profile-subscription-subtitle">
            FR8X platform access, billed for each 30-day term where applicable.
          </p>
        </div>
        <span className="badge blue">
          Current plan: {(currentPlan || 'trial').replaceAll('_', ' ').toUpperCase()}
        </span>
      </div>

      <div className="profile-subscription-grid">
        {SUBSCRIPTION_PLAN_IDS.map((planId) => {
          const plan = AUTHORITATIVE_SUBSCRIPTION_CATALOG[planId];
          const isCurrent = planId === `sub_${normalizedPlan === 'professional' ? 'pro' : normalizedPlan}`;
          return (
            <article key={plan.id} className={`profile-plan-card ${isCurrent ? 'is-current' : ''}`}>
              <div>
                <div className="profile-plan-card-head">
                  <strong className="profile-plan-name">{plan.title}</strong>
                  {isCurrent && <span className="profile-plan-current-badge">CURRENT</span>}
                </div>
                <div className="profile-plan-price">
                  ₹{plan.basePriceINR.toLocaleString('en-IN')}
                  <span className="profile-plan-term">
                    {' '}/ {plan.durationDays ? `${plan.durationDays} days` : 'custom'}
                  </span>
                </div>
                <p className="profile-plan-desc">{plan.description}</p>
              </div>

              {isCurrent ? (
                plan.id === 'sub_trial' || plan.basePriceINR === 0 ? (
                  <span
                    className="profile-plan-current-pill"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      height: '32px',
                      padding: '0 12px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-interactive)',
                      background: 'var(--bg-surface-3)',
                      color: 'var(--text-primary)',
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      fontWeight: 600,
                      letterSpacing: '0.03em',
                    }}
                  >
                    CURRENT PLAN
                  </span>
                ) : (
                  <Link
                    href={`/workspace/subscriptions?plan=${plan.id}`}
                    className="btn secondary sm profile-plan-action"
                  >
                    Manage Plan
                  </Link>
                )
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Subscription upgrades are temporarily unavailable."
                  className="btn primary sm profile-plan-action-disabled"
                >
                  Upgrade Subscription
                </button>
              )}
            </article>
          );
        })}
      </div>

      <p className="profile-subscription-footnote">
        Prices shown are the billing catalog’s INR base rates. Any promotional waiver or final checkout amount is shown before payment.
      </p>
    </section>
  );
}
