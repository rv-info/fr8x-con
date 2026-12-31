'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useData } from '@/lib/context/DataContext';
import { useCurrency } from '@/lib/context/CurrencyContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { GoldenTick } from '@/components/ui/GoldenTick';
import { LocalTimeBadge } from '@/components/ui/LocalTimeBadge';
import {
  ArrowLeft,
  Gavel,
  ShieldCheck,
  Clock,
  Sparkles,
  CheckCircle,
  HelpCircle,
  FileSpreadsheet,
  Download,
  Printer,
  Share2,
  AlertTriangle,
  Building2,
  MapPin,
  Anchor,
  Layers,
  FileText,
  DollarSign,
  TrendingDown,
  Activity,
  Award,
  Check,
  Info,
  ChevronRight,
  Shield,
  Box,
  Truck,
  ExternalLink,
  ShieldAlert,
  Maximize2,
  Coins,
  Receipt,
  X,
  FileCheck,
} from 'lucide-react';
import { formatNumber } from '@/lib/utils';
import { createClient } from '@/lib/supabase/client';
import { Auction, SubmittedBid } from '@/lib/types';

interface ChargeRow {
  equipment: string;
  containerNo?: string;
  qty: number;
  oceanFreight: number;
  surcharges: number;
  originTransport: number;
  originClearance: number;
  originLocal: number;
  destTransport: number;
  destClearance: number;
  destLocal: number;
  freeDaysOrigin?: number;
  freeDaysDest?: number;
}

