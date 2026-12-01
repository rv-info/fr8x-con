'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  Search,
  RefreshCw,
  ShieldCheck,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { AUTHORITATIVE_SUBSCRIPTION_CATALOG } from '@/lib/billing/subscription-catalog';

export default function GodfatherSubscriptionsPage() {
  const { users, companies } = useGodfatherData();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');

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

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users || []).filter((u: any) => {
      const plan = String(u.plan || 'trial').toLowerCase();
      if (planFilter !== 'all' && plan !== planFilter) return false;
      if (!q) return true;
      return (
        String(u.displayName || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.company || '').toLowerCase().includes(q) ||
        String(u.uid || '').toLowerCase().includes(q)
      );
    });
  }, [users, search, planFilter]);

  const paidRevenueINR = useMemo(() => {
    return transactions
      .filter((t) => ['paid', 'captured'].includes(String(t.status || '').toLowerCase()))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [transactions]);

  const planCounts = useMemo(() => {
    const counts = { trial: 0, professional: 0, premium: 0, enterprise: 0 };
    for (const u of users || []) {
      const p = String((u as any).plan || 'trial').toLowerCase();
      if (p in counts) counts[p as keyof typeof counts]++;
      else counts.trial++;
    }
    return counts;
  }, [users]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Header */}
      <div className="gf-card" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Subscription Management</h1>
          <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-secondary, #64748B)' }}>
            Authoritative Supabase subscription &amp; entitlement registry across {users.length} users and {companies.length} organizations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link href="/godfather/payments" className="gf-btn gf-btn-secondary" style={{ fontSize: '11px' }}>
            Payment Reconciliation <ArrowUpRight size={12} />
          </Link>
          <button type="button" onClick={loadData} className="gf-btn gf-btn-primary" style={{ fontSize: '11px' }}>
            <RefreshCw size={12} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>VERIFIED REVENUE (INR)</small>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#1769AA', marginTop: '4px' }}>₹{paidRevenueINR.toLocaleString('en-IN')}</div>
        </div>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>ENTERPRISE / PREMIUM</small>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#16A34A', marginTop: '4px' }}>{planCounts.enterprise + planCounts.premium}</div>
        </div>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>PROFESSIONAL</small>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{planCounts.professional}</div>
        </div>
        <div className="gf-card" style={{ padding: '12px 14px' }}>
          <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>TRIAL ACCOUNTS</small>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{planCounts.trial}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="gf-card" style={{ padding: '12px 14px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
          <input
            className="gf-input"
            placeholder="Search user, email, company, or UID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', paddingLeft: '30px', fontSize: '12px' }}
          />
        </div>
        <select
          className="gf-input"
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          style={{ width: '180px', fontSize: '12px' }}
        >
          <option value="all">All Plans</option>
          <option value="trial">Trial</option>
          <option value="professional">Professional</option>
          <option value="premium">Premium</option>
          <option value="enterprise">Enterprise</option>
        </select>
      </div>

      {/* Table */}
      <div className="gf-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="gf-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-default, #E5EAF0)', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px' }}>Member / Email</th>
                <th style={{ padding: '10px 12px' }}>Company</th>
                <th style={{ padding: '10px 12px' }}>Active Plan</th>
                <th style={{ padding: '10px 12px' }}>Latest Transaction</th>
                <th style={{ padding: '10px 12px' }}>Payment Status</th>
                <th style={{ padding: '10px 12px' }}>Updated</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.slice(0, 50).map((u: any) => {
                const latestTx = txByUserId.get(u.uid);
                const planKey = String(u.plan || 'trial').toLowerCase();
                return (
                  <tr key={u.uid} style={{ borderBottom: '1px solid var(--border-subtle, #F1F5F9)' }}>
                    <td style={{ padding: '9px 12px' }}>
                      <div style={{ fontWeight: 600 }}>{u.displayName || 'FR8X Member'}</div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>{u.email}</div>
                    </td>
                    <td style={{ padding: '9px 12px' }}>{u.company || '—'}</td>
                    <td style={{ padding: '9px 12px' }}>
                      <span className="badge blue" style={{ fontSize: '10.5px', textTransform: 'uppercase' }}>{planKey}</span>
                    </td>
                    <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '11px' }}>
                      {latestTx ? `${latestTx.order_id} (${latestTx.currency} ${latestTx.amount})` : '—'}
                    </td>
                    <td style={{ padding: '9px 12px' }}>
                      {latestTx ? (
                        <span className={`badge ${['paid', 'captured', 'waived_promotional'].includes(latestTx.status) ? 'green' : latestTx.status === 'pending_verification' || latestTx.status === 'pending_payment' ? 'amber' : 'red'}`} style={{ fontSize: '10.5px' }}>
                          {latestTx.status}
                        </span>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#64748B' }}>No paid tx</span>
                      )}
                    </td>
                    <td style={{ padding: '9px 12px', fontSize: '11px', color: '#64748B' }}>
                      {latestTx?.updated_at ? new Date(latestTx.updated_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {loading && <div style={{ padding: '12px', fontSize: '11.5px', color: '#64748B' }}>Syncing subscription ledger…</div>}
      </div>
    </div>
  );
}
