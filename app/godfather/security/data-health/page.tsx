'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';

interface ProfileHealthRecord {
  id: string;
  email: string;
  display_name: string | null;
  company_name: string | null;
  company_id: string | null;
  phone: string | null;
  mobile: string | null;
  designation: string | null;
  status: string | null;
  is_verified: boolean | null;
  updated_at: string | null;
  profileComplete: boolean;
  missingFields: string[];
}

const PAGE_SIZE = 50;

export default function GodfatherDataHealthPage() {
  const [records, setRecords] = useState<ProfileHealthRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ type: 'data-health', page: String(page) });
      if (search) params.set('search', search);
      const response = await fetch(`/api/godfather/security?${params.toString()}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Profile health records are unavailable.');
      setRecords(result.items || []);
      setTotal(result.total || 0);
    } catch (cause) {
      setRecords([]);
      setTotal(0);
      setError(cause instanceof Error ? cause.message : 'Profile health records are unavailable.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { void loadRecords(); }, [loadRecords]);

  const completeOnPage = records.filter((record) => record.profileComplete).length;
  const needsAttentionOnPage = records.length - completeOnPage;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  return (
    <main className="gf-page-content" style={{ padding: 20, display: 'grid', gap: 12 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase' }}>Security &amp; data integrity</div>
          <h1 style={{ margin: '3px 0', fontSize: 'var(--fr8x-font-size, 13px)', color: '#102a43' }}>Profile Data Health</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)' }}>Checks persisted profile fields only. Authentication and document-store health are not inferred here.</p>
        </div>
        <button className="gf-btn gf-btn-secondary" onClick={() => void loadRecords()} disabled={loading} style={{ minHeight: 32 }}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </header>

      <section aria-label="Profile health summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
        <div className="gf-card" style={{ padding: '10px 12px' }}><small style={{ color: '#64748b' }}>MATCHING PROFILES</small><div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>{total}</div></div>
        <div className="gf-card" style={{ padding: '10px 12px' }}><small style={{ color: '#64748b' }}>COMPLETE · CURRENT PAGE</small><div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#047857' }}><CheckCircle2 size={16} />{completeOnPage}</div></div>
        <div className="gf-card" style={{ padding: '10px 12px' }}><small style={{ color: '#64748b' }}>NEEDS ATTENTION · CURRENT PAGE</small><div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: needsAttentionOnPage ? '#b45309' : '#047857' }}><AlertTriangle size={16} />{needsAttentionOnPage}</div></div>
      </section>

      <section className="gf-card" style={{ padding: 0, overflow: 'hidden' }}>
        <form onSubmit={submitSearch} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 10, borderBottom: '1px solid #E2E5E9' }}>
          <label htmlFor="profile-health-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>Search profiles</label>
          <Search size={14} color="#64748b" />
          <input id="profile-health-search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Search email, name, company or profile ID" maxLength={80} style={{ minWidth: 180, flex: 1, border: 0, outline: 0, fontSize: 'var(--fr8x-font-size, 13px)' }} />
          <button type="submit" className="gf-btn gf-btn-primary" style={{ minHeight: 28 }}>Search</button>
        </form>
        {error && <div role="alert" style={{ margin: 10, padding: 9, background: '#fff1f2', color: '#9f1239', border: '1px solid #fecdd3', borderRadius: 5, fontSize: 'var(--fr8x-font-size, 13px)' }}>{error}</div>}
        <div style={{ overflowX: 'auto' }}>
          <table className="gf-table gf-excel-20" style={{ minWidth: 900 }}>
            <thead><tr><th>Profile ID</th><th>Name / Email</th><th>Company</th><th>Phone</th><th>Designation</th><th>Account</th><th>Profile health</th><th>Updated</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={8} style={{ height: 44, textAlign: 'center' }}>Loading profile records…</td></tr>
                : error ? <tr><td colSpan={8} style={{ height: 44, textAlign: 'center', color: '#64748b' }}>Records could not be loaded.</td></tr>
                : records.length === 0 ? <tr><td colSpan={8} style={{ height: 44, textAlign: 'center', color: '#64748b' }}>No matching profile records.</td></tr>
                : records.map((record) => <tr key={record.id}>
                  <td title={record.id} style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>{record.id}</td>
                  <td title={`${record.display_name || ''} ${record.email}`}><strong>{record.display_name || '—'}</strong><span style={{ marginLeft: 6, color: '#64748b' }}>{record.email}</span></td>
                  <td title={record.company_id || ''}>{record.company_name || record.company_id || '—'}</td>
                  <td>{record.phone || record.mobile || '—'}</td>
                  <td>{record.designation || '—'}</td>
                  <td>{record.status || 'Unknown'}{record.is_verified ? ' · Verified' : ''}</td>
                  <td title={record.missingFields.join(', ')} style={{ color: record.profileComplete ? '#047857' : '#b45309' }}>{record.profileComplete ? 'Complete' : `Missing: ${record.missingFields.join(', ')}`}</td>
                  <td>{record.updated_at ? new Date(record.updated_at).toLocaleDateString() : '—'}</td>
                </tr>)}
            </tbody>
          </table>
        </div>
        <footer style={{ minHeight: 36, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '4px 10px', borderTop: '1px solid #E2E5E9', color: '#475569', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          <span>{total ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}` : '0 profiles'}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button className="gf-btn gf-btn-secondary" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} style={{ minHeight: 28, padding: '0 7px' }}><ChevronLeft size={14} /></button>
            <span>Page {page} / {pageCount}</span>
            <button className="gf-btn gf-btn-secondary" aria-label="Next page" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)} style={{ minHeight: 28, padding: '0 7px' }}><ChevronRight size={14} /></button>
          </div>
        </footer>
      </section>
    </main>
  );
}
