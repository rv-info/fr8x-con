'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Eye, Lock, RefreshCw } from 'lucide-react';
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
  const [dbRecords, setDbRecords] = useState<any[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedRow, setSelectedRow] = useState<ActivityRow | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        table: 'audit_logs',
        page: String(page),
        limit: String(pageSize),
        sortBy,
        sortDir,
      });
      if (search.trim()) params.set('q', search.trim());
      if (moduleFilter) params.set('module', moduleFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const res = await fetch(`/api/godfather/records?${params.toString()}`, {
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setError(json.error || 'Failed to load Supabase audit ledger.');
      } else {
        setDbRecords(Array.isArray(json.records) ? json.records : []);
        setTotalRows(Number(json.total) || 0);
      }
    } catch (e: any) {
      setError(e?.message || 'Network error loading audit ledger.');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, moduleFilter, dateFrom, dateTo, sortBy, sortDir]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const rows: ActivityRow[] = useMemo(() => {
    return dbRecords.map((r) => {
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
        status: 'RECORDED',
        raw: r,
      };
    });
  }, [dbRecords]);

  const columns: EnterpriseColumn<ActivityRow>[] = [
    {
      key: 'id',
      label: 'ACTIVITY ID',
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{r.id.slice(0, 14)}</span>,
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
      render: (r) => <span style={{ fontWeight: 600 }}>{r.actor}</span>,
    },
    {
      key: 'actorRole',
      label: 'ROLE',
      sortable: true,
      render: (r) => <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B', fontFamily: 'monospace' }}>{r.actorRole}</span>,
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
        <span className="gf-badge gf-badge-blue" style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          {r.activityType}
        </span>
      ),
    },
    {
      key: 'recordRef',
      label: 'RECORD REF',
      sortable: true,
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{r.recordRef}</span>,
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
      render: (r) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)', color: '#475569' }}>{r.ipSession}</span>,
    },
    {
      key: 'status',
      label: 'LEDGER STATE',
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
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="gf-input"
            aria-label="From date"
            style={{ height: '32px', padding: '0 8px' }}
          />
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B' }}>to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="gf-input"
            aria-label="To date"
            style={{ height: '32px', padding: '0 8px' }}
          />
          <select
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
            }}
            className="gf-select"
            aria-label="Filter activity module"
            style={{ height: '32px', padding: '0 8px' }}
          >
            <option value="">All modules</option>
            {['users', 'companies', 'rates', 'auctions', 'jobs', 'payments', 'support', 'security', 'platform'].map((module) => (
              <option key={module} value={module}>{module}</option>
            ))}
          </select>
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
        serverMode
        serverPage={page}
        serverTotalRows={totalRows}
        onServerPageChange={setPage}
        onServerPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(1);
        }}
        onServerSearchChange={(nextSearch) => {
          setSearch((current) => current === nextSearch ? current : nextSearch);
          setPage(1);
        }}
        onServerSortChange={(key, direction) => {
          const sortColumns: Record<string, string> = {
            createdAt: 'created_at',
            actor: 'actor_uid',
            module: 'target_entity',
            activityType: 'action',
            recordRef: 'target_id',
          };
          setSortBy((key && sortColumns[key]) || 'created_at');
          setSortDir(direction);
          setPage(1);
        }}
        defaultPageSize={50}
        exportFilename="FR8X_Activity_Audit_Ledger"
        storageKey="gf_audit_ledger"
        loading={loading}
        error={error}
        renderExpandedRow={(r) => (
          <pre style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: 'monospace', color: '#0F172A', whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(r.raw, null, 2)}
          </pre>
        )}
        renderRowActions={(r) => (
          <button
            type="button"
            onClick={() => setSelectedRow(r)}
            className="gf-btn gf-btn-secondary"
            style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}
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
                <h3 style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>{selectedRow.activityType}</h3>
                <p style={{ margin: '2px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B' }}>
                  {selectedRow.actor} · {formatEnterpriseDate(selectedRow.createdAt)}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedRow(null)} className="gf-btn gf-btn-secondary">
                Close
              </button>
            </div>
            <div className="gf-modal-body" style={{ padding: '16px', maxHeight: '65vh', overflowY: 'auto' }}>
              <pre style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                {JSON.stringify(selectedRow.raw, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
