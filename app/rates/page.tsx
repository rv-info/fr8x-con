'use client';

import React, { useState, useMemo } from 'react';
import { useData } from '@/lib/context/DataContext';
import { useCurrency } from '@/lib/context/CurrencyContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { useNetwork } from '@/lib/context/NetworkContext';
import { Modal } from '@/components/ui/Modal';
import { SkeletonScreen } from '@/components/ui/SkeletonScreen';
import { EmptyState } from '@/components/ui/EmptyState';
import { PortSearch, CarrierSearch } from '@/components/ui/PortSearch';
import SearchableDropdown from '@/components/ui/SearchableDropdown';
import { RatesEditorModal } from '@/components/rates/RatesEditorModal';
import { RateItem } from '@/lib/types';

import {
  BarChart3,
  Plus,
  Upload,
  Copy,
  MessageCircle,
  Mail,
  Download,
  Trash2,
  CheckCircle,
  AlertCircle,
  FileSpreadsheet,
  Layers,
  ArrowRightLeft,
  Clock,
  RefreshCw,
  Eye,
  CheckCircle2,
  Calendar,
  DollarSign,
  MapPin,
  Check,
  Search,
  AlertTriangle,
  History,
  TrendingUp,
  X,
  Sparkles,
  Share2,
  Pencil,
} from 'lucide-react';
import {
  formatNumber,
  getLocationTypeIcon,
  getCarrierTypeIcon,
  getEquipmentCategoryIcon,
} from '@/lib/utils';

const CONTAINER_20_OPTIONS = [
  { value: '20DV', label: '20DV' },
  { value: '20RF', label: '20RF' },
  { value: '20HC', label: '20HC' },
  { value: '20OT', label: '20OT' },
  { value: '20FR', label: '20FR' },
  { value: '20PL', label: '20PL' },
  { value: '20TK', label: '20TK' },
  { value: '20BK', label: '20BK' },
  { value: '20VN', label: '20VN' },
  { value: '20IN', label: '20IN' },
  { value: '20HT', label: '20HT' },
];

const CONTAINER_40_OPTIONS = [
  { value: '40HC', label: '40HC' },
  { value: '40DV', label: '40DV' },
  { value: '40RF', label: '40RF' },
  { value: '40HR', label: '40HR' },
  { value: '40OT', label: '40OT' },
  { value: '40OH', label: '40OH' },
  { value: '40FR', label: '40FR' },
  { value: '40FC', label: '40FC' },
  { value: '40PL', label: '40PL' },
  { value: '45HC', label: '45HC' },
  { value: '40TK', label: '40TK' },
  { value: '40PW', label: '40PW' },
];

const RATE_TYPE_OPTIONS = [
  { value: "Direct Spot", label: "Direct Spot" },
  { value: "Contract", label: "Contract" },
  { value: "NAC", label: "NAC" },
  { value: "Coloader", label: "Coloader" },
];

const RATE_TABLE_DEFAULT_WIDTHS = [72, 68, 150, 72, 118, 125, 125, 118, 100, 88, 100, 88, 78, 92, 88, 76, 118, 180, 140];

function parseCsvDocument(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (inQuotes && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (character === ',' && !inQuotes) {
      row.push(field.trim());
      field = '';
    } else if ((character === '\n' || character === '\r') && !inQuotes) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field.trim());
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error('CSV contains an unclosed quoted field.');
  row.push(field.trim());
  if (row.some((value) => value.length > 0)) rows.push(row);
  return rows;
}

