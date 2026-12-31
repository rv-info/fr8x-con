'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Archive } from 'lucide-react';
import { useToast } from '@/lib/context/ToastContext';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
  formatEnterpriseINR,
} from '@/components/godfather/EnterpriseDataTable';

const STATUS_OPTIONS = [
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

  const handleArchiveTransaction = async (tx: any) => {
    const reason = window.prompt(`Archive financial record ${tx.order_id}? (Financial records are archived, not erased). Enter reason:`);
    if (!reason || !reason.trim()) return;
    setBusyId(tx.id);
    try {
      const res = await fetch('/api/godfather/records', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table: 'transactions', id: tx.id, status: 'archived', reason: reason.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast(data?.error || 'Archive failed.');
        return;
      }
      toast(`Transaction ${tx.order_id} archived.`);
      await loadTransactions();
    } finally {
      setBusyId(null);
    }
  };

  const columns: EnterpriseColumn<any>[] = [
    {
      key: 'order_id',
      label: 'ORDER ID',
      sortable: true,
      render: (tx) => <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{tx.order_id}</span>,
    },
    {
      key: 'payment_id',
      label: 'PAYMENT ID',
      sortable: true,
      render: (tx) => <span style={{ fontFamily: 'monospace', color: '#64748B' }}>{tx.payment_id || '—'}</span>,
    },
    {
      key: 'user_email',
      label: 'USER',
      sortable: true,
      render: (tx) => tx.user_email || tx.user_id || '—',
    },
    {
      key: 'item_title',
      label: 'PLAN / SERVICE',
      sortable: true,
      render: (tx) => <strong>{tx.item_title || tx.plan_id || tx.item_type}</strong>,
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
      key: 'gateway',
      label: 'GATEWAY',
      sortable: true,
      render: (tx) => tx.gateway || '—',
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      sortable: true,
      render: (tx) => {
        const ok = ['paid', 'captured', 'waived_promotional'].includes(String(tx.status).toLowerCase());
        return (
          <span className={`gf-badge ${ok ? 'gf-badge-green' : 'gf-badge-gray'}`}>
            {String(tx.status || '').toUpperCase()}
          </span>
        );
      },
    },
    {
      key: 'created_at',
      label: 'CREATED',
      sortable: true,
      render: (tx) => formatEnterpriseDate(tx.created_at),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-page-header">
        <div>
          <span className="gf-badge gf-badge-blue">FINANCE &amp; RECONCILIATION</span>
          <h1 className="gf-page-title" style={{ marginTop: '4px' }}>Payment &amp; Reconciliation</h1>
          <p className="gf-page-subtitle">
            Audit Razorpay orders, manual UTR verifications, refunds, disputes, and controlled financial archival.
          </p>
        </div>
        <button type="button" onClick={loadTransactions} className="gf-btn gf-btn-primary">
          <RefreshCw size={13} /> Refresh Ledger
        </button>
      </div>

      <EnterpriseDataTable
        data={transactions}
        columns={columns}
        getRowId={(tx) => String(tx.id || tx.order_id)}
        searchPlaceholder="Search order ID, payment ID, UTR, or user email..."
        filterOptions={STATUS_OPTIONS.map((st) => ({
          label: `Status: ${st}`,
          value: st,
          predicate: (tx) => String(tx.status || '').toLowerCase() === st,
        }))}
        exportFilename="FR8X_Payment_Reconciliation"
        storageKey="gf_payments_ledger"
        loading={loading}
        renderExpandedRow={(tx) => (
          <pre style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(tx, null, 2)}
          </pre>
        )}
        renderRowActions={(tx) => (
          <>
            {tx.status === 'pending_verification' && (
              <button
                type="button"
                disabled={busyId === tx.id}
                onClick={() => handleReconcile(tx.id, 'approve_manual_utr')}
                className="gf-btn gf-btn-primary"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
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
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
              >
                Refund
              </button>
            )}
            {['pending_payment', 'pending_verification'].includes(tx.status) && (
              <button
                type="button"
                disabled={busyId === tx.id}
                onClick={() => handleReconcile(tx.id, 'mark_cancelled')}
                className="gf-btn gf-btn-secondary"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
              >
                Cancel
              </button>
            )}
            {tx.status !== 'archived' && (
              <button
                type="button"
                disabled={busyId === tx.id}
                onClick={() => handleArchiveTransaction(tx)}
                className="gf-btn gf-btn-secondary"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
                title="Archive Financial Record"
              >
                <Archive size={12} />
              </button>
            )}
          </>
        )}
      />
    </div>
  );
}
