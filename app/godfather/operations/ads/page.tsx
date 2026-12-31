'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  Eye,
  MousePointer,
  Percent,
  DollarSign,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  RefreshCw,
  Search,
  Filter,
  ShieldCheck,
  Building,
  Briefcase,
  Zap,
  Globe,
  BarChart3,
  AlertTriangle,
  ExternalLink,
  Mail,
  Phone,
  MessageCircle,
  Clock,
  FileText,
  XCircle,
  History,
  Check,
  X,
  Plus,
} from 'lucide-react';
import { useToast } from '@/lib/context/ToastContext';
import {
  AdCampaignRecord,
  AdAuditLog,
} from '@/lib/db/ads';
import { Modal } from '@/components/ui/Modal';
import { createClient } from '@/lib/supabase/client';

export default function GodfatherAdsManagerPage() {
  const { toast } = useToast();
  const [ads, setAds] = useState<AdCampaignRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdAuditLog[]>([]);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadCampaigns = useCallback(async () => {
    try {
      const [campaignRes, auditRes] = await Promise.all([
        fetch('/api/ads', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/ads?audit=1', { credentials: 'include', cache: 'no-store' }),
      ]);
      const campaignData = await campaignRes.json();
      const auditData = await auditRes.json();
      if (!campaignRes.ok || !campaignData.success) throw new Error(campaignData.error || 'Unable to load campaigns.');
      setAds(Array.isArray(campaignData.ads) ? campaignData.ads : []);
      setAuditLogs(auditRes.ok && Array.isArray(auditData.auditLogs) ? auditData.auditLogs : []);
      setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load campaigns.');
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
    const refreshVisible = () => { if (document.visibilityState === 'visible') void loadCampaigns(); };
    window.addEventListener('focus', refreshVisible);
    document.addEventListener('visibilitychange', refreshVisible);

    const supabase = createClient();
    const channel = supabase
      .channel('gf_ad_campaigns_live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ad_campaigns' }, () => {
        void loadCampaigns();
      })
      .subscribe();

    return () => {
      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener('visibilitychange', refreshVisible);
      void supabase.removeChannel(channel);
    };
  }, [loadCampaigns]);

  const runCampaignAction = async (ad: AdCampaignRecord, action: string, reason?: string) => {
    setBusyId(ad.id);
    try {
      const response = await fetch('/api/ads', { method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: ad.id, action, reason }) });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Campaign update failed.');
      await loadCampaigns();
      toast(`Campaign ${ad.id} updated.`);
      setSelectedAdForInspect(null);
      return true;
    } catch (error) { toast(error instanceof Error ? error.message : 'Campaign update failed.'); return false; }
    finally { setBusyId(''); }
  };

  const removeCampaign = async (ad: AdCampaignRecord) => {
    if (!window.confirm(`Delete campaign ${ad.id} from the directory?`)) return;
    setBusyId(ad.id);
    try {
      const response = await fetch(`/api/ads?id=${encodeURIComponent(ad.id)}`, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Campaign delete failed.');
      await loadCampaigns();
      toast('Campaign removed and recorded in the audit trail.');
    } catch (error) { toast(error instanceof Error ? error.message : 'Campaign delete failed.'); }
    finally { setBusyId(''); }
  };

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'worldwide_pending' | 'active' | 'paused' | 'rejected' | 'expired'>('all');

  // Inspection & Action Modals
  const [selectedAdForInspect, setSelectedAdForInspect] = useState<AdCampaignRecord | null>(null);
  const [rejectingAd, setRejectingAd] = useState<AdCampaignRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [officialAd, setOfficialAd] = useState({ businessName: '', contactPerson: '', contactEmail: '', contactPhone: '', headline: '', description: '', destUrl: '', category: '' });

  const createOfficialAd = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsCreating(true);
    setCreateError('');
    const rawDest = officialAd.destUrl.trim();
    const normalizedDest = rawDest ? (/^https?:\/\//i.test(rawDest) ? rawDest : `https://${rawDest}`) : '';
    try {
      const response = await fetch('/api/ads', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `ad-gf-${crypto.randomUUID()}`, ...officialAd, destUrl: normalizedDest,
          targetAudience: 'FR8X members', geoScope: 'worldwide', targetContinents: [], targetCountries: [],
          isWorldwideRequested: false, duration: '30days', durationDays: 30, timezone: 'UTC',
          ctaButtons: [{ id: `cta-${crypto.randomUUID()}`, type: 'visit_website', label: 'Learn more', destination: normalizedDest, style: 'primary', position: 'bottom_bar', visible: true }],
          buttonLayout: 'horizontal', costINR: 0, paymentStatus: 'waived_promotional', status: 'active',
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not publish advertisement.');
      await loadCampaigns();
      setShowCreateModal(false);
      setOfficialAd({ businessName: '', contactPerson: '', contactEmail: '', contactPhone: '', headline: '', description: '', destUrl: '', category: '' });
      toast('Official advertisement saved to Supabase and published to Feeds.');
    } catch (error) { setCreateError(error instanceof Error ? error.message : 'Could not publish advertisement.'); }
    finally { setIsCreating(false); }
  };

  // 10 Key KPI Calculations (Phase 6.1)
  const totalAds = ads.length;
  const pendingApproval = ads.filter((a) => a.status === 'submitted' || a.status === 'pending_godfather_approval').length;
  const approvedAds = ads.filter((a) => a.status === 'approved' || a.status === 'active').length;
  const activeCampaigns = ads.filter((a) => a.status === 'active').length;
  const scheduledCampaigns = ads.filter((a) => a.status === 'scheduled').length;
  const rejectedAds = ads.filter((a) => a.status === 'rejected').length;
  const expiredCampaigns = ads.filter((a) => a.status === 'expired').length;
  const pausedCampaigns = ads.filter((a) => a.status === 'paused').length;
  const pendingWorldwide = ads.filter((a) => a.isWorldwideRequested && a.worldwideApprovalStatus === 'pending').length;
  const totalRevenueINR = ads.reduce((acc, a) => acc + (a.paymentStatus === 'paid' ? a.costINR : 0), 0);

  // Administrative Actions (Phase 6.2)
  const handleApprove = (ad: AdCampaignRecord) => { void runCampaignAction(ad, 'approve', 'Administrative review passed.'); };

  const handleApproveWorldwide = (ad: AdCampaignRecord) => {
    void runCampaignAction(ad, 'approve_worldwide', 'Worldwide distribution approved by Godfather Administration.');
  };

  const handleRejectConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingAd) return;
    if (!rejectReason.trim()) {
      toast('Please enter a rejection reason');
      return;
    }

    void runCampaignAction(rejectingAd, 'reject', rejectReason.trim());
    setRejectingAd(null);
    setRejectReason('');
    setSelectedAdForInspect(null);
  };

  const handleTogglePause = (ad: AdCampaignRecord) => {
    void runCampaignAction(ad, ad.status === 'active' ? 'pause' : 'resume');
  };

  // Filtered dataset
  const filteredAds = ads.filter((ad) => {
    const query = searchQuery.toLowerCase();
    const matchQuery =
      ad.id.toLowerCase().includes(query) ||
      ad.headline.toLowerCase().includes(query) ||
      ad.businessName.toLowerCase().includes(query) ||
      ad.contactEmail.toLowerCase().includes(query);

    if (!matchQuery) return false;

    if (statusFilter === 'all') return true;
    if (statusFilter === 'pending') return ad.status === 'submitted' || ad.status === 'pending_godfather_approval';
    if (statusFilter === 'worldwide_pending') return ad.isWorldwideRequested && ad.worldwideApprovalStatus === 'pending';
    if (statusFilter === 'active') return ad.status === 'active';
    if (statusFilter === 'paused') return ad.status === 'paused';
    if (statusFilter === 'rejected') return ad.status === 'rejected';
    if (statusFilter === 'expired') return ad.status === 'expired';
    return true;
  });

  return (
    <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '1440px', margin: '0 auto', background: 'var(--surface-primary, #FFFFFF)' }}>
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', margin: 0 }}>
              Advertisement Central Governance &amp; Moderation
            </h1>
            <span className="badge green" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px', background: 'rgba(16, 185, 129, 0.12)', color: '#137333', border: '1px solid #CEEAD6', borderRadius: '4px' }}>
              <ShieldCheck size={12} /> Godfather Clearance Tier 1
            </span>
          </div>
          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '4px', margin: 0 }}>
            Authoritative lifecycle control: inspect creatives, verify actionable CTA buttons, enforce geographic boundaries, and adjudicate Worldwide distribution requests.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button type="button" className="btn primary sm" onClick={() => setShowCreateModal(true)} style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Plus size={13} /> Create official ad</button>
          <button
            type="button"
            className="btn secondary sm"
            onClick={() => setShowAuditModal(true)}
            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)', display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px' }}
          >
            <History size={13} color="#075B5B" /> Audit Trail ({auditLogs.length})
          </button>
          <button
            type="button"
            className="btn secondary sm"
            onClick={() => {
              void loadCampaigns();
            }}
            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)', display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px' }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {loadError && <div role="alert" style={{ padding: '8px 10px', border: '1px solid #fecaca', background: '#fef2f2', color: '#991b1b', borderRadius: 6, fontSize: 'var(--fr8x-font-size, 13px)' }}>{loadError}</div>}

      {/* PHASE 6.1: 10 KEY PERFORMANCE INDICATORS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', textTransform: 'uppercase' }}>Total Ads</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', marginTop: '4px' }}>{totalAds}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#B45309', textTransform: 'uppercase' }}>Pending Review</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#B45309', marginTop: '4px' }}>{pendingApproval}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#DC2626', textTransform: 'uppercase' }}>Worldwide Req</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#DC2626', marginTop: '4px' }}>{pendingWorldwide}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#137333', textTransform: 'uppercase' }}>Active</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#137333', marginTop: '4px' }}>{activeCampaigns}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--accent-primary, #006B68)', textTransform: 'uppercase' }}>Approved</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--accent-primary, #006B68)', marginTop: '4px' }}>{approvedAds}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', textTransform: 'uppercase' }}>Scheduled</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', marginTop: '4px' }}>{scheduledCampaigns}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', textTransform: 'uppercase' }}>Paused</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-secondary, #64748B)', marginTop: '4px' }}>{pausedCampaigns}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#DC2626', textTransform: 'uppercase' }}>Rejected</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#DC2626', marginTop: '4px' }}>{rejectedAds}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', textTransform: 'uppercase' }}>Expired</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-secondary, #64748B)', marginTop: '4px' }}>{expiredCampaigns}</div>
        </div>
        <div style={{ padding: '12px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', boxShadow: 'none' }}>
          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--accent-primary, #006B68)', textTransform: 'uppercase' }}>Settled Revenue</span>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--accent-primary, #006B68)', marginTop: '4px' }}>₹{totalRevenueINR.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', padding: '8px 12px' }}>
        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All (${totalAds})` },
            { id: 'pending', label: `Pending Review (${pendingApproval})` },
            { id: 'worldwide_pending', label: `Worldwide Pending (${pendingWorldwide})` },
            { id: 'active', label: `Active (${activeCampaigns})` },
            { id: 'paused', label: `Paused (${pausedCampaigns})` },
            { id: 'rejected', label: `Rejected (${rejectedAds})` },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as any)}
                style={{
                  height: '28px',
                  padding: '0 10px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: active ? 700 : 500,
                  background: active ? '#075B5B' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#526174',
                  border: active ? '1px solid #075B5B' : '1px solid var(--border-default, #D9DEE5)',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '240px' }}>
          <Search size={14} color="#526174" />
          <input
            type="text"
            placeholder="Search by ID, title, advertiser..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '4px', padding: '0 8px' }}
          />
        </div>
      </div>

      {/* PHASE 6.2: CAMPAIGNS MANAGEMENT TABLE */}
      <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', overflow: 'hidden', boxShadow: 'none' }}>
        <div style={{ overflowX: 'auto' }}><table className="gf-table gf-excel-20" style={{ width: '100%', minWidth: '900px', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          <thead>
            <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase' }}>
              <th style={{ padding: '10px 12px' }}>Campaign &amp; Creative</th>
              <th style={{ padding: '10px 12px' }}>Advertiser / Contact</th>
              <th style={{ padding: '10px 12px' }}>Geographic Scope</th>
              <th style={{ padding: '10px 12px' }}>Duration &amp; Tariff</th>
              <th style={{ padding: '10px 12px' }}>CTAs</th>
              <th style={{ padding: '10px 12px' }}>Status</th>
              <th style={{ padding: '10px 12px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredAds.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '30px', textAlign: 'center', color: 'var(--text-secondary, #64748B)' }}>
                  No advertisement campaigns found matching the selected filter.
                </td>
              </tr>
            ) : (
              filteredAds.map((ad) => (
                <tr key={ad.id} style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  {/* Campaign & Creative */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top', maxWidth: '240px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                      <div
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '4px',
                          background: 'var(--surface-secondary, #F9FAFB)',
                          border: '1px solid var(--border-default, #D9DEE5)',
                          overflow: 'hidden',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {ad.creativeUrl ? (
                          <img src={ad.creativeUrl} alt="Ad" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <Globe size={18} color="#075B5B" />
                        )}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', display: 'block', lineHeight: 1.3 }}>
                          {ad.headline}
                        </strong>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontFamily: 'monospace' }}>
                          {ad.id} · {ad.category}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Advertiser */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                    <strong style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', display: 'block' }}>
                      {ad.businessName}
                    </strong>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', display: 'block' }}>
                      {ad.contactPerson}
                    </span>
                    <a href={`mailto:${ad.contactEmail}`} style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)', textDecoration: 'none' }}>
                      {ad.contactEmail}
                    </a>
                  </td>

                  {/* Geographic Scope */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                    {ad.isWorldwideRequested ? (
                      <div>
                        <span className="badge amber" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, padding: '1px 5px', background: 'rgba(217, 119, 6, 0.1)', color: '#d97706', border: '1px solid #F59E0B', borderRadius: '3px' }}>
                          WORLDWIDE REQUESTED
                        </span>
                        <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: ad.worldwideApprovalStatus === 'approved' ? '#137333' : '#B45309', marginTop: '2px', fontWeight: 600 }}>
                          Status: {ad.worldwideApprovalStatus ? ad.worldwideApprovalStatus.toUpperCase() : 'PENDING'}
                        </small>
                      </div>
                    ) : (
                      <div>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, color: 'var(--text-primary, #1F2937)' }}>
                          {ad.targetContinents.join(', ')}
                        </span>
                        <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                          {ad.targetCountries.slice(0, 2).join(', ')}{ad.targetCountries.length > 2 ? ` +${ad.targetCountries.length - 2}` : ''}
                        </small>
                      </div>
                    )}
                  </td>

                  {/* Duration & Tariff */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                    <strong style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>
                      ₹{ad.costINR.toLocaleString('en-IN')}
                    </strong>
                    <span style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                      {ad.durationDays} Days ({ad.duration})
                    </span>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: ad.paymentStatus === 'paid' ? '#137333' : '#B45309', fontWeight: 600 }}>
                      Payment: {ad.paymentStatus.toUpperCase()}
                    </span>
                  </td>

                  {/* CTAs */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {ad.ctaButtons.map((btn) => (
                        <span key={btn.id} style={{ fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 5px', borderRadius: '3px', color: 'var(--text-primary, #1F2937)' }}>
                          {btn.label} ({btn.type})
                        </span>
                      ))}
                    </div>
                  </td>

                  {/* Status */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                    <span
                      style={{
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        fontWeight: 700,
                        padding: '2px 6px',
                        borderRadius: '4px',
                        ...(ad.status === 'active'
                          ? { background: 'rgba(16, 185, 129, 0.12)', color: '#137333', border: '1px solid #CEEAD6' }
                          : ad.status === 'pending_godfather_approval' || ad.status === 'submitted'
                          ? { background: 'rgba(217, 119, 6, 0.1)', color: '#d97706', border: '1px solid #F59E0B' }
                          : ad.status === 'rejected'
                          ? { background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', border: '1px solid #F87171' }
                          : { background: 'var(--surface-secondary, #F9FAFB)', color: 'var(--text-secondary, #64748B)', border: '1px solid var(--border-default, #D9DEE5)' }),
                      }}
                    >
                      {ad.status.toUpperCase()}
                    </span>
                  </td>

                  {/* Actions */}
                  <td style={{ padding: '10px 12px', verticalAlign: 'top', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedAdForInspect(ad)}
                        style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--accent-primary, #006B68)', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                      >
                        Inspect &amp; Preview
                      </button>
                      <button type="button" disabled={busyId === ad.id} onClick={() => void removeCampaign(ad)} style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)', background: '#fff', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '4px', cursor: 'pointer' }}>
                        Delete
                      </button>

                      {ad.status === 'submitted' || ad.status === 'pending_godfather_approval' ? (
                        <>
                          {ad.isWorldwideRequested ? (
                            <button
                              type="button"
                              onClick={() => handleApproveWorldwide(ad)}
                              style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)', background: '#075B5B', border: '1px solid var(--accent-primary, #006B68)', color: '#FFFFFF', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                              title="Approve Worldwide Targeting"
                            >
                              Approve Worldwide
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleApprove(ad)}
                              style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)', background: '#137333', border: '1px solid #137333', color: '#FFFFFF', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setRejectingAd(ad)}
                            style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid #DC2626', color: '#DC2626', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePause(ad)}
                          style={{ height: '26px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px', cursor: 'pointer' }}
                        >
                          {ad.status === 'active' ? 'Pause' : 'Resume'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div>
      </div>

      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create official advertisement" maxWidth="700px">
        <form onSubmit={createOfficialAd} className="gf-form-table" style={{ display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: '8px 12px', alignItems: 'center' }}>
          {createError && <div role="alert" style={{ gridColumn: '1 / -1', padding: 8, color: '#991b1b', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 5 }}>{createError}</div>}
          {([
            ['Business name', 'businessName'], ['Contact person', 'contactPerson'], ['Contact email', 'contactEmail'],
            ['Contact phone', 'contactPhone'], ['Headline', 'headline'], ['Category', 'category'], ['Destination URL', 'destUrl'],
          ] as const).map(([label, key]) => <React.Fragment key={key}><label htmlFor={`official-ad-${key}`} style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}>{label} *</label><input id={`official-ad-${key}`} required type={key === 'contactEmail' ? 'email' : key === 'destUrl' ? 'url' : 'text'} value={officialAd[key]} onChange={(event) => setOfficialAd((value) => ({ ...value, [key]: event.target.value }))} className="gf-input" /></React.Fragment>)}
          <label htmlFor="official-ad-description" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}>Description</label><textarea id="official-ad-description" rows={3} value={officialAd.description} onChange={(event) => setOfficialAd((value) => ({ ...value, description: event.target.value }))} className="gf-textarea" />
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}><button type="button" className="gf-btn gf-btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button><button type="submit" className="gf-btn gf-btn-primary" disabled={isCreating}>{isCreating ? 'Saving…' : 'Publish to Feeds'}</button></div>
        </form>
      </Modal>

      {/* INSPECTOR & LIVE PREVIEW MODAL */}
      {selectedAdForInspect && (
        <Modal
          isOpen={Boolean(selectedAdForInspect)}
          onClose={() => setSelectedAdForInspect(null)}
          title={`Ad Inspection & Governance: ${selectedAdForInspect.id}`}
          maxWidth="780px"
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '16px', background: 'var(--surface-primary, #FFFFFF)' }}>
            {/* Left: Administrative Metadata & Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', padding: '10px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                <b style={{ color: 'var(--accent-primary, #006B68)', display: 'block', marginBottom: '4px' }}>Advertiser Dossier</b>
                <div><strong>Business:</strong> {selectedAdForInspect.businessName}</div>
                <div><strong>Lead Contact:</strong> {selectedAdForInspect.contactPerson} ({selectedAdForInspect.contactEmail})</div>
                <div><strong>Phone / WhatsApp:</strong> {selectedAdForInspect.contactPhone}</div>
                <div><strong>Destination URL:</strong> <a href={selectedAdForInspect.destUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary, #006B68)' }}>{selectedAdForInspect.destUrl}</a></div>
                <div><strong>Target Corridor:</strong> {selectedAdForInspect.isWorldwideRequested ? 'Worldwide (Global)' : selectedAdForInspect.targetContinents.join(', ')}</div>
                <div><strong>Duration / Tariff:</strong> {selectedAdForInspect.durationDays} Days (₹{selectedAdForInspect.costINR.toLocaleString('en-IN')})</div>
                <div><strong>Payment Status:</strong> {selectedAdForInspect.paymentStatus.toUpperCase()}</div>
              </div>

              {/* Worldwide Clearance Decision */}
              {selectedAdForInspect.isWorldwideRequested && (
                <div style={{ background: 'rgba(217, 119, 6, 0.1)', border: '1px solid #F59E0B', borderRadius: '6px', padding: '10px', fontSize: 'var(--fr8x-font-size, 13px)', color: '#d97706' }}>
                  <b style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
                    <AlertTriangle size={13} /> Worldwide Clearance Pending
                  </b>
                  Advertiser requested privileged global network distribution. Only Godfather Tier 1 can authorize this scope.
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                {selectedAdForInspect.isWorldwideRequested && selectedAdForInspect.worldwideApprovalStatus !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => handleApproveWorldwide(selectedAdForInspect)}
                    style={{ height: '30px', padding: '0 12px', background: '#075B5B', color: '#FFFFFF', border: 'none', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Grant Worldwide Scope &amp; Activate
                  </button>
                )}
                {selectedAdForInspect.status !== 'active' && (
                  <button
                    type="button"
                    onClick={() => handleApprove(selectedAdForInspect)}
                    style={{ height: '30px', padding: '0 12px', background: '#137333', color: '#FFFFFF', border: 'none', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Approve Campaign
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRejectingAd(selectedAdForInspect)}
                  style={{ height: '30px', padding: '0 12px', background: 'var(--surface-primary, #FFFFFF)', color: '#DC2626', border: '1px solid #DC2626', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, cursor: 'pointer' }}
                >
                  Reject with Reason
                </button>
              </div>
            </div>

            {/* Right: Live Card Preview */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', borderLeft: '1px solid var(--border-default, #D9DEE5)', paddingLeft: '14px' }}>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontWeight: 600, marginBottom: '6px' }}>
                Live Feed Banner Preview (237 × 299 px)
              </span>
              <div
                style={{
                  width: '237px',
                  minHeight: '299px',
                  background: 'var(--surface-primary, #FFFFFF)',
                  border: '1px solid var(--border-default, #D9DEE5)',
                  borderRadius: '8px',
                  padding: '10px',
                  boxShadow: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)' }}>SPONSORED</span>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)', fontWeight: 600 }}>
                      {selectedAdForInspect.isWorldwideRequested ? 'WORLDWIDE' : 'REGIONAL'}
                    </span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: '130px',
                      borderRadius: '6px',
                      background: 'var(--surface-secondary, #F9FAFB)',
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '1px solid var(--border-default, #D9DEE5)',
                    }}
                  >
                    {selectedAdForInspect.creativeUrl ? (
                      <img src={selectedAdForInspect.creativeUrl} alt="Ad" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Globe size={24} color="#075B5B" />
                    )}
                  </div>
                  <h4 style={{ margin: '8px 0 4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', lineHeight: 1.3 }}>
                    {selectedAdForInspect.headline}
                  </h4>
                  <p style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.4 }}>
                    {selectedAdForInspect.description}
                  </p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '8px', borderTop: '1px solid var(--border-default, #D9DEE5)', paddingTop: '6px' }}>
                  {selectedAdForInspect.ctaButtons.map((btn) => (
                    <div
                      key={btn.id}
                      style={{
                        width: '100%',
                        height: '24px',
                        borderRadius: '4px',
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        background: btn.style === 'primary' ? '#075B5B' : '#FFFFFF',
                        color: btn.style === 'primary' ? '#FFFFFF' : '#172B45',
                        border: '1px solid var(--border-default, #D9DEE5)',
                      }}
                    >
                      <ExternalLink size={10} /> {btn.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* REJECT WITH REASON MODAL */}
      {rejectingAd && (
        <Modal
          isOpen={Boolean(rejectingAd)}
          onClose={() => setRejectingAd(null)}
          title={`Reject Campaign: ${rejectingAd.id}`}
          maxWidth="480px"
        >
          <form onSubmit={handleRejectConfirm} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: 0 }}>
              Specify the compliance or editorial violation reason. This will be transmitted to the advertiser and recorded in the immutable Godfather audit log.
            </p>
            <div>
              <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '3px' }}>
                Rejection Reason <span style={{ color: '#DC2626' }}>*</span>
              </label>
              <textarea
                className="input"
                rows={3}
                placeholder="e.g. Unverified shipping rates or misleading demurrage guarantee; please update destination URL to certified tariff schedule..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                style={{ width: '100%', fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '4px', padding: '6px 8px' }}
                required
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => setRejectingAd(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{ height: '30px', padding: '0 14px', background: '#DC2626', color: '#FFFFFF', border: 'none', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, cursor: 'pointer' }}
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* PHASE 6.4: AUDIT TRAIL MODAL */}
      {showAuditModal && (
        <Modal
          isOpen={showAuditModal}
          onClose={() => setShowAuditModal(false)}
          title="Godfather Advertising Administrative Audit Trail"
          maxWidth="700px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '60vh', overflowY: 'auto' }}>
            {auditLogs.length === 0 ? (
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', textAlign: 'center', padding: '20px' }}>
                No audit entries recorded yet.
              </p>
            ) : (
              auditLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    background: 'var(--surface-secondary, #F9FAFB)',
                    border: '1px solid var(--border-default, #D9DEE5)',
                    borderRadius: '6px',
                    padding: '10px 12px',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--accent-primary, #006B68)' }}>
                      {log.action.toUpperCase()} · Campaign {log.campaignId}
                    </strong>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', marginTop: '3px' }}>
                    <strong>Admin:</strong> {log.adminEmail} ({log.adminId})
                  </div>
                  {log.previousStatus && (
                    <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                      Status transition: <code>{log.previousStatus}</code> → <code>{log.newStatus}</code>
                    </div>
                  )}
                  {log.reason && (
                    <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '4px', background: 'var(--surface-primary, #FFFFFF)', padding: '4px 8px', borderRadius: '4px', border: '1px solid var(--border-default, #D9DEE5)' }}>
                      <strong>Note:</strong> {log.reason}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
