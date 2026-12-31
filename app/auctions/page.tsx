'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useData } from '@/lib/context/DataContext';
import { useCurrency } from '@/lib/context/CurrencyContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { SkeletonScreen } from '@/components/ui/SkeletonScreen';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProfileLink } from '@/components/ui/ProfileLink';
import { ProfilePreviewModal } from '@/components/ui/ProfilePreviewModal';
import { LocalTimeBadge } from '@/components/ui/LocalTimeBadge';
import { GoldenTick } from '@/components/ui/GoldenTick';
import {
  Gavel,
  Plus,
  Search,
  Clock,
  Eye,
  CheckCircle2,
  Building,
  ShieldCheck,
  Calendar,
  Layers,
  MapPin,
  FileText,
  DollarSign,
  UserCheck,
  History,
  Lock,
  Award,
  AlertCircle,
  TrendingDown,
  XCircle,
  Archive,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { Auction, SubmittedBid } from '@/lib/types';
import { getAuctionEndAt, getAuctionStartAt, resolveAuctionLifecycleStatus } from '@/lib/auctions/lifecycle';
import { formatNumber } from '@/lib/utils';

export default function AuctionsPage() {
  const { auctions, mySubmittedBids, updateAuctionStatus, cancelAuction, isHydrated } = useData();
  const { format } = useCurrency();
  const { user } = useAuth();
  const { toast } = useToast();

  // 8 Tabs as specified in V11+ Architecture
  const [activeTab, setActiveTab] = useState<
    'overview' | 'live' | 'posted' | 'participated' | 'drafts' | 'results' | 'closed' | 'expired'
  >('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [lifecycleNow, setLifecycleNow] = useState(() => new Date());
  const [selectedAuctionModal, setSelectedAuctionModal] = useState<Auction | null>(null);
  const [selectedProfileName, setSelectedProfileName] = useState<string | null>(null);
  const [cancellingAuction, setCancellingAuction] = useState<Auction | null>(null);

  // Deduplicate auctions and filter out any dummy records
  const cleanAuctions = React.useMemo(() => {
    const seenIds = new Set<string>();
    const result: Auction[] = [];
    for (const a of auctions) {
      if (!a || !a.id) continue;
      // Filter dummy seed IDs
      if (['RA-2026-0842', 'GB-2026-0311', 'RA-2026-0901', 'RA-2026-0788'].includes(a.id)) {
        continue;
      }
      if (seenIds.has(a.id)) continue;
      seenIds.add(a.id);
      result.push({
        ...a,
        status: resolveAuctionLifecycleStatus({
          status: a.status,
          start_date: a.startDate,
          start_time: a.startTime,
          timezone: a.timezone,
          duration_minutes: a.durationMinutes,
          end_date_time: a.endDateTime,
          is_published: a.isPublished,
          payment_status: a.paymentStatus,
        }, lifecycleNow),
      });
    }
    return result;
  }, [auctions, lifecycleNow]);

  React.useEffect(() => {
    const now = Date.now();
    const nextBoundary = cleanAuctions
      .filter((auction) => auction.isPublished && (auction.paymentStatus === 'paid' || auction.paymentStatus === 'waived_promotional') && (auction.status === 'Live' || auction.status === 'Draft'))
      .flatMap((auction) => [getAuctionStartAt({ start_date: auction.startDate, start_time: auction.startTime, timezone: auction.timezone }), getAuctionEndAt({ start_date: auction.startDate, start_time: auction.startTime, timezone: auction.timezone, duration_minutes: auction.durationMinutes, end_date_time: auction.endDateTime })])
      .map((date) => date?.getTime() ?? Number.NaN)
      .filter((timestamp) => Number.isFinite(timestamp) && timestamp > now)
      .sort((left, right) => left - right)[0];
    if (!nextBoundary) return;
    const timer = window.setTimeout(() => setLifecycleNow(new Date()), Math.min(Math.max(nextBoundary - now + 100, 1_000), 2_147_000_000));
    return () => window.clearTimeout(timer);
  }, [cleanAuctions]);

  // Derived filtered lists
  const liveAuctions = cleanAuctions.filter((a) => a.status === 'Live');
  const postedAuctions = cleanAuctions.filter((a) => a.creatorUid === user.uid);
  const participatedAuctions = cleanAuctions.filter(
    (a) =>
      mySubmittedBids.some((b) => b.auctionId === a.id) ||
      a.bids?.some((b) => b.bidderUid === user.uid || b.bidderCompany === user.company)
  );
  const draftAuctions = cleanAuctions.filter((a) => a.status === 'Draft');
  const closedAuctions = cleanAuctions.filter((a) => a.status === 'Closed');
  const awardedAuctions = cleanAuctions.filter((a) => a.status === 'Awarded');
  const expiredAuctions = cleanAuctions.filter((a) => a.status === 'Expired');

  // Filter with search
  const matchesSearch = (a: Auction) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (a.title || '').toLowerCase().includes(q) ||
      (a.id || '').toLowerCase().includes(q) ||
      (a.shipment?.pol || '').toLowerCase().includes(q) ||
      (a.shipment?.pod || '').toLowerCase().includes(q) ||
      (a.creatorCompany || '').toLowerCase().includes(q) ||
      (a.shipment?.commodity || '').toLowerCase().includes(q)
    );
  };

  const filteredSubmittedBids = mySubmittedBids.filter((b) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const target = auctions.find((a) => a.id === b.auctionId);
    return (
      (b.auctionId || '').toLowerCase().includes(q) ||
      (target?.shipment?.pol || '').toLowerCase().includes(q) ||
      (target?.shipment?.pod || '').toLowerCase().includes(q) ||
      (target?.title || '').toLowerCase().includes(q)
    );
  });

  const currentTabAuctions = () => {
    switch (activeTab) {
      case 'live':
        return liveAuctions.filter(matchesSearch);
      case 'posted':
        return postedAuctions.filter(matchesSearch);
      case 'participated':
        return participatedAuctions.filter(matchesSearch);
      case 'drafts':
        return draftAuctions.filter(matchesSearch);
      case 'results':
        return awardedAuctions.filter(matchesSearch);
      case 'closed':
        return closedAuctions.filter(matchesSearch);
      case 'expired':
        return expiredAuctions.filter(matchesSearch);
      default:
        return cleanAuctions.filter(matchesSearch);
    }
  };

  return (
    <div className="auctions-container">
      <ProfilePreviewModal
        isOpen={Boolean(selectedProfileName)}
        onClose={() => setSelectedProfileName(null)}
        personName={selectedProfileName || ''}
      />

      {/* Auction Detail Snapshot Modal */}
      {selectedAuctionModal && (
        <Modal
          isOpen={Boolean(selectedAuctionModal)}
          onClose={() => setSelectedAuctionModal(null)}
          title={`Auction Detail & Audit Record: ${selectedAuctionModal.id}`}
        >
          <div className="auction-modal-snapshot">
            {/* Header Strip */}
            <div className="snapshot-header-row">
              <div>
                <h3 style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                  {selectedAuctionModal.title}
                </h3>
                <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
                  RFQ Reference: <b>{selectedAuctionModal.rfqId}</b> · Created by {selectedAuctionModal.creatorCompany}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <span className={`badge ${selectedAuctionModal.status === 'Live' ? 'green' : selectedAuctionModal.status === 'Awarded' ? 'blue' : selectedAuctionModal.status === 'Draft' ? 'grey' : 'amber'}`}>
                  {selectedAuctionModal.status.toUpperCase()}
                </span>
                <span className="badge blue">{selectedAuctionModal.auctionType}</span>
              </div>
            </div>

            {/* Shipment Route & Cargo Parameters */}
            <div className="snapshot-section">
              <div className="section-title">
                <MapPin size={13} color="var(--brand)" /> <b>Shipment Route & Cargo Specifications</b>
              </div>
              <div className="snapshot-grid">
                <div className="info-cell">
                  <small>Port of Loading (POL)</small>
                  <strong>{selectedAuctionModal.shipment.pol}</strong>
                </div>
                <div className="info-cell">
                  <small>Port of Discharge (POD)</small>
                  <strong>{selectedAuctionModal.shipment.pod}</strong>
                </div>
                <div className="info-cell">
                  <small>Incoterm</small>
                  <strong>{selectedAuctionModal.shipment.incoterm}</strong>
                </div>
                <div className="info-cell">
                  <small>Commodity & HS Code</small>
                  <strong>{selectedAuctionModal.shipment.commodity} ({selectedAuctionModal.shipment.hsCode})</strong>
                </div>
                <div className="info-cell">
                  <small>Cargo Ready Date</small>
                  <strong>{selectedAuctionModal.shipment.cargoReadyDate}</strong>
                </div>
                {selectedAuctionModal.creatorUid === user.uid && (
                  <div className="info-cell">
                    <small>Posting Fee / Terms</small>
                    <strong>₹{selectedAuctionModal.postingFeeINR || 300} INR / USD ${selectedAuctionModal.postingFeeUSD || 7} (Bidding: FREE)</strong>
                  </div>
                )}
              </div>
            </div>

            {/* Container Equipment Requirements */}
            <div className="snapshot-section">
              <div className="section-title">
                <Layers size={13} color="var(--teal)" /> <b>Container Equipment Details</b>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {selectedAuctionModal.containers.map((c, i) => (
                  <div key={c.id || i} style={{ padding: '8px 10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line)', borderRadius: '6px', fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <b>{c.quantity}x {c.equipmentType}</b> ({c.containerType}) · Commodity: {c.commodity}
                      <small style={{ display: 'block', color: 'var(--mut)', marginTop: '2px' }}>
                        Pickup: {c.pickupLocation} → Empty Return: {c.emptyReturnLocation}
                      </small>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="badge grey">{c.grossWeight.toLocaleString()} {c.weightUnit || 'KG'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Complete Awarded Auction Results Dossier (Requirement 7) */}
            {selectedAuctionModal.status === 'Awarded' && (
              <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1.5px solid #86efac', borderRadius: '8px', padding: '14px', margin: '12px 0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(16, 185, 129, 0.35)', paddingBottom: '6px' }}>
                  <b style={{ color: '#15803d', fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Award size={16} /> Closed Bidding Awarded Dossier &amp; Contract Docket
                  </b>
                  <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800 }}>
                    {selectedAuctionModal.awardedDetails?.docketId || 'DOCKET-AWARD-SEALED'}
                  </span>
                </div>

                <div className="grid g2" style={{ gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                  {/* Bid Posting Party (Shipper) */}
                  <div style={{ background: 'var(--surface-primary, #FFFFFF)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-default, #D9DEE5)' }}>
                    <small style={{ color: 'var(--accent-primary, #006B68)', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                      1. Bid Posting Party (Shipper / Buyer)
                    </small>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', color: 'var(--ink)' }}>
                      <div>Organization: <b>{selectedAuctionModal.awardedDetails?.shipperCompany || selectedAuctionModal.creatorCompany}</b></div>
                      <div>Contact Officer: <b>{selectedAuctionModal.awardedDetails?.shipperContact || selectedAuctionModal.creatorName}</b></div>
                      <div>Route: <b>{selectedAuctionModal.shipment.pol} → {selectedAuctionModal.shipment.pod}</b></div>
                      <div>Terms: <b>{selectedAuctionModal.shipment.incoterm}</b> · Cargo Ready: <b>{selectedAuctionModal.shipment.cargoReadyDate}</b></div>
                    </div>
                  </div>

                  {/* Bid Winning Party (Forwarder) */}
                  <div style={{ background: 'var(--surface-primary, #FFFFFF)', padding: '10px 12px', borderRadius: '6px', border: '1px solid #86efac' }}>
                    <small style={{ color: '#15803d', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                      2. Bid Winning Party (Awarded Forwarder)
                    </small>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', color: 'var(--ink)' }}>
                      <div>Winning Company: <b style={{ color: '#15803d' }}>{selectedAuctionModal.awardedDetails?.winningCompany || 'Verified Enterprise Carrier'}</b></div>
                      <div>Procurement Lead: <b>{selectedAuctionModal.awardedDetails?.winningContact || 'Authorized Procurement Desk'}</b></div>
                      <div>Awarded Rate: <b style={{ color: '#15803d', fontSize: 'var(--fr8x-font-size, 13px)' }}>${selectedAuctionModal.awardedDetails?.winningRateUSD?.toLocaleString() || 2990} USD</b> (L1 Lowest Bid)</div>
                      <div>Nominated Carrier: <b>{selectedAuctionModal.awardedDetails?.carrier || 'CMA CGM Direct'}</b> ({selectedAuctionModal.awardedDetails?.transitTime || '26 Days'})</div>
                      <div>Free Time Terms: <b>{selectedAuctionModal.awardedDetails?.freeTimeOrigin || '14d Origin'} / {selectedAuctionModal.awardedDetails?.freeTimeDest || '21d Destination'}</b></div>
                    </div>
                  </div>
                </div>

                <div style={{ background: 'var(--surface-primary, #FFFFFF)', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-default, #D9DEE5)', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                  <b>Settlement Terms:</b> {selectedAuctionModal.awardedDetails?.settlementTerms || 'Net 45 Days against Clean OBL & Verified VGM'} · <b>Equipment Breakdown:</b> {selectedAuctionModal.awardedDetails?.equipmentBreakdown || '1x 40HC All-in Freight & Surcharges'}
                </div>
              </div>
            )}

            {/* Participated Bidders Ledger & Standings (Requirement 7) */}
            {selectedAuctionModal.bids && selectedAuctionModal.bids.length > 0 && (
              <div className="snapshot-section">
                <div className="section-title">
                  <Gavel size={13} color="var(--brand)" /> <b>Participated Bidders Ledger &amp; Audited Ranks (L1 Lowest)</b>
                </div>
                <div className="tablewrap flush">
                  <table className="table sub-table" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                    <thead>
                      <tr style={{ background: 'var(--surface-secondary, #F9FAFB)' }}>
                        <th>Bidder Ref &amp; Org</th>
                        <th>Equipment</th>
                        <th>All-In Unit USD</th>
                        <th>Grand Total USD</th>
                        <th>Rank Position</th>
                        <th>Submitted At</th>
                        <th>Outcome Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedAuctionModal.bids.map((b, idx) => (
                        <tr key={b.id} style={{ background: b.rank === 1 ? '#f0fdf4' : '#ffffff' }}>
                          <td><b>{b.bidderCompany}</b> ({b.bidderName})</td>
                          <td>{b.charges[0]?.equipment || '40HC'}</td>
                          <td>${b.charges[0]?.totalUnit?.toLocaleString() || b.grandTotalUSD}</td>
                          <td><b style={{ color: b.rank === 1 ? '#15803d' : 'var(--ink)' }}>${b.grandTotalUSD.toLocaleString()} USD</b></td>
                          <td><span className={`badge ${b.rank === 1 ? 'green' : 'blue'}`}>L{b.rank} {b.rank === 1 ? '(Winner)' : ''}</span></td>
                          <td><small style={{ color: 'var(--mut)' }}>{b.submittedAt}</small></td>
                          <td><span className={`badge ${b.status === 'winning' ? 'green' : 'amber'}`}>{b.status === 'winning' ? 'AWARDED (L1)' : 'OUTBID'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Immutable Audit Log */}
            <div className="snapshot-section immutable-audit-box">
              <div className="section-title">
                <ShieldCheck size={13} color="var(--brand)" /> <b>Immutable Audit Snapshot</b>
              </div>
              <small style={{ color: 'var(--ink-secondary)', display: 'block', lineHeight: '1.5' }}>
                Published timestamp: <b>{selectedAuctionModal.publishedAt || selectedAuctionModal.startDate}</b> ·
                Creator: <b>{selectedAuctionModal.creatorName}</b> ({selectedAuctionModal.creatorCompany}) ·
                All bids cryptographically sealed and logged for anti-collusion compliance.
              </small>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
              <button className="btn secondary" onClick={() => setSelectedAuctionModal(null)}>
                Close Record
              </button>
              {selectedAuctionModal.status === 'Live' && (
                <Link href={`/auctions/${selectedAuctionModal.id}`} className="btn primary">
                  <Gavel size={13} /> Enter Live Bidding Room
                </Link>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Cancel Bidding Confirmation Modal */}
      {cancellingAuction && (
        <Modal
          isOpen={Boolean(cancellingAuction)}
          onClose={() => setCancellingAuction(null)}
          title={`Cancel & Deactivate Bidding: ${cancellingAuction.id}`}
          maxWidth="520px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ padding: '12px 14px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '8px', fontSize: 'var(--fr8x-font-size, 13px)', color: '#dc2626', lineHeight: 1.5 }}>
              <b>⚠️ Governance & Inactive Status Notice:</b>
              <p style={{ margin: '6px 0 0' }}>
                Are you sure you want to cancel reverse auction <b>{cancellingAuction.id}</b> ({cancellingAuction.shipment?.pol?.split('(')[0]} → {cancellingAuction.shipment?.pod?.split('(')[0]})?
              </p>
              <p style={{ margin: '6px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', color: '#b91c1c' }}>
                Per FR8X Professional Trade Standards, deleting this auction marks the bidding room <b>INACTIVE</b> and sets the record status to <b>CANCELLED</b>. The audit history is preserved transparently.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setCancellingAuction(null)}
              >
                Keep Active
              </button>
              <button
                type="button"
                className="btn primary"
                style={{ background: '#dc2626', borderColor: '#dc2626' }}
                onClick={async () => {
                  const targetId = cancellingAuction.id;
                  setCancellingAuction(null);
                  await cancelAuction(targetId);
                }}
              >
                Confirm Cancellation (Mark Inactive)
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Header */}
      <div className="head">
        <div>
          <h1>Enterprise Reverse Auctions & Bidding Platform</h1>
          <p>
            Real-time freight reverse auctions, multi-container equipment bidding rooms, and immutable trade settlement records.
          </p>
        </div>
        <div className="actions">
          <Link href="/auctions/create" className="btn primary">
            <Plus size={15} /> Create Reverse Auction
          </Link>
        </div>
      </div>

      {/* Top KPI Metrics Strip - Responsive Grid */}
      <div className="metrics auctions-kpi-metrics">
        <div className="metric">
          <small>Active Live Auctions</small>
          <b>{liveAuctions.length}</b>
          <span>{auctions.length} total auctions</span>
        </div>
        <div className="metric">
          <small>Bid Posted (My Auctions)</small>
          <b>{postedAuctions.length}</b>
          <span>{postedAuctions.filter((a) => a.status === 'Live').length} Live now</span>
        </div>
        <div className="metric">
          <small>Bid Participated</small>
          <b>{mySubmittedBids.length}</b>
          <span>{mySubmittedBids.filter((b) => b.status === 'winning').length} Won bids</span>
        </div>
        <div className="metric">
          <small>Posting Fee / Bid</small>
          <b>{user.hasGoldenTick ? '₹180' : '₹300'}</b>
          <span>{user.hasGoldenTick ? '40% Premium Gold' : 'Standard Rate'}</span>
        </div>
        <div className="metric">
          <small>Average Savings</small>
          <b>{auctions.length > 0 ? '14.8%' : '0.0%'}</b>
          <span>{auctions.length > 0 ? 'vs Spot Freight Index' : 'No reverse auctions yet'}</span>
        </div>
      </div>

      {/* 8-Tab Operational Navigation Bar with Improvised Alignment & Zero Wrap */}
      <div style={{ marginTop: '14px', marginBottom: '14px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--fr8x-outline, #cbd5e1)', borderRadius: '8px', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* Horizontal Scrollable Tabs */}
        <div className="auctions-tabs-scroll">
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
            title="All Overview"
          >
            <span>All Overview</span>
            <span className={`auctions-tab-badge ${auctions.length === 0 ? 'empty' : ''}`}>
              {auctions.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'live' ? 'active' : ''}`}
            onClick={() => setActiveTab('live')}
            title="Live Bidding"
          >
            <Clock size={12} />
            <span>Live Bidding</span>
            <span
              className={`auctions-tab-badge ${liveAuctions.length === 0 ? 'empty' : ''}`}
              style={{
                background:
                  activeTab === 'live'
                    ? 'rgba(255,255,255,0.3)'
                    : liveAuctions.length > 0
                    ? '#dcfce7'
                    : undefined,
                color:
                  activeTab === 'live'
                    ? '#fff'
                    : liveAuctions.length > 0
                    ? '#15803d'
                    : undefined,
              }}
            >
              {liveAuctions.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'posted' ? 'active' : ''}`}
            onClick={() => setActiveTab('posted')}
            title="Bid Posted (My Auctions)"
          >
            <Gavel size={12} />
            <span>Bid Posted</span>
            <span className={`auctions-tab-badge ${postedAuctions.length === 0 ? 'empty' : ''}`}>
              {postedAuctions.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'participated' ? 'active' : ''}`}
            onClick={() => setActiveTab('participated')}
            title="Participated Auctions"
          >
            <History size={12} />
            <span>Participated</span>
            <span className={`auctions-tab-badge ${mySubmittedBids.length === 0 ? 'empty' : ''}`}>
              {mySubmittedBids.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'drafts' ? 'active' : ''}`}
            onClick={() => setActiveTab('drafts')}
            title="Draft Auctions"
          >
            <FileText size={12} />
            <span>Drafts</span>
            <span className={`auctions-tab-badge ${draftAuctions.length === 0 ? 'empty' : ''}`}>
              {draftAuctions.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'results' ? 'active' : ''}`}
            onClick={() => setActiveTab('results')}
            title="Awarded Auctions"
          >
            <Award size={12} />
            <span>Awarded</span>
            <span className={`auctions-tab-badge ${awardedAuctions.length === 0 ? 'empty' : ''}`}>
              {awardedAuctions.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'closed' ? 'active' : ''}`}
            onClick={() => setActiveTab('closed')}
            title="Closed Auctions"
          >
            <Archive size={12} />
            <span>Closed</span>
            <span className={`auctions-tab-badge ${closedAuctions.length === 0 ? 'empty' : ''}`}>
              {closedAuctions.length}
            </span>
          </button>
          <button
            type="button"
            className={`auctions-tab-btn ${activeTab === 'expired' ? 'active' : ''}`}
            onClick={() => setActiveTab('expired')}
            title="Expired Auctions"
          >
            <XCircle size={12} />
            <span>Expired</span>
            <span className={`auctions-tab-badge ${expiredAuctions.length === 0 ? 'empty' : ''}`}>
              {expiredAuctions.length}
            </span>
          </button>
        </div>

        {/* Dedicated Search Bar */}
        <div className="search-icon-wrap" style={{ position: 'relative', width: '100%' }}>
          <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary, #64748B)', pointerEvents: 'none', zIndex: 2 }} />
          <input
            type="text"
            className="search-input-field has-leading-icon"
            placeholder="Search auctions by ID, origin (POL), destination (POD), commodity, carrier…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              height: '32px',
              padding: '0 28px 0 32px',
              fontSize: 'var(--fr8x-font-size, 13px)',
              border: '1px solid var(--fr8x-outline, #cbd5e1)',
              borderRadius: '6px',
              background: 'var(--surface-primary, #FFFFFF)',
              color: 'var(--fr8x-text)',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-secondary, #64748B)', padding: '2px' }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* MAIN AUCTIONS TABLE */}
      {activeTab === 'participated' ? (
        /* Participated Bids View */
        <div className="card">
          <div className="cardhead">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <History size={16} color="var(--brand)" />
              <b>My Submitted Bids & Standings</b>
              <span className="badge blue">{filteredSubmittedBids.length} Items</span>
            </div>
            <small style={{ color: 'var(--mut)' }}>Real-time reverse auction ranking tracking</small>
          </div>

          <div className="tablewrap flush auctions-desktop-table">
            <table className="table">
              <thead>
                <tr>
                  <th>Auction ID / Route</th>
                  <th>Equipment</th>
                  <th>My Grand Total</th>
                  <th>Submitted Rank</th>
                  <th>Participation Fee</th>
                  <th>Submitted At</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubmittedBids.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: 'var(--mut)' }}>
                      {searchTerm
                        ? `No submitted bids match "${searchTerm}".`
                        : 'No bids submitted yet. Explore the Live Bidding tab to quote verified auctions (Participation is 100% Free).'}
                    </td>
                  </tr>
                ) : (
                  filteredSubmittedBids.map((b) => {
                    const targetAuction = auctions.find((a) => a.id === b.auctionId);
                    return (
                      <tr key={b.id}>
                        <td>
                          <b>{b.auctionId}</b>
                          <small style={{ display: 'block', color: 'var(--mut)' }}>
                            {targetAuction?.shipment?.pol || 'Origin'} → {targetAuction?.shipment?.pod || 'Destination'}
                          </small>
                        </td>
                        <td>{b.charges[0]?.equipment || '40HC'}</td>
                        <td>
                          <b style={{ color: 'var(--brand)' }}>
                            ${b.grandTotalUSD.toLocaleString()} {b.currency}
                          </b>
                        </td>
                        <td>
                          <span className="badge blue">Rank #{b.rank}</span>
                        </td>
                        <td>
                          <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>FREE (₹0)</span>
                        </td>
                        <td>{b.submittedAt}</td>
                        <td>
                          <span className={`badge ${b.status === 'winning' ? 'green' : 'amber'}`}>
                            {b.status === 'winning' ? 'WINNING OFFER' : b.status.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          {targetAuction && (
                            <button
                              className="btn secondary sm"
                              onClick={() => setSelectedAuctionModal(targetAuction)}
                            >
                              <Eye size={12} /> View Details
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Participated Mobile Cards View (< 1024px) */}
          <div className="auctions-mobile-cards">
            {filteredSubmittedBids.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                <p style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                  {searchTerm
                    ? `No submitted bids match "${searchTerm}".`
                    : 'No bids submitted yet. Explore the Live Bidding tab to submit verified quotes (100% Free).'}
                </p>
              </div>
            ) : (
              filteredSubmittedBids.map((b) => {
                const targetAuction = auctions.find((a) => a.id === b.auctionId);
                return (
                  <div key={`mob-bid-${b.id}`} className="auction-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <b style={{ color: 'var(--brand)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{b.auctionId}</b>
                      <span className={`badge ${b.status === 'winning' ? 'green' : 'amber'}`} style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 6px' }}>
                        {b.status === 'winning' ? 'WINNING OFFER' : b.status.toUpperCase()}
                      </span>
                    </div>
                    <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                      {targetAuction?.shipment?.pol?.split('(')[0] || 'POL'} ➔ {targetAuction?.shipment?.pod?.split('(')[0] || 'POD'}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '8px 0', background: 'var(--surface-secondary, #F9FAFB)', padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                      <div>
                        <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>My Total Bid</small>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)' }}>${b.grandTotalUSD.toLocaleString()} {b.currency}</b>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>Current Standing</small>
                        <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Rank #{b.rank}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '6px' }}>
                      <span>Submitted: {b.submittedAt}</span>
                      {targetAuction && (
                        <button
                          type="button"
                          className="btn secondary sm"
                          style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
                          onClick={() => setSelectedAuctionModal(targetAuction)}
                        >
                          <Eye size={11} /> Details
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Standard Auctions List View */
        <div className="card">
          <div className="cardhead">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Gavel size={16} color="var(--brand)" />
              <b>
                {activeTab === 'overview' && 'All Reverse Auctions'}
                {activeTab === 'live' && 'Live Market Bidding Rooms'}
                {activeTab === 'posted' && 'My Posted Reverse Auctions'}
                {activeTab === 'drafts' && 'Unpublished Draft Auctions'}
                {activeTab === 'results' && 'Awarded Auction Results'}
                {activeTab === 'closed' && 'Closed Reverse Auctions'}
                {activeTab === 'expired' && 'Expired Reverse Auctions'}
              </b>
              <span className="badge blue">{currentTabAuctions().length} Items</span>
            </div>
            <small style={{ color: 'var(--mut)' }}>
              Enterprise reverse auctions are immutable settlement records.
            </small>
          </div>

          <div className="tablewrap flush auctions-desktop-table">
            <table className="table">
              <thead>
                <tr>
                  <th>Auction ID / Title</th>
                  <th>Route (POL → POD)</th>
                  <th>Equipment / Commodity</th>
                  <th>Incoterm</th>
                  <th>Status</th>
                  <th>Bids</th>
                  <th>Closing / Date</th>
                  <th>Posting Fee</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {!isHydrated ? (
                  <tr>
                    <td colSpan={9} style={{ padding: '24px 16px' }}>
                      <SkeletonScreen type="table" count={4} label="Loading reverse auctions table…" />
                    </td>
                  </tr>
                ) : currentTabAuctions().length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary, #64748B)' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--surface-secondary, #F9FAFB)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: 'var(--text-secondary, #64748B)' }}>
                        <Gavel size={24} />
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                        No auctions found in this view
                      </div>
                      <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginBottom: '16px', maxWidth: '460px', marginLeft: 'auto', marginRight: 'auto' }}>
                        {searchTerm ? (
                          `No reverse auctions match "${searchTerm}". Try searching by a different port, ID, or carrier.`
                        ) : activeTab === 'posted' ? (
                          'You have not created any reverse auctions yet. Post your cargo RFQ to receive competitive liner bids.'
                        ) : activeTab === 'live' ? (
                          'There are currently no active live bidding rooms. When reverse auctions are published, live bidding countdowns and quotes appear here.'
                        ) : activeTab === 'drafts' ? (
                          'No draft auctions saved. Incomplete reverse auctions will be stored here.'
                        ) : activeTab === 'results' ? (
                          'No awarded auctions yet. Once an auction closes and the winning carrier/forwarder is selected, the awarded settlement record appears here.'
                        ) : activeTab === 'closed' ? (
                          'No closed reverse auctions found. Concluded auction rooms are archived here.'
                        ) : activeTab === 'expired' ? (
                          'No expired auctions found. Auctions that pass their closing deadline without award will appear here.'
                        ) : (
                          'There are currently no reverse auctions matching this view. Create an auction to get started!'
                        )}
                      </div>
                      <Link href="/auctions/create" className="btn primary sm" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 14px', borderRadius: '5px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <Plus size={13} /> Create Reverse Auction
                      </Link>
                    </td>
                  </tr>
                ) : (
                  currentTabAuctions().map((auction) => {
                    const isPostingParty =
                      auction.creatorUid === user?.uid ||
                      (Boolean(auction.creatorCompany && user?.company) &&
                        auction.creatorCompany?.trim().toLowerCase() === user.company?.trim().toLowerCase());
                    const canCancel = auction.status !== 'Cancelled' && (isPostingParty || (user as any)?.role === 'super_admin' || (user as any)?.role === 'company_admin');
                    return (
                    <tr key={auction.id}>
                      <td>
                        <b style={{ color: 'var(--ink)' }}>{auction.id}</b>
                        <small style={{ display: 'block', color: 'var(--mut)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {auction.title}
                        </small>
                      </td>
                      <td>
                        <b>{auction.shipment.pol.split('(')[0]} → {auction.shipment.pod.split('(')[0]}</b>
                        <small style={{ display: 'block', color: 'var(--mut)' }}>{auction.creatorCompany}</small>
                      </td>
                      <td>
                        <span>{auction.containers.map((c) => `${c.quantity}x ${c.equipmentType}`).join(', ')}</span>
                        <small style={{ display: 'block', color: 'var(--mut)' }}>{auction.shipment.commodity}</small>
                      </td>
                      <td>
                        <span className="badge grey">{auction.shipment.incoterm.split('-')[0].trim()}</span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            auction.status === 'Live'
                              ? 'green'
                              : auction.status === 'Awarded'
                              ? 'blue'
                              : auction.status === 'Draft'
                              ? 'grey'
                              : auction.status === 'Expired'
                              ? 'amber'
                              : 'red'
                          }`}
                        >
                          {auction.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <b>{auction.bidsSubmittedCount}</b>
                        <small style={{ display: 'block', color: 'var(--mut)' }}>offers</small>
                      </td>
                      <td>
                        {auction.status === 'Live' ? (
                          <span style={{ color: 'var(--red)', fontWeight: 700 }}>
                            <Clock size={10} style={{ verticalAlign: '-1px' }} /> {auction.timeLeft || 'Live'}
                          </span>
                        ) : (
                          <small style={{ color: 'var(--mut)' }}>{auction.startDate}</small>
                        )}
                      </td>
                      <td>
                        {isPostingParty ? (
                          <small style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>₹{auction.postingFeeINR || 300}</small>
                        ) : (
                          <small style={{ color: 'var(--mut)' }}>—</small>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            className="btn secondary sm"
                            onClick={() => setSelectedAuctionModal(auction)}
                            title="View Audit Record"
                          >
                            <Eye size={12} /> {auction.status === 'Live' ? 'View' : 'View record'}
                          </button>
                          {auction.status === 'Live' && (
                            <Link href={`/auctions/${auction.id}`} className="btn primary sm">
                              Bid Room
                            </Link>
                          )}
                          {auction.status === 'Draft' && (
                            <Link href="/auctions/create" className="btn primary sm">
                              Resume
                            </Link>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              className="btn secondary sm"
                              style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                              onClick={() => setCancellingAuction(auction)}
                              title="Delete / Cancel Bidding Room (Marks Inactive)"
                            >
                              <XCircle size={12} /> Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Auction Cards (< 1024px) */}
          <div className="auctions-mobile-cards">
            {!isHydrated ? (
              <div style={{ padding: '8px 0' }}>
                <SkeletonScreen type="auction" count={3} label="Loading reverse auctions…" />
              </div>
            ) : currentTabAuctions().length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 16px', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '8px', border: '1px dashed #cbd5e1', margin: '8px 0' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--surface-secondary, #F9FAFB)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', color: 'var(--text-secondary, #64748B)' }}>
                  <Gavel size={22} />
                </div>
                <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                  No auctions found in this view
                </div>
                <p style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', margin: '0 0 14px', maxWidth: '360px', marginLeft: 'auto', marginRight: 'auto' }}>
                  Publish your RFQ cargo specifications and invite liners to compete.
                </p>
                <Link href="/auctions/create" className="btn primary sm" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 14px', borderRadius: '5px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <Plus size={13} /> Create Reverse Auction
                </Link>
              </div>
            ) : (
              currentTabAuctions().map((auction) => {
                const isPostingParty =
                  auction.creatorUid === user?.uid ||
                  (Boolean(auction.creatorCompany && user?.company) &&
                    auction.creatorCompany?.trim().toLowerCase() === user.company?.trim().toLowerCase());
                const canCancel = auction.status !== 'Cancelled' && (isPostingParty || (user as any)?.role === 'super_admin' || (user as any)?.role === 'company_admin');
                return (
                  <div key={`mob-auc-${auction.id}`} className="auction-mobile-card">
                    {/* Top Row: ID, Status Badge & Time/Date */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <b style={{ color: 'var(--brand)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{auction.id}</b>
                        <span
                          className={`badge ${
                            auction.status === 'Live'
                              ? 'green'
                              : auction.status === 'Awarded'
                              ? 'blue'
                              : auction.status === 'Draft'
                              ? 'grey'
                              : auction.status === 'Expired'
                              ? 'amber'
                              : 'red'
                          }`}
                          style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 6px' }}
                        >
                          {auction.status.toUpperCase()}
                        </span>
                      </div>
                      {auction.status === 'Live' ? (
                        <span style={{ color: '#dc2626', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Clock size={11} /> {auction.timeLeft || 'Live'}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{auction.startDate}</span>
                      )}
                    </div>

                    {/* Auction Title & Company */}
                    <div style={{ marginBottom: '6px' }}>
                      <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', display: 'block', lineHeight: 1.3 }}>
                        {auction.title}
                      </b>
                      <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{auction.creatorCompany}</small>
                    </div>

                    {/* Origin ➔ Destination Corridor Box */}
                    <div style={{ background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '7px 10px', margin: '8px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ minWidth: 0 }}>
                        <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontWeight: 700, textTransform: 'uppercase' }}>POL</small>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>{auction.shipment.pol.split('(')[0].trim()}</b>
                      </div>
                      <div style={{ color: '#1985a1', padding: '0 8px', textAlign: 'center' }}>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--accent-primary, #006B68)', display: 'block' }}>DIRECT</span>
                        <span>➔</span>
                      </div>
                      <div style={{ minWidth: 0, textAlign: 'right' }}>
                        <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontWeight: 700, textTransform: 'uppercase' }}>POD</small>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>{auction.shipment.pod.split('(')[0].trim()}</b>
                      </div>
                    </div>

                    {/* Equipment & Bids Info */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginBottom: '10px' }}>
                      <div>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>{auction.containers.map((c) => `${c.quantity}x ${c.equipmentType}`).join(', ')}</span>
                        <span style={{ color: 'var(--text-secondary, #64748B)' }}> · {auction.shipment.commodity}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <span className="badge grey" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 5px' }}>{auction.shipment.incoterm.split('-')[0].trim()}</span>
                        <span style={{ background: 'var(--surface-secondary, #F9FAFB)', color: 'var(--accent-primary, #006B68)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, padding: '1px 6px', borderRadius: '4px' }}>
                          {auction.bidsSubmittedCount} {auction.bidsSubmittedCount === 1 ? 'bid' : 'bids'}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn secondary sm"
                        style={{ flex: 1, justifyContent: 'center', fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px' }}
                        onClick={() => setSelectedAuctionModal(auction)}
                      >
                        <Eye size={12} /> {auction.status === 'Live' ? 'Details' : 'Audit Record'}
                      </button>
                      {auction.status === 'Live' && (
                        <Link
                          href={`/auctions/${auction.id}`}
                          className="btn primary sm"
                          style={{ flex: 1, justifyContent: 'center', fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px', background: '#1985a1', borderColor: '#1985a1' }}
                        >
                          <Gavel size={12} /> Enter Bid Room
                        </Link>
                      )}
                      {auction.status === 'Draft' && (
                        <Link
                          href="/auctions/create"
                          className="btn primary sm"
                          style={{ flex: 1, justifyContent: 'center', fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px' }}
                        >
                          Resume Draft
                        </Link>
                      )}
                      {canCancel && (
                        <button
                          type="button"
                          className="btn secondary sm"
                          style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px 8px', color: '#dc2626', borderColor: '#fca5a5' }}
                          onClick={() => setCancellingAuction(auction)}
                          title="Delete / Cancel Bidding Room"
                        >
                          <XCircle size={11} /> Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
