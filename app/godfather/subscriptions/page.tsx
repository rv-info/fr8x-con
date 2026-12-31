'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { RefreshCw, ArrowUpRight } from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
  formatEnterpriseINR,
} from '@/components/godfather/EnterpriseDataTable';

export default function GodfatherSubscriptionsPage() {
  const { users, companies } = useGodfatherData();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/transactions?scope=all', { credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const txByUserId = useMemo(() => {
    const map = new Map<string, any>();
    for (const tx of transactions) {
      if (tx.user_id && !map.has(tx.user_id)) map.set(tx.user_id, tx);
    }
    return map;
  }, [transactions]);

  const paidRevenueINR = useMemo(
    () =>
      transactions
        .filter((t) => ['paid', 'captured'].includes(String(t.status || '').toLowerCase()))
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
    [transactions]
  );

  const planCounts = useMemo(() => {
    const counts = { trial: 0, professional: 0, premium: 0, enterprise: 0 };
    for (const u of users || []) {
      const p = String((u as any).plan || 'trial').toLowerCase();
      if (p in counts) counts[p as keyof typeof counts]++;
      else counts.trial++;
    }
    return counts;
  }, [users]);

  const columns: EnterpriseColumn<any>[] = [
    {
      key: 'displayName',
      label: 'MEMBER',
      sortable: true,
      render: (u) => <strong style={{ color: '#0F172A' }}>{u.displayName || 'FR8X Member'}</strong>,
    },
    {
      key: 'email',
      label: 'EMAIL',
      sortable: true,
      render: (u) => <span style={{ color: '#475569' }}>{u.email}</span>,
    },
    {
      key: 'company',
      label: 'COMPANY',
      sortable: true,
      render: (u) => u.company || '—',
    },
    {
      key: 'plan',
      label: 'ACTIVE PLAN',
      align: 'center',
      sortable: true,
      render: (u) => (
        <span className="gf-badge gf-badge-blue" style={{ textTransform: 'uppercase' }}>
          {String(u.plan || 'trial')}
        </span>
      ),
    },
    {
      key: 'latestTx',
      label: 'LATEST TRANSACTION',
      exportValue: (u) => {
        const tx = txByUserId.get(u.uid);
        return tx ? `${tx.order_id} (${tx.amount})` : '—';
      },
      render: (u) => {
        const tx = txByUserId.get(u.uid);
        return tx ? (
          <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>
            {tx.order_id} ({formatEnterpriseINR(tx.amount)})
          </span>
        ) : (
          '—'
        );
      },
    },
    {
      key: 'txStatus',
      label: 'PAYMENT STATUS',
      align: 'center',
      exportValue: (u) => txByUserId.get(u.uid)?.status || 'none',
      render: (u) => {
        const tx = txByUserId.get(u.uid);
        if (!tx) return <span className="gf-badge gf-badge-gray">No Paid Tx</span>;
        const ok = ['paid', 'captured', 'waived_promotional'].includes(tx.status);
        return (
          <span className={`gf-badge ${ok ? 'gf-badge-green' : 'gf-badge-blue'}`}>
            {String(tx.status).toUpperCase()}
          </span>
        );
      },
    },
    {
      key: 'updatedAt',
      label: 'UPDATED',
      sortable: true,
      sortValue: (u) => new Date(txByUserId.get(u.uid)?.updated_at || u.updatedAt || 0).getTime(),
      render: (u) => formatEnterpriseDate(txByUserId.get(u.uid)?.updated_at || u.updatedAt),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-page-header">
        <div>
          <span className="gf-badge gf-badge-blue">COMMERCE &amp; ENTITLEMENTS</span>
          <h1 className="gf-page-title" style={{ marginTop: '4px' }}>Subscription Management</h1>
          <p className="gf-page-subtitle">
            Authoritative Supabase subscription &amp; entitlement registry across {users.length} users and {companies.length} organizations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link href="/godfather/payments" className="gf-btn gf-btn-secondary">
            Payment Reconciliation <ArrowUpRight size={13} />
          </Link>
          <button type="button" onClick={loadData} className="gf-btn gf-btn-primary">
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>VERIFIED REVENUE (INR)</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#0F4C81', marginTop: '4px' }}>
            {formatEnterpriseINR(paidRevenueINR)}
          </div>
        </div>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>ENTERPRISE / PREMIUM</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#16A34A', marginTop: '4px' }}>
            {planCounts.enterprise + planCounts.premium}
          </div>
        </div>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>PROFESSIONAL</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px' }}>{planCounts.professional}</div>
        </div>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>TRIAL ACCOUNTS</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px' }}>{planCounts.trial}</div>
        </div>
      </div>

      <EnterpriseDataTable
        data={users}
        columns={columns}
        getRowId={(u) => u.uid}
        searchPlaceholder="Search member, email, company, or UID..."
        filterOptions={[
          { label: 'Trial', value: 'trial', predicate: (u) => String(u.plan || 'trial').toLowerCase() === 'trial' },
          { label: 'Professional', value: 'professional', predicate: (u) => String(u.plan || '').toLowerCase() === 'professional' },
          { label: 'Premium', value: 'premium', predicate: (u) => String(u.plan || '').toLowerCase() === 'premium' },
          { label: 'Enterprise', value: 'enterprise', predicate: (u) => String(u.plan || '').toLowerCase() === 'enterprise' },
        ]}
        exportFilename="FR8X_Subscriptions_Directory"
        storageKey="gf_subscriptions"
        loading={loading}
        renderRowActions={() => (
          <Link href="/godfather/operations/users" className="gf-btn gf-btn-secondary" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}>
            Manage User →
          </Link>
        )}
      />
    </div>
  );
}
