'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { CreditCard, Search, RefreshCw, CheckCircle2, AlertCircle, ShieldAlert } from 'lucide-react';
import { useToast } from '@/lib/context/ToastContext';

const STATUS_OPTIONS = [
  'all',
  'pending_payment',
  'pending_verification',
  'paid',
  'captured',
  'waived_promotional',
  'failed',
  'cancelled',
  'refunded',
  'disputed',
];

export default function GodfatherPaymentsPage() {
  const { toast } = useToast();
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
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
    void loadTransactions();
  }, [loadTransactions]);

  const handleReconcile = async (id: string, action: string) => {
    const reason = window.prompt(`Enter audit reason for "${action}" on transaction ${id}:`);
    if (!reason || !reason.trim()) return;
    setBusyId(id);
    try {
      const res = await fetch('/api/billing/transactions', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, reason: reason.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast(data?.error || 'Reconciliation failed.');
        return;
      }
      toast(`Transaction ${id} updated (${action}).`);
      await loadTransactions();
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (statusFilter !== 'all' && String(t.status || '').toLowerCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        String(t.order_id || '').toLowerCase().includes(q) ||
        String(t.payment_id || '').toLowerCase().includes(q) ||
        String(t.user_email || '').toLowerCase().includes(q) ||
        String(t.item_title || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, statusFilter, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-card" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Payment &amp; Reconciliation</h1>
          <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>
            Audit Razorpay orders, manual UTR verifications, refunds, disputes, and entitlement fulfillment.
          </p>
        </div>
        <button type="button" onClick={loadTransactions} className="gf-btn gf-btn-primary" style={{ fontSize: '11px' }}>
          <RefreshCw size={12} /> Refresh Ledger
        </button>
      </div>

      {/* Filters */}
      <div className="gf-card" style={{ padding: '12px 14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
          <input
            className="gf-input"
            placeholder="Search order ID, payment ID, UTR, or user email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', paddingLeft: '30px', fontSize: '12px' }}
          />
        </div>
        <select
          className="gf-input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ width: '200px', fontSize: '12px' }}
        >
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st === 'all' ? 'All Statuses' : st}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="gf-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="gf-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-default, #E5EAF0)', textAlign: 'left' }}>
                <th style={{ padding: '10px 12px' }}>Order / Payment Ref</th>
                <th style={{ padding: '10px 12px' }}>User</th>
                <th style={{ padding: '10px 12px' }}>Plan / Service</th>
                <th style={{ padding: '10px 12px' }}>Amount</th>
                <th style={{ padding: '10px 12px' }}>Gateway</th>
                <th style={{ padding: '10px 12px' }}>Status</th>
                <th style={{ padding: '10px 12px' }}>Reconciliation Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '20px', textAlign: 'center', color: '#64748B' }}>
                    {loading ? 'Loading transactions…' : 'No matching transactions found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id} style={{ borderBottom: '1px solid var(--border-subtle, #F1F5F9)' }}>
                    <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '11px' }}>
                      <div>{tx.order_id}</div>
                      {tx.payment_id && <div style={{ color: '#64748B' }}>{tx.payment_id}</div>}
                    </td>
                    <td style={{ padding: '9px 12px', fontSize: '11.5px' }}>{tx.user_email || tx.user_id || '—'}</td>
                    <td style={{ padding: '9px 12px', fontWeight: 600 }}>{tx.item_title || tx.plan_id || tx.item_type}</td>
                    <td style={{ padding: '9px 12px', fontWeight: 700 }}>{tx.currency} {Number(tx.amount || 0).toLocaleString('en-IN')}</td>
                    <td style={{ padding: '9px 12px' }}>{tx.gateway}</td>
                    <td style={{ padding: '9px 12px' }}>
                      <span className={`badge ${['paid', 'captured', 'waived_promotional'].includes(tx.status) ? 'green' : tx.status === 'pending_verification' || tx.status === 'pending_payment' ? 'amber' : 'red'}`} style={{ fontSize: '10.5px' }}>
                        {tx.status}
                      </span>
                    </td>
                    <td style={{ padding: '9px 12px' }}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {tx.status === 'pending_verification' && (
                          <button
                            type="button"
                            disabled={busyId === tx.id}
                            onClick={() => handleReconcile(tx.id, 'approve_manual_utr')}
                            className="gf-btn gf-btn-primary"
                            style={{ fontSize: '10.5px', padding: '3px 8px' }}
                          >
                            Verify UTR
                          </button>
                        )}
                        {['paid', 'captured'].includes(tx.status) && (
                          <button
                            type="button"
                            disabled={busyId === tx.id}
                            onClick={() => handleReconcile(tx.id, 'mark_refunded')}
                            className="gf-btn gf-btn-secondary"
                            style={{ fontSize: '10.5px', padding: '3px 8px' }}
                          >
                            Mark Refunded
                          </button>
                        )}
                        {['pending_payment', 'pending_verification'].includes(tx.status) && (
                          <button
                            type="button"
                            disabled={busyId === tx.id}
                            onClick={() => handleReconcile(tx.id, 'mark_cancelled')}
                            className="gf-btn gf-btn-secondary"
                            style={{ fontSize: '10.5px', padding: '3px 8px' }}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