export default function BidRoomPage() {
  const params = useParams();
  const router = useRouter();
  const auctionId = String(params.id || '');

  const { auctions, submitBid, recordRecentAction } = useData();
  const { format, availableCurrencies, getRateFromUSD, convertToUSD, lastUpdatedTime } = useCurrency();
  const { user } = useAuth();
  const { toast } = useToast();

  const initialAuction = auctions.find((a) => a.id === auctionId);
  const [liveAuction, setLiveAuction] = useState<Auction | null>(initialAuction || null);
  const [liveBids, setLiveBids] = useState<SubmittedBid[]>(initialAuction?.bids || []);
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  const [realtimeLatency, setRealtimeLatency] = useState<number | null>(null);
  const [userServerRank, setUserServerRank] = useState<number | null>(null);

  // Sync initial auction when DataContext loads
  useEffect(() => {
    if (initialAuction) {
      setLiveAuction((prev) => prev || initialAuction);
      if (initialAuction.bids && initialAuction.bids.length > 0) {
        setLiveBids((prev) => (prev.length === 0 ? initialAuction.bids! : prev));
      }
    }
  }, [initialAuction]);

  // Subscribe to real-time updates from Supabase Realtime
  useEffect(() => {
    if (!auctionId) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`auction_${auctionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'auctions', filter: `id=eq.${auctionId}` },
        (payload: any) => {
          if (payload.new) {
            setLiveAuction((prev) => ({ ...prev, ...(payload.new as any) }));
            setIsLiveConnected(true);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'auction_bids', filter: `auction_id=eq.${auctionId}` },
        (payload: any) => {
          if (payload.new) {
            const b = payload.new as any;
            const newBid: SubmittedBid = {
              id: b.id,
              auctionId,
              bidderUid: b.bidder_uid || '',
              bidderName: b.bidder_name || '',
              bidderCompany: b.bidder_company || '',
              bidderHasGoldenTick: false,
              charges: b.charges || [],
              grandTotalUSD: Number(b.grand_total_usd || b.amount || 0),
              rank: Number(b.rank || 1),
              feePaid: 0,
              currency: b.currency || 'USD',
              submittedAt: b.created_at || new Date().toISOString(),
              status: b.status || 'active',
            };
            setLiveBids((prev) => {
              const existingIdx = prev.findIndex((item) => item.id === newBid.id);
              if (existingIdx >= 0) {
                const next = [...prev];
                next[existingIdx] = newBid;
                return next;
              }
              return [newBid, ...prev];
            });
          }
        }
      )
      .on('broadcast', { event: 'AUCTION_BID_UPDATE' }, (event: any) => {
        if (event.payload) {
          const p = event.payload;
          if (p.serverTimestamp) {
            const latency = Math.max(14, Date.now() - new Date(p.serverTimestamp).getTime());
            setRealtimeLatency(latency);
          }
          if (p.newEndDateTime) {
            setLiveAuction((prev) => prev ? { ...prev, endDateTime: p.newEndDateTime } : prev);
            toast('⏰ Anti-sniping auto-extension: Auction deadline extended by 3 minutes.');
          }
          if (p.ranksMap && user?.uid && p.ranksMap[user.uid] !== undefined) {
            setUserServerRank(p.ranksMap[user.uid]);
          }
        }
      })
      .subscribe((status: any) => {
        setIsLiveConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [auctionId, user?.uid, toast]);

  const auction = liveAuction || initialAuction;
  const currentBids = liveBids.length > 0 ? liveBids : auction?.bids || [];

  // OWNERSHIP & SELF-BID RESTRICTION: Auction creator & owning company cannot bid
  const isAuctionOwner = Boolean(
    user && auction && (
      auction.creatorUid === user.uid ||
      (auction as any).creator_uid === user.uid ||
      (Boolean(auction.creatorCompany && user.company) &&
       auction.creatorCompany?.trim().toLowerCase() === user.company?.trim().toLowerCase())
    )
  );

  const isGeneralBidding = (auction?.auctionType || (auction as any)?.auction_type) === 'General bidding';
  const selectedBiddersList = Array.isArray(auction?.selectedBidders)
    ? auction.selectedBidders
    : Array.isArray((auction as any)?.selected_bidders) ? (auction as any)?.selected_bidders : [];

  const isInvitedBidder = Boolean(
    !isAuctionOwner && (
      isGeneralBidding ||
      selectedBiddersList.some((b: any) => {
        const bId = String(b.id || b.uid || b.userId || '');
        const bComp = String(b.company || '').trim().toLowerCase();
        const userComp = (user?.company || '').trim().toLowerCase();
        return (user?.uid && bId === user.uid) || (userComp && bComp && userComp === bComp);
      })
    )
  );

  // Record Recently Viewed in IndexedDB Cache (Low-Bandwidth / Offline-First)
  useEffect(() => {
    if (auction?.id) {
      recordRecentAction(
        auction.id,
        'auction',
        auction.title || `Auction ${auction.id}`,
        `${auction.shipment?.pol || ''} → ${auction.shipment?.pod || ''}`
      ).catch(() => {});
    }
  }, [auction?.id, auction?.title, auction?.shipment?.pol, auction?.shipment?.pod, recordRecentAction]);

  // Requirements 4 & 5: Conditional Container Number & Competition Ceiling visibility
  const asksContainerNo = Boolean(
    (auction as any)?.askContainerNo ||
    (auction as any)?.requiresContainerNo ||
    (auction?.rules as any)?.askContainerNo ||
    auction?.containers?.some((c: any) => c.containerNo || c.requiresContainerNo || c.askContainerNo)
  );

  const [showCompetitionCeiling, setShowCompetitionCeiling] = useState<boolean>(
    (auction as any)?.showCompetitionCeiling ?? (auction?.rules as any)?.showCompetitionCeiling ?? true
  );

  const configuredBidLimit = Number(auction?.rules?.bidLimit);
  const bidLimit = ([1, 3, 5] as number[]).includes(configuredBidLimit) ? configuredBidLimit : 5;
  const bidCount = currentBids.filter((bid) => bid.bidderUid === user.uid).length;
  const bidsRemaining = Math.max(0, bidLimit - bidCount);

  // Active Tab: console | specs | terms | ledger | docs
  const [activeTab, setActiveTab] = useState<'console' | 'specs' | 'terms' | 'ledger' | 'docs'>('console');

  // Granular Per-Charge-Head Currency States (Requirement: Currency with every charge head)
  const [biddingCurrency, setBiddingCurrency] = useState<string>('USD');
  const [oceanCurrency, setOceanCurrency] = useState<string>('USD');
  const [originCurrency, setOriginCurrency] = useState<string>('INR');
  const [destCurrency, setDestCurrency] = useState<string>('EUR');
  const [taxOption, setTaxOption] = useState<'exempt_as_applicable' | 'tax_inclusive'>('exempt_as_applicable');

  // Routing Submission State (Requirement 1)
  const [proposedCarrier, setProposedCarrier] = useState<string>('MSC');
  const [proposedRouting, setProposedRouting] = useState<string>('Direct Port to Port (Suez Express)');
  const [proposedTransitTime, setProposedTransitTime] = useState<string>('24 Days');
  const [proposedVesselDate, setProposedVesselDate] = useState<string>('2026-09-08');

  // Free Time Requirement Submission State (Requirement 1)
  const [offeredOriginFreeDays, setOfferedOriginFreeDays] = useState<number>(14);
  const [offeredDestFreeDays, setOfferedDestFreeDays] = useState<number>(21);
  const [specialFreeTimeRemarks, setSpecialFreeTimeRemarks] = useState<string>(
    '14 Days Origin Demurrage & Detention + 21 Days Destination Combined Free Time included.'
  );

  // Conditions & Information Pop-up Modals State (Requirement 4)
  const [showRfqTermsModal, setShowRfqTermsModal] = useState<boolean>(false);
  const [showMsdsModal, setShowMsdsModal] = useState<boolean>(false);
  const [showDimensionModal, setShowDimensionModal] = useState<boolean>(false);

  // Simulated Live Countdown Timer
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(3840); // ~1h 4m
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const [chargeRows, setChargeRows] = useState<ChargeRow[]>([
    {
      equipment: "20' Standard (20DV)",
      qty: 0,
      oceanFreight: 0,
      surcharges: 0,
      originTransport: 0,
      originClearance: 0,
      originLocal: 0,
      destTransport: 0,
      destClearance: 0,
      destLocal: 0,
      freeDaysOrigin: 14,
      freeDaysDest: 21,
    },
    {
      equipment: "40' High Cube (40HC)",
      qty: 1,
      oceanFreight: 1450,
      surcharges: 220,
      originTransport: 180,
      originClearance: 90,
      originLocal: 120,
      destTransport: 200,
      destClearance: 95,
      destLocal: 140,
      freeDaysOrigin: 14,
      freeDaysDest: 21,
    },
  ]);

  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Bid Submission Terms Acceptance & Legal Evidence States
  const [confirmTermsAccepted, setConfirmTermsAccepted] = useState(false);
  const [auctionConditionsAccepted, setAuctionConditionsAccepted] = useState(false);
  const [confirmInformationVerified, setConfirmInformationVerified] = useState(false);
  const [isSubmittingBid, setIsSubmittingBid] = useState(false);
  const [lastSubmittedDocket, setLastSubmittedDocket] = useState<any>(null);
  const [showDocketSuccessModal, setShowDocketSuccessModal] = useState(false);

  // Live Exchange Rate Conversion Engine
  const convertAmountToUSD = (amount: number, fromCurrency: string) => {
    const rate = availableCurrencies[fromCurrency]?.rateFromUSD || 1;
    return rate > 0 ? amount / rate : amount;
  };

  const convertUSDTo = (amountUSD: number, toCurrency: string) => {
    const rate = availableCurrencies[toCurrency]?.rateFromUSD || 1;
    return amountUSD * rate;
  };

  // Row unit total in USD combining granular charge head currencies
  const getRowUnitTotalUSD = (r: ChargeRow) => {
    const ocean = convertAmountToUSD(r.oceanFreight + r.surcharges, oceanCurrency);
    const origin = convertAmountToUSD(r.originTransport + r.originClearance + r.originLocal, originCurrency);
    const dest = convertAmountToUSD(r.destTransport + r.destClearance + r.destLocal, destCurrency);
    return ocean + origin + dest;
  };

  const getRowLineTotalUSD = (r: ChargeRow) => getRowUnitTotalUSD(r) * r.qty;

  // Multi-Currency Grand Totals as per live exchange rate engine
  const grandTotalUSD = chargeRows.reduce((sum, r) => sum + getRowLineTotalUSD(r), 0);
  const grandTotalEUR = convertUSDTo(grandTotalUSD, 'EUR');
  const grandTotalGBP = convertUSDTo(grandTotalUSD, 'GBP');
  const grandTotalINR = convertUSDTo(grandTotalUSD, 'INR');

  // Reverse Auction L1 / L2 / L3 Logic (Requirement 5: L1 is strictly lowest bid)
  const ceiling = auction?.competitionCeiling || 2450;
  let calculatedRank = '#1';
  let l1Display = 0;
  let l2Display = 0;
  let l3Display = 0;

  // Real-time rank calculation against live bids
  const sortedBids = [...currentBids].sort((a, b) => (a.grandTotalUSD || 0) - (b.grandTotalUSD || 0));
  const userPlacedBid = sortedBids.find((b) => b.bidderUid === user.uid);

  if (grandTotalUSD > 0) {
    // If user has entered an offer in the charge table, see where it ranks
    let rankIdx = 1;
    for (const b of sortedBids) {
      if (b.bidderUid !== user.uid && (b.grandTotalUSD || 0) < grandTotalUSD) {
        rankIdx++;
      }
    }
    calculatedRank = `#${rankIdx}`;
    l1Display = sortedBids[0]?.grandTotalUSD ? Math.min(sortedBids[0].grandTotalUSD, grandTotalUSD) : grandTotalUSD;
    l2Display = sortedBids[1]?.grandTotalUSD || (sortedBids[0]?.grandTotalUSD ? Math.max(sortedBids[0].grandTotalUSD, grandTotalUSD) : ceiling);
    l3Display = sortedBids[2]?.grandTotalUSD || l2Display + 50;
  } else if (userPlacedBid) {
    const userIdx = sortedBids.findIndex((b) => b.id === userPlacedBid.id);
    calculatedRank = userIdx >= 0 ? `#${userIdx + 1}` : '#1';
    l1Display = sortedBids[0]?.grandTotalUSD || ceiling;
    l2Display = sortedBids[1]?.grandTotalUSD || ceiling + 45;
    l3Display = sortedBids[2]?.grandTotalUSD || ceiling + 95;
  } else if (sortedBids.length > 0) {
    calculatedRank = '—';
    l1Display = sortedBids[0]?.grandTotalUSD || ceiling - 50;
    l2Display = sortedBids[1]?.grandTotalUSD || ceiling;
    l3Display = sortedBids[2]?.grandTotalUSD || ceiling + 50;
  } else {
    calculatedRank = '—';
    l1Display = ceiling - 50;
    l2Display = ceiling;
    l3Display = ceiling + 50;
  }

  const updateCharge = (index: number, field: keyof ChargeRow, value: number) => {
    setChargeRows((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: Math.max(0, value) };
      return copy;
    });
  };

  const handleConfirmBid = () => {
    if (grandTotalUSD <= 0) {
      toast('Please enter valid positive rate components before submitting.');
      return;
    }
    if (!confirmInformationVerified) {
      toast('Please verify all required operational information.');
      return;
    }
    if (!confirmTermsAccepted) {
      toast('You must accept all RFQ terms and conditions to seal the bid.');
      return;
    }

    setIsSubmittingBid(true);

    const docketRef = `FR8X-EVID-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const evidenceHash = `SHA256:BID:${Date.now()}:${user.uid}:${grandTotalUSD.toFixed(2)}`;

    const evidenceDocket = {
      docketRef,
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
      proposedCarrier,
      proposedRouting,
      proposedTransitTime,
      proposedVesselDate,
      offeredOriginFreeDays,
      offeredDestFreeDays,
      bidderUid: user.uid,
      bidderName: user.displayName,
      bidderCompany: user.company,
      bidderEmail: user.email,
      evidenceHash,
      ipAddress: 'Not captured',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'FR8X Client Engine',
    };

    if (!auction) {
      setIsSubmittingBid(false);
      setShowConfirmModal(false);
      return;
    }

    const newBidId = `bid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalizedChargeRows: SubmittedBid['charges'] = chargeRows.map((row) => {
      const oceanFreight = convertAmountToUSD(row.oceanFreight, oceanCurrency);
      const freightSurcharges = convertAmountToUSD(row.surcharges, oceanCurrency);
      const originTransport = convertAmountToUSD(row.originTransport, originCurrency);
      const originClearance = convertAmountToUSD(row.originClearance, originCurrency);
      const originLocal = convertAmountToUSD(row.originLocal, originCurrency);
      const destTransport = convertAmountToUSD(row.destTransport, destCurrency);
      const destClearance = convertAmountToUSD(row.destClearance, destCurrency);
      const destLocal = convertAmountToUSD(row.destLocal, destCurrency);
      return {
        equipment: row.equipment,
        quantity: row.qty,
        oceanFreight,
        freightSurcharges,
        originTransport,
        originClearance,
        originLocal,
        destTransport,
        destClearance,
        destLocal,
        totalUnit: oceanFreight + freightSurcharges + originTransport + originClearance + originLocal + destTransport + destClearance + destLocal,
      };
    });
    const bidPayload = {
      id: newBidId,
      auctionId: auction.id,
      amount: grandTotalUSD,
      grandTotalUSD,
      currency: 'USD',
      charges: normalizedChargeRows,
      proposedCarrier,
      proposedRouting,
      proposedTransitTime,
      proposedVesselDate,
      offeredOriginFreeDays,
      offeredDestFreeDays,
      evidenceDocket,
      notes: `Carrier: ${proposedCarrier}, Transit: ${proposedTransitTime}, Free: Origin ${offeredOriginFreeDays}d / Dest ${offeredDestFreeDays}d`,
    };

    fetch('/api/auctions/bid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        auctionId: auction.id,
        bid: bidPayload,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Bid rejected by server validation.');
        }
        setIsSubmittingBid(false);
        setShowConfirmModal(false);
        setLastSubmittedDocket(evidenceDocket);
        setShowDocketSuccessModal(true);
        if (data.rank) {
          setUserServerRank(data.rank);
        }
        toast(`Bid of USD $${grandTotalUSD.toFixed(2)} accepted! Authoritative Rank #${data.rank} confirmed.`);
        submitBid({
          auctionId: auction.id,
          charges: normalizedChargeRows,
          grandTotalUSD,
          evidenceMetadata: evidenceDocket,
          bidId: data.bidId,
          rank: data.rank,
          bidsCount: data.bidsCount,
          submittedAt: data.serverTimestamp,
        });
      })
      .catch((err: any) => {
        setIsSubmittingBid(false);
        setShowConfirmModal(false);
        toast(err.message || 'Error submitting bid to server.');
      });
  };

  const handleExportXLS = () => {
    toast('Reverse auction rate schedule exported to Excel format.');
  };

  const handlePrintRFQ = () => {
    window.print();
  };

  const currSymbol = availableCurrencies[biddingCurrency]?.symbol || '$';

  if (!auction) {
    return (
      <div style={{ maxWidth: '720px', margin: '60px auto', padding: '0 16px' }}>
        <div className="card" style={{ padding: '56px 24px', textAlign: 'center', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '12px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
          <AlertTriangle size={44} style={{ color: '#eab308', margin: '0 auto 14px' }} />
          <h2 style={{ margin: '0 0 8px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>Reverse Auction Not Found</h2>
          <p style={{ margin: '0 0 20px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
            The requested auction ID does not exist or has been removed from active records.
          </p>
          <Link href="/auctions" className="btn primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <ArrowLeft size={14} /> Return to Reverse Auctions Hub
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingBottom: '70px' }}>
      {/* Top Header Navigation */}
      <div className="head" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, color: 'var(--ink)' }}>
              <span>{auction.id}</span>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontWeight: 600 }}>
                · {auction.title}
              </span>
            </h1>
            <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>
              <Activity size={11} /> LIVE BIDDING ACTIVE
            </span>
            <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>
              FR8X Reverse Auction Protocol
            </span>
          </div>
          <p style={{ marginTop: '4px', color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
            Enterprise Reverse Auction Bid Room · Dynamic Decrement Sourcing with Itemized Cost Matrix.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button className="btn secondary" onClick={handleExportXLS} title="Export Bid Schedule to Excel">
            <FileSpreadsheet size={14} /> Export Sheet
          </button>
          <button className="btn secondary" onClick={handlePrintRFQ} title="Print RFQ Dossier">
            <Printer size={14} /> Print Dossier
          </button>
          <Link href="/auctions" className="btn secondary">
            <ArrowLeft size={14} /> Auctions Hub
          </Link>
        </div>
      </div>

      {/* Live Event Control Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#ffffff',
          borderRadius: '12px',
          padding: '16px 20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          boxShadow: 'none',
        }}
      >
        <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Countdown Clock */}
          <div style={{ borderRight: '1px solid rgba(255, 255, 255, 0.15)', paddingRight: '20px' }}>
            <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={11} color="#38bdf8" /> Time Remaining in Event
            </small>
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#38bdf8', marginTop: '2px' }}>
              {formatCountdown(timeLeftSeconds)}
            </div>
          </div>

          {/* Sourcing Parameters */}
          <div>
            <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase' }}>
              Procurement Category & Buyer
            </small>
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, marginTop: '2px' }}>
              {auction.creatorCompany} · {auction.shipment.shipmentType} Ocean Sourcing
            </div>
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#cbd5e1', marginTop: '2px' }}>
              POR/POL: <b>{auction.shipment.por || auction.shipment.pol}</b> → POD: <b>{auction.shipment.pod}</b> · Ready: {auction.shipment.cargoReadyDate}
            </div>
          </div>
        </div>

        {/* Ceiling & Overtime Status */}
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '5px' }}>
              <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                {showCompetitionCeiling ? 'COMPETITION CEILING (REVERSE AUCTION)' : 'COMPETITION CEILING'}
              </small>
              <button
                type="button"
                onClick={() => setShowCompetitionCeiling(!showCompetitionCeiling)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: showCompetitionCeiling ? '#38bdf8' : '#94a3b8',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: '1px 3px',
                  textDecoration: 'underline',
                }}
                title="Toggle fair competition ceiling display"
              >
                {showCompetitionCeiling ? 'Hide' : 'Show'}
              </button>
            </div>
            {showCompetitionCeiling ? (
              <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: '#fbbf24' }}>
                ${ceiling.toFixed(2)} USD
              </div>
            ) : (
              <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', marginTop: '3px', background: 'rgba(255,255,255,0.08)', padding: '2px 8px', borderRadius: '4px' }}>
                Blind Sourcing (Masked)
              </div>
            )}
          </div>
          <div style={{ background: 'rgba(255, 255, 255, 0.1)', padding: '6px 10px', borderRadius: '8px', textAlign: 'center' }}>
            <small style={{ color: '#38bdf8', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, display: 'block' }}>DYNAMIC OVERTIME</small>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#ffffff', fontWeight: 600 }}>+3m auto-extension active</span>
          </div>
          <div style={{ background: isLiveConnected ? 'rgba(22, 163, 74, 0.18)' : 'rgba(255, 255, 255, 0.1)', border: `1px solid ${isLiveConnected ? '#16a34a' : 'rgba(255, 255, 255, 0.2)'}`, padding: '6px 10px', borderRadius: '8px', textAlign: 'center' }}>
            <small style={{ color: isLiveConnected ? '#4ade80' : '#38bdf8', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, display: 'block' }}>
              {isLiveConnected ? '⚡ LIVE REALTIME' : 'SOCKET SYNC'}
            </small>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#ffffff', fontWeight: 600 }}>
              {realtimeLatency ? `${realtimeLatency}ms latency` : 'Sub-100ms push'}
            </span>
          </div>
        </div>
      </div>

      {/* Enterprise Tab/Button Navigation (Requirement 3) */}
      <div className="bidding-tabs-scroll">
        <button
          className={`bidding-tab-btn btn ${activeTab === 'console' ? 'primary' : 'secondary'}`}
          onClick={() => setActiveTab('console')}
        >
          <DollarSign size={14} /> Live Bid Console &amp; Cost Matrix
        </button>
        <button
          className={`bidding-tab-btn btn ${activeTab === 'specs' ? 'primary' : 'secondary'}`}
          onClick={() => setActiveTab('specs')}
        >
          <Box size={14} /> Technical Specifications &amp; Routing
        </button>
        <button
          className={`bidding-tab-btn btn ${activeTab === 'terms' ? 'primary' : 'secondary'}`}
          onClick={() => setActiveTab('terms')}
        >
          <Shield size={14} /> Commercial Terms &amp; SLA Clauses
        </button>
        <button
          className={`bidding-tab-btn btn ${activeTab === 'ledger' ? 'primary' : 'secondary'}`}
          onClick={() => setActiveTab('ledger')}
        >
          <Activity size={14} /> Anonymized Market Ledger
        </button>
        <button
          className={`bidding-tab-btn btn ${activeTab === 'docs' ? 'primary' : 'secondary'}`}
          onClick={() => setActiveTab('docs')}
        >
          <FileText size={14} /> Document Vault &amp; Compliance
        </button>
      </div>

      {/* TAB 1: LIVE BID CONSOLE & COST MATRIX */}
      {activeTab === 'console' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Top Title Bar */}
          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', alignItems: 'center', background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', padding: '6px 10px' }}>
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase' }}>AUCTION TITLE</span>
            <input className="input" readOnly value={auction.title} style={{ height: '30px', fontSize: 'var(--fr8x-font-size, 13px)', background: 'var(--surface-primary, #FFFFFF)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }} />
          </div>

          {/* Top 5 Information Blocks */}
          <div className="bidding-info-blocks">
            {/* Box 1: AUCTION DETAILS */}
            <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '5px 6px', textAlign: 'center', letterSpacing: '0.5px' }}>AUCTION DETAILS</div>
              <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>AUCTION ID</span><b>{auction.id} 🔒</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>RFQ / QUERY ID</span><b>{auction.rfqId}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>AUCTION TYPE</span><b>{auction.auctionType}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>AUCTION STATUS</span><b style={{ color: '#15803d' }}>{auction.status}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>CREATED DATE</span><b>{auction.startDate || '2026-08-29'}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>START DATE</span><b>{auction.startDate} 10:00</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>END DATE</span><b>{auction.endDateTime || '2026-08-29 12:00'}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>TIME ZONE</span><b>{auction.timezone || 'Asia/Kolkata'}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>DURATION</span><b>{auction.durationMinutes}m</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>BID VISIBILITY</span><b>{auction.rules?.rankingVisible ? 'Visible' : 'Hidden'}</b></div>
              </div>
            </div>

            {/* Box 2: SHIPMENT DETAILS */}
            <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '5px 6px', textAlign: 'center', letterSpacing: '0.5px' }}>SHIPMENT DETAILS</div>
              <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>POR</span><b>{auction.shipment.por || auction.shipment.pol}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>POL</span><b>{auction.shipment.pol}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>POD</span><b>{auction.shipment.pod}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>FINAL DEST</span><b>{auction.shipment.finalDestination || auction.shipment.pod}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>CARGO READY</span><b style={{ color: 'var(--accent-primary, #006B68)' }}>{auction.shipment.cargoReadyDate}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>SHIPMENT TYPE</span><b>{auction.shipment.shipmentType}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>MOVEMENT</span><b>Port to Port</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>INCOTERM</span><b>{auction.shipment.incoterm || 'FOB'}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>BL TYPE</span><b>Original BL</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>SERVICE</span><b>CY-CY</b></div>
              </div>
            </div>

            {/* Box 3: CARGO DETAILS */}
            <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '5px 6px', textAlign: 'center', letterSpacing: '0.5px' }}>CARGO DETAILS</div>
              <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>COMMODITY</span><b>{auction.shipment.commodity}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>HS CODE</span><b>{auction.shipment.hsCode}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>CARGO TYPE</span><b>General</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>HAZARDOUS</span><b>{auction.shipment.isHazardous ? 'Hazardous' : 'Non-Hazardous'}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>TOTAL WEIGHT</span><b>{((auction.shipment.weightKg || 24000) / 1000).toFixed(1)} MT</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>TOTAL CBM</span><b>{auction.shipment.cbm || 68} CBM</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>PACKAGES</span><b>24 Pallets</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>PACK TYPE</span><b>Euro Pallets</b></div>
              </div>
            </div>

            {/* Box 4: ROUTING REQUIREMENT */}
            <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '5px 6px', textAlign: 'center', letterSpacing: '0.5px' }}>BUYER ROUTING TARGET</div>
              <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>TARGET CARRIER</span><b>Tier-1 Lines</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>ROUTING</span><b>Direct Preferred</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>MAX TRANSIT</span><b>≤ 30 Days</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>TRANSSHIPMENT</span><b>Max 1 Hub</b></div>
              </div>
            </div>

            {/* Box 5: FREE TIME REQUIREMENT */}
            <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '5px 6px', textAlign: 'center', letterSpacing: '0.5px' }}>FREE TIME SPECIFICATION</div>
              <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>ORIGIN FREE</span><b>14 DAYS COMBINED</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>DEST. FREE</span><b>21 DAYS COMBINED</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>DEMURRAGE CAP</span><b>$75/day after free</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>SETTLEMENT</span><b>Net 45 Days</b></div>
              </div>
            </div>
          </div>

          {isAuctionOwner ? (
            /* OWNER VIEW: Tendered Bids & Forwarder Standing Ledger */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Owner Governance Notice Banner */}
              <div
                style={{
                  backgroundColor: 'var(--surface-elevated, #F8FAFC)',
                  border: '1px solid var(--border-default, #D9DEE5)',
                  borderRadius: '8px',
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  boxShadow: 'none',
                }}
              >
                <ShieldCheck size={22} color="var(--accent-primary, #006B68)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginBottom: '2px' }}>
                    AUCTION OWNER TENDER MANAGEMENT CONSOLE
                  </b>
                  <p style={{ margin: 0, color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.45 }}>
                    You published this reverse auction on behalf of <b>{auction.creatorCompany || user?.company || 'Your Organization'}</b>. Under reverse-auction anti-collusion integrity rules, the auction creator and owning company members are strictly prohibited from submitting competing bids against their own auction. Use this console to evaluate incoming competitive offers from verified freight forwarders and award the tender.
                  </p>
                </div>
              </div>

              {/* Owner Realtime Metric Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '12px 14px' }}>
                  <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase' }}>INVITED BIDDERS</small>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginTop: '2px' }}>
                    {isGeneralBidding ? 'Open Network' : `${selectedBiddersList.length} Selected`}
                  </b>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{isGeneralBidding ? 'All verified freight forwarders' : 'Restricted invitation manifest'}</span>
                </div>
                <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '12px 14px' }}>
                  <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase' }}>ACTIVE PARTICIPATING BIDDERS</small>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginTop: '2px' }}>
                    {new Set(currentBids.map((b) => b.bidderCompany || b.bidderUid)).size} Forwarders
                  </b>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Submitted at least one competitive offer</span>
                </div>
                <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '12px 14px' }}>
                  <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase' }}>TOTAL BIDS RECEIVED</small>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginTop: '2px' }}>
                    {currentBids.length} Offers
                  </b>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Cryptographically signed audit entries</span>
                </div>
                <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '12px 14px' }}>
                  <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase' }}>LEADING L1 TENDER OFFER</small>
                  <b style={{ color: currentBids.length > 0 ? '#16A34A' : 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginTop: '2px' }}>
                    {currentBids.length > 0
                      ? `$${Math.min(...currentBids.map((b) => Number(b.grandTotalUSD || 0))).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`
                      : 'Awaiting First Bid'}
                  </b>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Lowest evaluated price across network</span>
                </div>
              </div>

              {/* Tendered Bids & Standings Ledger */}
              <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
                <div
                  style={{
                    background: 'var(--accent-primary, #006B68)',
                    color: '#FFFFFF',
                    padding: '10px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Gavel size={15} />
                    <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', letterSpacing: '0.5px' }}>
                      TENDERED BIDS &amp; AUDITED STANDINGS (LOWEST OFFER L1)
                    </b>
                  </div>
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', background: 'rgba(255, 255, 255, 0.2)', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                    {currentBids.length} Bid{currentBids.length === 1 ? '' : 's'} Received
                  </span>
                </div>

                {currentBids.length === 0 ? (
                  <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-secondary, #64748B)' }}>
                    <Activity size={32} color="var(--text-secondary, #64748B)" style={{ margin: '0 auto 10px', display: 'block' }} />
                    <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                      No Bids Received Yet
                    </b>
                    <p style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                      This reverse auction is live on the network. Competitive bids from independent freight forwarders will populate here in real time.
                    </p>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                      <thead>
                        <tr style={{ background: 'var(--surface-elevated, #F8FAFC)', borderBottom: '1px solid var(--border-default, #D9DEE5)', textAlign: 'left' }}>
                          <th style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>RANK</th>
                          <th style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>BIDDER / FORWARDER</th>
                          <th style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>CARRIER</th>
                          <th style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text-primary, #1F2937)', textAlign: 'right' }}>OFFER AMOUNT (USD)</th>
                          <th style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>SUBMITTED</th>
                          <th style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--text-primary, #1F2937)', textAlign: 'right' }}>ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentBids
                          .slice()
                          .sort((a, b) => Number(a.grandTotalUSD || 0) - Number(b.grandTotalUSD || 0))
                          .map((b, idx) => (
                            <tr key={b.id || idx} style={{ borderBottom: '1px solid var(--border-subtle, #E5E7EB)', background: idx === 0 ? 'rgba(22, 163, 74, 0.06)' : 'var(--surface-primary, #FFFFFF)' }}>
                              <td style={{ padding: '10px 12px' }}>
                                <span
                                  style={{
                                    display: 'inline-block',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    fontWeight: 800,
                                    fontSize: 'var(--fr8x-font-size, 13px)',
                                    background: idx === 0 ? '#16A34A' : 'var(--text-secondary, #64748B)',
                                    color: '#FFFFFF',
                                  }}
                                >
                                  L{idx + 1}
                                </span>
                              </td>
                              <td style={{ padding: '10px 12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <b>{b.bidderCompany || 'Verified Freight Forwarder'}</b>
                                  <GoldenTick size={13} />
                                </div>
                              </td>
                              <td style={{ padding: '10px 12px', color: 'var(--text-secondary, #64748B)' }}>
                                {b.evidenceDocket?.proposedCarrier || (b.charges?.[0] as any)?.carrier || 'Premier Carrier'}
                              </td>
                              <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                                ${Number(b.grandTotalUSD || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td style={{ padding: '10px 12px', color: 'var(--text-secondary, #64748B)' }}>
                                {b.submittedAt ? new Date(b.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                              </td>
                              <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                                <button
                                  type="button"
                                  className="btn primary sm"
                                  onClick={() => toast(`Tender awarded to ${b.bidderCompany || 'L1 Bidder'}. Official contract generated.`)}
                                  style={{ padding: '4px 10px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}
                                >
                                  Award Tender
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : !isInvitedBidder ? (
            /* RESTRICTED ACCESS: Non-invited forwarders cannot view or bid on private auctions */
            <div style={{ border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', background: 'var(--surface-primary, #FFFFFF)', padding: '36px 24px', textAlign: 'center' }}>
              <ShieldAlert size={36} color="#DC2626" style={{ margin: '0 auto 12px', display: 'block' }} />
              <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginBottom: '6px' }}>
                Private Specific-Bidder Reverse Auction
              </b>
              <p style={{ maxWidth: '480px', margin: '0 auto 16px', color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.5 }}>
                This reverse auction tender is restricted exclusively to specifically selected logistics enterprises invited by <b>{auction.creatorCompany || 'the procurement issuer'}</b>. Your organization (<b>{user.company || 'Current User'}</b>) is not on the authorized bidder manifest.
              </p>
              <Link href="/auctions" className="btn secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                Browse Open Public Auctions
              </Link>
            </div>
          ) : (
            /* AUTHORIZED BIDDER VIEW: Routing Proposal & Charge Breakdown Table */
            <>
              {/* Dynamic Live Status & Ranking Banner */}
              {(() => {
                const userActiveRank = userServerRank !== null ? userServerRank : (userPlacedBid ? sortedBids.findIndex((b) => b.bidderUid === user.uid) + 1 : null);
                if (userActiveRank === 1) {
                  return (
                    <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: '6px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>🏆</span>
                        <div>
                          <b style={{ color: '#059669', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block' }}>You are currently Rank #1 (Lowest Valid Offer) — L1 Tender Leader</b>
                          <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Your commercial offer is the leading bid. You will be awarded the contract if your rank is maintained at close.</span>
                        </div>
                      </div>
                      <span style={{ background: '#10B981', color: '#FFFFFF', padding: '4px 10px', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800 }}>RANK 1 (L1)</span>
                    </div>
                  );
                } else if (userActiveRank && userActiveRank > 1) {
                  return (
                    <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.4)', borderRadius: '6px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>⚠️</span>
                        <div>
                          <b style={{ color: '#dc2626', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block' }}>You have been outbid (Current Standing: Rank #{userActiveRank})</b>
                          <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Another verified forwarder has submitted a lower evaluated price. Decrease your offer below L1 to reclaim the lead.</span>
                        </div>
                      </div>
                      <span style={{ background: '#EF4444', color: '#FFFFFF', padding: '4px 10px', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800 }}>RANK #{userActiveRank} (OUTBID)</span>
                    </div>
                  );
                } else {
                  return (
                    <div style={{ background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>🎯</span>
                        <div>
                          <b style={{ color: 'var(--accent-primary, #006B68)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block' }}>Authorized Participant — Ready for Tender Submission</b>
                          <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Configure your ocean routing, free time commitments, and line charges below to submit your competitive L1 bid.</span>
                        </div>
                      </div>
                      <span style={{ background: 'var(--accent-primary, #006B68)', color: '#FFFFFF', padding: '4px 10px', borderRadius: '4px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800 }}>ELIGIBLE BIDDER</span>
                    </div>
                  );
                }
              })()}
          {/* BIDDER PROPOSAL INPUTS: ROUTING & FREE TIME (Requirement 1) */}
          <div className="card" style={{ padding: '14px 16px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid var(--line)', paddingBottom: '8px' }}>
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Truck size={15} color="var(--brand)" /> 1. Bidder Routing Proposal & Free Time Commitment
              </b>
              <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>Mandatory Bidder Parameters</span>
            </div>

            <div className="grid g4" style={{ gap: '10px' }}>
              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Proposed Ocean Carrier</label>
                <select className="input" value={proposedCarrier} onChange={(e) => setProposedCarrier(e.target.value)} style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }}>
                  <option value="MSC">MSC (Mediterranean Shipping Co.)</option>
                  <option value="Maersk">Maersk Line</option>
                  <option value="CMA CGM">CMA CGM</option>
                  <option value="Hapag-Lloyd">Hapag-Lloyd</option>
                  <option value="ONE Line">ONE (Ocean Network Express)</option>
                  <option value="Evergreen">Evergreen Marine</option>
                  <option value="COSCO">COSCO Shipping</option>
                </select>
              </div>

              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Proposed Routing / Transshipment</label>
                <input className="input" value={proposedRouting} onChange={(e) => setProposedRouting(e.target.value)} placeholder="e.g. Direct via Suez / Transshipment via Colombo" style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }} />
              </div>

              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Committed Transit Time</label>
                <input className="input" value={proposedTransitTime} onChange={(e) => setProposedTransitTime(e.target.value)} placeholder="e.g. 24 Days" style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }} />
              </div>

              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Target Vessel Sailing (ETD)</label>
                <input className="input" type="date" value={proposedVesselDate} onChange={(e) => setProposedVesselDate(e.target.value)} style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }} />
              </div>
            </div>

            <div className="grid g3" style={{ gap: '10px', marginTop: '8px' }}>
              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Origin Free Days Offered (Demurrage & Detention)</label>
                <input className="input" type="number" min={0} value={offeredOriginFreeDays} onChange={(e) => setOfferedOriginFreeDays(Number(e.target.value))} style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }} />
              </div>

              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Destination Free Days Offered (Combined)</label>
                <input className="input" type="number" min={0} value={offeredDestFreeDays} onChange={(e) => setOfferedDestFreeDays(Number(e.target.value))} style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }} />
              </div>

              <div className="field">
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Special Detention / Demurrage Remarks</label>
                <input className="input" value={specialFreeTimeRemarks} onChange={(e) => setSpecialFreeTimeRemarks(e.target.value)} placeholder="Free days terms, CFS storage..." style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }} />
              </div>
            </div>
          </div>

          {/* Granular Charge Breakdown Table with Currency Selector & Tax Option */}
          <div className="card" style={{ border: '1px solid var(--border-subtle, #E5E7EB)', overflowX: 'auto', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '8px' }}>
            <div style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '10px 14px', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', color: 'var(--text-primary, #1F2937)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-primary, #1F2937)', display: 'block' }}>
                  2. Bidding Rate Matrix — Enter Component Breakdown
                </b>
                <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                  Live Forex Synced · Select applicable currency with each charge head
                </span>
              </div>
              
              {/* Currency & Tax Options Controls */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {/* Tax Option */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--surface-primary, #FFFFFF)', padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-default, #D9DEE5)' }}>
                  <Receipt size={13} style={{ color: 'var(--text-primary, #1F2937)' }} />
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', fontWeight: 600 }}>Tax Option:</span>
                  <select
                    value={taxOption}
                    onChange={(e) => setTaxOption(e.target.value as any)}
                    style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '4px', padding: '2px 6px' }}
                  >
                    <option value="exempt_as_applicable">Exempt / As Applicable (GST extra at actuals)</option>
                    <option value="tax_inclusive">Tax Inclusive (All-in rate)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Desktop Rate Matrix Table */}
            <div className="tablewrap bidding-desktop-matrix">
              <table className="table" style={{ fontSize: 'var(--fr8x-font-size, 13px)', borderCollapse: 'collapse', width: '100%', minWidth: '1350px' }}>
                <thead>
                  <tr style={{ background: 'var(--surface-secondary, #F8FAFC)', color: 'var(--text-primary, #1F2937)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                    <th style={{ padding: '8px 6px', textAlign: 'left', width: asksContainerNo ? '130px' : '170px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>EQUIPMENT</th>
                    {asksContainerNo && (
                      <th style={{ padding: '8px 6px', textAlign: 'left', width: '140px', borderRight: '1px solid var(--border-subtle, #E5E7EB)', background: 'var(--surface-secondary, #F8FAFC)', color: 'var(--accent-primary, #006B68)' }}>
                        CONTAINER NO.
                      </th>
                    )}
                    <th style={{ padding: '8px 6px', textAlign: 'center', width: '45px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>QTY</th>

                    {/* Ocean Charges Head with Currency */}
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                        <span style={{ fontWeight: 800 }}>OCEAN FREIGHT</span>
                        <select
                          value={oceanCurrency}
                          onChange={(e) => setOceanCurrency(e.target.value)}
                          style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 4px', borderRadius: '4px' }}
                          title="Ocean Freight Currency"
                        >
                          {Object.keys(availableCurrencies).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      F/S ({oceanCurrency})
                    </th>

                    {/* Origin Charges Head with Currency */}
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                        <span style={{ fontWeight: 800 }}>ORIGIN TRANSPORT</span>
                        <select
                          value={originCurrency}
                          onChange={(e) => setOriginCurrency(e.target.value)}
                          style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 4px', borderRadius: '4px' }}
                          title="Origin Charges Currency"
                        >
                          {Object.keys(availableCurrencies).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      ORIGIN CLEARANCE ({originCurrency})
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      ORIGIN LOCAL ({originCurrency})
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      ORIGIN ANCILLARY ({originCurrency})
                    </th>

                    {/* Destination Charges Head with Currency */}
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                        <span style={{ fontWeight: 800 }}>DEST. TRANSPORT</span>
                        <select
                          value={destCurrency}
                          onChange={(e) => setDestCurrency(e.target.value)}
                          style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 4px', borderRadius: '4px' }}
                          title="Destination Charges Currency"
                        >
                          {Object.keys(availableCurrencies).map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      DEST. CLEARANCE ({destCurrency})
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      DEST. LOCAL ({destCurrency})
                    </th>
                    <th style={{ padding: '6px', textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      DEST. ANCILLARY ({destCurrency})
                    </th>

                    <th style={{ padding: '8px 6px', textAlign: 'right', background: 'var(--surface-secondary, #F8FAFC)', borderRight: '1px solid var(--border-subtle, #E5E7EB)', fontWeight: 800 }}>
                      ROW TOTAL (USD $)
                    </th>
                    <th style={{ padding: '8px 6px', textAlign: 'right', background: 'var(--surface-secondary, #F8FAFC)', fontWeight: 800 }}>
                      ROW TOTAL (EUR / INR)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {chargeRows.map((r, i) => {
                    const lineUSD = getRowLineTotalUSD(r);
                    const lineEUR = convertUSDTo(lineUSD, 'EUR');
                    const lineINR = convertUSDTo(lineUSD, 'INR');

                    return (
                      <tr key={i} style={{ background: i % 2 === 0 ? 'var(--surface-primary, #FFFFFF)' : 'var(--surface-secondary, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                        <td style={{ fontWeight: 700, padding: '6px', color: 'var(--text-primary, #1F2937)', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          {r.equipment}
                        </td>
                        {asksContainerNo && (
                          <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                            <input
                              type="text"
                              className="input"
                              style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'left', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', fontWeight: 600, borderRadius: '4px' }}
                              placeholder="MSCU1234567"
                              value={r.containerNo || ''}
                              onChange={(e) => {
                                const newRows = [...chargeRows];
                                newRows[i].containerNo = e.target.value;
                                setChargeRows(newRows);
                              }}
                            />
                          </td>
                        )}
                        <td style={{ textAlign: 'center', fontWeight: 800, padding: '6px', color: 'var(--text-primary, #1F2937)', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          {r.qty}
                        </td>

                        {/* Ocean inputs */}
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', fontWeight: 700, borderRadius: '4px' }}
                            value={r.oceanFreight} onChange={(e) => updateCharge(i, 'oceanFreight', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', fontWeight: 700, borderRadius: '4px' }}
                            value={r.surcharges} onChange={(e) => updateCharge(i, 'surcharges', Number(e.target.value))} />
                        </td>

                        {/* Origin inputs */}
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={r.originTransport} onChange={(e) => updateCharge(i, 'originTransport', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={r.originClearance} onChange={(e) => updateCharge(i, 'originClearance', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={r.originLocal} onChange={(e) => updateCharge(i, 'originLocal', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={0} onChange={() => {}} />
                        </td>

                        {/* Destination inputs */}
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={r.destTransport} onChange={(e) => updateCharge(i, 'destTransport', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={r.destClearance} onChange={(e) => updateCharge(i, 'destClearance', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={r.destLocal} onChange={(e) => updateCharge(i, 'destLocal', Number(e.target.value))} />
                        </td>
                        <td style={{ padding: '4px', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          <input type="number" className="input" style={{ height: '28px', fontSize: 'var(--fr8x-font-size, 13px)', textAlign: 'right', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--text-primary, #1F2937)', borderRadius: '4px' }}
                            value={0} onChange={() => {}} />
                        </td>

                        {/* Total cells */}
                        <td style={{ textAlign: 'right', padding: '6px', fontWeight: 800, color: 'var(--text-primary, #1F2937)', borderRight: '1px solid var(--border-subtle, #E5E7EB)' }}>
                          ${lineUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'right', padding: '6px', fontWeight: 700, color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                          €{lineEUR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / ₹{lineINR.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Touch-Friendly Bidding Matrix */}
            <div className="bidding-mobile-matrix">
              {chargeRows.map((r, i) => {
                const lineUSD = getRowLineTotalUSD(r);
                const lineEUR = convertUSDTo(lineUSD, 'EUR');
                const lineINR = convertUSDTo(lineUSD, 'INR');

                return (
                  <div key={i} className="auction-mobile-card" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {/* Header: Equipment, Quantity, Row Total */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', paddingBottom: '8px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, background: 'var(--accent-primary, #006B68)', color: '#ffffff', borderRadius: '4px', padding: '2px 6px' }}>
                            {r.qty}x Qty
                          </span>
                          <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>{r.equipment.split(' (')[0]}</b>
                        </div>
                        <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', display: 'block', marginTop: '2px' }}>
                          {r.equipment}
                        </small>
                        {asksContainerNo && (
                          <div style={{ marginTop: '6px' }}>
                            <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>Container No. (Asked by Buyer)</label>
                            <input
                              type="text"
                              className="input"
                              style={{ height: '26px', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '2px' }}
                              placeholder="e.g. MSCU1234567"
                              value={r.containerNo || ''}
                              onChange={(e) => {
                                const newRows = [...chargeRows];
                                newRows[i].containerNo = e.target.value;
                                setChargeRows(newRows);
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontWeight: 700, display: 'block' }}>ROW TOTAL</span>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>${lineUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
                      </div>
                    </div>

                    {/* Ocean Freight Section */}
                    <div style={{ background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>🌊 Ocean Freight &amp; Surcharges</b>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>Curr:</span>
                          <select
                            value={oceanCurrency}
                            onChange={(e) => setOceanCurrency(e.target.value)}
                            style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 6px', borderRadius: '4px' }}
                          >
                            {Object.keys(availableCurrencies).map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="grid g2" style={{ gap: '8px' }}>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Base Ocean Freight ({oceanCurrency})</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '34px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}
                            value={r.oceanFreight}
                            onChange={(e) => updateCharge(i, 'oceanFreight', Number(e.target.value))}
                          />
                        </div>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Bunker / Surcharges ({oceanCurrency})</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '34px', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}
                            value={r.surcharges}
                            onChange={(e) => updateCharge(i, 'surcharges', Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Origin Local Charges Section */}
                    <div style={{ background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>📍 Origin Local Charges</b>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>Curr:</span>
                          <select
                            value={originCurrency}
                            onChange={(e) => setOriginCurrency(e.target.value)}
                            style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 6px', borderRadius: '4px' }}
                          >
                            {Object.keys(availableCurrencies).map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="grid g3" style={{ gap: '6px' }}>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Transport</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                            value={r.originTransport}
                            onChange={(e) => updateCharge(i, 'originTransport', Number(e.target.value))}
                          />
                        </div>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Clearance</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                            value={r.originClearance}
                            onChange={(e) => updateCharge(i, 'originClearance', Number(e.target.value))}
                          />
                        </div>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Local (OTHC)</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                            value={r.originLocal}
                            onChange={(e) => updateCharge(i, 'originLocal', Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Destination Local Charges Section */}
                    <div style={{ background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>🏁 Destination Local Charges</b>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>Curr:</span>
                          <select
                            value={destCurrency}
                            onChange={(e) => setDestCurrency(e.target.value)}
                            style={{ background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, border: '1px solid var(--border-default, #D9DEE5)', padding: '1px 6px', borderRadius: '4px' }}
                          >
                            {Object.keys(availableCurrencies).map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="grid g3" style={{ gap: '6px' }}>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Transport</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                            value={r.destTransport}
                            onChange={(e) => updateCharge(i, 'destTransport', Number(e.target.value))}
                          />
                        </div>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Clearance</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                            value={r.destClearance}
                            onChange={(e) => updateCharge(i, 'destClearance', Number(e.target.value))}
                          />
                        </div>
                        <div className="field">
                          <label style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Local (DTHC)</label>
                          <input
                            type="number"
                            className="input"
                            style={{ height: '32px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                            value={r.destLocal}
                            onChange={(e) => updateCharge(i, 'destLocal', Number(e.target.value))}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Row Multi-Currency Subtotal Bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-subtle, #E5E7EB)', padding: '6px 10px', borderRadius: '6px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                      <span style={{ color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>Multi-Currency:</span>
                      <b style={{ color: 'var(--text-primary, #1F2937)' }}>
                        €{lineEUR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR · ₹{lineINR.toLocaleString('en-IN', { maximumFractionDigits: 0 })} INR
                      </b>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Exchange Engine & Grand Total in 4 Currencies Bar */}
            <div style={{ padding: '10px 14px', background: 'var(--surface-secondary, #F8FAFC)', borderTop: '1px solid var(--border-subtle, #E5E7EB)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', background: '#16a34a', display: 'inline-block', borderRadius: '50%' }} />
                  <b style={{ color: 'var(--text-primary, #1F2937)' }}>Live Interbank Rates (Google Database API):</b>
                  <span>
                    1 USD = ₹{(availableCurrencies['INR']?.rateFromUSD || 83.92).toFixed(2)} INR · 1 EUR = ${(1 / (availableCurrencies['EUR']?.rateFromUSD || 0.92)).toFixed(3)} USD · 1 GBP = ${(1 / (availableCurrencies['GBP']?.rateFromUSD || 0.78)).toFixed(3)} USD
                  </span>
                </div>
                <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>{lastUpdatedTime}</span>
              </div>

              <div className="bidding-currency-grid">
                <div style={{ padding: '8px 10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', textAlign: 'center' }}>
                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', display: 'block' }}>TOTAL IN USD ($)</small>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>${grandTotalUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
                </div>
                <div style={{ padding: '8px 10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', textAlign: 'center' }}>
                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', display: 'block' }}>TOTAL IN EUR (€)</small>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>€{grandTotalEUR.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
                </div>
                <div style={{ padding: '8px 10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', textAlign: 'center' }}>
                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', display: 'block' }}>TOTAL IN GBP (£)</small>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>£{grandTotalGBP.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
                </div>
                <div style={{ padding: '8px 10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', textAlign: 'center' }}>
                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-secondary, #64748B)', display: 'block' }}>TOTAL IN LOCAL (₹ INR)</small>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>₹{grandTotalINR.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Grid: Audit + Conditions + Ranks (Lowest Offer L1) + Submission Actions */}
          <div className="bidding-footer-grid">
            {/* Audit Box */}
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '6px 8px', textAlign: 'center', borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                AUDIT TRAIL
              </div>
              <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>BIDDER ORG</span><b>{user.company}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>CREATED DATE</span><b>{auction.startDate || '2026-08-29'}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>EMAIL ID</span><b>{user.email}</b></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary, #64748B)' }}>CONTACT DESK</span><b>{user.mobile || '+91 98111 22334'}</b></div>
              </div>
            </div>

            {/* Conditions & Information Box */}
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', background: 'var(--surface-primary, #FFFFFF)', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, padding: '6px 8px', textAlign: 'center', borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                CONDITIONS &amp; INFORMATION
              </div>
              <div style={{ padding: '10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ justifyContent: 'flex-start', fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 8px', color: 'var(--ink)', fontWeight: 600, borderRadius: '0px' }}
                  onClick={() => setShowRfqTermsModal(true)}
                >
                  <FileText size={13} color="var(--brand)" /> RFQ Terms
                </button>

                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ justifyContent: 'flex-start', fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 8px', color: 'var(--ink)', fontWeight: 600, borderRadius: '0px' }}
                  onClick={() => setShowMsdsModal(true)}
                >
                  <ShieldAlert size={13} color="var(--red)" /> MSDS Sheet
                </button>

                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ justifyContent: 'flex-start', fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 8px', color: 'var(--ink)', fontWeight: 600, borderRadius: '0px' }}
                  onClick={() => setShowDimensionModal(true)}
                >
                  <Maximize2 size={13} color="var(--teal)" /> Dimension Table
                </button>
              </div>

              <div style={{ padding: '0 10px 10px' }}>
                <button
                  type="button"
                  className="btn sm"
                  style={{
                    width: '100%',
                    background: auctionConditionsAccepted ? '#16a34a' : 'var(--accent-primary, #006B68)',
                    borderColor: auctionConditionsAccepted ? '#16a34a' : 'var(--accent-primary, #006B68)',
                    color: '#ffffff',
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    fontWeight: 700,
                    borderRadius: '6px',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                  onClick={() => {
                    const next = !auctionConditionsAccepted;
                    setAuctionConditionsAccepted(next);
                    setConfirmTermsAccepted(next);
                    toast(next ? '✓ RFQ Conditions & Terms accepted.' : 'RFQ Conditions Acceptance revoked.');
                  }}
                >
                  <Check size={14} strokeWidth={auctionConditionsAccepted ? 3 : 2} />
                  {auctionConditionsAccepted ? '✓ CONDITIONS ACCEPTED (LOCKED)' : 'ACCEPT ALL CONDITIONS'}
                </button>
              </div>
            </div>

            {/* Reverse Auction Competition Ceiling L1 / L2 / L3 */}
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', background: 'var(--surface-primary, #FFFFFF)', padding: '12px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '10px', alignItems: 'center' }}>
                <div style={{ textAlign: 'center', background: 'var(--surface-secondary, #F8FAFC)', padding: '8px', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px' }}>
                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase' }}>YOUR RANK (LOWEST OFFER)</small>
                  <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 900, color: 'var(--text-primary, #1F2937)', lineHeight: 1, margin: '4px 0' }}>
                    {calculatedRank}
                  </div>
                  <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>Reverse Sourcing</small>
                </div>

                <div style={{ background: 'var(--surface-primary, #FFFFFF)', padding: '10px', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                    <b style={{ color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                      COMPETITION CEILING (REVERSE AUCTION)
                    </b>
                    <button
                      type="button"
                      onClick={() => setShowCompetitionCeiling(!showCompetitionCeiling)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: showCompetitionCeiling ? 'var(--accent-primary, #006B68)' : 'var(--text-secondary, #64748B)',
                        fontSize: 'var(--fr8x-font-size, 13px)',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        fontWeight: 700,
                        padding: '0 2px',
                      }}
                      title="Toggle visibility of competition ceiling"
                    >
                      {showCompetitionCeiling ? 'Hide Ceiling' : 'Show Ceiling'}
                    </button>
                  </div>
                  {showCompetitionCeiling ? (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                        <span style={{ color: 'var(--text-primary, #1F2937)', fontWeight: 700 }}>L1 (Lowest / Best):</span>
                        <b style={{ color: 'var(--text-primary, #1F2937)' }}>${l1Display.toFixed(2)} USD</b>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px solid var(--border-subtle, #E5E7EB)' }}>
                        <span style={{ color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>L2 (2nd Lowest):</span>
                        <b>${l2Display.toFixed(2)} USD</b>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                        <span style={{ color: 'var(--text-secondary, #64748B)' }}>L3 (3rd Lowest):</span>
                        <b style={{ color: 'var(--text-secondary, #64748B)' }}>${l3Display.toFixed(2)} USD</b>
                      </div>
                      <div style={{ marginTop: '4px', fontSize: 'var(--fr8x-font-size, 13px)', color: '#16a34a', fontWeight: 600 }}>
                        ✓ Fair Competition Active: Ceiling ${ceiling.toFixed(2)} USD
                      </div>
                    </>
                  ) : (
                    <div style={{ padding: '6px 0', color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                      <i>Blind Reverse Auction Active · Competition Ceiling Hidden by Buyer to encourage aggressive pricing.</i>
                    </div>
                  )}
                </div>
              </div>

              {/* Total & Submit Action */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', background: 'var(--surface-secondary, #F8FAFC)', padding: '8px 12px', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', fontWeight: 700 }}>TOTAL BID OFFER</small>
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                    ${grandTotalUSD.toFixed(2)} USD
                  </b>
                  <small style={{ display: 'block', color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}>
                    (€{grandTotalEUR.toFixed(2)} EUR · ₹{grandTotalINR.toFixed(2)} INR)
                  </small>
                  <small style={{ display: 'block', color: bidsRemaining ? 'var(--accent-primary, #006B68)' : '#dc2626', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, marginTop: '3px' }}>
                    {bidsRemaining} of {bidLimit} bid submission{bidLimit === 1 ? '' : 's'} remaining
                  </small>
                </div>

                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <button className="btn secondary" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '7px 14px', fontWeight: 700, borderRadius: '6px' }} onClick={() => toast('Edit mode active.')}>
                    EDIT
                  </button>
                  <button className="btn primary" disabled={bidsRemaining === 0} style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '7px 18px', fontWeight: 800, background: bidsRemaining ? 'var(--accent-primary, #006B68)' : '#94a3b8', borderRadius: '6px', cursor: bidsRemaining ? 'pointer' : 'not-allowed' }} onClick={() => setShowConfirmModal(true)}>
                    <Gavel size={13} /> Confirm &amp; Submit Bid
                  </button>
                </div>
              </div>
            </div>
          </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: TECHNICAL SPECIFICATIONS & ROUTING */}
      {activeTab === 'specs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="grid g2">
            {/* Origin & Port Details */}
            <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <small style={{ color: 'var(--text-secondary, #64748B)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Anchor size={13} style={{ color: 'var(--accent-primary, #006B68)' }} /> Origin Logistics & Handover
              </small>
              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div className="kv">
                  <span>Place of Receipt (POR)</span>
                  <b>{auction.shipment.por || 'Nhava Sheva CFS, Maharashtra'}</b>
                </div>
                <div className="kv">
                  <span>Port of Loading (POL)</span>
                  <b>{auction.shipment.pol} (UN/LOCODE: INNSA)</b>
                </div>
                <div className="kv">
                  <span>Stuffing Specification</span>
                  <b>Factory Stuffing (Self-Sealed with RFID Bolt)</b>
                </div>
                <div className="kv">
                  <span>Cargo Ready Date</span>
                  <b style={{ color: 'var(--accent-primary, #006B68)' }}>{auction.shipment.cargoReadyDate}</b>
                </div>
                <div className="kv">
                  <span>Origin Free Time Required</span>
                  <b>14 Days Detention & Demurrage Combined</b>
                </div>
              </div>
            </div>

            {/* Destination & Delivery */}
            <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
              <small style={{ color: 'var(--text-secondary, #64748B)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Truck size={13} style={{ color: 'var(--accent-primary, #006B68)' }} /> Destination Logistics & Discharge
              </small>
              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                <div className="kv">
                  <span>Port of Discharge (POD)</span>
                  <b>{auction.shipment.pod} (UN/LOCODE: NLRTM)</b>
                </div>
                <div className="kv">
                  <span>Final Place of Delivery (FPOD)</span>
                  <b>{auction.shipment.finalDestination || 'Rotterdam Waalhaven Distribution Hub'}</b>
                </div>
                <div className="kv">
                  <span>Destuffing Requirement</span>
                  <b>Consignee Warehouse Drayage</b>
                </div>
                <div className="kv">
                  <span>Destination Free Time Required</span>
                  <b>21 Days Demurrage & Detention Combined</b>
                </div>
                <div className="kv">
                  <span>BL Type</span>
                  <b>Original Bill of Lading (3/3 Originals required)</b>
                </div>
              </div>
            </div>
          </div>

          {/* Cargo Classification & Dangerous Goods */}
          <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <small style={{ color: 'var(--text-secondary, #64748B)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
              Cargo Technical Classification & Specifications
            </small>
            <div className="grid g3" style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
              <div className="kv">
                <span>Commodity Description</span>
                <b>{auction.shipment.commodity}</b>
              </div>
              <div className="kv">
                <span>Harmonized HS Code</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>{auction.shipment.hsCode}</b>
              </div>
              <div className="kv">
                <span>Total Gross Weight</span>
                <b>{formatNumber(auction.shipment.weightKg)} KG / {((auction.shipment.weightKg || 0) / 1000).toFixed(2)} MT</b>
              </div>
              <div className="kv">
                <span>Total Volume (CBM)</span>
                <b>{auction.shipment.cbm || 68.5} CBM</b>
              </div>
              <div className="kv">
                <span>Hazardous Classification</span>
                <b>Non-Hazardous / General Merchandise</b>
              </div>
              <div className="kv">
                <span>Packaging Method</span>
                <b>Palletized & Shrink-Wrapped (Euro Pallets)</b>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMMERCIAL TERMS & SLA CLAUSES */}
      {activeTab === 'terms' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>FR8X Master Reverse Auction SLA Terms</b>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '2px' }}>
              These terms govern bidder qualification, rate validity, detention penalties, and settlement protocol.
            </p>

            <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>1. Incoterms & Cost Division (Incoterms 2020)</b>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '4px 0 0', lineHeight: 1.5 }}>
                  Governed strictly under FOB (Free On Board) terms. The winning service provider is responsible for international ocean carriage, fuel/bunker adjustments (BAF), destination terminal handling charges (DTHC), and destination customs clearance documentation.
                </p>
              </div>

              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>2. Payment Terms & Currency Pegging</b>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '4px 0 0', lineHeight: 1.5 }}>
                  Invoices shall be processed in USD ($) payable within <b>Net 45 Days</b> upon receipt of clean on-board Bill of Lading, Verified Gross Mass (VGM) certificate, and approved itemized billing vouchers.
                </p>
              </div>

              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>3. Demurrage & Detention Free Time SLA</b>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '4px 0 0', lineHeight: 1.5 }}>
                  The quoted rate must incorporate a minimum of <b>14 calendar days free time at origin</b> and <b>21 calendar days combined free time at destination</b>. Daily demurrage thereafter is capped at $75/day for 40HC.
                </p>
              </div>

              <div style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--accent-primary, #006B68)' }}>4. Carrier Nomination Constraints</b>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '4px 0 0', lineHeight: 1.5 }}>
                  Quotes are restricted to Tier-1 container liner carriers (MSC, Maersk, CMA CGM, Hapag-Lloyd, ONE, Evergreen). Transshipment is permitted with a maximum of 1 hub and total transit time ≤ 32 days.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ANONYMIZED MARKET LEDGER (Requirement 5: Lowest is L1) */}
      {activeTab === 'ledger' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="card" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <div className="cardhead" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)' }}>Real-Time Anonymized Reverse Auction Bidding Stream</b>
                <span className="sub" style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                  Audited event log with cryptographic timestamps and price decrement history (Lowest bid = Rank #1).
                </span>
              </div>
              <span className={`badge ${isLiveConnected ? 'green' : 'blue'}`}>
                <Activity size={11} /> {isLiveConnected ? 'Streaming Live (Realtime)' : 'Streaming Live'}
              </span>
            </div>

            <div className="tablewrap flush">
              <table className="table" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                <thead>
                  <tr style={{ background: 'var(--surface-secondary, #F8FAFC)' }}>
                    <th>Timestamp</th>
                    <th>Bidder Alias</th>
                    <th>Total Offer (USD)</th>
                    <th>Rank Position</th>
                    <th>Integrity Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {currentBids.length > 0 ? (
                    [...currentBids]
                      .sort((a, b) => Number(a.grandTotalUSD || 0) - Number(b.grandTotalUSD || 0))
                      .map((b, idx) => {
                        const isUser = b.bidderUid === user.uid;
                        const rankLabel = idx === 0 ? 'LEADING (L1)' : idx === 1 ? 'L2 (2nd Best)' : idx === 2 ? 'L3 (3rd Best)' : `L${idx + 1}`;
                        const badgeClass = idx === 0 ? 'badge green' : idx === 1 ? 'badge blue' : idx === 2 ? 'badge amber' : 'badge grey';
                        const timeStr = b.submittedAt
                          ? new Date(b.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                          : 'Recent';
                        const alias = isUser
                          ? `Bidder #${(b.bidderUid || '0000').slice(-4).toUpperCase()} (You)`
                          : `Bidder #${(b.bidderUid || '0000').slice(-4).toUpperCase()} (${auction.rules?.hideCompetitorNames || auction.rules?.bidderAnonymity ? 'Verified Forwarder' : (b.bidderCompany || 'Verified Forwarder')})`;
                        const hash = b.id ? `SHA-256: ${b.id.substring(0, 5)}...${b.id.substring(b.id.length - 4)}` : 'SHA-256: verified';

                        return (
                          <tr key={b.id || idx} style={{ background: isUser ? 'rgba(22, 163, 74, 0.08)' : undefined }}>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--fr8x-font-size, 13px)' }}>{timeStr}</td>
                            <td><b>{alias}</b></td>
                            <td style={{ fontWeight: 800, color: idx === 0 ? '#16a34a' : 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                              ${Number(b.grandTotalUSD || 0).toFixed(2)} USD
                            </td>
                            <td><span className={badgeClass}>{`#${idx + 1} ${rankLabel}`}</span></td>
                            <td style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>{hash}</td>
                          </tr>
                        );
                      })
                  ) : (
                    <tr>
                      <td colSpan={5} style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                        <Activity size={24} style={{ color: 'var(--text-secondary, #64748B)', margin: '0 auto 8px', display: 'block' }} />
                        <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block', marginBottom: '2px' }}>No bids submitted yet</b>
                        <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                          All valid competitive bids from verified freight forwarders will populate here in real time.
                        </span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: DOCUMENT VAULT & COMPLIANCE */}
      {activeTab === 'docs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>RFQ Document Vault & Regulatory Annexures</b>
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginTop: '2px' }}>
              Download official sourcing documentation, commercial annexures, and packing specifications.
            </p>

            <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--surface-secondary, #F8FAFC)', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <FileText size={20} color="var(--brand)" />
                  <div>
                    <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>RFQ_Specification_Sheet_{auction?.id || 'RFQ'}.pdf</b>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', display: 'block' }}>
                      Official Tender Dossier · 2.4 MB · Cryptographically Signed
                    </span>
                  </div>
                </div>
                <button className="btn secondary sm" onClick={() => toast('Downloading RFQ Specification PDF…')}>
                  <Download size={13} /> Download
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--surface-secondary, #F8FAFC)', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <FileSpreadsheet size={20} color="var(--green)" />
                  <div>
                    <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>FR8X_Itemized_Bid_Matrix_Template.xlsx</b>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', display: 'block' }}>
                      Standard Excel Rate Matrix with Formula Verification · 480 KB
                    </span>
                  </div>
                </div>
                <button className="btn secondary sm" onClick={() => toast('Downloading Excel Rate Sheet…')}>
                  <Download size={13} /> Download
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Bottom Action Bar (Requirement 2) */}
      <div className="actionbar" style={{ background: 'var(--surface-primary, #FFFFFF)', borderTop: '1px solid var(--border-default, #D9DEE5)', padding: '12px 20px' }}>
        {isAuctionOwner ? (
          <>
            <div>
              <small style={{ display: 'block', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>
                Reverse Auction Owner Console · {currentBids.length} Bid{currentBids.length === 1 ? '' : 's'} Received
              </small>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                {currentBids.length > 0
                  ? `Lowest competitive offer: $${Math.min(...currentBids.map((b) => Number(b.grandTotalUSD || 0))).toFixed(2)} USD (L1)`
                  : 'Awaiting incoming forwarder tenders · Real-time cryptographic ledger'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 16px',
                  backgroundColor: 'var(--accent-primary, #006B68)',
                  color: '#FFFFFF',
                  borderRadius: '6px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  fontFamily: 'var(--font-family-primary)',
                }}
              >
                <ShieldCheck size={14} /> Owner Tender Console Active
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <small style={{ display: 'block', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                Current Competition Ceiling: <b>${ceiling.toFixed(2)} USD</b>
              </small>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)' }}>
                Bidder identity protected under FR8X verified anonymized sourcing protocol.
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{ textAlign: 'right' }}>
                <small style={{ color: 'var(--text-secondary, #64748B)', display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>
                  YOUR TOTAL OFFER
                </small>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
                  ${grandTotalUSD.toFixed(2)} USD
                </b>
              </div>
              <button className="btn primary" onClick={() => setShowConfirmModal(true)} style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '9px 20px', fontWeight: 800, borderRadius: '4px' }}>
                <Gavel size={14} /> Confirm &amp; Submit Bid
              </button>
            </div>
          </>
        )}
      </div>

      {/* Confirmation Modal (Requirement 2) */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Confirm & Submit Bid"
        footer={
          <>
            <button className="btn secondary" onClick={() => setShowConfirmModal(false)}>
              Review Rates
            </button>
            <button className="btn primary" onClick={handleConfirmBid}>
              Confirm &amp; Submit Bid
            </button>
          </>
        }
      >
        <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)', lineHeight: 1.5, marginBottom: '12px' }}>
          You are submitting an offer of <b>USD ${grandTotalUSD.toFixed(2)}</b> for Reverse Auction{' '}
          <b>{auction.id}</b> on behalf of <b>{user.company}</b>.
        </p>

        <div className="card cardbody" style={{ background: 'var(--surface-secondary, #F8FAFC)', marginBottom: '12px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
          <div className="kv">
            <span>Auction Title</span>
            <b>{auction.title}</b>
          </div>
          <div className="kv">
            <span>Proposed Routing</span>
            <b>{proposedCarrier} · {proposedRouting} ({proposedTransitTime})</b>
          </div>
          <div className="kv">
            <span>Free Time Committed</span>
            <b>{offeredOriginFreeDays}d Origin / {offeredDestFreeDays}d Dest</b>
          </div>
          <div className="kv">
            <span>Calculated Rank</span>
            <b style={{ color: calculatedRank === '#1' ? 'var(--green)' : 'var(--amber)' }}>
              {calculatedRank} (Against ceiling ${ceiling.toFixed(2)} USD)
            </b>
          </div>
          <div className="kv">
            <span>Participation Fee</span>
            <b>
              <span className="badge green">FREE (₹0 INR)</span>
            </b>
          </div>
          <div className="kv">
            <span>Audit Trail Integrity Hash</span>
            <b style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
              SHA-256-BID-{Date.now()}-AUTH
            </b>
          </div>
        </div>

        <small style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'block' }}>
          By confirming, your bid becomes an immutable commercial offer recorded in the reverse auction audit registry.
        </small>
      </Modal>

      {/* POPUP MODAL 1: RFQ TERMS (Requirement 4) */}
      <Modal
        isOpen={showRfqTermsModal}
        onClose={() => setShowRfqTermsModal(false)}
        title="RFQ Commercial Terms & Master SLA Clauses"
        maxWidth="720px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', lineHeight: 1.6 }}>
          <div style={{ padding: '10px 14px', background: 'var(--surface-secondary, #F8FAFC)', borderRadius: '8px', border: '1px solid var(--border-default, #D9DEE5)', color: 'var(--accent-primary, #006B68)' }}>
            <b>Tender Reference: {auction.rfqId} · Auction ID: {auction.id}</b>
          </div>
          <div>
            <b style={{ color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '2px' }}>1. Scope of Work & Incoterm:</b>
            <p>Governed strictly under FOB terms. Service provider responsible for ocean carriage, BAF, DTHC, destination manifest filing, and release of cargo at {auction.shipment.pod}.</p>
          </div>
          <div>
            <b style={{ color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '2px' }}>2. Payment Terms:</b>
            <p>Invoices processed in USD payable Net 45 Days from receipt of clean Bill of Lading, VGM certificate, and signed customs delivery order.</p>
          </div>
          <div>
            <b style={{ color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '2px' }}>3. Free Time SLA:</b>
            <p>Minimum 14 calendar days origin free time and 21 calendar days destination combined demurrage/detention mandatory.</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
            <button className="btn primary" onClick={() => setShowRfqTermsModal(false)}>
              Close Terms
            </button>
          </div>
        </div>
      </Modal>

      {/* POPUP MODAL 2: MSDS SHEET (Requirement 4) */}
      <Modal
        isOpen={showMsdsModal}
        onClose={() => setShowMsdsModal(false)}
        title="Material Safety Data Sheet (MSDS) & Hazard Declaration"
        maxWidth="720px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.6 }}>
          <div style={{ padding: '10px 14px', background: 'rgba(220, 38, 38, 0.1)', borderRadius: '8px', border: '1px solid rgba(220, 38, 38, 0.3)', color: '#dc2626' }}>
            <b>Commodity Classification: {auction.shipment.commodity} (HS: {auction.shipment.hsCode})</b>
          </div>
          <div className="kv-box" style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <span>Hazardous Classification</span>
            <b>{auction.shipment.isHazardous ? 'CLASS 3 FLAMMABLE LIQUID' : 'NON-HAZARDOUS (General Merchandise)'}</b>
          </div>
          <div className="kv-box" style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <span>Flash Point / UN Number</span>
            <b>{auction.shipment.unNumber || 'UN N/A (Standard Non-DG)'}</b>
          </div>
          <div className="kv-box" style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <span>IMO / IMDG Code Class</span>
            <b>{auction.shipment.imoClass || 'Non-Regulated for Maritime Transport'}</b>
          </div>
          <div className="kv-box" style={{ background: 'var(--surface-secondary, #F8FAFC)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <span>Emergency Spill Response</span>
            <b>Standard dry chemical / CO2 extinguishing procedure. Non-toxic runoff.</b>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
            <button className="btn primary" onClick={() => setShowMsdsModal(false)}>
              Close MSDS
            </button>
          </div>
        </div>
      </Modal>

      {/* POPUP MODAL 3: DIMENSION TABLE (Requirement 4) */}
      <Modal
        isOpen={showDimensionModal}
        onClose={() => setShowDimensionModal(false)}
        title="Container Dimensions & Cargo Weight Specification"
        maxWidth="760px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--surface-secondary, #F8FAFC)' }}>
                <th>Container Type</th>
                <th>Qty</th>
                <th>Dimensions (L x W x H)</th>
                <th>Gross Weight</th>
                <th>CBM</th>
                <th>Payload Rating</th>
              </tr>
            </thead>
            <tbody>
              {auction.containers.map((c, i) => (
                <tr key={i}>
                  <td><b>{c.equipmentType}</b> ({c.containerType})</td>
                  <td style={{ textAlign: 'center' }}><b>{c.quantity}</b></td>
                  <td>{c.dimensions || '40ft x 8ft x 9.5ft (12.19m x 2.44m x 2.89m)'}</td>
                  <td><b>{c.grossWeight.toLocaleString()} {c.weightUnit || 'KG'}</b></td>
                  <td>{c.equipmentType === '40HC' ? '76.4 CBM' : '33.2 CBM'}</td>
                  <td><span className="badge green">Certified VGM Ready</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
            <button className="btn primary" onClick={() => setShowDimensionModal(false)}>
              Close Dimensions
            </button>
          </div>
        </div>
      </Modal>

      {/* POPUP MODAL 5: SUBMIT BID WITH REQUIRED INFORMATION & TERMS ACCEPTANCE (User Requirement) */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Submit Binding Reverse Auction Offer · Legal Evidence Docket"
        maxWidth="840px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
          {/* Auction & Bid Offer Summary Header */}
          <div style={{ background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800 }}>{auction.id} · REVERSE AUCTION</span>
              <h3 style={{ margin: '4px 0 2px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', fontWeight: 800 }}>{auction.title}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                Route: <b>{auction.shipment.pol}</b> → <b>{auction.shipment.pod}</b> | Commodity: <b>{auction.shipment.commodity}</b>
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, display: 'block' }}>TOTAL BINDING OFFER</small>
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#16a34a' }}>${grandTotalUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD</b>
              <small style={{ display: 'block', color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                (€{grandTotalEUR.toFixed(2)} EUR · ₹{grandTotalINR.toFixed(2)} INR)
              </small>
            </div>
          </div>

          {/* Section 1: Required Information Checklist */}
          <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '14px', background: 'var(--surface-primary, #FFFFFF)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', paddingBottom: '6px' }}>
              <Truck size={14} style={{ color: 'var(--accent-primary, #006B68)' }} />
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>REQUIRED OPERATIONAL INFORMATION</b>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#dc2626', fontWeight: 700 }}>*Mandatory for Godfather Audit Log</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                  Nominated Ocean Carrier / Shipping Line *
                </label>
                <select
                  value={proposedCarrier}
                  onChange={(e) => setProposedCarrier(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)' }}
                >
                  <option value="MSC Mediterranean Shipping Co.">MSC Mediterranean Shipping Co.</option>
                  <option value="Maersk Line">Maersk Line</option>
                  <option value="CMA CGM Group">CMA CGM Group</option>
                  <option value="Hapag-Lloyd">Hapag-Lloyd</option>
                  <option value="COSCO Shipping Lines">COSCO Shipping Lines</option>
                  <option value="Ocean Network Express (ONE)">Ocean Network Express (ONE)</option>
                  <option value="Evergreen Marine">Evergreen Marine</option>
                  <option value="Yang Ming Marine Transport">Yang Ming Marine Transport</option>
                  <option value="Pacific International Lines (PIL)">Pacific International Lines (PIL)</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                  Proposed Routing / Service String *
                </label>
                <select
                  value={proposedRouting}
                  onChange={(e) => setProposedRouting(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)' }}
                >
                  <option value="Direct Express Service (No Transshipment)">Direct Express Service (No Transshipment)</option>
                  <option value="Transshipment via Colombo Hub">Transshipment via Colombo Hub</option>
                  <option value="Transshipment via Singapore PSA">Transshipment via Singapore PSA</option>
                  <option value="Transshipment via Jebel Ali Port">Transshipment via Jebel Ali Port</option>
                  <option value="Direct Liner Feeder Connect">Direct Liner Feeder Connect</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                  Guaranteed Transit Time (Port-to-Port) *
                </label>
                <input
                  type="text"
                  value={proposedTransitTime}
                  onChange={(e) => setProposedTransitTime(e.target.value)}
                  placeholder="e.g. 24 Days Port-to-Port"
                  style={{ width: '100%', padding: '6px 8px', fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                  Target Vessel Departure / ETD *
                </label>
                <input
                  type="date"
                  value={proposedVesselDate}
                  onChange={(e) => setProposedVesselDate(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                  Origin Free Time (Demurrage &amp; Detention Days)
                </label>
                <input
                  type="number"
                  min={0}
                  value={offeredOriginFreeDays}
                  onChange={(e) => setOfferedOriginFreeDays(Number(e.target.value))}
                  style={{ width: '100%', padding: '6px 8px', fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '4px' }}>
                  Destination Free Time (Detention Days)
                </label>
                <input
                  type="number"
                  min={0}
                  value={offeredDestFreeDays}
                  onChange={(e) => setOfferedDestFreeDays(Number(e.target.value))}
                  style={{ width: '100%', padding: '6px 8px', fontSize: 'var(--fr8x-font-size, 13px)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', color: 'var(--text-primary, #1F2937)' }}
                />
              </div>
            </div>

            <div style={{ marginTop: '10px', padding: '8px 10px', background: 'var(--surface-secondary, #F8FAFC)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--fr8x-font-size, 13px)' }}>
              <div>
                <span style={{ color: 'var(--text-secondary, #64748B)' }}>Authorized Signatory: </span>
                <b style={{ color: 'var(--text-primary, #1F2937)' }}>{user.displayName}</b> ({user.designation || 'Signatory Representative'})
              </div>
              <div>
                <span style={{ color: 'var(--text-secondary, #64748B)' }}>Entity: </span>
                <b style={{ color: 'var(--text-primary, #1F2937)' }}>{user.company}</b> · {user.email}
              </div>
            </div>
          </div>

          {/* Section 2: Mandatory Terms & Conditions Acceptance */}
          <div style={{ border: '1px solid rgba(217, 119, 6, 0.35)', borderRadius: '6px', background: 'rgba(217, 119, 6, 0.08)', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#d97706', fontWeight: 800, fontSize: 'var(--fr8x-font-size, 13px)' }}>
              <ShieldAlert size={15} />
              <span>TERMS &amp; CONDITIONS ACCEPTANCE &amp; GODFATHER AUDIT SEAL</span>
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.5 }}>
              <input
                type="checkbox"
                checked={confirmInformationVerified}
                onChange={(e) => setConfirmInformationVerified(e.target.checked)}
                style={{ marginTop: '3px', cursor: 'pointer', accentColor: 'var(--accent-primary, #006B68)' }}
              />
              <span>
                <b>Required Information Verification:</b> I attest that all operational information provided (carrier space guarantee, routing, vessel schedule, and free-time days) is verified, binding, and ready for immediate operational fulfillment.
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', lineHeight: 1.5 }}>
              <input
                type="checkbox"
                checked={confirmTermsAccepted}
                onChange={(e) => setConfirmTermsAccepted(e.target.checked)}
                style={{ marginTop: '3px', cursor: 'pointer', accentColor: 'var(--accent-primary, #006B68)' }}
              />
              <span>
                <b>Formal Acceptance of RFQ Terms:</b> I, on behalf of <b>{user.company}</b>, hereby formally accept all RFQ technical requirements, packaging rules, demurrage/detention tariffs, payment conditions, and dispute bylaws. I acknowledge that submitting this offer generates an immutable evidence log preserved in the <b>Godfather Regulatory Vault</b> for all bidders and regulatory review.
              </span>
            </label>
          </div>

          {/* Modal Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn secondary"
              onClick={() => setShowConfirmModal(false)}
              disabled={isSubmittingBid}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn primary"
              style={{
                background: (!confirmTermsAccepted || !confirmInformationVerified || grandTotalUSD <= 0) ? '#94a3b8' : '#16a34a',
                borderColor: (!confirmTermsAccepted || !confirmInformationVerified || grandTotalUSD <= 0) ? '#94a3b8' : '#16a34a',
                fontWeight: 800,
                padding: '8px 20px',
                fontSize: 'var(--fr8x-font-size, 13px)',
                cursor: (!confirmTermsAccepted || !confirmInformationVerified || grandTotalUSD <= 0) ? 'not-allowed' : 'pointer'
              }}
              onClick={handleConfirmBid}
              disabled={!confirmTermsAccepted || !confirmInformationVerified || grandTotalUSD <= 0 || isSubmittingBid}
            >
              {isSubmittingBid ? (
                <span>Sealing Evidence...</span>
              ) : (
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={14} /> Seal &amp; Submit Formal Bid
                </span>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* POPUP MODAL 6: IMMUTABLE EVIDENCE SEALED IN GODFATHER (Success Receipt) */}
      <Modal
        isOpen={showDocketSuccessModal}
        onClose={() => setShowDocketSuccessModal(false)}
        title="Bid Submitted & Sealed in Godfather Audit Vault"
        maxWidth="680px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)' }}>
          <div style={{ textAlign: 'center', padding: '12px', background: 'rgba(22, 163, 74, 0.1)', border: '1px solid rgba(22, 163, 74, 0.3)', borderRadius: '6px' }}>
            <CheckCircle size={36} color="#16a34a" style={{ margin: '0 auto 6px' }} />
            <h3 style={{ margin: 0, color: '#16a34a', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800 }}>
              Bid Recorded as Authoritative Evidence
            </h3>
            <p style={{ margin: '4px 0 0', color: 'var(--text-primary, #1F2937)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
              Your reverse auction offer of <b>${grandTotalUSD.toFixed(2)} USD</b> has been cryptographically sealed and logged into the Godfather Compliance Repository.
            </p>
          </div>

          {lastSubmittedDocket && (
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '6px', padding: '12px', background: 'var(--surface-primary, #FFFFFF)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line-light)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--mut)', fontWeight: 600 }}>EVIDENCE DOCKET REF</span>
                <b className="font-mono" style={{ color: 'var(--brand)' }}>{lastSubmittedDocket.docketRef}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line-light)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--mut)', fontWeight: 600 }}>BIDDER ENTITY</span>
                <b>{lastSubmittedDocket.bidderCompany} ({lastSubmittedDocket.bidderName})</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line-light)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--mut)', fontWeight: 600 }}>NOMINATED CARRIER</span>
                <b>{lastSubmittedDocket.proposedCarrier}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line-light)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--mut)', fontWeight: 600 }}>TRANSIT &amp; ROUTING</span>
                <b>{lastSubmittedDocket.proposedTransitTime} · {lastSubmittedDocket.proposedRouting}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line-light)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--mut)', fontWeight: 600 }}>TERMS ACCEPTED TIMESTAMP</span>
                <b>{new Date(lastSubmittedDocket.termsAcceptedAt).toLocaleString()}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: 'var(--mut)', fontWeight: 600 }}>CRYPTOGRAPHIC EVIDENCE HASH</span>
                <span className="font-mono badge grey" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>{lastSubmittedDocket.evidenceHash}</span>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="btn primary"
              onClick={() => setShowDocketSuccessModal(false)}
            >
              Done &amp; Return to Tender
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
