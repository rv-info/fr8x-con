'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Eye, Lock, RefreshCw } from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
} from '@/components/godfather/EnterpriseDataTable';

interface ActivityRow {
  id: string;
  createdAt: string;
  actor: string;
  actorRole: string;
  module: string;
  activityType: string;
  recordRef: string;
  description: string;
  ipSession: string;
  status: string;
  raw: any;
}

export default function AuditLogsPage() {
  const { auditLogs } = useGodfatherData();
  const [dbRecords, setDbRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedRow, setSelectedRow] = useState<ActivityRow | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/godfather/records?table=audit_logs&limit=100', {
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load Supabase audit ledger.');
      } else {
        setDbRecords(Array.isArray(json.records) ? json.records : []);
      }
    } catch (e: any) {
      setError(e?.message || 'Network error loading audit ledger.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const rows: ActivityRow[] = useMemo(() => {
    const dbMapped: ActivityRow[] = dbRecords.map((r) => {
      const nd = (r.new_data || {}) as Record<string, any>;
      return {
        id: String(r.id || ''),
        createdAt: String(r.created_at || ''),
        actor: String(nd.email || nd.deletedBy || nd.updatedBy || r.actor_uid || 'System'),
        actorRole: String(nd.role || 'operator'),
        module: String(r.target_entity || r.entity || 'system'),
        activityType: String(r.action || 'AUDIT_EVENT'),
        recordRef: String(r.target_id || r.entity_id || '—'),
        description: String(nd.reason || nd.targetLabel || nd.correlation_id || r.action || 'Recorded event'),
        ipSession: String(r.ip_address || nd.correlation_id || '—'),
        status: 'SUCCESS',
        raw: r,
      };
    });

    const seen = new Set(dbMapped.map((x) => x.id));
    const localMapped: ActivityRow[] = auditLogs
      .filter((l) => !seen.has(l.actionId))
      .map((l) => ({
        id: l.actionId,
        createdAt: l.createdAt,
        actor: l.actorEmail || l.actorName,
        actorRole: l.actorRole,
        module: l.targetType || 'godfather',
        activityType: l.actionType,
        recordRef: l.targetLabel || l.targetId,
        description: l.reason || l.actionType,
        ipSession: l.correlationId || '—',
        status: 'SUCCESS',
        raw: l,
      }));

    return [...dbMapped, ...localMapped].filter((row) => {
      if (!dateFrom && !dateTo) return true;
      const t = new Date(row.createdAt).getTime();
      if (Number.isNaN(t)) return false;
      if (dateFrom && t < new Date(dateFrom).getTime()) return false;
      if (dateTo && t > new Date(`${dateTo}T23:59:59`).getTime()) return false;
      return true;
    });
  }, [dbRecords, auditLogs, dateFrom, dateTo]);

  const filterOptions = useMemo(() => {
    const modules = Array.from(new Set(rows.map((r) => r.module))).slice(0, 12);
    return modules.map((m) => ({
      label: `Module: ${m}`,
      value: m,
      predicate: (r: ActivityRow) => r.module === m,
    }));
  }, [rows]);

  const columns: EnterpriseColumn<ActivityRow>[] = [
    {
      key: 'id',
      label: 'ACTIVITY ID',
      sortable: true,
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: '11px' }}>{r.id.slice(0, 14)}</span>,
    },
    {
      key: 'createdAt',
      label: 'DATE & TIME',
      sortable: true,
      sortValue: (r) => new Date(r.createdAt || 0).getTime(),
      render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{formatEnterpriseDate(r.createdAt)}</span>,
    },
    {
      key: 'actor',
      label: 'ADMINISTRATOR / USER',
      sortable: true,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.actor}</div>
          <div style={{ fontSize: '10.5px', color: '#64748B' }}>{r.actorRole}</div>
        </div>
      ),
    },
    {
      key: 'module',
      label: 'MODULE',
      sortable: true,
      render: (r) => <span className="gf-badge gf-badge-gray">{r.module}</span>,
    },
    {
      key: 'activityType',
      label: 'ACTIVITY TYPE',
      sortable: true,
      render: (r) => (
        <span className="gf-badge gf-badge-blue" style={{ fontFamily: 'monospace', fontSize: '10.5px' }}>
          {r.activityType}
        </span>
      ),
    },
    {
      key: 'recordRef',
      label: 'RECORD REF',
      sortable: true,
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: '11px' }}>{r.recordRef}</span>,
    },
    {
      key: 'description',
      label: 'DESCRIPTION',
      render: (r) => (
        <span style={{ maxWidth: '260px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {r.description}
        </span>
      ),
    },
    {
      key: 'ipSession',
      label: 'IP / CORRELATION',
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: '11px', color: '#475569' }}>{r.ipSession}</span>,
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      render: (r) => <span className="gf-badge gf-badge-green">{r.status}</span>,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className="gf-badge gf-badge-blue">ACTIVITY &amp; SECURITY</span>
            <span className="gf-badge gf-badge-green">
              <Lock size={11} /> IMMUTABLE AUDIT LEDGER
            </span>
          </div>
          <h1 className="gf-page-title">Activity &amp; Immutable Audit Ledger</h1>
          <p className="gf-page-subtitle">
            Chronological Supabase audit trail across all modules. Security audit records are append-only and protected against erasure.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="gf-input"
            aria-label="From date"
            style={{ height: '32px', padding: '0 8px' }}
          />
          <span style={{ fontSize: '12px', color: '#64748B' }}>to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="gf-input"
            aria-label="To date"
            style={{ height: '32px', padding: '0 8px' }}
          />
          <button type="button" onClick={loadLedger} className="gf-btn gf-btn-primary">
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      <EnterpriseDataTable
        data={rows}
        columns={columns}
        getRowId={(r) => r.id}
        searchPlaceholder="Search activity ID, user, module, action type, record ref..."
        filterOptions={filterOptions}
        exportFilename="FR8X_Activity_Audit_Ledger"
        storageKey="gf_audit_ledger"
        loading={loading}
        error={error}
        renderExpandedRow={(r) => (
          <pre style={{ margin: 0, fontSize: '11px', fontFamily: 'monospace', color: '#0F172A', whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(r.raw, null, 2)}
          </pre>
        )}
        renderRowActions={(r) => (
          <button
            type="button"
            onClick={() => setSelectedRow(r)}
            className="gf-btn gf-btn-secondary"
            style={{ fontSize: '11px', padding: '4px 8px' }}
          >
            <Eye size={12} /> Inspect
          </button>
        )}
      />

      {selectedRow && (
        <div className="gf-modal-overlay" onClick={() => setSelectedRow(null)}>
          <div className="gf-modal-card" style={{ maxWidth: '680px' }} onClick={(e) => e.stopPropagation()}>
            <div className="gf-modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>{selectedRow.activityType}</h3>
                <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748B' }}>
                  {selectedRow.actor} · {formatEnterpriseDate(selectedRow.createdAt)}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedRow(null)} className="gf-btn gf-btn-secondary">
                Close
              </button>
            </div>
            <div className="gf-modal-body" style={{ padding: '16px', maxHeight: '65vh', overflowY: 'auto' }}>
              <pre style={{ margin: 0, fontSize: '11.5px', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                {JSON.stringify(selectedRow.raw, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
