'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Lock } from 'lucide-react';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
} from '@/components/godfather/EnterpriseDataTable';

export default function SecurityEventsPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/godfather/security?type=events', { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        setEvents(json.data || []);
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents]);

  const columns: EnterpriseColumn<any>[] = [
    {
      key: 'timestamp',
      label: 'TIMESTAMP',
      sortable: true,
      sortValue: (e) => new Date(e.timestamp || 0).getTime(),
      render: (e) => formatEnterpriseDate(e.timestamp),
    },
    {
      key: 'severity',
      label: 'SEVERITY',
      align: 'center',
      sortable: true,
      render: (e) => (
        <span className={`gf-badge ${e.severity === 'CRITICAL' || e.severity === 'HIGH' ? 'gf-badge-blue' : 'gf-badge-gray'}`}>
          {e.severity}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'INCIDENT TYPE',
      sortable: true,
      render: (e) => <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{e.type}</span>,
    },
    {
      key: 'userEmail',
      label: 'TARGET USER',
      sortable: true,
      render: (e) => e.userEmail || '—',
    },
    {
      key: 'details',
      label: 'DETAILS',
      render: (e) => (
        <span style={{ maxWidth: '320px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {e.details}
        </span>
      ),
    },
    {
      key: 'ipAddress',
      label: 'SOURCE IP',
      sortable: true,
      render: (e) => <span style={{ fontFamily: 'monospace' }}>{e.ipAddress || '—'}</span>,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="gf-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <span className="gf-badge gf-badge-blue">SECURITY &amp; AUTH</span>
            <span className="gf-badge gf-badge-green"><Lock size={10} /> IMMUTABLE STREAM</span>
          </div>
          <h1 className="gf-page-title">Platform Security Incident &amp; Event Stream</h1>
          <p className="gf-page-subtitle">
            Immutable log of brute-force attempts, automated account locks, password resets, and elevated privileges.
          </p>
        </div>

        <button type="button" onClick={fetchEvents} className="gf-btn gf-btn-primary">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <EnterpriseDataTable
        data={events}
        columns={columns}
        getRowId={(e) => String(e.id)}
        searchPlaceholder="Search security events by user, incident type, details..."
        filterOptions={['CRITICAL', 'HIGH', 'WARNING', 'INFO'].map((sev) => ({
          label: `Severity: ${sev}`,
          value: sev,
          predicate: (e) => e.severity === sev,
        }))}
        exportFilename="FR8X_Security_Events"
        storageKey="gf_security_events"
        loading={loading}
        emptyMessage="Zero security alerts matching your criteria."
        renderExpandedRow={(e) => (
          <pre style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
            {JSON.stringify(e, null, 2)}
          </pre>
        )}
      />
    </div>
  );
}
