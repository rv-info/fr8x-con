'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  Receipt,
  MessageSquare,
  RefreshCw,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
  formatEnterpriseINR,
} from '@/components/godfather/EnterpriseDataTable';

export default function GodfatherCommandCentrePage() {
  const { users, companies, auctions, cases } = useGodfatherData();
  const { operator, environment } = useGodfatherAuth();
  const openReportsCount = (cases || []).filter((c: any) => c.status !== 'resolved' && c.status !== 'closed').length;

  const [activeTab, setActiveTab] = useState<'activity' | 'users' | 'companies' | 'commerce'>('activity');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [dbAuditLogs, setDbAuditLogs] = useState<any[]>([]);
  const [dbAuditTotal, setDbAuditTotal] = useState(0);
  const [auditError, setAuditError] = useState<string | null>(null);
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
      const [txRes, secRes, auditRes] = await Promise.all([
        fetch('/api/billing/transactions?scope=all', { credentials: 'include' }).catch(() => null),
        fetch('/api/godfather/security', { credentials: 'include' }).catch(() => null),
        fetch('/api/godfather/records?table=audit_logs&limit=8', { credentials: 'include' }).catch(() => null),
      ]);
      const txJson = txRes && txRes.ok ? await txRes.json().catch(() => null) : null;
      if (txJson?.success && Array.isArray(txJson.transactions)) {
        setTransactions(txJson.transactions);
      }
      const secJson = secRes && secRes.ok ? await secRes.json().catch(() => null) : null;
      if (secJson?.success && secJson.summary) {
        setSecurityStats({
          blockedAccountsCount: Number(secJson.summary.blockedAccountsCount || 0),
          securityEventsCount: Number(secJson.summary.securityEventsCount || 0),
          criticalEventsCount: Number(secJson.summary.criticalEventsCount || 0),
        });
      }
      const auditJson = auditRes && auditRes.ok ? await auditRes.json().catch(() => null) : null;
      if (auditJson?.success && Array.isArray(auditJson.records)) {
        setDbAuditLogs(auditJson.records);
        setDbAuditTotal(Number(auditJson.total) || 0);
        setAuditError(null);
      } else {
        setAuditError(auditJson?.error || 'Could not load the Supabase audit stream.');
      }
      setLastSynced(new Date().toLocaleTimeString('en-IN', { hour12: false }));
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

  const mergedActivities = dbAuditLogs;

  const activityColumns: EnterpriseColumn<any>[] = [
    {
      key: 'id',
      label: 'ACTIVITY ID',
      width: '120px',
      sortable: true,
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)', color: '#475569' }}>{String(r.id || '').slice(0, 12)}</span>,
    },
    {
      key: 'created_at',
      label: 'DATE & TIME',
      sortable: true,
      sortValue: (r) => new Date(r.created_at || 0).getTime(),
      exportValue: (r) => r.created_at || '',
      render: (r) => <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', whiteSpace: 'nowrap' }}>{formatEnterpriseDate(r.created_at)}</span>,
    },
    {
      key: 'action',
      label: 'ACTIVITY TYPE',
      sortable: true,
      render: (r) => (
        <span className="gf-badge gf-badge-blue" style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          {r.action || 'EVENT'}
        </span>
      ),
    },
    {
      key: 'target_entity',
      label: 'MODULE',
      sortable: true,
      render: (r) => <span style={{ fontWeight: 600, color: '#1E293B' }}>{r.target_entity || r.entity || 'system'}</span>,
    },
    {
      key: 'target_id',
      label: 'RECORD REF',
      sortable: true,
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{r.target_id || r.entity_id || '—'}</span>,
    },
    {
      key: 'actor',
      label: 'ADMIN / ACTOR',
      exportValue: (r) => r.new_data?.email || r.new_data?.deletedBy || r.new_data?.updatedBy || r.actor_uid || 'System',
      render: (r) => (
        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#334155' }}>
          {r.new_data?.email || r.new_data?.deletedBy || r.new_data?.updatedBy || r.actor_uid || 'System'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: () => <span className="gf-badge gf-badge-green">RECORDED</span>,
    },
  ];

  const userColumns: EnterpriseColumn<any>[] = [
    {
      key: 'displayName',
      label: 'OPERATOR',
      sortable: true,
      render: (u) => <strong style={{ color: '#0F172A' }}>{u.displayName || 'Member'}</strong>,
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
      key: 'role',
      label: 'ROLE',
      sortable: true,
      render: (u) => <span className="gf-badge gf-badge-gray" style={{ fontFamily: 'monospace' }}>{u.role || 'user'}</span>,
    },
    {
      key: 'plan',
      label: 'PLAN',
      sortable: true,
      render: (u) => <span style={{ textTransform: 'uppercase', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)' }}>{u.plan || 'trial'}</span>,
    },
    {
      key: 'isVerified',
      label: 'VERIFICATION',
      align: 'center',
      sortable: true,
      sortValue: (u) => (u.isVerified ? 1 : 0),
      render: (u) => (
        <span className={`gf-badge ${u.isVerified ? 'gf-badge-green' : 'gf-badge-gray'}`}>
          {u.isVerified ? 'Verified' : 'Pending'}
        </span>
      ),
    },
  ];

  const companyColumns: EnterpriseColumn<any>[] = [
    {
      key: 'legalName',
      label: 'LEGAL ENTITY',
      sortable: true,
      render: (c) => (
        <div>
          <div style={{ fontWeight: 700 }}>{c.legalName || c.name}</div>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontFamily: 'monospace' }}>{c.companyId || c.id}</div>
        </div>
      ),
    },
    {
      key: 'city',
      label: 'LOCATION',
      sortable: true,
      render: (c) => [c.city, c.country].filter(Boolean).join(', ') || '—',
    },
    {
      key: 'gstn',
      label: 'GSTIN / TAX ID',
      sortable: true,
      render: (c) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{c.gstn || c.gstin || '—'}</span>,
    },
    {
      key: 'status',
      label: 'KYC STATUS',
      align: 'center',
      sortable: true,
      render: (c) => (
        <span className={`gf-badge ${c.status === 'verified' ? 'gf-badge-green' : 'gf-badge-blue'}`}>
          {String(c.status || 'pending').toUpperCase()}
        </span>
      ),
    },
  ];

  const txColumns: EnterpriseColumn<any>[] = [
    {
      key: 'order_id',
      label: 'ORDER ID',
      sortable: true,
      render: (tx) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{tx.order_id}</span>,
    },
    {
      key: 'user_email',
      label: 'USER',
      sortable: true,
      render: (tx) => tx.user_email || tx.user_id || '—',
    },
    {
      key: 'item_title',
      label: 'ITEM / PLAN',
      sortable: true,
      render: (tx) => tx.item_title || tx.plan_id || '—',
    },
    {
      key: 'amount',
      label: 'AMOUNT',
      align: 'right',
      sortable: true,
      sortValue: (tx) => Number(tx.amount || 0),
      render: (tx) => <strong>{formatEnterpriseINR(tx.amount)}</strong>,
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      sortable: true,
      render: (tx) => (
        <span className={`gf-badge ${['paid', 'captured'].includes(String(tx.status).toLowerCase()) ? 'gf-badge-green' : 'gf-badge-gray'}`}>
          {String(tx.status || 'created').toUpperCase()}
        </span>
      ),
    },
    {
      key: 'created_at',
      label: 'DATE',
      sortable: true,
      render: (tx) => formatEnterpriseDate(tx.created_at),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Command Header */}
      <div className="gf-card" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} style={{ color: '#0F4C81' }} />
            <h1 className="gf-page-title">Godfather Command &amp; Control Centre</h1>
            <span className="gf-badge gf-badge-blue">{environment}</span>
          </div>
          <p className="gf-page-subtitle">
            Operator: <strong>{operator?.displayName || operator?.email}</strong> ({operator?.role}) · Authoritative Supabase Governance
            {lastSynced ? ` · Synced ${lastSynced}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link href="/godfather/subscriptions" className="gf-btn gf-btn-secondary">
            <CreditCard size={13} /> Subscriptions
          </Link>
          <Link href="/godfather/payments" className="gf-btn gf-btn-secondary">
            <Receipt size={13} /> Payments
          </Link>
          <Link href="/godfather/support" className="gf-btn gf-btn-secondary">
            <MessageSquare size={13} /> Support Desk
          </Link>
          <button type="button" onClick={refreshAll} className="gf-btn gf-btn-primary">
            <RefreshCw size={13} /> {loading ? 'Syncing…' : 'Sync Live DB'}
          </button>
        </div>
      </div>

      {/* Compact Real-Data KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px' }}>
        <Link href="/godfather/operations/users" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>REGISTERED USERS</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px', color: '#0F172A' }}>{users.length}</div>
        </Link>
        <Link href="/godfather/operations/companies" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>COMPANIES</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px', color: '#0F172A' }}>{companies.length}</div>
        </Link>
        <Link href="/godfather/payments" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>VERIFIED REVENUE</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#0F4C81', marginTop: '4px' }}>{formatEnterpriseINR(paidRevenueINR)}</div>
        </Link>
        <Link href="/godfather/payments" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>PENDING PAYMENTS</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: pendingPaymentsCount > 0 ? '#D97706' : '#16A34A', marginTop: '4px' }}>{pendingPaymentsCount}</div>
        </Link>
        <Link href="/godfather/operations/auctions" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>AUCTIONS</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px', color: '#0F172A' }}>{auctions.length}</div>
        </Link>
        <Link href="/godfather/support" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>SUPPORT CASES</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px', color: '#0F172A' }}>{openReportsCount}</div>
        </Link>
        <Link href="/godfather/security/events" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>SECURITY EVENTS</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px', color: '#0F172A' }}>{securityStats.securityEventsCount}</div>
        </Link>
        <Link href="/godfather/platform/audit" className="gf-card" style={{ padding: '12px 14px', textDecoration: 'none', color: 'inherit' }}>
          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontWeight: 700 }}>AUDIT ENTRIES</small>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '4px', color: '#0F172A' }}>{dbAuditTotal}</div>
        </Link>
      </div>

      {/* Workspace Tab Switcher */}
      <div className="gf-card" style={{ padding: '8px 12px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {(
            [
              ['activity', `Activity & Audit Stream (${mergedActivities.length})`],
              ['users', `Users Directory (${users.length})`],
              ['companies', `Companies Registry (${companies.length})`],
              ['commerce', `Payments & Ledger (${transactions.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={activeTab === key ? 'gf-btn gf-btn-primary' : 'gf-btn gf-btn-secondary'}
            >
              {label}
            </button>
          ))}
        </div>

        <Link href="/godfather/platform/audit" className="gf-btn gf-btn-secondary">
          <span>Full Audit Ledger</span>
          <ArrowUpRight size={13} />
        </Link>
      </div>

      {/* Excel-like Tabular Workspace */}
      {activeTab === 'activity' && (
        <EnterpriseDataTable
          title="Chronological Activity & Audit Stream"
          subtitle="Immutable Supabase audit trail across authentication, user governance, billing, and records."
          data={mergedActivities}
          columns={activityColumns}
          getRowId={(r) => String(r.id || Math.random())}
          searchPlaceholder="Search activity ID, action, module, actor email..."
          exportFilename="FR8X_Command_Activity"
          storageKey="gf_cmd_activity"
          loading={loading}
          error={auditError}
          emptyMessage="No audit events have been recorded yet."
          renderExpandedRow={(r) => (
            <pre style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: 'monospace', color: '#1E293B', whiteSpace: 'pre-wrap' }}>
              {JSON.stringify(r.new_data || r, null, 2)}
            </pre>
          )}
        />
      )}

      {activeTab === 'users' && (
        <EnterpriseDataTable
          title="Users & Profiles Quick Directory"
          subtitle="Click Manage to verify, block, edit, or remove user records."
          data={users}
          columns={userColumns}
          getRowId={(u) => u.uid}
          searchPlaceholder="Search users by name, email, company, role..."
          exportFilename="FR8X_Users_Summary"
          storageKey="gf_cmd_users"
          renderRowActions={() => (
            <Link href="/godfather/operations/users" className="gf-btn gf-btn-secondary" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}>
              Manage →
            </Link>
          )}
        />
      )}

      {activeTab === 'companies' && (
        <EnterpriseDataTable
          title="Companies & Corporate KYC Registry"
          subtitle="Live corporate entities from Supabase PostgreSQL."
          data={companies}
          columns={companyColumns}
          getRowId={(c) => c.companyId || String(c.legalName || '')}
          searchPlaceholder="Search companies by legal name, city, GSTIN..."
          exportFilename="FR8X_Companies_Summary"
          storageKey="gf_cmd_companies"
          renderRowActions={() => (
            <Link href="/godfather/operations/companies" className="gf-btn gf-btn-secondary" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}>
              Manage →
            </Link>
          )}
        />
      )}

      {activeTab === 'commerce' && (
        <EnterpriseDataTable
          title="Payments & Subscription Ledger"
          subtitle="Authoritative Razorpay / billing transaction records."
          data={transactions}
          columns={txColumns}
          getRowId={(tx) => String(tx.id || tx.order_id)}
          searchPlaceholder="Search order ID, user email, item, status..."
          exportFilename="FR8X_Transactions_Summary"
          storageKey="gf_cmd_tx"
          loading={loading}
          renderRowActions={() => (
            <Link href="/godfather/payments" className="gf-btn gf-btn-secondary" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}>
              Reconcile →
            </Link>
          )}
        />
      )}
    </div>
  );
}