export default function RatesPage() {

  const { rates, myRates, addMyRate, updateMyRate, deleteMyRate, clearAllMyRates, bulkImportRates, bulkUpdateRates, hasMoreRates, isLoadingMoreRates, loadMoreRates, masterCarriers, masterLocations, masterEquipment, masterTaxCodes, recordRecentAction, isHydrated } = useData();
  const { isLowBandwidth } = useNetwork();
  const { format } = useCurrency();
  const { user } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'all' | 'i' | 'expiring'>('all');
  // Per-column search state
  const [colSearch, setColSearch] = useState<Record<string, string>>({});
  const updateColSearch = (col: string, val: string) =>
    setColSearch((prev) => ({ ...prev, [col]: val }));
  // Edit mode state for Update button
  const [editingRateId, setEditingRateId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [polSearch, setPolSearch] = useState('');
  const [podSearch, setPodSearch] = useState('');
  const [searchMode, setSearchMode] = useState<'corridor' | 'global'>('corridor');
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [editorVisible, setEditorVisible] = useState(true);
  const [showRatesEditorModal, setShowRatesEditorModal] = useState(false);
  const [ratesEditorMode, setRatesEditorMode] = useState<'create' | 'overview' | 'edit'>('create');

  // Dynamic Rates Pagination State (Adaptive for low bandwidth / 2G)
  const [ratesPage, setRatesPage] = useState(1);
  const [ratesPageSize, setRatesPageSize] = useState(isLowBandwidth ? 12 : 25);

  // Rate Detail Modal
  const [selectedRateDetail, setSelectedRateDetail] = useState<RateItem | null>(null);

  // Cache Recently Viewed Rates in IndexedDB (Low-Bandwidth / Offline-First)
  React.useEffect(() => {
    if (selectedRateDetail?.id) {
      recordRecentAction(
        selectedRateDetail.id,
        'rate',
        `${selectedRateDetail.pol} → ${selectedRateDetail.pod}`,
        `${selectedRateDetail.carrier} · 20': $${selectedRateDetail.d20} / 40': $${selectedRateDetail.h40}`
      ).catch(() => {});
    }
  }, [selectedRateDetail, recordRecentAction]);

  // Email Rate Quote State (Requirement 8)
  const [emailTargetRate, setEmailTargetRate] = useState<RateItem | null>(null);
  const [emailRecipient, setEmailRecipient] = useState<string>('');
  const [emailSubject, setEmailSubject] = useState<string>('');
  const [emailBody, setEmailBody] = useState<string>('');

  // Rate Comparison & Bulk Tool State
  const [comparedRateIds, setComparedRateIds] = useState<string[]>([]);
  const [expiredRateIds, setExpiredRateIds] = useState<string[]>([]);
  const [showComparisonModal, setShowComparisonModal] = useState(false);

  // Bulk Operations State
  const [selectedRateIdsForBulk, setSelectedRateIdsForBulk] = useState<string[]>([]);
  const [rateColumnWidths, setRateColumnWidths] = useState<number[]>(RATE_TABLE_DEFAULT_WIDTHS);
  const rateColumnResizeRef = React.useRef<{ index: number; startX: number; startWidth: number } | null>(null);
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('fr8x_rate_table_column_widths') || 'null');
      if (Array.isArray(saved) && saved.length === RATE_TABLE_DEFAULT_WIDTHS.length && saved.every((width) => Number.isFinite(width) && width >= 56 && width <= 440)) {
        setRateColumnWidths(saved);
      }
    } catch {}
  }, []);
  React.useEffect(() => {
    try { localStorage.setItem('fr8x_rate_table_column_widths', JSON.stringify(rateColumnWidths)); } catch {}
  }, [rateColumnWidths]);
  const [showBulkAdjustModal, setShowBulkAdjustModal] = useState(false);
  const [bulkPercentAdjustment, setBulkPercentAdjustment] = useState<number>(0);
  const [bulkValidityExtension, setBulkValidityExtension] = useState<string>('');
  const [bulkFieldEdits, setBulkFieldEdits] = useState({ carrier: '', pol: '', pod: '', d20: '', h40: '', route: '', remark: '' });
  const [viewingRevisionRate, setViewingRevisionRate] = useState<RateItem | null>(null);

  // i-Rate Editor Form State — starts completely clean without dummy values
  const [carrier, setCarrier] = useState('');
  const [por, setPor] = useState('');
  const [pol, setPol] = useState('');
  const [pod, setPod] = useState('');
  const [fpod, setFpod] = useState('');
  const [routing, setRouting] = useState('');
  const [transitTime, setTransitTime] = useState('');
  const [d20, setD20] = useState<number | ''>('');
  const [d20Type, setD20Type] = useState('20DV');
  const [h40, setH40] = useState<number | ''>('');
  const [h40Type, setH40Type] = useState('40HC');
  const [freeTime, setFreeTime] = useState('');
  const [validDate, setValidDate] = useState('');
  const [rateType, setRateType] = useState('Direct Spot');
  const [remarks, setRemarks] = useState('');

  // Generate structured SEQ: {company_initials}-{dd}{mm}-{0001}
  const getRateSeq = (r: RateItem, idx: number) => {
    const src = r.sp || user.company || 'FR8X';
    const clean = src.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    const words = clean.split(/\s+/).filter(Boolean);
    let initials = words.map((w) => w[0].toUpperCase()).join('');
    if (initials.length < 2) initials = clean.substring(0, 3).toUpperCase();

    let dd = '01';
    let mm = '09';
    if (r.valid) {
      const parts = r.valid.split('-');
      if (parts.length === 3) {
        dd = parts[2].padStart(2, '0');
        mm = parts[1].padStart(2, '0');
      }
    }
    const num = String(idx + 1).padStart(4, '0');
    return `${initials}-${dd}${mm}-${num}`;
  };

  // Format structured rate quote breakdown as per exact user dossier specification
  const formatRateQuote = (r: RateItem, idx = 0) => {
    const seq = getRateSeq(r, idx);
    const dated = r.valid || '2026-09-30';
    const freeTimeTerms = r.ft
      ? (r.ft.toLowerCase().includes('at desitnation') || r.ft.toLowerCase().includes('at destination')
          ? r.ft
          : `${r.ft} (at desitnation)`)
      : '14 days combined (at desitnation)';
    const d20TypeStr = r.d20Type || "20'DV";
    const h40TypeStr = r.h40Type || "40'HC";

    return `=======================================================
FR8X FREIGHT RATE QUOTATION DOSSIER - ${dated} ${seq}
=======================================================
Rate Reference   : ${r.id}
SEQ Number       : ${seq}
Service Provider : ${r.sp}
Ocean Carrier    : ${r.carrier}
Routing Mode     : ${r.route || 'Direct EP-X Service'}
Place of Receipt : ${r.por || '—'}
Port of Loading  : ${r.pol}
Port of Discharge: ${r.pod}
Final Delivery   : ${r.fpod || '—'}
Transit Time     : ${r.tt || '28 days'}
Free Time Terms  : ${freeTimeTerms}
-------------------------------------------------------
ocean FREIGHT CHARGES (USD)
US $${r.d20.toLocaleString()}/${d20TypeStr} & US $${r.h40.toLocaleString()}/${h40TypeStr}
-------------------------------------------------------
Validity Date    : ${r.valid}
Rate Category    : ${r.rateType || 'Spot Contract'}
Remarks & Terms  : ${r.remarks || r.remark || 'None'}
=======================================================`;
  };

  const handleCopyQuote = (rate: RateItem, idx = 0) => {
    const text = formatRateQuote(rate, idx);
    navigator.clipboard.writeText(text);
    toast(`Structured rate quote for ${rate.id} (${rate.carrier}) copied to clipboard.`);
  };

  const handleExpireSelectedRates = () => {
    if (comparedRateIds.length === 0) return;
    const count = comparedRateIds.length;
    setExpiredRateIds((prev) => [...new Set([...prev, ...comparedRateIds])]);
    setComparedRateIds([]);
    setActiveTab('expiring');
    toast(`${count} rate(s) marked as expired and shifted to Expiring/Expired Rates.`);
  };

  const handleOpenEmailModal = (rate: RateItem) => {
    setEmailTargetRate(rate);
    const domain = rate.sp.toLowerCase().replace(/[^a-z0-9]/g, '');
    const smartUrl = `https://con.fr8x.in/r/${rate.id}`;
    setEmailRecipient(`bookings@${domain || 'carrierdesk'}.com`);
    setEmailSubject(`FR8X Rate Quotation & Booking Link: ${rate.carrier} (${rate.pol} → ${rate.pod}) [${rate.id}]`);
    setEmailBody(`Dear Commercial Partner,\n\nPlease find the freight rate quotation for ${rate.carrier} (${rate.pol} → ${rate.pod}) under rate reference ${rate.id}:\n\n${formatRateQuote(rate)}\n\n🔗 VIEW LIVE INTERACTIVE RATE & 1-CLICK SPACE LOCK:\n${smartUrl}\n(Open this link in any browser to verify real-time validity, carrier terms, and reserve container space instantly.)\n\nBest regards,\n${user.displayName}\n${user.company}\n${user.email}`);
  };

  const handleSendEmail = () => {
    if (!emailRecipient.trim()) {
      toast('Please enter a valid recipient email address.');
      return;
    }
    const mailtoUrl = `mailto:${encodeURIComponent(emailRecipient)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
    window.open(mailtoUrl, '_blank');
    setEmailTargetRate(null);
    toast(`Email dispatched to ${emailRecipient}.`);
  };

  // Bulk Upload Multi-Step State
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkStep, setBulkStep] = useState<'upload' | 'map' | 'preview' | 'result'>('upload');
  const [bulkCsvFile, setBulkCsvFile] = useState<File | null>(null);
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [bulkImportError, setBulkImportError] = useState('');
  const [bulkImportCount, setBulkImportCount] = useState(0);
  const [parsedRows, setParsedRows] = useState<Partial<RateItem>[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Check if rate is expiring within 30 days
  const isExpiringSoon = (validStr: string) => {
    const valid = new Date(validStr);
    const daysLeft = Math.ceil((valid.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return daysLeft <= 30 && daysLeft >= 0;
  };

  // Deduplicated All Available Rates (prevents duplicate rendering from rates + myRates)
  const allAvailableRates = useMemo(() => {
    const map = new Map<string, RateItem>();
    rates.forEach((r) => {
      if (r?.id) map.set(r.id, r);
    });
    myRates.forEach((r) => {
      if (r?.id) map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [rates, myRates]);

  const myRateIdSet = React.useMemo(() => new Set(myRates.map((mr) => mr.id)), [myRates]);
  const expiredRateIdSet = React.useMemo(() => new Set(expiredRateIds), [expiredRateIds]);
  const rateIndexMap = React.useMemo(() => {
    const m = new Map<string, number>();
    allAvailableRates.forEach((r, idx) => {
      if (r?.id) m.set(r.id, idx);
    });
    return m;
  }, [allAvailableRates]);

  const filteredRates = React.useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const polQ = polSearch.toLowerCase().trim();
    const podQ = podSearch.toLowerCase().trim();
    const seqQ = colSearch.seq ? colSearch.seq.toLowerCase() : '';
    const spQ = colSearch.sp ? colSearch.sp.toLowerCase() : '';
    const carrierQ = colSearch.carrier ? colSearch.carrier.toLowerCase() : '';
    const porQ = colSearch.por ? colSearch.por.toLowerCase() : '';
    const colPolQ = colSearch.pol ? colSearch.pol.toLowerCase() : '';
    const colPodQ = colSearch.pod ? colSearch.pod.toLowerCase() : '';
    const fpodQ = colSearch.fpod ? colSearch.fpod.toLowerCase() : '';
    const routingQ = colSearch.routing ? colSearch.routing.toLowerCase() : '';
    const remarksQ = colSearch.remarks ? colSearch.remarks.toLowerCase() : '';

    return allAvailableRates.filter((r) => {
      // 1. Global search query across all rate fields
      if (q) {
        const textCorpus = (
          (r.id || '') + ' ' +
          (r.sp || '') + ' ' +
          (r.carrier || '') + ' ' +
          (r.por || '') + ' ' +
          (r.pol || '') + ' ' +
          (r.pod || '') + ' ' +
          (r.fpod || '') + ' ' +
          (r.route || '') + ' ' +
          (r.remark || '') + ' ' +
          (r.rateType || '') + ' ' +
          (r.d20Type || '') + ' ' +
          (r.h40Type || '')
        ).toLowerCase();
        if (!textCorpus.includes(q)) return false;
      }

      // 2. Specific POL (Port of Loading / POR) corridor search
      if (polQ) {
        const matchesPol = (r.pol && r.pol.toLowerCase().includes(polQ)) || (r.por && r.por.toLowerCase().includes(polQ));
        if (!matchesPol) return false;
      }

      // 3. Specific POD (Port of Discharge / FPOD) corridor search
      if (podQ) {
        const matchesPod = (r.pod && r.pod.toLowerCase().includes(podQ)) || (r.fpod && r.fpod.toLowerCase().includes(podQ));
        if (!matchesPod) return false;
      }

      // Per-column search (O(1) index lookup)
      if (seqQ) {
        const idx = rateIndexMap.get(r.id) ?? 0;
        if (!getRateSeq(r, idx).toLowerCase().includes(seqQ)) return false;
      }
      if (spQ && !r.sp?.toLowerCase().includes(spQ)) return false;
      if (carrierQ && !r.carrier?.toLowerCase().includes(carrierQ)) return false;
      if (porQ && !r.por?.toLowerCase().includes(porQ)) return false;
      if (colPolQ && !r.pol?.toLowerCase().includes(colPolQ)) return false;
      if (colPodQ && !r.pod?.toLowerCase().includes(colPodQ)) return false;
      if (fpodQ && !r.fpod?.toLowerCase().includes(fpodQ)) return false;
      if (routingQ && !r.route?.toLowerCase().includes(routingQ)) return false;
      if (remarksQ && !r.remark?.toLowerCase().includes(remarksQ)) return false;

      if (activeTab === 'i') {
        return myRateIdSet.has(r.id) || Boolean(user.uid && r.ownerUid === user.uid);
      }
      if (activeTab === 'expiring') {
        return isExpiringSoon(r.valid) || expiredRateIdSet.has(r.id);
      }
      return true;
    });
  }, [
    allAvailableRates,
    searchQuery,
    polSearch,
    podSearch,
    colSearch,
    activeTab,
    user.uid,
    myRateIdSet,
    expiredRateIdSet,
    rateIndexMap,
    user?.uid,
  ]);

  // Reset pagination to page 1 whenever any search filter or tab changes
  React.useEffect(() => {
    setRatesPage(1);
  }, [searchQuery, polSearch, podSearch, colSearch, activeTab]);

  // Derived pagination calculations
  const totalFilteredRates = filteredRates.length;
  const totalRatePages = Math.max(1, Math.ceil(totalFilteredRates / ratesPageSize));
  const safeRatesPage = Math.min(Math.max(1, ratesPage), totalRatePages);
  const startIndex = (safeRatesPage - 1) * ratesPageSize;
  const endIndex = Math.min(startIndex + ratesPageSize, totalFilteredRates);
  const paginatedRates = React.useMemo(() => {
    return filteredRates.slice(startIndex, endIndex);
  }, [filteredRates, startIndex, endIndex]);

  const isRateOwnedByViewer = (rate: RateItem) => Boolean((user.uid && rate.ownerUid === user.uid) || myRateIdSet.has(rate.id));
  const visibleOwnedRateIds = paginatedRates.filter(isRateOwnedByViewer).map((rate) => rate.id);
  const allVisibleOwnedRatesSelected = visibleOwnedRateIds.length > 0 && visibleOwnedRateIds.every((id) => selectedRateIdsForBulk.includes(id));

  const toggleVisibleOwnedRates = () => {
    setSelectedRateIdsForBulk((previous) => allVisibleOwnedRatesSelected
      ? previous.filter((id) => !visibleOwnedRateIds.includes(id))
      : Array.from(new Set([...previous, ...visibleOwnedRateIds])));
  };

  const beginRateColumnResize = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const header = event.target.closest('th[data-rate-column]');
    if (!header) return;
    const bounds = header.getBoundingClientRect();
    if (bounds.right - event.clientX > 12) return;
    const index = Number(header.getAttribute('data-rate-column'));
    if (!Number.isInteger(index) || index < 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    rateColumnResizeRef.current = { index, startX: event.clientX, startWidth: rateColumnWidths[index] };
  };

  const moveRateColumnResize = (event: React.PointerEvent<HTMLDivElement>) => {
    const resize = rateColumnResizeRef.current;
    if (!resize) return;
    const width = Math.min(440, Math.max(56, resize.startWidth + event.clientX - resize.startX));
    setRateColumnWidths((previous) => previous.map((value, index) => index === resize.index ? width : value));
  };

  const endRateColumnResize = () => { rateColumnResizeRef.current = null; };

  const handleRateColumnResizeKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (!(event.target instanceof Element)) return;
    const header = event.target.closest('th[data-rate-column]');
    if (!header) return;
    const index = Number(header.getAttribute('data-rate-column'));
    if (!Number.isInteger(index) || index < 0) return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 16 : -16;
    setRateColumnWidths((previous) => previous.map((value, columnIndex) => columnIndex === index
      ? Math.min(440, Math.max(56, value + delta))
      : value));
  };

  const handleToggleCompare = (rateId: string) => {
    if (comparedRateIds.includes(rateId)) {
      setComparedRateIds((prev) => prev.filter((id) => id !== rateId));
    } else {
      if (comparedRateIds.length >= 4) {
        toast('You can compare up to 4 rates simultaneously.');
        return;
      }
      setComparedRateIds((prev) => [...prev, rateId]);
    }
  };

  const handleClearForm = (showToast = false) => {
    setCarrier('');
    setPor('');
    setPol('');
    setPod('');
    setFpod('');
    setRouting('');
    setTransitTime('');
    setD20('');
    setD20Type('20DV');
    setH40('');
    setH40Type('40HC');
    setFreeTime('');
    setValidDate('');
    setRateType('Direct Spot');
    setRemarks('');
    setEditingRateId(null);
    if (showToast) {
      toast('Form reset to clean state.');
    }
  };

  const handleDuplicateSelected = () => {
    if (!carrier.trim() || !pol.trim() || !pod.trim() || !d20 || !h40 || !validDate) {
      toast('Please fill in required fields (Carrier, POL, POD, 20DV, 40HC, Validity) before duplicating.');
      return;
    }
    addMyRate({
      carrier: carrier.trim(),
      por: por.trim(),
      pol: pol.trim(),
      pod: pod.trim(),
      fpod: fpod.trim(),
      d20: Number(d20),
      d20Type: d20Type || '20DV',
      h40: Number(h40),
      h40Type: h40Type || '40HC',
      ft: freeTime.trim() || '14 days combined',
      tt: transitTime.trim() || '28 days',
      valid: validDate,
      rateType: rateType || 'Direct Spot',
      route: routing.trim() || 'Direct Ocean Service',
      remark: remarks.trim(),
      remarks: remarks.trim(),
    });
    setEditingRateId(null);
    toast('Rate duplicated and saved as new distinct i-Rate.');
  };

  const handleSaveIRate = () => {
    if (!carrier.trim()) {
      toast('Please specify or select an Ocean Carrier.');
      return;
    }
    if (!pol.trim()) {
      toast('Port of Loading (POL) is required.');
      return;
    }
    if (!pod.trim()) {
      toast('Port of Discharge (POD) is required.');
      return;
    }
    if (!d20 || Number(d20) <= 0) {
      toast('Please specify a valid 20DV container rate amount (USD).');
      return;
    }
    if (!h40 || Number(h40) <= 0) {
      toast('Please specify a valid 40HC container rate amount (USD).');
      return;
    }
    if (!validDate.trim()) {
      toast('Please select a validity date for this rate quotation.');
      return;
    }

    const payload = {
      carrier: carrier.trim(),
      por: por.trim(),
      pol: pol.trim(),
      pod: pod.trim(),
      fpod: fpod.trim(),
      d20: Number(d20),
      d20Type: d20Type || '20DV',
      h40: Number(h40),
      h40Type: h40Type || '40HC',
      ft: freeTime.trim() || '14 days combined',
      tt: transitTime.trim() || '28 days',
      valid: validDate,
      rateType: rateType || 'Direct Spot',
      route: routing.trim() || 'Direct Ocean Service',
      remark: remarks.trim(),
      remarks: remarks.trim(),
    };

    if (editingRateId) {
      updateMyRate(editingRateId, payload);
      setEditingRateId(null);
      handleClearForm();
      toast(`Rate ${editingRateId} updated successfully.`);
    } else {
      addMyRate(payload);
      handleClearForm();
      toast('New custom i-Rate saved to workspace.');
    }
  };

  const handleDownloadTemplate = () => {
    const csvContent =
      'Service Provider,Carrier,POR,POL,POD,FPOD,20DV USD,20 Type,40HC USD,40 Type,Free Time,Validity Date,Rate Type,Transit Time,Routing,Remarks\n' +
      `${user.company},Maersk,Nhava Sheva,Nhava Sheva,Rotterdam,Rotterdam,1500,Dry Standard,2350,High Cube,14 days,2026-09-30,Direct,29 days,Direct EP-X,Subject to space\n` +
      `${user.company},CMA CGM,Mundra,Mundra,Antwerp,Antwerp,1520,Dry Standard,2380,High Cube,14 days,2026-09-30,Direct,31 days,Direct Falkon,Guaranteed space`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'fr8x_rates_bulk_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('CSV rate template downloaded.');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkImportError('');
    if (file.size > 5 * 1024 * 1024) {
      toast('CSV files must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast('Please choose a .csv file.');
      e.target.value = '';
      return;
    }
    setBulkCsvFile(file);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = typeof event.target?.result === 'string' ? event.target.result : '';
      let lines: string[][];
      try {
        lines = parseCsvDocument(text);
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Could not parse this CSV file.');
        return;
      }
      if (lines.length <= 1) {
        toast('Uploaded file is empty or missing data rows.');
        return;
      }

      const rows: Partial<RateItem>[] = [];
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i];
        if (cols.length < 8) {
          errors.push(`Row ${i + 1}: Insufficient column fields.`);
          continue;
        }

        const [sp, cCarrier, cPor, cPol, cPod, cFpod, cD20, cD20Type, cH40, cH40Type, cFt, cValid, cRateType, cTt, cRoute, cRemarks] = cols;

        if (!cPol || !cPod) {
          errors.push(`Row ${i + 1}: Missing POL or POD.`);
          continue;
        }

        const parsedD20 = Number(cD20);
        const parsedH40 = Number(cH40);
        if (!Number.isFinite(parsedD20) || parsedD20 <= 0 || !Number.isFinite(parsedH40) || parsedH40 <= 0) {
          errors.push(`Row ${i + 1}: 20DV and 40HC rates must be positive numbers.`);
          continue;
        }

        rows.push({
          sp: sp || user.company,
          carrier: cCarrier || 'Maersk',
          por: cPor ? cPor.trim() : '',
          pol: cPol.trim(),
          pod: cPod.trim(),
          fpod: cFpod ? cFpod.trim() : '',
          d20: parsedD20,
          d20Type: cD20Type || 'Dry Standard',
          h40: parsedH40,
          h40Type: cH40Type || 'High Cube',
          ft: cFt || '14 days',
          valid: cValid || '2026-09-30',
          rateType: cRateType || 'Direct Spot',
          tt: cTt || '28 days',
          route: cRoute || 'Direct EP-X',
          remark: cRemarks || '',
          remarks: cRemarks || '',
        });
      }

      setParsedRows(rows);
      setValidationErrors(errors);
      setBulkStep('preview');
    };
    reader.readAsText(file);
  };

  const handleConfirmBulkImport = async () => {
    if (!bulkCsvFile) {
      setBulkImportError('Select the original CSV file again so the server can scan it before import.');
      return;
    }
    setIsBulkImporting(true);
    setBulkImportError('');
    try {
      const res = await bulkImportRates(parsedRows, bulkCsvFile);
      if (res.count > 0) {
        setBulkImportCount(res.count);
        setBulkStep('result');
      } else {
        const message = res.errors.join(' ');
        setBulkImportError(message || 'No rates were imported.');
        toast(message || 'No rates were imported.');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Rate import failed.';
      setBulkImportError(message);
      toast(message);
    } finally {
      setIsBulkImporting(false);
    }
  };

  const comparedRatesList = allAvailableRates.filter((r) => comparedRateIds.includes(r.id));

  return (
    <div className="rates-container">
      {/* Comprehensive Rate Intelligence & Table Matrix Popup Modal */}
      {selectedRateDetail && (
        <Modal
          isOpen={Boolean(selectedRateDetail)}
          onClose={() => setSelectedRateDetail(null)}
          title={`Freight Rate Matrix · ${getRateSeq(selectedRateDetail, allAvailableRates.indexOf(selectedRateDetail))}`}
          maxWidth="760px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Header Strip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: 'var(--surface-secondary, #F9FAFB)', padding: '12px 14px', borderRadius: '8px', border: '1px solid var(--line)', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <b style={{ fontSize: '15px', color: 'var(--ink)' }}>{selectedRateDetail.carrier}</b>
                  <span className="badge blue" style={{ fontSize: '10px' }}>{selectedRateDetail.rateType || 'Direct Spot'}</span>
                  <span className="badge grey font-mono" style={{ fontSize: '10px' }}>{getRateSeq(selectedRateDetail, allAvailableRates.indexOf(selectedRateDetail))}</span>
                </div>
                <span style={{ display: 'block', fontSize: '11.5px', color: 'var(--mut)', marginTop: '3px' }}>
                  Service Provider: <b style={{ color: 'var(--ink)' }}>{selectedRateDetail.sp}</b> · Service Loop: <b>{selectedRateDetail.route || 'Direct Ocean Corridor'}</b>
                </span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span className={`badge ${isExpiringSoon(selectedRateDetail.valid) ? 'amber' : 'green'}`} style={{ fontSize: '10.5px' }}>
                  VALID TILL {selectedRateDetail.valid}
                </span>
                <small style={{ display: 'block', color: 'var(--mut)', fontSize: '10px', marginTop: '2px' }}>
                  Transit Time: <b>{selectedRateDetail.tt || '28 days'}</b>
                </small>
              </div>
            </div>

            {/* Container Pricing & Multi-Currency Grid */}
            <div className="grid g2" style={{ gap: '10px' }}>
              {/* 20DV Card */}
              <div style={{ background: 'var(--surface-elevated, #F8FAFC)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <small style={{ color: 'var(--accent-primary, #006B68)', fontSize: '11px', textTransform: 'uppercase', fontWeight: 800 }}>20DV</small>
                  <span className="badge blue" style={{ fontSize: '9.5px' }}>{selectedRateDetail.d20Type || 'Dry Standard'}</span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 850, color: 'var(--accent-primary, #006B68)' }}>
                  ${selectedRateDetail.d20.toLocaleString()} <span style={{ fontSize: '12px', fontWeight: 600 }}>USD</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary, #64748B)', marginTop: '2px', fontWeight: 600 }}>
                  ≈ {format(selectedRateDetail.d20)} (Local Equivalent)
                </div>
              </div>

              {/* 40HC Card */}
              <div style={{ background: 'rgba(22, 163, 74, 0.08)', border: '1px solid rgba(22, 163, 74, 0.3)', borderRadius: '8px', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <small style={{ color: '#15803d', fontSize: '11px', textTransform: 'uppercase', fontWeight: 800 }}>40HC</small>
                  <span className="badge green" style={{ fontSize: '9.5px' }}>{selectedRateDetail.h40Type || 'High Cube'}</span>
                </div>
                <div style={{ fontSize: '22px', fontWeight: 850, color: '#16a34a' }}>
                  ${selectedRateDetail.h40.toLocaleString()} <span style={{ fontSize: '12px', fontWeight: 600 }}>USD</span>
                </div>
                <div style={{ fontSize: '11px', color: '#15803d', marginTop: '2px', fontWeight: 600 }}>
                  ≈ {format(selectedRateDetail.h40)} (Local Equivalent)
                </div>
              </div>
            </div>

            {/* Complete Routing & Port Breakdown Table */}
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-elevated, #F8FAFC)', borderBottom: '1px solid var(--border-subtle, #E5E7EB)', padding: '6px 12px', fontSize: '11px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>
                Port Routing & Terminal Architecture
              </div>
              <div className="grid g4" style={{ padding: '10px 12px', gap: '8px', background: 'var(--surface-primary, #FFFFFF)' }}>
                <div style={{ fontSize: '11px' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: '10px', display: 'block' }}>Place of Receipt (POR)</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)' }}>{selectedRateDetail.por || '—'}</b>
                </div>
                <div style={{ fontSize: '11px' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: '10px', display: 'block' }}>Port of Loading (POL)</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)' }}>{selectedRateDetail.pol}</b>
                </div>
                <div style={{ fontSize: '11px' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: '10px', display: 'block' }}>Port of Discharge (POD)</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)' }}>{selectedRateDetail.pod}</b>
                </div>
                <div style={{ fontSize: '11px' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', fontSize: '10px', display: 'block' }}>Final Place of Delivery (FPOD)</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)' }}>{selectedRateDetail.fpod || '—'}</b>
                </div>
              </div>
            </div>

            {/* Itemized Terms & Free Time */}
            <div style={{ border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '12px 14px', fontSize: '11.5px', background: 'var(--surface-primary, #FFFFFF)' }}>
              <b style={{ color: 'var(--text-primary, #1F2937)', display: 'block', marginBottom: '8px', fontSize: '12px' }}>Free Time & Liner Terms</b>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div style={{ background: 'var(--surface-elevated, #F8FAFC)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', display: 'block', fontSize: '10.5px' }}>Combined Demurrage & Detention:</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: '12px' }}>{selectedRateDetail.ft || '14 Days Combined'}</b>
                </div>
                <div style={{ background: 'var(--surface-elevated, #F8FAFC)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', display: 'block', fontSize: '10.5px' }}>Rate Type Classification:</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: '12px' }}>{selectedRateDetail.rateType || 'Direct Spot'}</b>
                </div>
                <div style={{ background: 'var(--surface-elevated, #F8FAFC)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
                  <span style={{ color: 'var(--text-secondary, #64748B)', display: 'block', fontSize: '10.5px' }}>Corridor Transit Time:</span>
                  <b style={{ color: 'var(--text-primary, #1F2937)', fontSize: '12px' }}>{selectedRateDetail.tt || '28 days'}</b>
                </div>
              </div>
            </div>

            {/* Surcharges & Remarks */}
            <div style={{ padding: '9px 12px', background: 'var(--surface-elevated, #F8FAFC)', borderRadius: '7px', border: '1px solid var(--border-default, #D9DEE5)', fontSize: '11px' }}>
              <b style={{ color: 'var(--accent-primary, #006B68)' }}>Operational Remarks & Surcharges:</b>
              <p style={{ margin: '2px 0 0', color: 'var(--text-primary, #1F2937)', whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>
                {selectedRateDetail.remarks || selectedRateDetail.remark || 'No additional operational remarks.'}
              </p>
            </div>

            {/* Modal Footer Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  className="btn secondary sm"
                  onClick={() => handleCopyQuote(selectedRateDetail, allAvailableRates.indexOf(selectedRateDetail))}
                  title="Copy Structured Quotation"
                >
                  <Copy size={12} /> Copy Dossier
                </button>
                <button
                  className="btn secondary sm"
                  onClick={() => {
                    handleOpenEmailModal(selectedRateDetail);
                    setSelectedRateDetail(null);
                  }}
                  title="Email Quote to Service Provider"
                >
                  <Mail size={12} /> Email Rate Quote
                </button>
              </div>

              <div style={{ display: 'flex', gap: '6px' }}>
                <button className="btn secondary" onClick={() => setSelectedRateDetail(null)}>
                  Close
                </button>
                <button
                  className="btn primary"
                  onClick={() => {
                    handleToggleCompare(selectedRateDetail.id);
                    setSelectedRateDetail(null);
                    setShowComparisonModal(true);
                  }}
                >
                  <ArrowRightLeft size={12} /> Compare Rate
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Email Rate Quote to Service Provider Modal (Requirement 8) */}
      {emailTargetRate && (
        <Modal
          isOpen={Boolean(emailTargetRate)}
          onClose={() => setEmailTargetRate(null)}
          title={`Email Rate Quotation: ${emailTargetRate.carrier} (${emailTargetRate.id})`}
          maxWidth="700px"
          footer={
            <>
              <button className="btn secondary" onClick={() => setEmailTargetRate(null)}>
                Cancel
              </button>
              <button className="btn primary" onClick={handleSendEmail}>
                <Mail size={13} /> Send via Email Client (mailto:)
              </button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
            {/* Smart Rate Capsule Link Box */}
            <div
              style={{
                background: 'var(--surface-secondary, #F8FAFC)',
                border: '1px solid var(--border-default, #D9DEE5)',
                borderRadius: '8px',
                padding: '10px 12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div>
                <b style={{ color: 'var(--brand)', fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Sparkles size={12} /> FR8X Smart Rate Link: con.fr8x.in/r/{emailTargetRate.id}
                </b>
                <span style={{ fontSize: '10.5px', color: 'var(--mut)', display: 'block' }}>
                  Recipients can open this link to view live validity, liner terms, and request 1-click space booking.
                </span>
              </div>
              <button
                type="button"
                className="btn secondary sm"
                style={{ height: '26px', fontSize: '11px', padding: '0 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
                onClick={() => {
                  const url = `https://con.fr8x.in/r/${emailTargetRate.id}`;
                  navigator.clipboard?.writeText?.(url);
                  toast(`Smart Rate link copied: ${url}`);
                }}
              >
                <Share2 size={11} /> Copy Smart Link
              </button>
            </div>

            <div className="field">
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)' }}>Recipient Email (Service Provider / Booking Desk)</label>
              <input
                className="input"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                style={{ fontSize: '12px', height: '32px' }}
              />
            </div>

            <div className="field">
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)' }}>Subject Line</label>
              <input
                className="input"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                style={{ fontSize: '12px', height: '32px' }}
              />
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)' }}>Structured Quotation Body</label>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ padding: '2px 6px', fontSize: '10.5px' }}
                  onClick={() => handleCopyQuote(emailTargetRate)}
                >
                  <Copy size={11} /> Copy Text
                </button>
              </div>
              <textarea
                className="input"
                rows={12}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', lineHeight: 1.45, resize: 'vertical' }}
              />
            </div>

            <small style={{ color: 'var(--mut)', fontSize: '10.5px' }}>
              Clicking send will format and launch your standard default desktop/web email client (Outlook, Gmail, etc.) pre-filled with this verified quotation dossier.
            </small>
          </div>
        </Modal>
      )}

      {/* Rate Comparison Modal */}
      {showComparisonModal && (
        <Modal
          isOpen={showComparisonModal}
          onClose={() => setShowComparisonModal(false)}
          title={`Side-by-Side Rate Benchmarking (${comparedRatesList.length} Rates Selected)`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {comparedRatesList.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--mut)', padding: '20px' }}>
                Select 2 or more rates using checkboxes in the table to view side-by-side benchmarking.
              </p>
            ) : (
              <div className="tablewrap flush">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Attribute</th>
                      {comparedRatesList.map((r) => (
                        <th key={r.id} style={{ minWidth: '160px' }}>
                          <b>{r.carrier}</b>
                          <small style={{ display: 'block', color: 'var(--brand)' }}>{r.sp}</small>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><b>20&apos; Dry Standard</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id}><b style={{ color: 'var(--brand)' }}>${r.d20.toLocaleString()} USD</b></td>
                      ))}
                    </tr>
                    <tr>
                      <td><b>40&apos; High Cube (40HC)</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id}><b style={{ color: 'var(--teal)' }}>${r.h40.toLocaleString()} USD</b></td>
                      ))}
                    </tr>
                    <tr>
                      <td><b>Route (POL → POD)</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id}>{r.pol.split('(')[0]} → {r.pod.split('(')[0]}</td>
                      ))}
                    </tr>
                    <tr>
                      <td><b>Free Time (Detention/Demurrage)</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id}><span className="badge blue">{r.ft}</span></td>
                      ))}
                    </tr>
                    <tr>
                      <td><b>Transit Time</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id}>{r.tt}</td>
                      ))}
                    </tr>
                    <tr>
                      <td><b>Validity Expiry</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id}>{r.valid}</td>
                      ))}
                    </tr>
                    <tr>
                      <td><b>Remarks / Surcharges</b></td>
                      {comparedRatesList.map((r) => (
                        <td key={r.id} style={{ fontSize: '10.5px', color: 'var(--mut)' }}>{r.remark}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
              <button className="btn secondary sm" onClick={() => setComparedRateIds([])}>
                Clear Comparison
              </button>
              <button className="btn primary" onClick={() => setShowComparisonModal(false)}>
                Done
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Multi-Step Bulk Import Modal */}
      {showBulkModal && (
        <Modal
          isOpen={showBulkModal}
          onClose={() => {
            setShowBulkModal(false);
            setBulkStep('upload');
          }}
          title="Enterprise Bulk Rate Ingestion & Validation"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Step Progress Indicators */}
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--line)', paddingBottom: '10px' }}>
              <span style={{ fontSize: '11px', fontWeight: bulkStep === 'upload' ? 700 : 500, color: bulkStep === 'upload' ? 'var(--brand)' : 'var(--mut)' }}>
                1. Upload CSV
              </span>
              <span style={{ fontSize: '11px', fontWeight: bulkStep === 'preview' ? 700 : 500, color: bulkStep === 'preview' ? 'var(--brand)' : 'var(--mut)' }}>
                2. Validate & Deduplicate
              </span>
              <span style={{ fontSize: '11px', fontWeight: bulkStep === 'result' ? 700 : 500, color: bulkStep === 'result' ? 'var(--green)' : 'var(--mut)' }}>
                3. Ingestion Complete
              </span>
            </div>

            {bulkStep === 'upload' && (
              <div style={{ textAlign: 'center', padding: '24px', border: '2px dashed var(--line)', borderRadius: '8px' }}>
                <FileSpreadsheet size={36} color="var(--brand)" style={{ margin: '0 auto 10px' }} />
                <b style={{ display: 'block', fontSize: '13px', marginBottom: '4px' }}>
                  Select Freight Rate Matrix (.CSV)
                </b>
                <p style={{ fontSize: '11.5px', color: 'var(--mut)', marginBottom: '14px' }}>
                  CSVs are inspected on the server before any rate rows are written. Maximum file size: 5 MB.
                </p>
                <input
                  type="file"
                  accept=".csv"
                  id="csv-file-input"
                  style={{ display: 'none' }}
                  onChange={handleCsvFileUpload}
                />
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                  <button
                    className="btn primary"
                    onClick={() => document.getElementById('csv-file-input')?.click()}
                  >
                    <Upload size={13} /> Select CSV File
                  </button>
                  <button className="btn secondary" onClick={handleDownloadTemplate}>
                    <Download size={13} /> Download Template
                  </button>
                </div>
              </div>
            )}

            {bulkStep === 'preview' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <b style={{ fontSize: '12px' }}>
                    Valid Rate Rows Detected: <span style={{ color: 'var(--green)' }}>{parsedRows.length}</span>
                  </b>
                  {validationErrors.length > 0 && (
                    <span className="badge amber">{validationErrors.length} invalid rows skipped</span>
                  )}
                </div>

                {bulkImportError && (
                  <div role="alert" style={{ marginBottom: '10px', padding: '9px 11px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fef2f2', color: '#991b1b', fontSize: '12px' }}>
                    {bulkImportError}
                  </div>
                )}

                <div className="tablewrap flush" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                  <table className="table sub-table">
                    <thead>
                      <tr>
                        <th>Carrier</th>
                        <th>POL</th>
                        <th>POD</th>
                        <th>20DV USD</th>
                        <th>40HC USD</th>
                        <th>Free Time</th>
                        <th>Validity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.slice(0, 5).map((r, idx) => (
                        <tr key={idx}>
                          <td>{r.carrier}</td>
                          <td>{r.pol}</td>
                          <td>{r.pod}</td>
                          <td>${r.d20}</td>
                          <td>${r.h40}</td>
                          <td>{r.ft}</td>
                          <td>{r.valid}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
                  <button className="btn secondary" onClick={() => setBulkStep('upload')}>
                    Back
                  </button>
                  <button className="btn primary" disabled={isBulkImporting || parsedRows.length === 0} onClick={handleConfirmBulkImport}>
                    {isBulkImporting ? <RefreshCw size={13} /> : <Check size={13} />} {isBulkImporting ? 'Scanning & importing…' : `Confirm & Import ${parsedRows.length} Rates`}
                  </button>
                </div>
              </div>
            )}

            {bulkStep === 'result' && (
              <div style={{ textAlign: 'center', padding: '24px' }}>
                <CheckCircle2 size={44} color="var(--green)" style={{ margin: '0 auto 10px' }} />
                <h3 style={{ margin: '0 0 6px', fontSize: '16px' }}>Rate Matrix Ingested Successfully!</h3>
                <p style={{ fontSize: '12px', color: 'var(--mut)' }}>
                  {bulkImportCount} scanned rate rows are now in your rate intelligence directory.
                </p>
                <button
                  className="btn primary"
                  style={{ marginTop: '14px' }}
                  onClick={() => {
                    setShowBulkModal(false);
                    setBulkStep('upload');
                  }}
                >
                  View Rate Tables
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Bulk Modifier Modal */}
      {showBulkAdjustModal && (
        <Modal
          isOpen={showBulkAdjustModal}
          onClose={() => setShowBulkAdjustModal(false)}
          title={`Bulk Modifier · ${selectedRateIdsForBulk.length} Rates Selected`}
          maxWidth="520px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ fontSize: '12px', color: 'var(--mut)', margin: 0 }}>
              Update common fields across selected rates, adjust prices, or change validity. Only rates owned by your account are selectable.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              {([
                ['carrier', 'Carrier / Line', 'Keep unchanged'],
                ['pol', 'Port of Loading', 'Keep unchanged'],
                ['pod', 'Port of Discharge', 'Keep unchanged'],
                ['d20', '20DV USD', 'Keep unchanged'],
                ['h40', '40HC USD', 'Keep unchanged'],
                ['route', 'Routing', 'Keep unchanged'],
                ['remark', 'Remarks', 'Keep unchanged'],
              ] as const).map(([key, label, placeholder]) => (
                <label key={key} className="field" style={{ margin: 0 }}>
                  <span style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>{label}</span>
                  <input
                    className="input"
                    type={key === 'd20' || key === 'h40' ? 'number' : 'text'}
                    min={key === 'd20' || key === 'h40' ? 0 : undefined}
                    placeholder={placeholder}
                    value={bulkFieldEdits[key]}
                    onChange={(event) => setBulkFieldEdits((previous) => ({ ...previous, [key]: event.target.value }))}
                  />
                </label>
              ))}
            </div>

            {/* Percentage adjustment */}
            <div className="field">
              <label>Percentage Adjustment (+/- %)</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[-5, -2, 2, 5, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    className={`btn sm ${bulkPercentAdjustment === pct ? 'primary' : 'secondary'}`}
                    style={{ fontSize: '11px', padding: '4px 8px' }}
                    onClick={() => setBulkPercentAdjustment(pct)}
                  >
                    {pct > 0 ? `+${pct}%` : `${pct}%`}
                  </button>
                ))}
                <input
                  type="number"
                  className="input"
                  style={{ width: '80px', height: '28px', fontSize: '11px' }}
                  placeholder="Custom %"
                  value={bulkPercentAdjustment || ''}
                  onChange={(e) => setBulkPercentAdjustment(Number(e.target.value))}
                />
              </div>
            </div>

            {/* Validity Extension */}
            <div className="field">
              <label>Extend Validity Date</label>
              <input
                type="date"
                className="input"
                value={bulkValidityExtension}
                onChange={(e) => setBulkValidityExtension(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
              <button className="btn secondary" onClick={() => setShowBulkAdjustModal(false)}>
                Cancel
              </button>
              <button
                className="btn primary"
                onClick={async () => {
                  const updates: Partial<RateItem> = {};
                  if (bulkFieldEdits.carrier.trim()) updates.carrier = bulkFieldEdits.carrier.trim();
                  if (bulkFieldEdits.pol.trim()) updates.pol = bulkFieldEdits.pol.trim();
                  if (bulkFieldEdits.pod.trim()) updates.pod = bulkFieldEdits.pod.trim();
                  if (bulkFieldEdits.d20 && Number(bulkFieldEdits.d20) > 0) updates.d20 = Number(bulkFieldEdits.d20);
                  if (bulkFieldEdits.h40 && Number(bulkFieldEdits.h40) > 0) updates.h40 = Number(bulkFieldEdits.h40);
                  if (bulkFieldEdits.route.trim()) updates.route = bulkFieldEdits.route.trim();
                  if (bulkFieldEdits.remark.trim()) updates.remark = bulkFieldEdits.remark.trim();
                  if (bulkValidityExtension) updates.valid = bulkValidityExtension;
                  await bulkUpdateRates(
                    selectedRateIdsForBulk,
                    updates,
                    bulkPercentAdjustment !== 0 ? bulkPercentAdjustment : undefined
                  );
                  setShowBulkAdjustModal(false);
                  setSelectedRateIdsForBulk([]);
                  setBulkPercentAdjustment(0);
                  setBulkValidityExtension('');
                  setBulkFieldEdits({ carrier: '', pol: '', pod: '', d20: '', h40: '', route: '', remark: '' });
                }}
              >
                Apply Modifications
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Revision History Modal */}
      {viewingRevisionRate && (
        <Modal
          isOpen={Boolean(viewingRevisionRate)}
          onClose={() => setViewingRevisionRate(null)}
          title={`Rate Revision History · ${viewingRevisionRate.id}`}
          maxWidth="640px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '12px', color: 'var(--ink)' }}>
              <b>{viewingRevisionRate.carrier}</b> · {viewingRevisionRate.pol} → {viewingRevisionRate.pod}
            </div>
            {(!viewingRevisionRate.versions || viewingRevisionRate.versions.length === 0) ? (
              <p style={{ fontSize: '12px', color: 'var(--mut)', textAlign: 'center', padding: '24px 0' }}>
                No prior revisions recorded. This rate is currently on its initial publication v1.
              </p>
            ) : (
              <div className="tablewrap flush">
                <table className="table sub-table">
                  <thead>
                    <tr>
                      <th>Rev</th>
                      <th>20DV</th>
                      <th>40HC</th>
                      <th>Valid Till</th>
                      <th>Adjustment</th>
                      <th>Changed By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingRevisionRate.versions.map((v) => (
                      <tr key={v.id}>
                        <td>v{v.version}</td>
                        <td>${v.d20}</td>
                        <td>${v.h40}</td>
                        <td>{v.valid}</td>
                        <td>{v.adjustmentPercentage ? `${v.adjustmentPercentage > 0 ? '+' : ''}${v.adjustmentPercentage}%` : 'Direct'}</td>
                        <td>{v.changedBy || 'Owner'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button className="btn secondary" onClick={() => setViewingRevisionRate(null)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* EXTENDED-VIEW RATES EDITOR MODAL */}
      <RatesEditorModal
        isOpen={showRatesEditorModal}
        onClose={() => setShowRatesEditorModal(false)}
        editingRateId={editingRateId}
        mode={ratesEditorMode}
        initialData={{
          carrier,
          por,
          pol,
          pod,
          fpod,
          d20,
          d20Type,
          h40,
          h40Type,
          freeTime,
          validDate,
          transitTime,
          routing,
          rateType,
          remarks,
        }}
        onSave={async (data) => {
          addMyRate({
            carrier: data.carrier,
            por: data.por,
            pol: data.pol,
            pod: data.pod,
            fpod: data.fpod,
            d20: Number(data.d20),
            d20Type: data.d20Type,
            h40: Number(data.h40),
            h40Type: data.h40Type,
            ft: data.freeTime,
            tt: data.transitTime,
            valid: data.validDate,
            rateType: data.rateType,
            route: data.routing,
            remark: data.remarks,
          });
          setEditingRateId(null);
          handleClearForm(false);
          setShowRatesEditorModal(false);
          toast('New custom i-Rate saved to workspace.');
        }}
        onUpdate={async (rateId, data) => {
          updateMyRate(rateId, {
            carrier: data.carrier,
            por: data.por,
            pol: data.pol,
            pod: data.pod,
            fpod: data.fpod,
            d20: Number(data.d20),
            d20Type: data.d20Type,
            h40: Number(data.h40),
            h40Type: data.h40Type,
            ft: data.freeTime,
            tt: data.transitTime,
            valid: data.validDate,
            rateType: data.rateType,
            route: data.routing,
            remark: data.remarks,
          });
          setEditingRateId(null);
          handleClearForm(false);
          setShowRatesEditorModal(false);
          toast(`Rate ${rateId} updated successfully.`);
        }}
        onDuplicate={async (data) => {
          addMyRate({
            carrier: data.carrier,
            por: data.por,
            pol: data.pol,
            pod: data.pod,
            fpod: data.fpod,
            d20: Number(data.d20),
            d20Type: data.d20Type,
            h40: Number(data.h40),
            h40Type: data.h40Type,
            ft: data.freeTime,
            tt: data.transitTime,
            valid: data.validDate,
            rateType: data.rateType,
            route: data.routing,
            remark: data.remarks,
          });
          setEditingRateId(null);
          handleClearForm(false);
          setShowRatesEditorModal(false);
          toast('Rate duplicated and saved as new distinct i-Rate.');
        }}
      />

      {/* Header */}
      <div className="head">
        <div>
          <h1>Global Rate Intelligence & i-Rate Matrix</h1>
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={() => setShowBulkModal(true)}>
            <Upload size={14} /> Bulk Ingest Rates
          </button>
          <button className="btn secondary" onClick={handleDownloadTemplate}>
            <Download size={14} /> CSV Template
          </button>
        </div>
      </div>

      {/* Top 4 Metrics Strip (Desktop) */}
      <div className="grid g4 rates-desktop-metrics" style={{ marginBottom: '16px' }}>
        <div className="metric">
          <small>Total Active Rates</small>
          <b>{allAvailableRates.length}</b>
          <span>{rates.length} market · {myRates.length} custom</span>
        </div>
        <div className="metric">
          <small>Global Carriers</small>
          <b>{new Set(allAvailableRates.map((r) => r.carrier)).size}</b>
          <span>Maersk, Hapag, CMA CGM, MSC</span>
        </div>
        <div className="metric">
          <small>Expiring Within 30d</small>
          <b style={{ color: 'var(--amber)' }}>
            {allAvailableRates.filter((r) => isExpiringSoon(r.valid)).length}
          </b>
          <span>Requires rate renewal</span>
        </div>
        <div className="metric">
          <small>Compared Rates</small>
          <b>{comparedRateIds.length}</b>
          {comparedRateIds.length > 0 ? (
            <button
              type="button"
              onClick={handleExpireSelectedRates}
              style={{ color: '#b91c1c', fontWeight: 700, fontSize: '10px', textDecoration: 'underline', cursor: 'pointer', background: 'none', border: 'none', padding: 0, textAlign: 'left' }}
              title="Make selection expire and shift to expired rates"
            >
              Make selection expire / Shift to expired rates
            </button>
          ) : (
            <span>Select with checkboxes</span>
          )}
        </div>
      </div>

      {/* Mobile/Tablet Metrics Strip (<1024px) */}
      <div className="rates-mobile-metrics">
        <div className="rates-mobile-metric-item">
          <small>Active Rates</small>
          <b>{allAvailableRates.length}</b>
          <span>{rates.length} market · {myRates.length} custom</span>
        </div>
        <div className="rates-mobile-metric-item">
          <small>Global Carriers</small>
          <b>{new Set(allAvailableRates.map((r) => r.carrier)).size}</b>
          <span>Maersk, Hapag, CMA, MSC</span>
        </div>
        <div className="rates-mobile-metric-item">
          <small>Expiring (30d)</small>
          <b style={{ color: 'var(--amber)' }}>
            {allAvailableRates.filter((r) => isExpiringSoon(r.valid)).length}
          </b>
          <span>Requires renewal</span>
        </div>
        <div className="rates-mobile-metric-item">
          <small>Compared</small>
          <b>{comparedRateIds.length}</b>
          {comparedRateIds.length > 0 ? (
            <button
              type="button"
              onClick={handleExpireSelectedRates}
              style={{ color: '#b91c1c', fontWeight: 700, fontSize: '9.5px', textDecoration: 'underline', cursor: 'pointer', background: 'none', border: 'none', padding: 0, textAlign: 'left' }}
            >
              Expire selection
            </button>
          ) : (
            <span>Tap to compare</span>
          )}
        </div>
      </div>

      {/* Rate Content Layout: Full Width Clean Viewport */}
      <div className="rateeditor-full">
        {/* Main Table: Rates Matrix */}
        <div className="card" style={{ width: '100%', overflow: 'hidden', border: '1px solid var(--fr8x-outline)', borderRadius: '4px' }}>
          <div className="cardhead" style={{ flexWrap: 'wrap', gap: '8px', background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline)', borderRadius: '4px 4px 0 0' }}>
            <div className="rates-desktop-tabs" style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
              <button
                className={`tab ${activeTab === 'all' ? 'active' : ''}`}
                aria-pressed={activeTab === 'all'}
                style={{ fontSize: '12px', padding: '6px 12px', borderRadius: '4px', background: activeTab === 'all' ? 'var(--fr8x-outline)' : undefined, color: activeTab === 'all' ? '#fff' : undefined }}
                onClick={() => setActiveTab('all')}
              >
                All Available Rates ({allAvailableRates.length})
              </button>
              <button
                className={`tab ${activeTab === 'i' ? 'active' : ''}`}
                aria-pressed={activeTab === 'i'}
                style={{ fontSize: '12px', padding: '6px 12px', borderRadius: '4px', background: activeTab === 'i' ? 'var(--fr8x-outline)' : undefined, color: activeTab === 'i' ? '#fff' : undefined }}
                onClick={() => setActiveTab('i')}
              >
                My i-Rates ({myRates.length})
              </button>
              <button
                className={`tab ${activeTab === 'expiring' ? 'active' : ''}`}
                aria-pressed={activeTab === 'expiring'}
                style={{ fontSize: '12px', padding: '6px 12px', borderRadius: '4px', background: activeTab === 'expiring' ? 'var(--fr8x-outline)' : undefined, color: activeTab === 'expiring' ? '#fff' : undefined }}
                onClick={() => setActiveTab('expiring')}
              >
                <Clock size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} /> Expiring / Expired Rates (
                {allAvailableRates.filter((r) => isExpiringSoon(r.valid)).length})
              </button>

              <button
                type="button"
                className="btn primary sm"
                style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '6px', marginLeft: '6px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                onClick={() => {
                  setEditingRateId(null);
                  handleClearForm(false);
                  setRatesEditorMode('create');
                  setShowRatesEditorModal(true);
                }}
                title="Open Rates Editor to add a new rate (+ Add New Rate / Show Rates Editor)"
                aria-label="+ Add New Rate / Show Rates Editor"
              >
                <Plus size={12} />
                <span>Add New Rate</span>
              </button>

              {activeTab === 'i' && myRates.length > 0 && (
                <button
                  type="button"
                  className="btn danger sm"
                  style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '4px', marginLeft: 'auto', background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', borderColor: '#fca5a5' }}
                  onClick={() => {
                    if (window.confirm(`Are you sure you want to permanently delete all ${myRates.length} custom rates? This cannot be undone.`)) {
                      clearAllMyRates();
                      handleClearForm();
                    }
                  }}
                  title="Wipe all self-posted / custom rates"
                >
                  <Trash2 size={11} style={{ marginRight: '4px', verticalAlign: '-1px' }} />
                  Clear All My Rates ({myRates.length})
                </button>
              )}

              {selectedRateIdsForBulk.length > 0 && (
                <button
                  className="btn primary sm"
                  style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '4px', marginLeft: 'auto' }}
                  onClick={() => {
                    setShowBulkAdjustModal(true);
                  }}
                >
                  <Pencil size={12} /> Bulk Edit Selected ({selectedRateIdsForBulk.length})
                </button>
              )}
            </div>

            {/* Mobile / Tablet Horizontal Scrollable Tab Bar */}
            <div className="rates-mobile-tabs-scroll">
              <button
                type="button"
                className={`rates-mobile-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                <span>All Rates</span>
                <span className="rates-mobile-tab-badge">{rates.length + myRates.length}</span>
              </button>
              <button
                type="button"
                className={`rates-mobile-tab-btn ${activeTab === 'i' ? 'active' : ''}`}
                onClick={() => setActiveTab('i')}
              >
                <span>My i-Rates</span>
                <span className="rates-mobile-tab-badge">{myRates.length}</span>
              </button>
              <button
                type="button"
                className={`rates-mobile-tab-btn ${activeTab === 'expiring' ? 'active' : ''}`}
                onClick={() => setActiveTab('expiring')}
              >
                <span>Expiring</span>
                <span className="rates-mobile-tab-badge">{allAvailableRates.filter((r) => isExpiringSoon(r.valid)).length}</span>
              </button>
              {visibleOwnedRateIds.length > 0 && (
                <button type="button" className="rates-mobile-tab-btn" onClick={toggleVisibleOwnedRates}>
                  <span>{allVisibleOwnedRatesSelected ? 'Clear page selection' : `Select my rates (${visibleOwnedRateIds.length})`}</span>
                </button>
              )}
              {selectedRateIdsForBulk.length > 0 && (
                <button
                  type="button"
                  className="rates-mobile-tab-btn"
                  style={{ background: '#0284c7', color: '#fff', borderColor: '#0284c7' }}
                  onClick={() => {
                    setShowBulkAdjustModal(true);
                  }}
                >
                  <span>Bulk edit ({selectedRateIdsForBulk.length})</span>
                </button>
              )}
            </div>
          </div>

          {/* Unified POL / POD Corridor Search & Global Search Deck */}
          <div className="rates-search-deck" style={{ padding: '10px 14px', background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline, #cbd5e1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', background: 'var(--border-subtle, #E5E7EB)', padding: '2px', borderRadius: '6px' }}>
                <button
                  type="button"
                  onClick={() => setSearchMode('corridor')}
                  style={{
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    background: searchMode === 'corridor' ? '#1985a1' : 'transparent',
                    color: searchMode === 'corridor' ? '#ffffff' : '#475569',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <ArrowRightLeft size={12} />
                  <span>POL ➔ POD Route</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('global')}
                  style={{
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    background: searchMode === 'global' ? '#1985a1' : 'transparent',
                    color: searchMode === 'global' ? '#ffffff' : '#475569',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Search size={12} />
                  <span>Global Search</span>
                </button>
              </div>

              {(polSearch || podSearch || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setPolSearch('');
                    setPodSearch('');
                    setSearchQuery('');
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '10.5px',
                    color: '#dc2626',
                    background: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: 600,
                  }}
                >
                  <X size={11} /> Clear Filters
                </button>
              )}
            </div>

            {/* Active Mode Inputs */}
            {searchMode === 'corridor' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: '6px' }}>
                <div style={{ position: 'relative', minWidth: 0 }}>
                  <MapPin size={12} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#1985a1', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    placeholder="POL: Mundra, Nhava Sheva…"
                    value={polSearch}
                    onChange={(e) => setPolSearch(e.target.value)}
                    style={{
                      width: '100%',
                      height: '32px',
                      padding: '0 24px 0 24px',
                      fontSize: '11.5px',
                      border: '1px solid var(--fr8x-outline, #cbd5e1)',
                      borderRadius: '6px',
                      background: 'var(--surface-primary, #FFFFFF)',
                      color: 'var(--fr8x-text)',
                      outline: 'none',
                    }}
                  />
                  {polSearch && (
                    <button
                      type="button"
                      onClick={() => setPolSearch('')}
                      style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-secondary, #64748B)', padding: '2px' }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  title="Swap POL and POD"
                  onClick={() => {
                    const tmp = polSearch;
                    setPolSearch(podSearch);
                    setPodSearch(tmp);
                  }}
                  style={{
                    width: '32px',
                    height: '32px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--surface-primary, #FFFFFF)',
                    border: '1px solid var(--fr8x-outline, #cbd5e1)',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    color: '#1985a1',
                    flexShrink: 0,
                  }}
                >
                  <ArrowRightLeft size={13} />
                </button>

                <div style={{ position: 'relative', minWidth: 0 }}>
                  <MapPin size={12} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#059669', pointerEvents: 'none' }} />
                  <input
                    type="text"
                    placeholder="POD: Jebel Ali, Rotterdam…"
                    value={podSearch}
                    onChange={(e) => setPodSearch(e.target.value)}
                    style={{
                      width: '100%',
                      height: '32px',
                      padding: '0 24px 0 24px',
                      fontSize: '11.5px',
                      border: '1px solid var(--fr8x-outline, #cbd5e1)',
                      borderRadius: '6px',
                      background: 'var(--surface-primary, #FFFFFF)',
                      color: 'var(--fr8x-text)',
                      outline: 'none',
                    }}
                  />
                  {podSearch && (
                    <button
                      type="button"
                      onClick={() => setPodSearch('')}
                      style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-secondary, #64748B)', padding: '2px' }}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="search-icon-wrap" style={{ position: 'relative', width: '100%' }}>
                <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary, #64748B)', pointerEvents: 'none', zIndex: 2 }} />
                <input
                  type="text"
                  className="search-input-field has-leading-icon"
                  placeholder="Global Search: Carrier, Port, Container Type, Route, Remarks…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    height: '32px',
                    padding: '0 28px 0 32px',
                    fontSize: '11.5px',
                    border: '1px solid var(--fr8x-outline, #cbd5e1)',
                    borderRadius: '6px',
                    background: 'var(--surface-primary, #FFFFFF)',
                    color: 'var(--fr8x-text)',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-secondary, #64748B)', padding: '2px' }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}



          </div>

          {/* Desktop full-width rates table fitting screen wide without text wrap */}
          <div className="rates-desktop-table-container">

          {/* Full-width rates table fitting screen wide without text wrap */}
          <div
            className="tablewrap flush rates-table-resize-wrapper"
            style={{ overflowX: 'auto', width: '100%' }}
            onPointerDown={beginRateColumnResize}
            onPointerMove={moveRateColumnResize}
            onPointerUp={endRateColumnResize}
            onPointerCancel={endRateColumnResize}
            onKeyDown={handleRateColumnResizeKey}
          >
            <table className="table rates-compact-table" style={{ fontSize: '11.5px', tableLayout: 'fixed', width: '100%', borderCollapse: 'collapse', minWidth: `${rateColumnWidths.reduce((sum, width) => sum + width, 0)}px` }}>
              <colgroup>
                {rateColumnWidths.map((width, index) => <col key={index} style={{ width: `${width}px` }} />)}
              </colgroup>
              <thead>
                {/* Header row — clean, high-contrast, zero-curve, 1px outline */}
                <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline)' }}>
                  <th data-rate-column={0} tabIndex={0} title="Select rates and resize this column" style={{ color: 'var(--fr8x-text)', fontSize: '10px', padding: '8px 4px', textAlign: 'center', fontWeight: 800, whiteSpace: 'nowrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <input type="checkbox" checked={allVisibleOwnedRatesSelected} onChange={toggleVisibleOwnedRates} aria-label="Select all rates on this page that you own" />
                      SEL / CMP
                    </label>
                  </th>
                  <th data-rate-column={1} tabIndex={0} title="Resize SEQ column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', textAlign: 'center', fontWeight: 800, whiteSpace: 'nowrap' }}>SEQ</th>
                  <th data-rate-column={2} tabIndex={0} title="Resize service provider column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>SERVICE PROVIDER</th>
                  <th data-rate-column={3} tabIndex={0} title="Resize line column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 4px', textAlign: 'center', fontWeight: 800, whiteSpace: 'nowrap' }}>LINE</th>
                  <th data-rate-column={4} tabIndex={0} title="Resize POR column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>POR</th>
                  <th data-rate-column={5} tabIndex={0} title="Resize POL column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>POL</th>
                  <th data-rate-column={6} tabIndex={0} title="Resize POD column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>POD</th>
                  <th data-rate-column={7} tabIndex={0} title="Resize FPOD column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>FPOD</th>
                  <th data-rate-column={8} tabIndex={0} title="Resize 20DV price column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', textAlign: 'right', fontWeight: 800, whiteSpace: 'nowrap' }}>20DV (USD)</th>
                  <th data-rate-column={9} tabIndex={0} title="Resize 20DV type column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>20TYPE</th>
                  <th data-rate-column={10} tabIndex={0} title="Resize 40HC price column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', textAlign: 'right', fontWeight: 800, whiteSpace: 'nowrap' }}>40HC (USD)</th>
                  <th data-rate-column={11} tabIndex={0} title="Resize 40HC type column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>40TYPE</th>
                  <th data-rate-column={12} tabIndex={0} title="Resize free time column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>F/T</th>
                  <th data-rate-column={13} tabIndex={0} title="Resize date column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>DATE</th>
                  <th data-rate-column={14} tabIndex={0} title="Resize type column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>TYPE</th>
                  <th data-rate-column={15} tabIndex={0} title="Resize transit time column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', textAlign: 'right', fontWeight: 800, whiteSpace: 'nowrap' }}>TT</th>
                  <th data-rate-column={16} tabIndex={0} title="Resize routing column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 6px', fontWeight: 800, whiteSpace: 'nowrap' }}>ROUTING</th>
                  <th data-rate-column={17} tabIndex={0} title="Resize remarks column" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 14px 8px 6px', fontWeight: 700, whiteSpace: 'nowrap', minWidth: '140px' }}>REMARKS</th>
                  <th data-rate-column={18} tabIndex={0} title="Resize actions column" className="rates-sticky-action-col" style={{ color: 'var(--fr8x-text)', fontSize: '11px', padding: '8px 10px', textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap', minWidth: '115px' }}>ACTIONS</th>
                </tr>
                {/* Per-column search row */}
                <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline)' }}>
                  <th />
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', fontFamily: 'monospace', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="SEQ…" value={colSearch.seq || ''} onChange={(e) => updateColSearch('seq', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="Provider…" value={colSearch.sp || ''} onChange={(e) => updateColSearch('sp', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="Carrier…" value={colSearch.carrier || ''} onChange={(e) => updateColSearch('carrier', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="POR…" value={colSearch.por || ''} onChange={(e) => updateColSearch('por', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="POL…" value={colSearch.pol || ''} onChange={(e) => updateColSearch('pol', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="POD…" value={colSearch.pod || ''} onChange={(e) => updateColSearch('pod', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="FPOD…" value={colSearch.fpod || ''} onChange={(e) => updateColSearch('fpod', e.target.value)} /></th>
                  <th /><th /><th /><th /><th /><th /><th /><th />
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="Routing…" value={colSearch.routing || ''} onChange={(e) => updateColSearch('routing', e.target.value)} /></th>
                  <th><input className="input" style={{ fontSize: '11px', height: '26px', padding: '0 4px', width: '100%', borderRadius: '3px', border: '1px solid var(--fr8x-outline)' }} placeholder="Remarks…" value={colSearch.remarks || ''} onChange={(e) => updateColSearch('remarks', e.target.value)} /></th>
                  <th className="rates-sticky-action-filter-col">
                    {Object.values(colSearch).some(Boolean) && (
                      <button
                        type="button"
                        onClick={() => setColSearch({})}
                        style={{
                          fontSize: '10px',
                          padding: '2px 6px',
                          background: 'rgba(239, 68, 68, 0.1)',
                          color: '#dc2626',
                          border: '1px solid #fca5a5',
                          borderRadius: '3px',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                        title="Clear all column search filters"
                      >
                        Reset
                      </button>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>
                {!isHydrated ? (
                  <tr>
                    <td colSpan={19} style={{ padding: '24px 16px' }}>
                      <SkeletonScreen type="table" count={5} label="Loading freight rates table…" />
                    </td>
                  </tr>
                ) : filteredRates.length === 0 ? (
                  <tr>
                    <td colSpan={19} style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary, #64748B)' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--surface-secondary, #F9FAFB)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: 'var(--text-secondary, #64748B)' }}>
                        <FileSpreadsheet size={24} />
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                        {allAvailableRates.length === 0 ? 'No freight rates available' : 'No rates matching current filters'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary, #64748B)', marginBottom: '16px', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                        {allAvailableRates.length === 0
                          ? 'Publish your ocean spot or contract freight rates using the editor above or import in bulk via CSV/Excel.'
                          : 'Try adjusting your search criteria or resetting column filters.'}
                      </div>
                      {allAvailableRates.length === 0 ? (
                        <div style={{ display: 'inline-flex', gap: '8px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="btn primary sm"
                            style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '5px' }}
                            onClick={() => {
                              setEditingRateId(null);
                              handleClearForm(false);
                              setRatesEditorMode('create');
                              setShowRatesEditorModal(true);
                            }}
                          >
                            <Plus size={13} /> Add New Rate
                          </button>
                          <button
                            type="button"
                            className="btn secondary sm"
                            style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '5px' }}
                            onClick={() => setShowBulkModal(true)}
                          >
                            <Upload size={13} /> Bulk Import CSV
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn secondary sm"
                          style={{ fontSize: '12px', padding: '5px 12px', borderRadius: '5px' }}
                          onClick={() => {
                            setSearchQuery('');
                            setPolSearch('');
                            setPodSearch('');
                            setColSearch({});
                          }}
                        >
                          Reset Filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedRates.map((rate, pageIdx) => {
                    const idx = startIndex + pageIdx;
                    const isCompared = comparedRateIds.includes(rate.id);
                    const isExpiring = isExpiringSoon(rate.valid);
                    const isOwner = isRateOwnedByViewer(rate);

                    return (
                      <tr
                        key={rate.id}
                        className={isCompared ? 'compared-row' : ''}
                        style={{ background: isCompared ? 'rgba(0, 107, 104, 0.08)' : idx % 2 === 0 ? 'var(--surface-primary, #FFFFFF)' : 'var(--surface-secondary, #F8FAFC)', cursor: 'pointer' }}
                        onClick={() => {
                          if (!isOwner) {
                            setSelectedRateDetail(rate);
                            return;
                          }
                          setRatesEditorMode('edit');
                          setShowRatesEditorModal(true);
                          setCarrier(rate.carrier);
                          setPor(rate.por || '');
                          setPol(rate.pol);
                          setPod(rate.pod);
                          setFpod(rate.fpod || '');
                          setD20(rate.d20);
                          setD20Type(rate.d20Type || '20DV');
                          setH40(rate.h40);
                          setH40Type(rate.h40Type || '40HC');
                          setFreeTime(rate.ft || '');
                          setValidDate(rate.valid || '');
                          setTransitTime(rate.tt || '');
                          setRouting(rate.route || '');
                          setRateType(rate.rateType || 'Direct Spot');
                          setRemarks(rate.remark || '');
                          setEditingRateId(rate.id);
                        }}
                      >
                        <td style={{ textAlign: 'center', padding: '6px 4px', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}>
                            <input
                              type="checkbox"
                              checked={selectedRateIdsForBulk.includes(rate.id)}
                              disabled={!isOwner}
                              onChange={(e) => {
                                e.stopPropagation();
                                setSelectedRateIdsForBulk((previous) => e.target.checked
                                  ? Array.from(new Set([...previous, rate.id]))
                                  : previous.filter((id) => id !== rate.id));
                              }}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Select ${rate.carrier} rate ${rate.pol} to ${rate.pod} for bulk editing`}
                              title={isOwner ? 'Select for bulk editing' : 'Only the rate owner can edit this rate'}
                              style={{ cursor: isOwner ? 'pointer' : 'not-allowed' }}
                            />
                            <input
                              type="checkbox"
                              checked={isCompared}
                              onChange={(e) => { e.stopPropagation(); handleToggleCompare(rate.id); }}
                              title="Select to compare"
                              style={{ cursor: 'pointer' }}
                            />
                            <button
                              type="button"
                              className="btn icon sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRateDetail(rate);
                              }}
                              title="View Complete Structured Dossier & Table Matrix"
                              style={{
                                width: '20px',
                                height: '20px',
                                border: '1px solid var(--border-default, #D9DEE5)',
                                background: 'var(--surface-primary, #FFFFFF)',
                                borderRadius: '4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: 0,
                                cursor: 'pointer',
                              }}
                            >
                              <FileSpreadsheet size={11} color="var(--brand)" />
                            </button>
                          </div>
                        </td>
                        <td style={{ textAlign: 'center', color: 'var(--ink)', padding: '6px 6px', fontSize: '11px', fontWeight: 700, fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                          {getRateSeq(rate, allAvailableRates.indexOf(rate))}
                        </td>
                        <td style={{ padding: '6px 6px' }}>
                          <span style={{ fontSize: '11.5px', fontWeight: isOwner ? 700 : 500 }}>{rate.sp}</span>
                          {isOwner && <span style={{ fontSize: '9px', color: 'var(--brand)', display: 'block', fontWeight: 700 }}>★ Custom / i-Rate</span>}
                        </td>
                        <td style={{ padding: '6px 4px', fontWeight: 600, fontSize: '11px', textAlign: 'center' }} title={rate.carrier}>
                          {(() => {
                            const carrierMaster = masterCarriers.find((c) => c.name.toLowerCase() === rate.carrier.toLowerCase() || c.carrierCode.toLowerCase() === rate.carrier.toLowerCase() || c.scacCode.toLowerCase() === rate.carrier.toLowerCase());
                            return carrierMaster?.logoUrl ? (
                              <img src={carrierMaster.logoUrl} alt={`${rate.carrier} logo`} style={{ width: '26px', height: '26px', objectFit: 'contain', display: 'inline-block' }} />
                            ) : (
                              <span aria-label={rate.carrier} style={{ display: 'inline-flex', width: '26px', height: '26px', alignItems: 'center', justifyContent: 'center', background: '#eef2ff', border: '1px solid #c7d2fe', color: '#3730a3', fontSize: '9px', fontWeight: 800 }}>
                                {(carrierMaster?.carrierCode || rate.carrier).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}
                              </span>
                            );
                          })()}
                        </td>
                        <td style={{ padding: '6px 6px', fontSize: '11.5px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <span>🗺️</span>
                            <span>{rate.por || '—'}</span>
                          </span>
                        </td>
                        <td style={{ padding: '6px 6px', fontSize: '11.5px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <span>⚓</span>
                            <span>{rate.pol}</span>
                          </span>
                        </td>
                        <td style={{ padding: '6px 6px', fontSize: '11.5px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <span>⚓</span>
                            <span>{rate.pod}</span>
                          </span>
                        </td>
                        <td style={{ padding: '6px 6px', fontSize: '11.5px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <span>🗺️</span>
                            <span>{rate.fpod || '—'}</span>
                          </span>
                        </td>
                        <td style={{ padding: '6px 6px', textAlign: 'right', fontWeight: 700, color: 'var(--brand)', fontSize: '12.5px' }}>${rate.d20.toLocaleString()}</td>
                        <td style={{ padding: '6px 6px', fontSize: '11px', color: 'var(--mut)' }}>{rate.d20Type || 'Dry Std'}</td>
                        <td style={{ padding: '6px 6px', textAlign: 'right', fontWeight: 700, color: 'var(--teal)', fontSize: '12.5px' }}>${rate.h40.toLocaleString()}</td>
                        <td style={{ padding: '6px 6px', fontSize: '11px', color: 'var(--mut)' }}>{rate.h40Type || 'HC'}</td>
                        <td style={{ padding: '6px 6px', fontSize: '11px' }}>{rate.ft}</td>
                        <td style={{ padding: '6px 6px' }}>
                          <span style={{ fontSize: '11px', color: isExpiring ? 'var(--amber)' : 'var(--ink-secondary)', fontWeight: isExpiring ? 700 : 400 }}>{rate.valid}</span>
                        </td>
                        <td style={{ padding: '6px 6px' }}>
                          <span className={`badge ${isOwner ? 'blue' : 'grey'}`} style={{ fontSize: '10px', padding: '2px 6px' }}>{rate.rateType || 'Spot'}</span>
                        </td>
                        <td style={{ padding: '6px 6px', textAlign: 'right', fontSize: '11.5px' }}>{rate.tt}</td>
                        <td style={{ padding: '6px 6px', fontSize: '11.5px', maxWidth: '135px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={rate.route}>{rate.route}</td>
                        <td style={{ padding: '6px 6px', fontSize: '11px', color: 'var(--mut)', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={rate.remarks || rate.remark || ''}>
                          {rate.remarks || rate.remark || '—'}
                        </td>
                        <td className="rates-sticky-action-col" style={{ padding: '6px 6px', background: isCompared ? 'rgba(0, 107, 104, 0.08)' : idx % 2 === 0 ? 'var(--surface-primary, #FFFFFF)' : 'var(--surface-secondary, #F8FAFC)' }}>
                          <div style={{ display: 'flex', gap: '3px', justifyContent: 'center', alignItems: 'center', flexWrap: 'nowrap' }}>
                            <button className="btn secondary sm" style={{ padding: '3px 5px' }} onClick={(e) => { e.stopPropagation(); setSelectedRateDetail(rate); }} title="View Rate Detail">
                              <Eye size={12} />
                            </button>
                            <button className="btn secondary sm" style={{ padding: '3px 5px' }} onClick={(e) => { e.stopPropagation(); handleCopyQuote(rate, idx); }} title="Copy Structured Quote Breakdown">
                              <Copy size={12} />
                            </button>
                            <button className="btn secondary sm" style={{ padding: '3px 5px' }} onClick={(e) => { e.stopPropagation(); handleOpenEmailModal(rate); }} title="Email Rate Quote to Service Provider">
                              <Mail size={12} />
                            </button>
                            <button
                              className="btn secondary sm"
                              style={{ padding: '3px 5px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                const url = `https://con.fr8x.in/r/${rate.id}`;
                                navigator.clipboard?.writeText?.(url);
                                toast(`Smart i-Rate link copied: ${url}`);
                              }}
                              title="Copy Smart i-Rate Link (con.fr8x.in/r/...)"
                            >
                              <Share2 size={12} />
                            </button>
                            <button className={`btn secondary sm ${isCompared ? 'active' : ''}`} style={{ padding: '3px 5px' }} onClick={(e) => { e.stopPropagation(); handleToggleCompare(rate.id); }} title="Compare">
                              <ArrowRightLeft size={12} />
                            </button>
                            <button
                              className="btn secondary sm"
                              style={{ padding: '3px 5px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingRevisionRate(rate);
                              }}
                              title={`Revision History (${rate.versions?.length || 1} versions)`}
                            >
                              <History size={12} />
                            </button>
                            {isOwner && (
                              <button
                                type="button"
                                className="btn secondary sm"
                                style={{
                                  padding: '3px 5px',
                                  cursor: 'pointer',
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCarrier(rate.carrier);
                                  setPor(rate.por || '');
                                  setPol(rate.pol);
                                  setPod(rate.pod);
                                  setFpod(rate.fpod || '');
                                  setD20(rate.d20);
                                  setD20Type(rate.d20Type || '20DV');
                                  setH40(rate.h40);
                                  setH40Type(rate.h40Type || '40HC');
                                  setFreeTime(rate.ft || '');
                                  setValidDate(rate.valid || '');
                                  setTransitTime(rate.tt || '');
                                  setRouting(rate.route || '');
                                  setRateType(rate.rateType || 'Direct Spot');
                                  setRemarks(rate.remark || '');
                                  setEditingRateId(rate.id);
                                  setShowRatesEditorModal(true);
                                }}
                                title="Edit this rate in Rates Editor"
                              >
                                <Pencil size={12} />
                              </button>
                            )}
                            {isOwner && (
                              <button
                                type="button"
                                className="btn danger sm"
                                style={{
                                  padding: '3px 5px',
                                  background: 'rgba(239, 68, 68, 0.1)',
                                  color: '#dc2626',
                                  border: '1px solid #fca5a5',
                                  borderRadius: '3px',
                                  cursor: 'pointer',
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm(`Are you sure you want to delete rate ${rate.id} (${rate.carrier}: ${rate.pol} ➔ ${rate.pod})?`)) {
                                    deleteMyRate(rate.id);
                                    if (editingRateId === rate.id) {
                                      handleClearForm();
                                    }
                                  }
                                }}
                                title="Delete this rate"
                              >
                                <Trash2 size={12} />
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
          {/* Dynamic Rates Pagination Footer */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 18px', borderTop: '1px solid var(--border-subtle, #E5E7EB)', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: 'var(--text-secondary, #64748B)', background: 'var(--surface-primary, #FFFFFF)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                {totalFilteredRates === 0
                  ? 'No rates match current filters'
                  : totalRatePages <= 1
                  ? `Showing all ${totalFilteredRates} of ${allAvailableRates.length} rates`
                  : `Showing ${startIndex + 1}–${endIndex} of ${totalFilteredRates} rates (${allAvailableRates.length} total)`}
              </span>
            </div>

            {totalRatePages > 1 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: '11px', padding: '3px 9px', borderRadius: '4px', cursor: safeRatesPage <= 1 ? 'not-allowed' : 'pointer' }}
                  disabled={safeRatesPage <= 1}
                  onClick={() => setRatesPage((p) => Math.max(1, p - 1))}
                  title="Previous Page"
                >
                  ‹ Prev
                </button>

                {(() => {
                  const pages: (number | string)[] = [];
                  if (totalRatePages <= 7) {
                    for (let i = 1; i <= totalRatePages; i++) pages.push(i);
                  } else {
                    pages.push(1);
                    if (safeRatesPage > 3) pages.push('…');
                    const start = Math.max(2, safeRatesPage - 1);
                    const end = Math.min(totalRatePages - 1, safeRatesPage + 1);
                    for (let i = start; i <= end; i++) pages.push(i);
                    if (safeRatesPage < totalRatePages - 2) pages.push('…');
                    pages.push(totalRatePages);
                  }
                  return pages.map((p, i) => {
                    if (typeof p === 'string') {
                      return <span key={`ellipsis-${i}`} style={{ padding: '0 4px', color: 'var(--mut)' }}>{p}</span>;
                    }
                    const isActive = p === safeRatesPage;
                    return (
                      <button
                        key={p}
                        type="button"
                        className={`btn ${isActive ? 'primary' : 'secondary'} sm`}
                        style={{
                          fontSize: '11px',
                          padding: '3px 8px',
                          minWidth: '28px',
                          borderRadius: '4px',
                          fontWeight: isActive ? 700 : 500,
                          background: isActive ? '#0f766e' : undefined,
                          borderColor: isActive ? '#0f766e' : undefined,
                          color: isActive ? '#ffffff' : undefined,
                        }}
                        onClick={() => setRatesPage(p)}
                      >
                        {p}
                      </button>
                    );
                  });
                })()}

                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: '11px', padding: '3px 9px', borderRadius: '4px', cursor: safeRatesPage >= totalRatePages ? 'not-allowed' : 'pointer' }}
                  disabled={safeRatesPage >= totalRatePages}
                  onClick={() => setRatesPage((p) => Math.min(totalRatePages, p + 1))}
                  title="Next Page"
                >
                  Next ›
                </button>

                <div style={{ marginLeft: '10px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--mut)' }}>Per page:</span>
                  <select
                    className="select sm"
                    value={ratesPageSize}
                    onChange={(e) => {
                      setRatesPageSize(Number(e.target.value));
                      setRatesPage(1);
                    }}
                    style={{ fontSize: '11px', padding: '2px 6px', height: '24px', borderRadius: '4px' }}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>
            ) : totalFilteredRates > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="badge teal font-mono" style={{ fontSize: '10px', padding: '3px 10px', borderRadius: '12px' }}>
                  1 Page · All Available Rates Shown
                </span>
              </div>
            ) : null}
            {hasMoreRates && (
              <button
                type="button"
                className="btn secondary sm"
                disabled={isLoadingMoreRates}
                onClick={() => void loadMoreRates()}
                style={{ fontSize: '11px', padding: '5px 10px' }}
              >
                {isLoadingMoreRates ? 'Loading directory…' : 'Load 50 more global rates'}
              </button>
            )}
          </div>
        </div>
        {/* End of Desktop Table Container */}

        {/* Mobile & Tablet Card View (< 1024px) */}
        <div className="rates-mobile-tablet-view" style={{ padding: '10px 12px' }}>
          {/* If on My i-Rates tab, show toggleable editor on mobile */}
          {activeTab === 'i' && (
            <button
              type="button"
              className="mobile-editor-toggle-btn"
              onClick={() => { setEditingRateId(null); handleClearForm(false); setRatesEditorMode('create'); setShowRatesEditorModal(true); }}><span>+ Open Rates Editor (+ Add New i-Rate)</span>
            </button>
          )}

          {/* Mobile Card List with Skeleton Loading (Principle 1 & 2) */}
          {!isHydrated ? (
            <div style={{ padding: '8px 0' }}>
              <SkeletonScreen type="card" count={3} label="Loading rates cards…" />
            </div>
          ) : filteredRates.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '8px', border: '1px dashed #cbd5e1', margin: '8px 0' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'var(--surface-secondary, #F9FAFB)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', color: 'var(--text-secondary, #64748B)' }}>
                <FileSpreadsheet size={22} />
              </div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                {allAvailableRates.length === 0 ? 'No freight rates available' : 'No Matching Rates Found'}
              </div>
              <p style={{ fontSize: '11.5px', color: 'var(--text-secondary, #64748B)', margin: '0 0 14px', maxWidth: '360px', marginLeft: 'auto', marginRight: 'auto' }}>
                {allAvailableRates.length === 0
                  ? 'Add your container rates using the editor or import freight tariffs.'
                  : 'Try changing search keywords, selecting another carrier, or clearing filters.'}
              </p>
              {allAvailableRates.length === 0 ? (
                <button
                  type="button"
                  className="btn primary sm"
                  style={{ fontSize: '11.5px', padding: '6px 14px', borderRadius: '5px' }}
                  onClick={() => { setEditingRateId(null); handleClearForm(false); setRatesEditorMode('create'); setShowRatesEditorModal(true); }}
                >
                  <Plus size={13} /> Open Rates Editor
                </button>
              ) : (
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: '11.5px', padding: '5px 12px', borderRadius: '5px' }}
                  onClick={() => {
                    setSearchQuery('');
                    setPolSearch('');
                    setPodSearch('');
                    setColSearch({});
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="rates-card-grid">
              {paginatedRates.map((rate) => {
                const isCompared = comparedRateIds.includes(rate.id);
                const isExpiring = isExpiringSoon(rate.valid);
                const seqCode = getRateSeq(rate, allAvailableRates.indexOf(rate));

                const isOwner = isRateOwnedByViewer(rate);

                return (
                  <div
                    key={rate.id}
                    className={`mobile-rate-card ${isCompared ? 'compared' : ''}`}
                  >
                    {/* Card Header: Carrier + SP + Type + Status */}
                    <div className="mobile-rate-card-header">
                      <input
                        type="checkbox"
                        checked={selectedRateIdsForBulk.includes(rate.id)}
                        disabled={!isOwner}
                        onChange={(event) => setSelectedRateIdsForBulk((previous) => event.target.checked
                          ? Array.from(new Set([...previous, rate.id]))
                          : previous.filter((id) => id !== rate.id))}
                        aria-label={`Select ${rate.carrier} rate ${rate.pol} to ${rate.pod} for bulk editing`}
                        title={isOwner ? 'Select for bulk editing' : 'Only the rate owner can edit this rate'}
                      />
                      <div className="mobile-rate-carrier-wrap">
                        <div className="mobile-rate-carrier-icon">
                          {rate.carrier.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="mobile-rate-carrier-title">{rate.carrier}</div>
                          <div className="mobile-rate-sp">{rate.sp}</div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                        <span
                          className="badge font-mono"
                          style={{
                            fontSize: '9.5px',
                            background: isExpiring ? '#fef3c7' : '#dcfce7',
                            color: isExpiring ? '#92400e' : '#15803d',
                            border: `1px solid ${isExpiring ? '#fde68a' : '#bbf7d0'}`,
                            borderRadius: '4px',
                            padding: '2px 6px',
                            fontWeight: 700,
                          }}
                        >
                          {isExpiring ? `EXP: ${rate.valid}` : `VALID: ${rate.valid}`}
                        </span>
                        <span
                          style={{
                            fontSize: '9.5px',
                            fontFamily: 'monospace',
                            color: 'var(--text-secondary, #64748B)',
                            background: 'var(--surface-secondary, #F9FAFB)',
                            padding: '1px 5px',
                            borderRadius: '3px',
                          }}
                        >
                          {seqCode}
                        </span>
                      </div>
                    </div>

                    {/* Port Route Corridor */}
                    <div className="mobile-rate-corridor">
                      <div className="mobile-rate-route-line">
                        <div className="mobile-rate-port" title={rate.por ? `POR: ${rate.por} · POL: ${rate.pol}` : `POL: ${rate.pol}`}>
                          <small style={{ display: 'block', fontSize: '9px', color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>{rate.por ? 'POR / POL' : 'ORIGIN'}</small>
                          <span>{rate.por ? `${rate.por} (${rate.pol.split('(')[0].trim()})` : rate.pol.split('(')[0].trim()}</span>
                        </div>

                        <div className="mobile-rate-arrow-track">
                          <span className="mobile-rate-tt-badge">{rate.tt || '28 days'}</span>
                          <div style={{ display: 'flex', alignItems: 'center', width: '100%', gap: '2px' }}>
                            <div style={{ height: '1px', flex: 1, background: '#93c5fd' }} />
                            <span style={{ fontSize: '11px' }}>➔</span>
                          </div>
                        </div>

                        <div className="mobile-rate-port mobile-rate-port-dest" title={rate.fpod ? `POD: ${rate.pod} · FPOD: ${rate.fpod}` : `POD: ${rate.pod}`}>
                          <small style={{ display: 'block', fontSize: '9px', color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>{rate.fpod ? 'POD / FPOD' : 'DESTINATION'}</small>
                          <span>{rate.fpod ? `${rate.pod.split('(')[0].trim()} (${rate.fpod})` : rate.pod.split('(')[0].trim()}</span>
                        </div>
                      </div>

                      <div className="mobile-rate-route-sub">
                        <span>Route: <b>{rate.route || 'Direct Ocean'}</b></span>
                        <span>Category: <b>{rate.rateType || 'Direct Spot'}</b></span>
                      </div>
                    </div>

                    {/* Pricing Highlight Grid (20DV & 40HC) */}
                    <div className="mobile-rate-pricing-grid">
                      <div className="mobile-rate-price-box box-20">
                        <div className="mobile-rate-price-label">
                          <span>20&apos; DV Standard</span>
                          <span>{rate.d20Type || 'Dry'}</span>
                        </div>
                        <div className="mobile-rate-price-val">
                          ${rate.d20.toLocaleString()} <span style={{ fontSize: '11px', fontWeight: 600 }}>USD</span>
                        </div>
                        <div className="mobile-rate-price-eq">
                          ≈ {format(rate.d20)}
                        </div>
                      </div>

                      <div className="mobile-rate-price-box box-40">
                        <div className="mobile-rate-price-label">
                          <span>40&apos; HC High Cube</span>
                          <span>{rate.h40Type || 'HC'}</span>
                        </div>
                        <div className="mobile-rate-price-val">
                          ${rate.h40.toLocaleString()} <span style={{ fontSize: '11px', fontWeight: 600 }}>USD</span>
                        </div>
                        <div className="mobile-rate-price-eq">
                          ≈ {format(rate.h40)}
                        </div>
                      </div>
                    </div>

                    {/* Free Time & Conditions */}
                    <div className="mobile-rate-meta-row">
                      <span>Free Time: <b style={{ color: 'var(--text-primary, #1F2937)' }}>{rate.ft || '14 Days Combined'}</b></span>
                      {rate.remark && (
                        <span style={{ color: 'var(--text-secondary, #64748B)', fontStyle: 'italic', fontSize: '10px' }} className="truncate max-w-[180px]">
                          {rate.remark}
                        </span>
                      )}
                    </div>

                    {/* Action Bar */}
                    <div className="mobile-rate-actions-bar">
                      {isOwner && (
                        <button
                          type="button"
                          className="mobile-rate-action-btn"
                          onClick={() => {
                            setCarrier(rate.carrier);
                            setPor(rate.por || '');
                            setPol(rate.pol);
                            setPod(rate.pod);
                            setFpod(rate.fpod || '');
                            setD20(rate.d20);
                            setD20Type(rate.d20Type || '20DV');
                            setH40(rate.h40);
                            setH40Type(rate.h40Type || '40HC');
                            setFreeTime(rate.ft || '');
                            setValidDate(rate.valid || '');
                            setTransitTime(rate.tt || '');
                            setRouting(rate.route || '');
                            setRateType(rate.rateType || 'Direct Spot');
                            setRemarks(rate.remark || '');
                            setEditingRateId(rate.id);
                            setRatesEditorMode('edit');
                            setShowRatesEditorModal(true);
                          }}
                          title="Edit this rate"
                        >
                          <Pencil size={12} />
                          <span>Edit</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="mobile-rate-action-btn primary"
                        onClick={() => setSelectedRateDetail(rate)}
                        title="View Rate Intelligence Dossier"
                      >
                        <Eye size={12} />
                        <span>Dossier</span>
                      </button>
                      <button
                        type="button"
                        className="mobile-rate-action-btn"
                        onClick={() => handleOpenEmailModal(rate)}
                        title="Email Quote"
                      >
                        <Mail size={12} />
                        <span>Email</span>
                      </button>
                      <button
                        type="button"
                        className="mobile-rate-action-btn"
                        onClick={() => {
                          const url = `https://con.fr8x.in/r/${rate.id}`;
                          navigator.clipboard?.writeText?.(url);
                          toast(`Smart i-Rate link copied: ${url}`);
                        }}
                        title="Share Smart i-Rate Link"
                      >
                        <Share2 size={12} />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        className={`mobile-rate-action-btn ${isCompared ? 'active-cmp' : ''}`}
                        onClick={() => handleToggleCompare(rate.id)}
                        title="Toggle Compare"
                      >
                        <ArrowRightLeft size={12} />
                        <span>{isCompared ? 'Added' : 'Compare'}</span>
                      </button>
                      <button
                        type="button"
                        className="mobile-rate-action-btn"
                        onClick={() => handleCopyQuote(rate, allAvailableRates.indexOf(rate))}
                        title="Copy Quote Breakdown"
                      >
                        <Copy size={12} />
                        <span>Copy</span>
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          className="mobile-rate-action-btn danger"
                          style={{ color: '#b91c1c', borderColor: '#fca5a5', background: '#fee2e2' }}
                          onClick={() => {
                            if (window.confirm(`Delete rate ${rate.id}?`)) {
                              deleteMyRate(rate.id);
                              if (editingRateId === rate.id) {
                                handleClearForm();
                              }
                            }
                          }}
                          title="Delete Rate"
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Mobile pagination summary & controls */}
          <div style={{ textAlign: 'center', padding: '14px 8px 6px', fontSize: '11px', color: 'var(--mut)' }}>
            <div>
              {totalFilteredRates === 0
                ? 'No matching rates'
                : totalRatePages <= 1
                ? `Showing all ${totalFilteredRates} rates`
                : `Showing ${startIndex + 1}–${endIndex} of ${totalFilteredRates} rates`}
            </div>
            {totalRatePages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: '11px', padding: '4px 10px' }}
                  disabled={safeRatesPage <= 1}
                  onClick={() => setRatesPage((p) => Math.max(1, p - 1))}
                >
                  ‹ Prev
                </button>
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                  Page {safeRatesPage} of {totalRatePages}
                </span>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: '11px', padding: '4px 10px' }}
                  disabled={safeRatesPage >= totalRatePages}
                  onClick={() => setRatesPage((p) => Math.min(totalRatePages, p + 1))}
                >
                  Next ›
                </button>
              </div>
            )}
            {hasMoreRates && (
              <button
                type="button"
                className="btn secondary sm"
                disabled={isLoadingMoreRates}
                onClick={() => void loadMoreRates()}
                style={{ marginTop: '10px', fontSize: '12px', padding: '8px 12px' }}
              >
                {isLoadingMoreRates ? 'Loading directory…' : 'Load 50 more global rates'}
              </button>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
