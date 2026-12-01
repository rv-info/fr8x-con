'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Users,
  Building,
  CreditCard,
  Receipt,
  Gavel,
  ShieldAlert,
  MessageSquare,
  RefreshCw,
  ArrowUpRight,
  Search,
  Database,
  History,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';

export default function GodfatherCommandCentrePage() {
  const { users, companies, auctions, auditLogs, cases } = useGodfatherData();
  const { operator, environment } = useGodfatherAuth();

  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'commerce' | 'security'>('overview');
  const [search, setSearch] = useState('');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [securityStats, setSecurityStats] = useState({
    blockedAccountsCount: 0,
    securityEventsCount: 0,
    criticalEventsCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [lastSynced, setLastSynced] = useState('');

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [txRes, secRes] = await Promise.all([
        fetch('/api/billing/transactions?scope=all', { credentials: 'include' }).catch(() => null),
        fetch('/api/godfather/security', { credentials: 'include' }).catch(() => null),
      ]);
      const txJson = txRes && txRes.ok ? await txRes.json().catch(() => null) : null;
      if (txJson?.success && Array.isArray(txJson.transactions)) {
        setTransactions(txJson.transactions);
      }
      const secJson = secRes && secRes.ok ? await secRes.json().catch(() => null) : null;
      if (secJson?.success && secJson.stats) {
        setSecurityStats({
          blockedAccountsCount: Number(secJson.stats.blockedAccountsCount || 0),
          securityEventsCount: Number(secJson.stats.securityEventsCount || 0),
          criticalEventsCount: Number(secJson.stats.criticalEventsCount || 0),
        });
      }
      setLastSynced(new Date().toLocaleTimeString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const paidRevenueINR = useMemo(
    () =>
      transactions
        .filter((t) => ['paid', 'captured'].includes(String(t.status || '').toLowerCase()))
        .reduce((sum, t) => sum + (Number(t.amount) || 0), 0),
    [transactions]
  );

  const pendingPaymentsCount = useMemo(
    () =>
      transactions.filter((t) =>
        ['pending_payment', 'pending_verification', 'created'].includes(String(t.status || '').toLowerCase())
      ).length,
    [transactions]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users.slice(0, 25);
    return users
      .filter(
        (u: any) =>
          String(u.displayName || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q) ||
          String(u.company || '').toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [users, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Command Header */}
      <div className="gf-card" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>Godfather Command &amp; Control Centre</h1>
            <span className="badge blue" style={{ fontSize: '10px', fontWeight: 700 }}>{environment}</span>
          </div>
          <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: '#64748B' }}>
            Operator: <strong>{operator?.displayName || operator?.email}</strong> ({operator?.role}) · Authoritative Supabase Governance{lastSynced ? ` · Synced ${lastSynced}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link href="/godfather/subscriptions" className="gf-btn gf-btn-secondary" style={{ fontSize: '11px' }}>
            <CreditCard size={12} /> Subscriptions
          </Link>
          <Link href="/godfather/payments" className="gf-btn gf-btn-secondary" style={{ fontSize: '11px' }}>
            <Receipt size={12} /> Payments
          </Link>
          <Link href="/godfather/support" className="gf-btn gf-btn-secondary" style={{ fontSize: '11px' }}>
            <MessageSquare size={12} /> Support Desk
          </Link>
          <button type="button" onClick={refreshAll} className="gf-btn gf-btn-primary" style={{ fontSize: '11px' }}>
            <RefreshCw size={12} /> {loading ? 'Syncing…' : 'Sync'}
          </button>
        </div>
      </div>

      {/* Compact Real-Data KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
        <Link href="/godfather/operations/users" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: '10px', color: '#64748B', fontWeight: 700 }}>REGISTERED USERS</small>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{users.length}</div>
        </Link>
        <Link href="/godfather/operations/companies" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: '10px', color: '#64748B', fontWeight: 700 }}>COMPANIES</small>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{companies.length}</div>
        </Link>
        <Link href="/godfather/payments" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: '10px', color: '#64748B', fontWeight: 700 }}>VERIFIED REVENUE (INR)</small>
          <div style={{ fontSize: '20px', fontWeight: 800, color: '#1769AA', marginTop: '4px' }}>₹{paidRevenueINR.toLocaleString('en-IN')}</div>
        </Link>
        <Link href="/godfather/payments" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: '10px', color: '#64748B', fontWeight: 700 }}>PENDING PAYMENTS</small>
          <div style={{ fontSize: '20px', fontWeight: 800, color: pendingPaymentsCount > 0 ? '#D97706' : '#16A34A', marginTop: '4px' }}>{pendingPaymentsCount}</div>
        </Link>
        <Link href="/godfather/operations/auctions" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: '10px', color: '#64748B', fontWeight: 700 }}>AUCTIONS</small>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{auctions.length}</div>
        </Link>
        <Link href="/godfather/support" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: '10px', color: '#64748B', fontWeight: 700 }}>SUPPORT &amp; CASES</small>
          <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{cases.length}</div>
        </Link>
      </div>

      {/* Workspace Tabs */}
      <div className="gf-card" style={{ padding: '8px 12px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {(
            [
              ['overview', 'Overview & Audit Stream'],
              ['users', 'Users & Organizations'],
              ['commerce', 'Subscriptions & Ledger'],
              ['security', 'Security & System Health'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={activeTab === key ? 'gf-btn gf-btn-primary' : 'gf-btn gf-btn-secondary'}
              style={{ fontSize: '11.5px', padding: '5px 12px' }}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '220px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
          <input
            className="gf-input"
            placeholder="Quick filter…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ paddingLeft: '30px', fontSize: '11.5px', width: '100%' }}
          />
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
          <div className="gf-card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ fontSize: '13px' }}>Recent Audit Trail</strong>
              <Link href="/godfather/platform/audit" style={{ fontSize: '11px', color: '#1769AA' }}>Full Ledger →</Link>
            </div>
            {auditLogs.length === 0 ? (
              <p style={{ fontSize: '11.5px', color: '#64748B', margin: 0 }}>No audit entries recorded in current session.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {auditLogs.slice(0, 8).map((log: any) => (
                  <div key={log.id} style={{ fontSize: '11.5px', borderBottom: '1px solid #F1F5F9', paddingBottom: '6px' }}>
                    <div style={{ fontWeight: 600 }}>{log.action || 'AUDIT_EVENT'}</div>
                    <div style={{ color: '#64748B', fontSize: '11px' }}>
                      {log.actorEmail || log.actorName || 'System'} · {log.timestamp ? new Date(log.timestamp).toLocaleString() : '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="gf-card" style={{ padding: '14px 16px' }}>
            <strong style={{ fontSize: '13px', display: 'block', marginBottom: '10px' }}>Command Modules</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', fontSize: '11.5px' }}>
              <Link href="/godfather/operations/rates" className="gf-btn gf-btn-secondary">Rates &amp; i-Rate Matrix</Link>
              <Link href="/godfather/trust-safety/nexus" className="gf-btn gf-btn-secondary">Nexus &amp; Reviews</Link>
              <Link href="/godfather/operations/auctions" className="gf-btn gf-btn-secondary">Reverse Auctions</Link>
              <Link href="/godfather/operations/jobs" className="gf-btn gf-btn-secondary">Jobs Board</Link>
              <Link href="/godfather/security/data-health" className="gf-btn gf-btn-secondary">Database Health</Link>
              <Link href="/godfather/platform/config" className="gf-btn gf-btn-secondary">System Config</Link>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="gf-card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="gf-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E5EAF0', textAlign: 'left' }}>
                <th style={{ padding: '9px 12px' }}>User</th>
                <th style={{ padding: '9px 12px' }}>Company</th>
                <th style={{ padding: '9px 12px' }}>Role</th>
                <th style={{ padding: '9px 12px' }}>Plan</th>
                <th style={{ padding: '9px 12px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((u: any) => (
                <tr key={u.uid} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '8px 12px' }}>
                    <div style={{ fontWeight: 600 }}>{u.displayName || 'Member'}</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>{u.email}</div>
                  </td>
                  <td style={{ padding: '8px 12px' }}>{u.company || '—'}</td>
                  <td style={{ padding: '8px 12px' }}>{u.role || 'user'}</td>
                  <td style={{ padding: '8px 12px', textTransform: 'uppercase' }}>{u.plan || 'trial'}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <Link href="/godfather/operations/users" style={{ fontSize: '11px', color: '#1769AA' }}>Manage →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'commerce' && (
        <div className="gf-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <strong style={{ fontSize: '13px' }}>Recent Transactions ({transactions.length})</strong>
            <Link href="/godfather/payments" className="gf-btn gf-btn-primary" style={{ fontSize: '11px' }}>
              Open Payment Reconciliation →
            </Link>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="gf-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E5EAF0', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px' }}>Order ID</th>
                  <th style={{ padding: '8px 10px' }}>User</th>
                  <th style={{ padding: '8px 10px' }}>Item</th>
                  <th style={{ padding: '8px 10px' }}>Amount</th>
                  <th style={{ padding: '8px 10px' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 12).map((tx) => (
                  <tr key={tx.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '8px 10px', fontFamily: 'monospace', fontSize: '11px' }}>{tx.order_id}</td>
                    <td style={{ padding: '8px 10px' }}>{tx.user_email || tx.user_id || '—'}</td>
                    <td style={{ padding: '8px 10px' }}>{tx.item_title || tx.plan_id}</td>
                    <td style={{ padding: '8px 10px', fontWeight: 700 }}>{tx.currency} {Number(tx.amount || 0).toLocaleString('en-IN')}</td>
                    <td style={{ padding: '8px 10px' }}>{tx.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
          <div className="gf-card" style={{ padding: '14px' }}>
            <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>BLOCKED ACCOUNTS</small>
            <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{securityStats.blockedAccountsCount}</div>
            <Link href="/godfather/security/blocked-accounts" style={{ fontSize: '11px', color: '#1769AA' }}>Inspect →</Link>
          </div>
          <div className="gf-card" style={{ padding: '14px' }}>
            <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>SECURITY EVENTS</small>
            <div style={{ fontSize: '20px', fontWeight: 800, marginTop: '4px' }}>{securityStats.securityEventsCount}</div>
            <Link href="/godfather/security/events" style={{ fontSize: '11px', color: '#1769AA' }}>Stream →</Link>
          </div>
          <div className="gf-card" style={{ padding: '14px' }}>
            <small style={{ fontSize: '10.5px', color: '#64748B', fontWeight: 700 }}>CRITICAL ALERTS</small>
            <div style={{ fontSize: '20px', fontWeight: 800, color: securityStats.criticalEventsCount > 0 ? '#DC2626' : '#16A34A', marginTop: '4px' }}>
              {securityStats.criticalEventsCount}
            </div>
            <Link href="/godfather/security/data-health" style={{ fontSize: '11px', color: '#1769AA' }}>Data Health →</Link>
          </div>
        </div>
      )}
    </div>
  );
}
