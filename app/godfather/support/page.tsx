'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { MessageSquare, Search, ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';

export default function GodfatherSupportPage() {
  const { cases } = useGodfatherData();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (cases || []).filter((c: any) => {
      const st = String(c.status || 'open').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        String(c.title || c.companyName || '').toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q) ||
        String(c.id || '').toLowerCase().includes(q)
      );
    });
  }, [cases, search, statusFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-card" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>Support Desk &amp; Case Resolution</h1>
          <p style={{ margin: '2px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B' }}>
            Centralized complaints, disputes, suggestions, and support tickets from Supabase.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Link href="/godfather/support/cases" className="gf-btn gf-btn-secondary" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
            Case Remediation <ArrowUpRight size={12} />
          </Link>
          <Link href="/godfather/support/desk" className="gf-btn gf-btn-primary" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
            Full Support Desk <ArrowUpRight size={12} />
          </Link>
        </div>
      </div>

      <div className="gf-card" style={{ padding: '12px 14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
          <input
            className="gf-input"
            placeholder="Search case ID, title, company, or description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', paddingLeft: '30px', fontSize: 'var(--fr8x-font-size, 13px)' }}
          />
        </div>
        <select className="gf-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: '180px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="under_investigation">Under Investigation</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      <div className="gf-card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="gf-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          <thead>
            <tr style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-default, #E5EAF0)', textAlign: 'left' }}>
              <th style={{ padding: '10px 12px' }}>Case ID</th>
              <th style={{ padding: '10px 12px' }}>Subject / Counterparty</th>
              <th style={{ padding: '10px 12px' }}>Category</th>
              <th style={{ padding: '10px 12px' }}>Priority</th>
              <th style={{ padding: '10px 12px' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#64748B' }}>
                  No support cases match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((c: any) => (
                <tr key={c.id} style={{ borderBottom: '1px solid var(--border-subtle, #F1F5F9)' }}>
                  <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{c.id}</td>
                  <td style={{ padding: '9px 12px', fontWeight: 600 }}>{c.title || c.companyName || 'Support Ticket'}</td>
                  <td style={{ padding: '9px 12px' }}>{c.category || c.reason || 'General'}</td>
                  <td style={{ padding: '9px 12px' }}>{c.priority || c.severity || 'medium'}</td>
                  <td style={{ padding: '9px 12px' }}>
                    <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>{c.status || 'open'}</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
