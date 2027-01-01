'use client';

import React, { useState, useMemo, useEffect } from 'react';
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
  isRateExpired as checkRateExpired,
  isRateExpiringSoon as checkRateExpiringSoon,
  isRateLive as checkRateLive,
} from '@/lib/rates/rate-integrity';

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
  Maximize2,
  Minimize2,
  Star,
  Bookmark,
  Tag,
  MoreVertical,
  ChevronDown,
  RotateCcw,
  SlidersHorizontal,
  ArrowDown,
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

type RateColumnKey =
  | 'seq'
  | 'sp'
  | 'carrier'
  | 'por'
  | 'pol'
  | 'pod'
  | 'fpod'
  | 'd20'
  | 'd20Type'
  | 'h40'
  | 'h40Type'
  | 'ft'
  | 'valid'
  | 'rateType'
  | 'tt'
  | 'routing'
  | 'remarks'
  | 'actions';

type RateColumnDef = {
  key: RateColumnKey;
  label: string;
  title: string;
  width: number;
  minWidth: number;
  align?: 'left' | 'center' | 'right';
  financial?: boolean;
  filterType?: 'alpha' | 'numeric' | 'date';
  searchPlaceholder?: string;
  stickyRight?: boolean;
};

const RATE_COLUMNS: RateColumnDef[] = [
  { key: 'seq', label: 'REF', title: 'Resize reference column', width: 48, minWidth: 40, align: 'center', searchPlaceholder: 'REF…' },
  { key: 'sp', label: 'PROVIDER', title: 'Resize service provider column', width: 84, minWidth: 56, align: 'left', searchPlaceholder: 'Provider…' },
  { key: 'carrier', label: 'LINE', title: 'Resize ocean carrier column', width: 78, minWidth: 58, align: 'left', filterType: 'alpha', searchPlaceholder: 'Line…' },
  { key: 'por', label: 'POR', title: 'Resize place of receipt column', width: 48, minWidth: 40, align: 'left', filterType: 'alpha', searchPlaceholder: 'POR…' },
  { key: 'pol', label: 'POL', title: 'Resize port of loading column', width: 100, minWidth: 68, align: 'left', filterType: 'alpha', searchPlaceholder: 'POL…' },
  { key: 'pod', label: 'POD', title: 'Resize port of discharge column', width: 112, minWidth: 68, align: 'left', filterType: 'alpha', searchPlaceholder: 'POD…' },
  { key: 'fpod', label: 'FPOD', title: 'Resize final delivery column', width: 48, minWidth: 40, align: 'left', filterType: 'alpha', searchPlaceholder: 'FPOD…' },
  { key: 'd20', label: '20DV', title: 'Resize 20 foot rate column', width: 66, minWidth: 54, align: 'right', financial: true, filterType: 'numeric' },
  { key: 'd20Type', label: '20T', title: 'Resize 20 foot container type', width: 48, minWidth: 40, align: 'center', filterType: 'alpha' },
  { key: 'h40', label: '40HC', title: 'Resize 40 foot rate column', width: 66, minWidth: 54, align: 'right', financial: true, filterType: 'numeric' },
  { key: 'h40Type', label: '40T', title: 'Resize 40 foot container type', width: 48, minWidth: 40, align: 'center', filterType: 'alpha' },
  { key: 'ft', label: 'F/T', title: 'Resize free time column', width: 44, minWidth: 38, align: 'right', filterType: 'numeric' },
  { key: 'valid', label: 'VALID', title: 'Resize validity date column', width: 76, minWidth: 64, align: 'left', filterType: 'date' },
  { key: 'rateType', label: 'TYPE', title: 'Resize rate type column', width: 58, minWidth: 48, align: 'left', filterType: 'alpha' },
  { key: 'tt', label: 'T/T', title: 'Resize transit time column', width: 40, minWidth: 36, align: 'right', filterType: 'numeric' },
  { key: 'routing', label: 'ROUTING', title: 'Resize routing column', width: 78, minWidth: 56, align: 'left', searchPlaceholder: 'Routing…' },
  { key: 'remarks', label: 'REMARKS', title: 'Resize remarks column', width: 84, minWidth: 60, align: 'left', searchPlaceholder: 'Remarks…' },
  { key: 'actions', label: 'ACT.', title: 'Rate actions', width: 44, minWidth: 40, align: 'center', stickyRight: false },
];

const RATE_TABLE_DEFAULT_WIDTHS = RATE_COLUMNS.map((c) => c.width);
const RATE_TABLE_COLUMN_WIDTHS_KEY = 'fr8x_rate_table_column_widths_v5';
const RATES_FONT_SIZE_KEY = 'fr8x_rates_font_size';
const DEFAULT_RATES_FONT_SIZE = 14;

const CANONICAL_CARRIER_NAMES: Record<string, string> = {
  MAE: 'MAERSK',
  MAEU: 'MAERSK',
  MSC: 'MEDITERRANEAN SHIPPING COMPANY',
  MSCU: 'MEDITERRANEAN SHIPPING COMPANY',
  CMA: 'CMA CGM',
  CMAU: 'CMA CGM',
  HLC: 'HAPAG-LLOYD',
  HLCU: 'HAPAG-LLOYD',
  ONE: 'OCEAN NETWORK EXPRESS',
  ONEY: 'OCEAN NETWORK EXPRESS',
  COS: 'COSCO SHIPPING',
  COSU: 'COSCO SHIPPING',
  EMC: 'EVERGREEN',
  EGLV: 'EVERGREEN',
  OOC: 'OOCL',
  ZIM: 'ZIM',
  YML: 'YANG MING',
  HMM: 'HYUNDAI MERCHANT MARINE',
};

type RateUserPrefs = {
  savedIds: string[];
  favoriteIds: string[];
  tagsByRate: Record<string, string[]>;
};

const EMPTY_RATE_PREFS: RateUserPrefs = {
  savedIds: [],
  favoriteIds: [],
  tagsByRate: {},
};

function parseNumericMetric(value: unknown): number {
  if (value === null || value === undefined || value === '') return Number.NaN;
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  const match = String(value).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : Number.NaN;
}

function getRateColumnTextValue(rate: RateItem, key: RateColumnKey): string {
  switch (key) {
    case 'carrier': return (rate.carrier || '').trim();
    case 'por': return (rate.por || '').trim();
    case 'pol': return (rate.pol || '').trim();
    case 'pod': return (rate.pod || '').trim();
    case 'fpod': return (rate.fpod || '').trim();
    case 'd20Type': return (rate.d20Type || 'Dry Std').trim();
    case 'h40Type': return (rate.h40Type || 'HC').trim();
    case 'rateType': return (rate.rateType || 'Spot').trim();
    case 'ft': return (rate.ft || '').trim();
    case 'tt': return rate.tt === null || rate.tt === undefined ? '' : String(rate.tt).trim();
    case 'valid': return (rate.valid || '').trim();
    case 'sp': return (rate.sp || '').trim();
    case 'routing': return (rate.route || '').trim();
    case 'remarks': return (rate.remarks || rate.remark || '').trim();
    default: return '';
  }
}

function formatMobileValidDate(raw?: string): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
}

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

  const [activeTab, setActiveTab] = useState<'all' | 'i' | 'expiring' | 'saved' | 'favorites'>('all');
  // Per-column search state
  const [colSearch, setColSearch] = useState<Record<string, string>>({});
  const updateColSearch = (col: string, val: string) =>
    setColSearch((prev) => ({ ...prev, [col]: val }));

  // Column dropdown filter & sorting state
  const [sortConfig, setSortConfig] = useState<{ key: RateColumnKey; dir: 'asc' | 'desc' } | null>(null);
  const [openFilterCol, setOpenFilterCol] = useState<RateColumnKey | null>(null);
  const [filterSearchTerm, setFilterSearchTerm] = useState('');
  const [colValueFilters, setColValueFilters] = useState<Record<string, string[]>>({});
  const [colNumericRange, setColNumericRange] = useState<Record<string, { min: string; max: string }>>({});
  const [colDateRange, setColDateRange] = useState<{ from: string; to: string }>({ from: '', to: '' });
  const [mobileFilterDrawerOpen, setMobileFilterDrawerOpen] = useState(false);

  // Adjustable table font size controls (10–16 px)
  const [appliedFontSize, setAppliedFontSize] = useState<number>(DEFAULT_RATES_FONT_SIZE);
  const [pendingFontSize, setPendingFontSize] = useState<number>(DEFAULT_RATES_FONT_SIZE);

  // User-scoped Save / Favorite / Tagging state (persisted per authenticated user)
  const ratePrefsStorageKey = `fr8x_rate_prefs_${user?.uid || 'guest'}`;
  const [ratePrefs, setRatePrefs] = useState<RateUserPrefs>(EMPTY_RATE_PREFS);
  const [actionMenuRateId, setActionMenuRateId] = useState<string | null>(null);
  const [actionMenuPos, setActionMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [tagModalRate, setTagModalRate] = useState<RateItem | null>(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [editingTagIndex, setEditingTagIndex] = useState<number | null>(null);
  const [editingTagValue, setEditingTagValue] = useState('');
  const [mobileDetailRate, setMobileDetailRate] = useState<RateItem | null>(null);
  const [confirmDeleteState, setConfirmDeleteState] = useState<{ type: 'single'; rate: RateItem } | { type: 'clearAll' } | null>(null);
  const [isDeletingRate, setIsDeletingRate] = useState(false);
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
  const [isTableExpanded, setIsTableExpanded] = useState(false);
  const [rateDensity, setRateDensity] = useState<'compact' | 'default' | 'comfortable'>('compact');

  // Restore persisted density preference safely on client (normalize legacy 'standard' to 'default')
  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem('fr8x_rates_density');
      if (saved === 'compact' || saved === 'default' || saved === 'comfortable') {
        setRateDensity(saved);
      } else if (saved === 'standard') {
        setRateDensity('default');
      }
    } catch {}
  }, []);

  // Fixed global typography standard (Calibri · 11.5px) — ignore legacy persisted font-size overrides
  React.useEffect(() => {
    setAppliedFontSize(DEFAULT_RATES_FONT_SIZE);
    setPendingFontSize(DEFAULT_RATES_FONT_SIZE);
    try {
      window.localStorage.removeItem(RATES_FONT_SIZE_KEY);
    } catch {}
  }, []);

  const handleApplyFontSize = () => {
    const clamped = Math.min(16, Math.max(10, Number(pendingFontSize)));
    setPendingFontSize(clamped);
    setAppliedFontSize(clamped);
    try {
      window.localStorage.setItem(RATES_FONT_SIZE_KEY, String(clamped));
    } catch {}
    toast(`Table font size set to ${clamped}px`);
  };

  const handleResetFontSize = () => {
    setPendingFontSize(DEFAULT_RATES_FONT_SIZE);
    setAppliedFontSize(DEFAULT_RATES_FONT_SIZE);
    try {
      window.localStorage.removeItem(RATES_FONT_SIZE_KEY);
    } catch {}
    toast('Table font size reset to default');
  };

  // Load user-scoped rate preferences (saved, favorites, tags)
  React.useEffect(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(ratePrefsStorageKey) || 'null');
      if (parsed && typeof parsed === 'object') {
        setRatePrefs({
          savedIds: Array.isArray(parsed.savedIds) ? Array.from(new Set(parsed.savedIds.filter((id: unknown) => typeof id === 'string'))) : [],
          favoriteIds: Array.isArray(parsed.favoriteIds) ? Array.from(new Set(parsed.favoriteIds.filter((id: unknown) => typeof id === 'string'))) : [],
          tagsByRate: parsed.tagsByRate && typeof parsed.tagsByRate === 'object' ? parsed.tagsByRate : {},
        });
      } else {
        setRatePrefs(EMPTY_RATE_PREFS);
      }
    } catch {
      setRatePrefs(EMPTY_RATE_PREFS);
    }
  }, [ratePrefsStorageKey]);

  const persistRatePrefs = (updater: (prev: RateUserPrefs) => RateUserPrefs) => {
    setRatePrefs((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(ratePrefsStorageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const toggleSaveRate = (rateId: string) => {
    const exists = ratePrefs.savedIds.includes(rateId);
    persistRatePrefs((prev) => ({
      ...prev,
      savedIds: exists
        ? prev.savedIds.filter((id) => id !== rateId)
        : Array.from(new Set([...prev.savedIds, rateId])),
    }));
    toast(exists ? 'Removed from saved rates' : 'Rate saved for later reference');
  };

  const toggleFavoriteRate = (rateId: string) => {
    const exists = ratePrefs.favoriteIds.includes(rateId);
    persistRatePrefs((prev) => ({
      ...prev,
      favoriteIds: exists
        ? prev.favoriteIds.filter((id) => id !== rateId)
        : Array.from(new Set([...prev.favoriteIds, rateId])),
    }));
    toast(exists ? 'Removed from favorites' : 'Added to favorites');
  };

  const addTagToRate = (rateId: string, rawTag: string) => {
    const clean = rawTag.trim().slice(0, 24);
    if (!clean) return;
    persistRatePrefs((prev) => {
      const current = Array.isArray(prev.tagsByRate[rateId]) ? prev.tagsByRate[rateId] : [];
      if (current.some((t) => t.toLowerCase() === clean.toLowerCase())) return prev;
      return { ...prev, tagsByRate: { ...prev.tagsByRate, [rateId]: [...current, clean] } };
    });
    setNewTagInput('');
  };

  const updateTagOnRate = (rateId: string, index: number, rawTag: string) => {
    const clean = rawTag.trim().slice(0, 24);
    if (!clean) return;
    persistRatePrefs((prev) => {
      const current = Array.isArray(prev.tagsByRate[rateId]) ? [...prev.tagsByRate[rateId]] : [];
      if (index < 0 || index >= current.length) return prev;
      current[index] = clean;
      return { ...prev, tagsByRate: { ...prev.tagsByRate, [rateId]: Array.from(new Set(current)) } };
    });
    setEditingTagIndex(null);
    setEditingTagValue('');
  };

  const removeTagFromRate = (rateId: string, index: number) => {
    persistRatePrefs((prev) => {
      const current = Array.isArray(prev.tagsByRate[rateId]) ? prev.tagsByRate[rateId] : [];
      const nextTags = current.filter((_, i) => i !== index);
      const nextMap = { ...prev.tagsByRate };
      if (nextTags.length === 0) delete nextMap[rateId];
      else nextMap[rateId] = nextTags;
      return { ...prev, tagsByRate: nextMap };
    });
  };

  // Close column filter dropdown / row action menu on outside click or Escape
  React.useEffect(() => {
    if (!openFilterCol && !actionMenuRateId) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      if (openFilterCol && !e.target.closest('.rates-col-filter-anchor')) {
        setOpenFilterCol(null);
      }
      if (actionMenuRateId && !e.target.closest('.rates-row-menu-anchor')) {
        setActionMenuRateId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFilterCol(null);
        setActionMenuRateId(null);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openFilterCol, actionMenuRateId]);

  const handleSetRateDensity = (next: 'compact' | 'default' | 'comfortable') => {
    setRateDensity(next);
    try {
      window.localStorage.setItem('fr8x_rates_density', next);
    } catch {}
  };

  // Zero-safe financial cell formatter: distinguishes confirmed 0 from missing values (—)
  const formatRateUsd = (value: unknown): string => {
    if (value === null || value === undefined || value === '') return '—';
    const num = Number(value);
    if (!Number.isFinite(num)) return '—';
    return `$${num.toLocaleString()}`;
  };

  // ESC exits Expand / Fit to Screen mode and restores background scrolling
  React.useEffect(() => {
    if (!isTableExpanded) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsTableExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isTableExpanded]);

  // Rate Detail Modal
  const [selectedRateDetail, setSelectedRateDetail] = useState<RateItem | null>(null);
  const [drawerClosing, setDrawerClosing] = useState(false);

  const getFullCarrierName = React.useCallback(
    (raw?: string): string => {
      const value = (raw || '').trim();
      if (!value) return '—';
      const upper = value.toUpperCase();
      const master = masterCarriers.find(
        (c) =>
          c.name.toLowerCase() === value.toLowerCase() ||
          c.carrierCode.toLowerCase() === value.toLowerCase() ||
          c.scacCode.toLowerCase() === value.toLowerCase()
      );
      if (master?.name) return master.name.toUpperCase();
      return CANONICAL_CARRIER_NAMES[upper] || value.toUpperCase();
    },
    [masterCarriers]
  );

  const closeRateDrawer = React.useCallback(() => {
    setDrawerClosing(true);
    window.setTimeout(() => {
      setSelectedRateDetail(null);
      setDrawerClosing(false);
    }, 180);
  }, []);

  // Outside-click & Escape dismissal for Right-Side Rate Details Drawer
  React.useEffect(() => {
    if (!selectedRateDetail) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('.rate-details-drawer')) return;
      if (e.target.closest('.rates-compact-table tbody tr')) return;
      if (e.target.closest('.rates-mobile-record')) return;
      if (e.target.closest('.modalbg')) return;
      closeRateDrawer();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRateDrawer();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedRateDetail, closeRateDrawer]);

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
  const [isRateSelectionMode, setIsRateSelectionMode] = useState(false);
  const [rateColumnWidths, setRateColumnWidths] = useState<number[]>(RATE_TABLE_DEFAULT_WIDTHS);
  const rateColumnResizeRef = React.useRef<{ index: number; startX: number; startWidth: number } | null>(null);
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RATE_TABLE_COLUMN_WIDTHS_KEY) || 'null');
      if (Array.isArray(saved) && saved.length === RATE_COLUMNS.length && saved.every((width, idx) => Number.isFinite(width) && width >= RATE_COLUMNS[idx].minWidth && width <= 480)) {
        setRateColumnWidths(saved);
      }
    } catch {}
  }, []);
  React.useEffect(() => {
    try { localStorage.setItem(RATE_TABLE_COLUMN_WIDTHS_KEY, JSON.stringify(rateColumnWidths)); } catch {}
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
  const [sailing, setSailing] = useState('');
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
Sailing          : ${r.sailing || 'Not specified'}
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

  // Expiring = active rates expiring within 7 days (Asia/Kolkata EOD); Expired = past validity EOD IST
  const isExpiringSoon = (validStr: string) => checkRateExpiringSoon({ valid: validStr });
  const isExpiredRate = (rate: RateItem) => expiredRateIdSet.has(rate.id) || checkRateExpired(rate);
  const isExpiringOrExpiredRate = (rate: RateItem) => isExpiredRate(rate) || checkRateExpiringSoon(rate);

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

  const liveAvailableRates = useMemo(
    () => allAvailableRates.filter((r) => !expiredRateIdSet.has(r.id) && checkRateLive(r)),
    [allAvailableRates, expiredRateIdSet]
  );
  const expiringCount = useMemo(
    () => allAvailableRates.filter((r) => !expiredRateIdSet.has(r.id) && checkRateExpiringSoon(r)).length,
    [allAvailableRates, expiredRateIdSet]
  );
  const expiredCount = useMemo(
    () => allAvailableRates.filter((r) => expiredRateIdSet.has(r.id) || checkRateExpired(r)).length,
    [allAvailableRates, expiredRateIdSet]
  );
  const expiringAndExpiredCount = expiringCount + expiredCount;
  const rateIndexMap = React.useMemo(() => {
    const m = new Map<string, number>();
    allAvailableRates.forEach((r, idx) => {
      if (r?.id) m.set(r.id, idx);
    });
    return m;
  }, [allAvailableRates]);

  const savedRateIdSet = React.useMemo(() => new Set(ratePrefs.savedIds), [ratePrefs.savedIds]);
  const favoriteRateIdSet = React.useMemo(() => new Set(ratePrefs.favoriteIds), [ratePrefs.favoriteIds]);

  const savedVisibleCount = React.useMemo(
    () => allAvailableRates.filter((r) => savedRateIdSet.has(r.id)).length,
    [allAvailableRates, savedRateIdSet]
  );
  const favoriteVisibleCount = React.useMemo(
    () => allAvailableRates.filter((r) => favoriteRateIdSet.has(r.id)).length,
    [allAvailableRates, favoriteRateIdSet]
  );

  const columnFilterOptions = React.useMemo(() => {
    const map: Record<string, string[]> = {};
    RATE_COLUMNS.forEach((col) => {
      if (col.filterType !== 'alpha') return;
      const values = new Set<string>();
      allAvailableRates.forEach((r) => {
        const val = getRateColumnTextValue(r, col.key);
        if (val) values.add(val);
      });
      map[col.key] = Array.from(values).sort((a, b) => a.localeCompare(b));
    });
    return map;
  }, [allAvailableRates]);

  const hasColumnFilterActive = React.useCallback(
    (key: RateColumnKey) => {
      if (sortConfig?.key === key) return true;
      if ((colValueFilters[key] || []).length > 0) return true;
      const range = colNumericRange[key];
      if (range && (range.min !== '' || range.max !== '')) return true;
      if (key === 'valid' && (colDateRange.from || colDateRange.to)) return true;
      return false;
    },
    [sortConfig, colValueFilters, colNumericRange, colDateRange]
  );

  const clearColumnFilter = (key: RateColumnKey) => {
    setSortConfig((prev) => (prev?.key === key ? null : prev));
    setColValueFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setColNumericRange((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === 'valid') setColDateRange({ from: '', to: '' });
  };

  const clearAllRateFilters = () => {
    setSearchQuery('');
    setPolSearch('');
    setPodSearch('');
    setColSearch({});
    setColValueFilters({});
    setColNumericRange({});
    setColDateRange({ from: '', to: '' });
    setSortConfig(null);
  };

  const activeAdvancedFilterCount = React.useMemo(() => {
    let count = sortConfig ? 1 : 0;
    Object.values(colValueFilters).forEach((arr) => { if (arr.length > 0) count += 1; });
    Object.values(colNumericRange).forEach((r) => { if (r.min !== '' || r.max !== '') count += 1; });
    if (colDateRange.from || colDateRange.to) count += 1;
    Object.values(colSearch).forEach((v) => { if (v) count += 1; });
    return count;
  }, [sortConfig, colValueFilters, colNumericRange, colDateRange, colSearch]);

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

    const list = allAvailableRates.filter((r) => {
      // 1. Global search query across all rate fields
      if (q) {
        const tagText = (ratePrefs.tagsByRate[r.id] || []).join(' ');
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
          (r.remarks || '') + ' ' +
          (r.rateType || '') + ' ' +
          (r.d20Type || '') + ' ' +
          (r.h40Type || '') + ' ' +
          tagText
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
      if (remarksQ && !(r.remarks || r.remark || '').toLowerCase().includes(remarksQ)) return false;

      // Column dropdown value filters (alphabetical columns)
      for (const [key, selectedValues] of Object.entries(colValueFilters)) {
        if (!selectedValues || selectedValues.length === 0) continue;
        const val = getRateColumnTextValue(r, key as RateColumnKey);
        if (!selectedValues.includes(val)) return false;
      }

      // Column dropdown numeric range filters
      for (const [key, range] of Object.entries(colNumericRange)) {
        if (!range || (range.min === '' && range.max === '')) continue;
        const raw =
          key === 'd20' ? r.d20 :
          key === 'h40' ? r.h40 :
          key === 'ft' ? r.ft :
          key === 'tt' ? r.tt : Number.NaN;
        const num = parseNumericMetric(raw);
        if (!Number.isFinite(num)) return false;
        if (range.min !== '' && num < Number(range.min)) return false;
        if (range.max !== '' && num > Number(range.max)) return false;
      }

      // Validity date range filter
      if (colDateRange.from || colDateRange.to) {
        const ts = r.valid ? new Date(r.valid).getTime() : Number.NaN;
        if (!Number.isFinite(ts)) return false;
        if (colDateRange.from && ts < new Date(colDateRange.from).getTime()) return false;
        if (colDateRange.to && ts > new Date(`${colDateRange.to}T23:59:59`).getTime()) return false;
      }

      if (activeTab === 'i') {
        return myRateIdSet.has(r.id) || Boolean(user.uid && r.ownerUid === user.uid);
      }
      if (activeTab === 'expiring') {
        return isExpiringOrExpiredRate(r);
      }
      if (activeTab === 'saved') {
        return savedRateIdSet.has(r.id);
      }
      if (activeTab === 'favorites') {
        return favoriteRateIdSet.has(r.id);
      }
      // Exclude expired rates from All Available Rates live directory.
      return !isExpiredRate(r) && checkRateLive(r);
    });

    if (!sortConfig) return list;

    const dirMul = sortConfig.dir === 'asc' ? 1 : -1;
    const colDef = RATE_COLUMNS.find((c) => c.key === sortConfig.key);
    return [...list].sort((a, b) => {
      if (colDef?.filterType === 'numeric') {
        const rawA = sortConfig.key === 'd20' ? a.d20 : sortConfig.key === 'h40' ? a.h40 : sortConfig.key === 'ft' ? a.ft : a.tt;
        const rawB = sortConfig.key === 'd20' ? b.d20 : sortConfig.key === 'h40' ? b.h40 : sortConfig.key === 'ft' ? b.ft : b.tt;
        const numA = parseNumericMetric(rawA);
        const numB = parseNumericMetric(rawB);
        if (!Number.isFinite(numA) && !Number.isFinite(numB)) return 0;
        if (!Number.isFinite(numA)) return 1;
        if (!Number.isFinite(numB)) return -1;
        return (numA - numB) * dirMul;
      }
      if (colDef?.filterType === 'date') {
        const tsA = a.valid ? new Date(a.valid).getTime() : Number.NaN;
        const tsB = b.valid ? new Date(b.valid).getTime() : Number.NaN;
        if (!Number.isFinite(tsA) && !Number.isFinite(tsB)) return 0;
        if (!Number.isFinite(tsA)) return 1;
        if (!Number.isFinite(tsB)) return -1;
        return (tsA - tsB) * dirMul;
      }
      const strA = getRateColumnTextValue(a, sortConfig.key);
      const strB = getRateColumnTextValue(b, sortConfig.key);
      return strA.localeCompare(strB) * dirMul;
    });
  }, [
    allAvailableRates,
    searchQuery,
    polSearch,
    podSearch,
    colSearch,
    colValueFilters,
    colNumericRange,
    colDateRange,
    sortConfig,
    activeTab,
    user.uid,
    myRateIdSet,
    expiredRateIdSet,
    savedRateIdSet,
    favoriteRateIdSet,
    ratePrefs.tagsByRate,
    rateIndexMap,
  ]);

  // Reset pagination to page 1 whenever any search filter or tab changes
  React.useEffect(() => {
    setRatesPage(1);
  }, [searchQuery, polSearch, podSearch, colSearch, colValueFilters, colNumericRange, colDateRange, sortConfig, activeTab]);

  // Derived pagination calculations
  const totalFilteredRates = filteredRates.length;
  const totalRatePages = Math.max(1, Math.ceil(totalFilteredRates / ratesPageSize));
  const safeRatesPage = Math.min(Math.max(1, ratesPage), totalRatePages);
  const startIndex = (safeRatesPage - 1) * ratesPageSize;
  const endIndex = Math.min(startIndex + ratesPageSize, totalFilteredRates);
  const paginatedRates = React.useMemo(() => {
    return filteredRates.slice(startIndex, endIndex);
  }, [filteredRates, startIndex, endIndex]);

  const isRateOwnedByViewer = (rate: RateItem) =>
    Boolean(
      (user.uid && (rate.ownerUid === user.uid || rate.createdBy === user.uid)) ||
      rate.isOwner === true ||
      myRateIdSet.has(rate.id)
    );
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
    const minW = RATE_COLUMNS[resize.index]?.minWidth ?? 52;
    const width = Math.min(480, Math.max(minW, resize.startWidth + event.clientX - resize.startX));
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
    const minW = RATE_COLUMNS[index]?.minWidth ?? 52;
    const delta = event.key === 'ArrowRight' ? 16 : -16;
    setRateColumnWidths((previous) => previous.map((value, columnIndex) => columnIndex === index
      ? Math.min(480, Math.max(minW, value + delta))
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
    setSailing('');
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

  const handleDuplicateSelected = async () => {
    try {
      const persisted = await addMyRate({
      carrier: carrier.trim(),
      por: por.trim(),
      pol: pol.trim(),
      pod: pod.trim(),
      fpod: fpod.trim(),
      d20: Number(d20) > 0 ? Number(d20) : 0,
      d20Type: d20Type || '20DV',
      h40: Number(h40) > 0 ? Number(h40) : 0,
      h40Type: h40Type || '40HC',
      ft: freeTime.trim(),
      tt: transitTime.trim(),
      valid: validDate.trim(),
      rateType: rateType || 'Direct Spot',
      route: routing.trim(),
      remark: remarks.trim(),
      remarks: remarks.trim(),
    });
      setEditingRateId(null);
      toast(persisted ? 'Rate duplicated and saved.' : 'Rate duplicated offline and queued to sync. Blank fields were kept blank.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Rate could not be duplicated.');
    }
  };

  const handleSaveIRate = async () => {
    const payload = {
      carrier: carrier.trim(),
      por: por.trim(),
      pol: pol.trim(),
      pod: pod.trim(),
      fpod: fpod.trim(),
      d20: Number(d20) > 0 ? Number(d20) : 0,
      d20Type: d20Type || '20DV',
      h40: Number(h40) > 0 ? Number(h40) : 0,
      h40Type: h40Type || '40HC',
      ft: freeTime.trim(),
      tt: transitTime.trim(),
      valid: validDate.trim(),
      rateType: rateType || 'Direct Spot',
      route: routing.trim(),
      remark: remarks.trim(),
      remarks: remarks.trim(),
    };

    try {
      const persisted = editingRateId
        ? await updateMyRate(editingRateId, payload)
        : await addMyRate(payload);
      setEditingRateId(null);
      handleClearForm(false);
      toast(persisted ? 'i-Rate saved successfully.' : 'i-Rate saved offline and queued to sync. Blank fields were kept blank.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'i-Rate could not be saved.');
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
        if (!cols.some((value) => String(value || '').trim())) continue;

        const [sp, cCarrier, cPor, cPol, cPod, cFpod, cD20, cD20Type, cH40, cH40Type, cFt, cValid, cRateType, cTt, cRoute, cRemarks] = cols;
        const parsedD20 = Number(cD20);
        const parsedH40 = Number(cH40);
        const blankFields = [
          ['Carrier', cCarrier], ['POR', cPor], ['POL', cPol], ['POD', cPod], ['FPOD', cFpod],
          ['20DV', cD20 && Number.isFinite(parsedD20) && parsedD20 > 0 ? 'present' : ''],
          ['40HC', cH40 && Number.isFinite(parsedH40) && parsedH40 > 0 ? 'present' : ''],
          ['Free time', cFt], ['Validity', cValid], ['Rate type', cRateType], ['Transit time', cTt], ['Routing', cRoute], ['Remarks', cRemarks],
        ].filter(([, value]) => !String(value || '').trim()).map(([label]) => label);
        if (blankFields.length) errors.push(`Row ${i + 1} saved with blank fields: ${blankFields.slice(0, 6).join(', ')}${blankFields.length > 6 ? ', and more' : ''}.`);

        rows.push({
          sp: sp?.trim() || user.company || '',
          carrier: cCarrier?.trim() || '',
          por: cPor ? cPor.trim() : '',
          pol: cPol?.trim() || '',
          pod: cPod?.trim() || '',
          fpod: cFpod ? cFpod.trim() : '',
          d20: Number.isFinite(parsedD20) && parsedD20 > 0 ? parsedD20 : 0,
          d20Type: cD20Type || '',
          h40: Number.isFinite(parsedH40) && parsedH40 > 0 ? parsedH40 : 0,
          h40Type: cH40Type || '',
          ft: cFt || '',
          valid: cValid || '',
          rateType: cRateType || '',
          tt: cTt || '',
          route: cRoute || '',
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
      {/* Right-Side Rate Details Drawer (No background blur, smooth slide-in/out) */}
      {selectedRateDetail && (
        <aside
          className="rate-details-drawer"
          data-state={drawerClosing ? 'closing' : 'open'}
          role="complementary"
          aria-label={`Freight Rate Matrix ${getRateSeq(selectedRateDetail, allAvailableRates.indexOf(selectedRateDetail))}`}
        >
          <div className="rate-details-drawer-head">
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <b style={{ color: 'var(--text-primary)' }}>Freight Rate Matrix</b>
                <span className="badge grey" aria-label={`Rate reference ${selectedRateDetail.id}`}>Ref {selectedRateDetail.id}</span>
                <span className="badge blue">{selectedRateDetail.rateType || 'Direct Spot'}</span>
              </div>
              <div style={{ marginTop: '4px', color: 'var(--text-primary)', fontWeight: 700 }}>
                {getFullCarrierName(selectedRateDetail.carrier)}
              </div>
              <div style={{ marginTop: '2px', color: 'var(--text-secondary)' }}>
                Provider: <b style={{ color: 'var(--text-primary)' }}>{selectedRateDetail.sp || '—'}</b> · Valid To: <b>{selectedRateDetail.valid || '—'}</b> · Tentative Transit Time: <b>{selectedRateDetail.tt ? (String(selectedRateDetail.tt).toUpperCase().includes('DAY') ? String(selectedRateDetail.tt) : `${selectedRateDetail.tt} days`) : '—'}</b>
              </div>
            </div>
            <button
              type="button"
              className="close"
              onClick={closeRateDrawer}
              aria-label="Close rate details drawer"
              title="Close (Esc)"
            >
              <X size={14} />
            </button>
          </div>

          <div key={selectedRateDetail.id} className="rate-details-drawer-body rate-details-content-fade">
            {/* Container Pricing & Multi-Currency Grid */}
            <div className="grid g2" style={{ gap: '8px' }}>
              <div style={{ background: 'var(--ui-rate-column-bg, #F4FFF0)', border: '1px solid var(--border-default)', borderRadius: '6px', padding: '10px 12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <b style={{ color: 'var(--text-primary)' }}>20DV</b>
                  <span className="badge blue">{selectedRateDetail.d20Type || 'Dry Standard'}</span>
                </div>
                <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                  {formatRateUsd(selectedRateDetail.d20)} USD
                </div>
                <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
                  ≈ {format(selectedRateDetail.d20)}
                </div>
              </div>

              <div style={{ background: 'var(--ui-rate-column-bg, #F4FFF0)', border: '1px solid var(--border-default)', borderRadius: '6px', padding: '10px 12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <b style={{ color: 'var(--text-primary)' }}>40HC</b>
                  <span className="badge green">{selectedRateDetail.h40Type || 'High Cube'}</span>
                </div>
                <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                  {formatRateUsd(selectedRateDetail.h40)} USD
                </div>
                <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>
                  ≈ {format(selectedRateDetail.h40)}
                </div>
              </div>
            </div>

            {/* Port Routing & Terminal Architecture */}
            <div style={{ border: '1px solid var(--border-default)', borderRadius: '6px', overflow: 'hidden' }}>
              <div style={{ background: 'var(--surface-secondary)', borderBottom: '1px solid var(--border-default)', padding: '6px 10px', fontWeight: 700 }}>
                Port Routing &amp; Terminal Architecture
              </div>
              <div className="grid g2" style={{ padding: '10px', gap: '8px' }}>
                <div><span style={{ color: 'var(--text-secondary)', display: 'block' }}>POR</span><b>{selectedRateDetail.por || '—'}</b></div>
                <div><span style={{ color: 'var(--text-secondary)', display: 'block' }}>POL</span><b>{selectedRateDetail.pol || '—'}</b></div>
                <div><span style={{ color: 'var(--text-secondary)', display: 'block' }}>POD</span><b>{selectedRateDetail.pod || '—'}</b></div>
                <div><span style={{ color: 'var(--text-secondary)', display: 'block' }}>FPOD</span><b>{selectedRateDetail.fpod || '—'}</b></div>
              </div>
            </div>

            {/* Free Time & Liner Terms */}
            <div style={{ border: '1px solid var(--border-default)', borderRadius: '6px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <b>Free Time &amp; Liner Terms</b>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Free Time</span><b>{selectedRateDetail.ft || '—'}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Rate Type</span><b>{selectedRateDetail.rateType || 'Direct Spot'}</b></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Tentative Transit Time</span><b>{selectedRateDetail.tt ? (String(selectedRateDetail.tt).toUpperCase().includes('DAY') ? String(selectedRateDetail.tt) : `${selectedRateDetail.tt} days`) : '—'}</b></div>
              {selectedRateDetail.sailing && <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}><span style={{ color: 'var(--text-secondary)' }}>Sailing</span><b style={{ textAlign: 'right' }}>{selectedRateDetail.sailing}</b></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Routing</span><b>{selectedRateDetail.route || '—'}</b></div>
            </div>

            {/* Operational Remarks & Surcharges */}
            <div style={{ border: '1px solid var(--border-default)', borderRadius: '6px', padding: '10px', background: 'var(--surface-secondary)' }}>
              <b style={{ display: 'block', marginBottom: '4px' }}>Operational Remarks &amp; Surcharges</b>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                {selectedRateDetail.remarks || selectedRateDetail.remark || 'No additional operational remarks.'}
              </p>
            </div>
          </div>

          <div className="rate-details-drawer-foot">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                flexWrap: 'nowrap',
                overflowX: 'auto',
                width: '100%',
              }}
            >
              <button
                type="button"
                className="btn primary sm"
                style={{ flex: '1 1 auto', whiteSpace: 'nowrap', height: '32px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                onClick={() => handleOpenEmailModal(selectedRateDetail)}
              >
                <Mail size={13} /> Email Quote
              </button>
              <button
                type="button"
                className="btn secondary sm"
                style={{ flex: '0 0 auto', whiteSpace: 'nowrap', height: '32px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                onClick={() => {
                  handleToggleCompare(selectedRateDetail.id);
                  setShowComparisonModal(true);
                }}
              >
                <ArrowRightLeft size={13} /> Compare
              </button>
              <button
                type="button"
                className="btn secondary sm"
                style={{ flex: '0 0 auto', whiteSpace: 'nowrap', height: '32px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                onClick={() => handleCopyQuote(selectedRateDetail, allAvailableRates.indexOf(selectedRateDetail))}
              >
                <Copy size={13} /> Copy
              </button>
              <button
                type="button"
                className="btn secondary sm"
                style={{ flex: '0 0 auto', whiteSpace: 'nowrap', height: '32px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                onClick={() => {
                  const url = `https://con.fr8x.in/r/${selectedRateDetail.id}`;
                  navigator.clipboard?.writeText?.(url);
                  toast(`Smart i-Rate link copied: ${url}`);
                }}
              >
                <Share2 size={13} /> Share
              </button>
              <button
                type="button"
                className="btn secondary sm"
                style={{ flex: '0 0 auto', whiteSpace: 'nowrap', height: '32px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                onClick={() => toggleFavoriteRate(selectedRateDetail.id)}
              >
                <Star size={13} fill={favoriteRateIdSet.has(selectedRateDetail.id) ? '#f59e0b' : 'none'} />
                {favoriteRateIdSet.has(selectedRateDetail.id) ? 'Favorited' : 'Favorite'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {isRateOwnedByViewer(selectedRateDetail) && (
                <>
                  <button
                    type="button"
                    className="btn secondary sm"
                    onClick={() => {
                      const r = selectedRateDetail;
                      setCarrier(r.carrier);
                      setPor(r.por || '');
                      setPol(r.pol);
                      setPod(r.pod);
                      setFpod(r.fpod || '');
                      setD20(r.d20);
                      setD20Type(r.d20Type || '20DV');
                      setH40(r.h40);
                      setH40Type(r.h40Type || '40HC');
                      setFreeTime(r.ft || '');
                      setValidDate(r.valid || '');
                      setTransitTime(r.tt || '');
                      setSailing(r.sailing || '');
                      setRouting(r.route || '');
                      setRateType(r.rateType || 'Direct Spot');
                      setRemarks(r.remark || '');
                      setEditingRateId(r.id);
                      setRatesEditorMode('edit');
                      setShowRatesEditorModal(true);
                    }}
                  >
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn danger sm"
                    onClick={() => setConfirmDeleteState({ type: 'single', rate: selectedRateDetail })}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </>
              )}
            </div>
          </div>
        </aside>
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)' }}>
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
                <b style={{ color: 'var(--brand)', fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Sparkles size={12} /> FR8X Smart Rate Link: con.fr8x.in/r/{emailTargetRate.id}
                </b>
                <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', display: 'block' }}>
                  Recipients can open this link to view live validity, liner terms, and request 1-click space booking.
                </span>
              </div>
              <button
                type="button"
                className="btn secondary sm"
                style={{ height: '26px', fontSize: 'var(--fr8x-font-size, 13px)', padding: '0 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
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
              <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Recipient Email (Service Provider / Booking Desk)</label>
              <input
                className="input"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }}
              />
            </div>

            <div className="field">
              <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Subject Line</label>
              <input
                className="input"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px' }}
              />
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>Structured Quotation Body</label>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ padding: '2px 6px', fontSize: 'var(--fr8x-font-size, 13px)' }}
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
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)', lineHeight: 1.45, resize: 'vertical' }}
              />
            </div>

            <small style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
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
                        <td key={r.id} style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>{r.remark}</td>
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
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: bulkStep === 'upload' ? 700 : 500, color: bulkStep === 'upload' ? 'var(--brand)' : 'var(--mut)' }}>
                1. Upload CSV
              </span>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: bulkStep === 'preview' ? 700 : 500, color: bulkStep === 'preview' ? 'var(--brand)' : 'var(--mut)' }}>
                2. Validate & Deduplicate
              </span>
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: bulkStep === 'result' ? 700 : 500, color: bulkStep === 'result' ? 'var(--green)' : 'var(--mut)' }}>
                3. Ingestion Complete
              </span>
            </div>

            {bulkStep === 'upload' && (
              <div style={{ textAlign: 'center', padding: '24px', border: '2px dashed var(--line)', borderRadius: '8px' }}>
                <FileSpreadsheet size={36} color="var(--brand)" style={{ margin: '0 auto 10px' }} />
                <b style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', marginBottom: '4px' }}>
                  Select Freight Rate Matrix (.CSV)
                </b>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', marginBottom: '14px' }}>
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
                  <b style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                    Valid Rate Rows Detected: <span style={{ color: 'var(--green)' }}>{parsedRows.length}</span>
                  </b>
                  {validationErrors.length > 0 && (
                    <span className="badge amber">{validationErrors.length} rows have blank fields; they will still be saved</span>
                  )}
                </div>

                {bulkImportError && (
                  <div role="alert" style={{ marginBottom: '10px', padding: '9px 11px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fef2f2', color: '#991b1b', fontSize: 'var(--fr8x-font-size, 13px)' }}>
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
                <h3 style={{ margin: '0 0 6px', fontSize: 'var(--fr8x-font-size, 13px)' }}>Rate Matrix Ingested Successfully!</h3>
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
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
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', margin: 0 }}>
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
                  <span style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600, marginBottom: '4px' }}>{label}</span>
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
                    style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}
                    onClick={() => setBulkPercentAdjustment(pct)}
                  >
                    {pct > 0 ? `+${pct}%` : `${pct}%`}
                  </button>
                ))}
                <input
                  type="number"
                  className="input"
                  style={{ width: '80px', height: '28px', fontSize: 'var(--fr8x-font-size, 13px)' }}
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
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
              <b>{viewingRevisionRate.carrier}</b> · {viewingRevisionRate.pol} → {viewingRevisionRate.pod}
            </div>
            {(!viewingRevisionRate.versions || viewingRevisionRate.versions.length === 0) ? (
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', textAlign: 'center', padding: '24px 0' }}>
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
          sailing,
          routing,
          rateType,
          remarks,
          visibility: rates.find((rate) => rate.id === editingRateId)?.visibility || 'public',
          visibleTo: rates.find((rate) => rate.id === editingRateId)?.visibleTo?.join(', ') || '',
        }}
        onSave={async (data) => {
          const persisted = await addMyRate({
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
            sailing: data.sailing || '',
            valid: data.validDate,
            rateType: data.rateType,
            route: data.routing,
            remark: data.remarks,
            visibility: data.visibility,
            visibleTo: data.visibleTo.split(/[\s,;]+/).filter(Boolean),
          });
          setEditingRateId(null);
          handleClearForm(false);
          return persisted;
        }}
        onUpdate={async (rateId, data) => {
          const persisted = await updateMyRate(rateId, {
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
            sailing: data.sailing || '',
            valid: data.validDate,
            rateType: data.rateType,
            route: data.routing,
            remark: data.remarks,
            visibility: data.visibility,
            visibleTo: data.visibleTo.split(/[\s,;]+/).filter(Boolean),
          });
          setEditingRateId(null);
          handleClearForm(false);
          return persisted;
        }}
        onDuplicate={async (data) => {
          const persisted = await addMyRate({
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
            sailing: data.sailing || '',
            valid: data.validDate,
            rateType: data.rateType,
            route: data.routing,
            remark: data.remarks,
            visibility: data.visibility,
            visibleTo: data.visibleTo.split(/[\s,;]+/).filter(Boolean),
          });
          setEditingRateId(null);
          handleClearForm(false);
          return persisted;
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

      {/* Rate Content Layout: Full Width Clean Viewport */}
      <div className="rateeditor-full">
        {/* Main Table: Rates Matrix */}
        <div className="card" style={{ width: '100%', overflow: 'hidden', border: '1px solid var(--fr8x-outline)', borderRadius: '4px' }}>
          <div className="rates-intelligence-strip" aria-label="Rate directory summary">
            <button type="button" className="rates-intelligence-metric" onClick={() => setActiveTab('all')}>
              <span>Directory</span><strong>{liveAvailableRates.length}</strong><small>live rates</small>
            </button>
            <button type="button" className="rates-intelligence-metric" onClick={() => setActiveTab('i')}>
              <span>My i-Rates</span><strong>{myRates.length}</strong><small>owned records</small>
            </button>
            <button type="button" className="rates-intelligence-metric" onClick={() => setActiveTab('expiring')}>
              <span>Validity watch</span><strong>{expiringAndExpiredCount}</strong><small>{expiringCount} expiring ≤7d · {expiredCount} expired</small>
            </button>
            <button type="button" className="rates-intelligence-metric" onClick={() => setSearchMode('global')}>
              <span>Carriers</span><strong>{new Set(liveAvailableRates.map((r) => r.carrier).filter(Boolean)).size}</strong><small>in live directory</small>
            </button>
          </div>
          <div className="cardhead" style={{ flexWrap: 'wrap', gap: '8px', background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline)', borderRadius: '4px 4px 0 0' }}>
            <div className="rates-desktop-tabs" style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
              <button
                className={`tab rates-active-btn ${activeTab === 'all' ? 'active is-active' : ''}`}
                aria-pressed={activeTab === 'all'}
                style={{ padding: '6px 12px', borderRadius: '4px' }}
                onClick={() => setActiveTab('all')}
              >
                All Available Rates ({liveAvailableRates.length})
              </button>
              <button
                className={`tab rates-active-btn ${activeTab === 'i' ? 'active is-active' : ''}`}
                aria-pressed={activeTab === 'i'}
                style={{ padding: '6px 12px', borderRadius: '4px' }}
                onClick={() => setActiveTab('i')}
              >
                My i-Rates ({myRates.length})
              </button>
              <button
                className={`tab rates-active-btn ${activeTab === 'expiring' ? 'active is-active' : ''}`}
                aria-pressed={activeTab === 'expiring'}
                style={{ padding: '6px 12px', borderRadius: '4px' }}
                onClick={() => setActiveTab('expiring')}
              >
                <Clock size={12} style={{ verticalAlign: '-1px', marginRight: '4px' }} /> Expiring / Expired Rates (
                {expiringAndExpiredCount})
              </button>
              <button
                className={`tab rates-active-btn ${activeTab === 'saved' ? 'active is-active' : ''}`}
                aria-pressed={activeTab === 'saved'}
                style={{ padding: '6px 12px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                onClick={() => setActiveTab('saved')}
              >
                <Bookmark size={12} /> Saved ({savedVisibleCount})
              </button>
              <button
                className={`tab rates-active-btn ${activeTab === 'favorites' ? 'active is-active' : ''}`}
                aria-pressed={activeTab === 'favorites'}
                style={{ padding: '6px 12px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                onClick={() => setActiveTab('favorites')}
              >
                <Star size={12} /> Favorites ({favoriteVisibleCount})
              </button>

              <button
                type="button"
                className="btn primary sm"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px', borderRadius: '6px', marginLeft: '6px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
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
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px', borderRadius: '4px', marginLeft: 'auto', background: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', borderColor: '#fca5a5' }}
                  onClick={() => setConfirmDeleteState({ type: 'clearAll' })}
                  title="Wipe all self-posted / custom rates"
                >
                  <Trash2 size={11} style={{ marginRight: '4px', verticalAlign: '-1px' }} />
                  Clear All My Rates ({myRates.length})
                </button>
              )}

              {selectedRateIdsForBulk.length > 0 && (
                <button
                  className="btn primary sm"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px', borderRadius: '4px', marginLeft: 'auto' }}
                  onClick={() => {
                    setShowBulkAdjustModal(true);
                  }}
                >
                  <Pencil size={12} /> Bulk Edit Selected ({selectedRateIdsForBulk.length})
                </button>
              )}
              <button
                type="button"
                className="btn secondary sm"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 9px', borderRadius: '4px' }}
                onClick={() => {
                  setIsRateSelectionMode((enabled) => !enabled);
                  if (isRateSelectionMode) setSelectedRateIdsForBulk([]);
                }}
                aria-pressed={isRateSelectionMode}
                title="Show checkboxes to select your rates for bulk editing"
              >
                {isRateSelectionMode ? 'Done selecting' : 'Select rates'}
              </button>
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
                <span className="rates-mobile-tab-badge">{expiringAndExpiredCount}</span>
              </button>
              <button
                type="button"
                className={`rates-mobile-tab-btn ${activeTab === 'saved' ? 'active' : ''}`}
                onClick={() => setActiveTab('saved')}
              >
                <span>Saved</span>
                <span className="rates-mobile-tab-badge">{savedVisibleCount}</span>
              </button>
              <button
                type="button"
                className={`rates-mobile-tab-btn ${activeTab === 'favorites' ? 'active' : ''}`}
                onClick={() => setActiveTab('favorites')}
              >
                <span>Favorites</span>
                <span className="rates-mobile-tab-badge">{favoriteVisibleCount}</span>
              </button>
              <button
                type="button"
                className="rates-mobile-tab-btn"
                onClick={() => setMobileFilterDrawerOpen(true)}
                aria-label="Open mobile filter and sort drawer"
              >
                <SlidersHorizontal size={12} />
                <span>Filters{activeAdvancedFilterCount > 0 ? ` (${activeAdvancedFilterCount})` : ''}</span>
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

          {/* Unified POL / POD Corridor Search & Global Search Deck + Desktop Table (expandable to fit screen) */}
          <div className={isTableExpanded ? 'rates-table-expanded-overlay' : ''}>
          <div className="rates-search-deck" style={{ padding: '10px 14px', background: 'var(--surface-secondary, #FFFFFF)', borderBottom: '1px solid #E8E8E8' }}>
            <div className="rates-toolbar-controls-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
              <div className="rates-search-mode-group" style={{ display: 'inline-flex', background: 'var(--border-subtle, #E5E7EB)', padding: '2px', borderRadius: '6px' }}>
                <button
                  type="button"
                  className={`rates-active-btn ${searchMode === 'corridor' ? 'is-active' : ''}`}
                  aria-pressed={searchMode === 'corridor'}
                  onClick={() => setSearchMode('corridor')}
                  style={{
                    padding: '4px 10px',
                    fontWeight: 700,
                    borderRadius: '5px',
                    cursor: 'pointer',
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
                  className={`rates-active-btn ${searchMode === 'global' ? 'is-active' : ''}`}
                  aria-pressed={searchMode === 'global'}
                  onClick={() => setSearchMode('global')}
                  style={{
                    padding: '4px 10px',
                    fontWeight: 700,
                    borderRadius: '5px',
                    cursor: 'pointer',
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

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', flexWrap: 'wrap' }}>
                <div className="rates-display-controls-group" role="group" aria-label="Row density controls">
                  <span className="rates-display-label">ROW DENSITY</span>
                  <div role="group" aria-label="Table row density" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                    {(['compact', 'default', 'comfortable'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={`rates-active-btn ${rateDensity === mode ? 'is-active' : ''}`}
                        aria-pressed={rateDensity === mode}
                        onClick={() => handleSetRateDensity(mode)}
                        title={`${mode.charAt(0).toUpperCase() + mode.slice(1)} row density`}
                        style={{
                          padding: '3px 8px',
                          fontWeight: rateDensity === mode ? 700 : 500,
                          borderRadius: '4px',
                          cursor: 'pointer',
                          textTransform: 'capitalize',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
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
                <button
                  type="button"
                  onClick={() => setIsTableExpanded((prev) => !prev)}
                  title={isTableExpanded ? 'Exit Expanded View' : 'Expand / Fit to Screen'}
                  aria-label={isTableExpanded ? 'Exit Expanded View' : 'Expand / Fit to Screen'}
                  aria-expanded={isTableExpanded}
                  style={{
                    width: '28px',
                    height: '28px',
                    padding: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {isTableExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                </button>
              </div>
            </div>

            {/* Active Mode Inputs */}
            {searchMode === 'corridor' ? (
              <div className="rates-corridor-grid">
                <div className="rates-corridor-field">
                  <MapPin size={12} className="rates-corridor-icon" style={{ color: '#1985a1' }} />
                  <input
                    type="text"
                    className="rates-corridor-input"
                    placeholder="POL: Mundra, Nhava Sheva…"
                    value={polSearch}
                    onChange={(e) => setPolSearch(e.target.value)}
                  />
                  {polSearch && (
                    <button
                      type="button"
                      className="rates-corridor-clear"
                      aria-label="Clear POL search"
                      onClick={() => setPolSearch('')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="rates-corridor-swap-btn"
                  title="Swap POL and POD"
                  aria-label="Swap POL and POD"
                  onClick={() => {
                    const tmp = polSearch;
                    setPolSearch(podSearch);
                    setPodSearch(tmp);
                  }}
                >
                  <ArrowRightLeft size={13} />
                </button>

                <div className="rates-corridor-field">
                  <MapPin size={12} className="rates-corridor-icon" style={{ color: '#059669' }} />
                  <input
                    type="text"
                    className="rates-corridor-input"
                    placeholder="POD: Jebel Ali, Rotterdam…"
                    value={podSearch}
                    onChange={(e) => setPodSearch(e.target.value)}
                  />
                  {podSearch && (
                    <button
                      type="button"
                      className="rates-corridor-clear"
                      aria-label="Clear POD search"
                      onClick={() => setPodSearch('')}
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
                    fontSize: 'var(--fr8x-font-size, 13px)',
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
          <div
            className="rates-desktop-table-container rates-grid"
            data-density={rateDensity}
            style={{ '--rates-font-size': 'var(--fr8x-font-size, 14px)' } as React.CSSProperties}
          >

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
            <table className={`table rates-compact-table rates-density-${rateDensity}`} style={{ fontSize: 'var(--rates-font-size, 11.5px)', tableLayout: 'fixed', width: '100%', borderCollapse: 'collapse', minWidth: `${rateColumnWidths.reduce((sum, width) => sum + width, isRateSelectionMode ? 38 : 0)}px` }}>
              <colgroup>
                {isRateSelectionMode && <col style={{ width: '38px' }} />}
                {rateColumnWidths.map((width, index) => <col key={RATE_COLUMNS[index].key} style={{ width: `${width}px` }} />)}
              </colgroup>
              <thead>
                {/* Header row — driven by shared RATE_COLUMNS definition */}
                <tr style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline)' }}>
                  {isRateSelectionMode && (
                    <th style={{ padding: '4px', textAlign: 'center' }}>
                      <input type="checkbox" checked={allVisibleOwnedRatesSelected} onChange={toggleVisibleOwnedRates} aria-label="Select all rates on this page that you own" />
                    </th>
                  )}
                  {RATE_COLUMNS.map((col, index) => {
                    const isFilterActive = hasColumnFilterActive(col.key);
                    const isOpen = openFilterCol === col.key;
                    const alphaOptions = col.filterType === 'alpha' ? (columnFilterOptions[col.key] || []) : [];
                    const filteredAlphaOptions = filterSearchTerm
                      ? alphaOptions.filter((opt) => opt.toLowerCase().includes(filterSearchTerm.toLowerCase()))
                      : alphaOptions;
                    const selectedVals = colValueFilters[col.key] || [];
                    const numRange = colNumericRange[col.key] || { min: '', max: '' };

                    return (
                      <th
                        key={col.key}
                        data-rate-column={index}
                        data-rate-financial={col.financial ? 'true' : undefined}
                        className={`${col.stickyRight ? 'rates-sticky-action-col' : ''} ${col.filterType ? 'rates-col-filter-anchor' : ''} ${isFilterActive ? 'rates-col-filter-active' : ''}`}
                        tabIndex={0}
                        title={col.title}
                        style={{ textAlign: col.align || 'left' }}
                      >
                        <div className="rates-th-inner" style={{ justifyContent: col.align === 'right' ? 'flex-end' : col.align === 'center' ? 'center' : 'space-between' }}>
                          <span className="rates-th-label">{col.label}</span>
                          {col.filterType && (
                            <button
                              type="button"
                              className={`rates-col-filter-trigger ${isFilterActive ? 'active' : ''}`}
                              aria-label={`Sort or filter ${col.label}`}
                              aria-expanded={isOpen}
                              title={`Sort & filter ${col.label}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setFilterSearchTerm('');
                                setOpenFilterCol((prev) => (prev === col.key ? null : col.key));
                              }}
                            >
                              <ChevronDown size={11} />
                            </button>
                          )}
                        </div>
                        {col.filterType && isOpen && (
                          <div
                            className={`rates-col-filter-menu ${index >= RATE_COLUMNS.length - 5 ? 'align-right' : ''}`}
                            role="dialog"
                            aria-label={`${col.label} sort and filter menu`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="rates-col-filter-section">
                              <div className="rates-col-filter-title">Sort {col.label}</div>
                              <button
                                type="button"
                                className={`rates-col-filter-option ${sortConfig?.key === col.key && sortConfig.dir === 'asc' ? 'selected' : ''}`}
                                onClick={() => setSortConfig({ key: col.key, dir: 'asc' })}
                              >
                                {col.filterType === 'numeric' ? '0 → 9 (Lowest first)' : col.filterType === 'date' ? 'Oldest → Newest' : 'A → Z'}
                              </button>
                              <button
                                type="button"
                                className={`rates-col-filter-option ${sortConfig?.key === col.key && sortConfig.dir === 'desc' ? 'selected' : ''}`}
                                onClick={() => setSortConfig({ key: col.key, dir: 'desc' })}
                              >
                                {col.filterType === 'numeric' ? '9 → 0 (Highest first)' : col.filterType === 'date' ? 'Newest → Oldest' : 'Z → A'}
                              </button>
                            </div>

                            {col.filterType === 'alpha' && (
                              <div className="rates-col-filter-section">
                                <input
                                  type="text"
                                  className="rates-col-filter-search"
                                  placeholder={`Find ${col.label}…`}
                                  value={filterSearchTerm}
                                  onChange={(e) => setFilterSearchTerm(e.target.value)}
                                />
                                <div className="rates-col-filter-values">
                                  {filteredAlphaOptions.length === 0 ? (
                                    <div className="rates-col-filter-empty">No matching values</div>
                                  ) : (
                                    filteredAlphaOptions.map((val) => {
                                      const checked = selectedVals.includes(val);
                                      return (
                                        <label key={val} className="rates-col-filter-check">
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => {
                                              setColValueFilters((prev) => {
                                                const cur = prev[col.key] || [];
                                                const next = checked ? cur.filter((v) => v !== val) : [...cur, val];
                                                if (next.length === 0) {
                                                  const copy = { ...prev };
                                                  delete copy[col.key];
                                                  return copy;
                                                }
                                                return { ...prev, [col.key]: next };
                                              });
                                            }}
                                          />
                                          <span>{val}</span>
                                        </label>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            )}

                            {col.filterType === 'numeric' && (
                              <div className="rates-col-filter-section">
                                <div className="rates-col-filter-title">Range</div>
                                <div className="rates-col-filter-range">
                                  <input
                                    type="number"
                                    placeholder="Min"
                                    value={numRange.min}
                                    onChange={(e) => setColNumericRange((prev) => ({ ...prev, [col.key]: { min: e.target.value, max: prev[col.key]?.max || '' } }))}
                                  />
                                  <span>–</span>
                                  <input
                                    type="number"
                                    placeholder="Max"
                                    value={numRange.max}
                                    onChange={(e) => setColNumericRange((prev) => ({ ...prev, [col.key]: { min: prev[col.key]?.min || '', max: e.target.value } }))}
                                  />
                                </div>
                              </div>
                            )}

                            {col.filterType === 'date' && (
                              <div className="rates-col-filter-section">
                                <div className="rates-col-filter-title">Date Range</div>
                                <div className="rates-col-filter-dates">
                                  <label>
                                    <span>From</span>
                                    <input
                                      type="date"
                                      value={colDateRange.from}
                                      onChange={(e) => setColDateRange((prev) => ({ ...prev, from: e.target.value }))}
                                    />
                                  </label>
                                  <label>
                                    <span>To</span>
                                    <input
                                      type="date"
                                      value={colDateRange.to}
                                      onChange={(e) => setColDateRange((prev) => ({ ...prev, to: e.target.value }))}
                                    />
                                  </label>
                                </div>
                              </div>
                            )}

                            <div className="rates-col-filter-footer">
                              <button
                                type="button"
                                className="rates-col-filter-clear"
                                onClick={() => {
                                  clearColumnFilter(col.key);
                                  setOpenFilterCol(null);
                                }}
                              >
                                Clear
                              </button>
                              <button
                                type="button"
                                className="rates-col-filter-done"
                                onClick={() => setOpenFilterCol(null)}
                              >
                                Done
                              </button>
                            </div>
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
                {/* Per-column search row — strictly aligned 1:1 with RATE_COLUMNS */}
                <tr className="rates-filter-row" style={{ background: 'var(--surface-secondary, #F9FAFB)', borderBottom: '1px solid var(--fr8x-outline)' }}>
                  {isRateSelectionMode && <th />}
                  {RATE_COLUMNS.map((col) => {
                    if (col.key === 'actions') {
                      return (
                        <th key={col.key} className="rates-sticky-action-filter-col">
                          {activeAdvancedFilterCount > 0 && (
                            <button
                              type="button"
                              onClick={clearAllRateFilters}
                              style={{
                                fontSize: 'var(--fr8x-font-size, 13px)',
                                padding: '2px 6px',
                                background: 'rgba(239, 68, 68, 0.1)',
                                color: '#dc2626',
                                border: '1px solid #fca5a5',
                                borderRadius: '3px',
                                cursor: 'pointer',
                                fontWeight: 600,
                              }}
                              title="Clear all column filters and sorting"
                            >
                              Reset
                            </button>
                          )}
                        </th>
                      );
                    }
                    if (!col.searchPlaceholder) {
                      return (
                        <th
                          key={col.key}
                          data-rate-financial={col.financial ? 'true' : undefined}
                        />
                      );
                    }
                    return (
                      <th key={col.key} data-rate-financial={col.financial ? 'true' : undefined}>
                        <input
                          className="input rates-col-search-input"
                          style={{
                            fontSize: 'var(--rates-font-size, 11px)',
                            height: '24px',
                            padding: '0 4px',
                            width: '100%',
                            fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)',
                            borderRadius: '3px',
                          }}
                          id={`rate-filter-${col.key}`}
                          name={`rate_filter_${col.key}`}
                          placeholder={col.searchPlaceholder}
                          aria-label={`Filter ${col.label}`}
                          value={colSearch[col.key] || ''}
                          onChange={(e) => updateColSearch(col.key, e.target.value)}
                        />
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {!isHydrated ? (
                  <tr>
                    <td colSpan={18 + (isRateSelectionMode ? 1 : 0)} style={{ padding: '24px 16px' }}>
                      <SkeletonScreen type="table" count={5} label="Loading freight rates table…" />
                    </td>
                  </tr>
                ) : filteredRates.length === 0 ? (
                  <tr>
                    <td colSpan={18 + (isRateSelectionMode ? 1 : 0)} style={{ textAlign: 'center', padding: '48px 16px', color: 'var(--text-secondary, #64748B)' }}>
                      <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--surface-secondary, #F9FAFB)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color: 'var(--text-secondary, #64748B)' }}>
                        <FileSpreadsheet size={24} />
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                        {allAvailableRates.length === 0 ? 'No freight rates available' : 'No rates matching current filters'}
                      </div>
                      <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', marginBottom: '16px', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto' }}>
                        {allAvailableRates.length === 0
                          ? 'Publish your ocean spot or contract freight rates using the editor above or import in bulk via CSV/Excel.'
                          : 'Try adjusting your search criteria or resetting column filters.'}
                      </div>
                      {allAvailableRates.length === 0 ? (
                        <div style={{ display: 'inline-flex', gap: '8px', justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="btn primary sm"
                            style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 14px', borderRadius: '5px' }}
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
                            style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 14px', borderRadius: '5px' }}
                            onClick={() => setShowBulkModal(true)}
                          >
                            <Upload size={13} /> Bulk Import CSV
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn secondary sm"
                          style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px 12px', borderRadius: '5px' }}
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
                    const isSaved = savedRateIdSet.has(rate.id);
                    const isFavorite = favoriteRateIdSet.has(rate.id);
                    const rowTags = ratePrefs.tagsByRate[rate.id] || [];
                    const isMenuOpen = actionMenuRateId === rate.id;

                    return (
                      <tr
                        key={rate.id}
                        className={isCompared ? 'compared-row' : ''}
                        aria-selected={isCompared || undefined}
                        style={{ background: isCompared ? '#C4E1EB' : undefined, cursor: 'pointer' }}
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
                          setSailing(rate.sailing || '');
                          setRouting(rate.route || '');
                          setRateType(rate.rateType || 'Direct Spot');
                          setRemarks(rate.remark || '');
                          setEditingRateId(rate.id);
                        }}
                      >
                        {isRateSelectionMode && <td style={{ textAlign: 'center', padding: '3px 4px', whiteSpace: 'nowrap' }}>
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
                          </div>
                        </td>}
                        <td style={{ textAlign: 'center', color: 'var(--ink)', padding: '2px 4px', fontWeight: 700, fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)', whiteSpace: 'nowrap' }}>
                          {getRateSeq(rate, allAvailableRates.indexOf(rate))}
                        </td>
                        <td style={{ padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`${rate.sp}${rowTags.length ? ` · Tags: ${rowTags.join(', ')}` : ''}`}>
                          <span style={{ fontWeight: isOwner ? 700 : 500, color: rate.sp ? undefined : '#666666', fontStyle: rate.sp ? 'normal' : 'italic' }}>{rate.sp || 'Not provided'}</span>
                          {isOwner && <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)', display: 'inline', fontWeight: 700, marginLeft: 4 }}>i-Rate</span>}
                          {rowTags.slice(0, 2).map((tag) => (
                            <span key={tag} className="rates-tag-chip">{tag}</span>
                          ))}
                          {rowTags.length > 2 && (
                            <span className="rates-tag-chip muted">+{rowTags.length - 2}</span>
                          )}
                        </td>
                        <td style={{ padding: '2px 5px', fontWeight: 600, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={getFullCarrierName(rate.carrier)}>
                          {(() => {
                            const fullCarrier = getFullCarrierName(rate.carrier);
                            const carrierMaster = masterCarriers.find((c) => c.name.toLowerCase() === rate.carrier.toLowerCase() || c.carrierCode.toLowerCase() === rate.carrier.toLowerCase() || c.scacCode.toLowerCase() === rate.carrier.toLowerCase());
                            return (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', maxWidth: '100%' }}>
                                {carrierMaster?.logoUrl && (
                                  <img src={carrierMaster.logoUrl} alt={`${fullCarrier} logo`} style={{ width: '15px', height: '15px', objectFit: 'contain', flexShrink: 0 }} />
                                )}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fullCarrier}</span>
                              </span>
                            );
                          })()}
                        </td>
                        <td style={{ padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span title={rate.por || '—'}>{rate.por || '—'}</span>
                        </td>
                        <td style={{ padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span title={rate.pol}>{rate.pol}</span>
                        </td>
                        <td style={{ padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span title={rate.pod}>{rate.pod}</span>
                        </td>
                        <td style={{ padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span title={rate.fpod || '—'}>{rate.fpod || '—'}</span>
                        </td>
                        <td data-rate-financial="true" className="numeric-cell" style={{ padding: '2px 5px', textAlign: 'right', fontWeight: 700, color: 'var(--brand)' }}>{formatRateUsd(rate.d20)}</td>
                        <td style={{ padding: '2px 4px', color: 'var(--mut)', textAlign: 'center', whiteSpace: 'nowrap' }}>{rate.d20Type || 'Dry Std'}</td>
                        <td data-rate-financial="true" className="numeric-cell" style={{ padding: '2px 5px', textAlign: 'right', fontWeight: 700, color: 'var(--teal)' }}>{formatRateUsd(rate.h40)}</td>
                        <td style={{ padding: '2px 4px', color: 'var(--mut)', textAlign: 'center', whiteSpace: 'nowrap' }}>{rate.h40Type || 'HC'}</td>
                        <td style={{ padding: '2px 5px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{rate.ft || '—'}</td>
                        <td style={{ padding: '2px 5px', whiteSpace: 'nowrap' }}>
                          {isExpiredRate(rate) ? (
                            <span style={{ color: '#333333', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ fontSize: '12px', padding: '1px 5px', borderRadius: '3px', background: '#F5F5F5', border: '1px solid #333333', color: '#333333' }}>EXPIRED</span>
                              {rate.valid || '—'}
                            </span>
                          ) : (
                            <span style={{ color: isExpiring ? '#333333' : '#666666', fontWeight: isExpiring ? 600 : 400 }}>
                              {isExpiring && <span style={{ fontSize: '12px', marginRight: '4px', padding: '0 4px', borderRadius: '3px', border: '1px solid #E8E8E8', background: '#FAFAFA' }}>Expiring</span>}
                              {rate.valid || '—'}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '2px 5px', whiteSpace: 'nowrap' }}>
                          <span className={`badge ${isOwner ? 'blue' : 'grey'}`} style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 5px' }}>{rate.rateType || 'Spot'}</span>
                        </td>
                        <td className="numeric-cell" style={{ padding: '2px 5px', textAlign: 'right' }}>{rate.tt ?? '—'}</td>
                        <td style={{ padding: '2px 5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={rate.route || ''}>{rate.route || '—'}</td>
                        <td style={{ padding: '2px 5px', color: 'var(--mut)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={rate.remarks || rate.remark || ''}>
                          {rate.remarks || rate.remark || '—'}
                        </td>
                        <td style={{ padding: '2px 5px', background: isCompared ? '#C4E1EB' : undefined, textAlign: 'center' }}>
                          <div className="rates-row-menu-anchor" style={{ position: 'relative', display: 'inline-flex', justifyContent: 'center' }}>
                              <button
                                type="button"
                                className="btn secondary sm rates-icon-act"
                                style={{ width: '24px', height: '24px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                aria-expanded={isMenuOpen}
                                aria-label="More rate actions"
                                title="View, Email, Compare, Copy, Save, Favorite, Tag, Share, History"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isMenuOpen) {
                                    setActionMenuRateId(null);
                                    setActionMenuPos(null);
                                    return;
                                  }
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const menuHeight = 320;
                                  const spaceBelow = window.innerHeight - rect.bottom;
                                  const top = spaceBelow < menuHeight
                                    ? Math.max(8, rect.top - menuHeight)
                                    : rect.bottom + 4;
                                  const right = Math.max(8, window.innerWidth - rect.right);
                                  setActionMenuPos({ top, right });
                                  setActionMenuRateId(rate.id);
                                }}
                              >
                                <MoreVertical size={13} />
                              </button>
                              {isMenuOpen && (
                                <div
                                  className="rates-row-menu-popover"
                                  role="menu"
                                  style={actionMenuPos ? { position: 'fixed', top: `${actionMenuPos.top}px`, right: `${actionMenuPos.right}px`, zIndex: 10050 } : undefined}
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setSelectedRateDetail(rate);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <Eye size={12} />
                                    <span>View Details</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      handleCopyQuote(rate, idx);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <Copy size={12} />
                                    <span>Copy Quote</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      handleOpenEmailModal(rate);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <Mail size={12} />
                                    <span>Email Quote</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      handleToggleCompare(rate.id);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <ArrowRightLeft size={12} />
                                    <span>{isCompared ? 'Remove Compare' : 'Compare'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      toggleSaveRate(rate.id);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <Bookmark size={12} fill={isSaved ? 'currentColor' : 'none'} />
                                    <span>{isSaved ? 'Unsave Rate' : 'Save Rate'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      toggleFavoriteRate(rate.id);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <Star size={12} fill={isFavorite ? '#f59e0b' : 'none'} color={isFavorite ? '#d97706' : 'currentColor'} />
                                    <span>{isFavorite ? 'Remove Favorite' : 'Mark Favorite'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      const url = `https://con.fr8x.in/r/${rate.id}`;
                                      navigator.clipboard?.writeText?.(url);
                                      toast(`Smart i-Rate link copied: ${url}`);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <Share2 size={12} />
                                    <span>Copy Share Link</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setViewingRevisionRate(rate);
                                      setActionMenuRateId(null);
                                    }}
                                  >
                                    <History size={12} />
                                    <span>Revision History ({rate.versions?.length || 1})</span>
                                  </button>
                                  {isOwner && (
                                    <button
                                      type="button"
                                      role="menuitem"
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
                                        setSailing(rate.sailing || '');
                                        setRouting(rate.route || '');
                                        setRateType(rate.rateType || 'Direct Spot');
                                        setRemarks(rate.remark || '');
                                        setEditingRateId(rate.id);
                                        setShowRatesEditorModal(true);
                                        setActionMenuRateId(null);
                                      }}
                                    >
                                      <Pencil size={12} />
                                      <span>Edit Rate</span>
                                    </button>
                                  )}
                                  {isOwner && (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="danger"
                                      onClick={() => {
                                        setActionMenuRateId(null);
                                        setActionMenuPos(null);
                                        setConfirmDeleteState({ type: 'single', rate });
                                      }}
                                    >
                                      <Trash2 size={12} />
                                      <span>Delete Rate</span>
                                    </button>
                                  )}
                                </div>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 18px', borderTop: '1px solid var(--border-subtle, #E5E7EB)', flexWrap: 'wrap', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', background: 'var(--surface-primary, #FFFFFF)' }}>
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
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 9px', borderRadius: '4px', cursor: safeRatesPage <= 1 ? 'not-allowed' : 'pointer' }}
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
                          fontSize: 'var(--fr8x-font-size, 13px)',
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
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 9px', borderRadius: '4px', cursor: safeRatesPage >= totalRatePages ? 'not-allowed' : 'pointer' }}
                  disabled={safeRatesPage >= totalRatePages}
                  onClick={() => setRatesPage((p) => Math.min(totalRatePages, p + 1))}
                  title="Next Page"
                >
                  Next ›
                </button>

                <div style={{ marginLeft: '10px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>Rows per page:</span>
                  <select
                    className="select sm"
                    value={ratesPageSize}
                    onChange={(e) => {
                      setRatesPageSize(Number(e.target.value));
                      setRatesPage(1);
                    }}
                    style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '2px 6px', height: '28px', borderRadius: '4px' }}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>
            ) : totalFilteredRates > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontFamily: 'var(--fr8x-font-family, Calibri, "Segoe UI", Arial, sans-serif)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                <span style={{ color: 'var(--text-secondary, #666666)' }}>
                  Showing 1–{totalFilteredRates} of {totalFilteredRates} record{totalFilteredRates === 1 ? '' : 's'}
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <label htmlFor="rates-single-page-size" style={{ color: 'var(--text-secondary, #666666)' }}>Rows per page:</label>
                  <select
                    id="rates-single-page-size"
                    className="select sm"
                    value={ratesPageSize}
                    onChange={(e) => {
                      setRatesPageSize(Number(e.target.value));
                      setRatesPage(1);
                    }}
                    style={{ height: '28px', padding: '0 6px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
              </div>
            ) : null}
            {hasMoreRates && (
              <button
                type="button"
                className="btn secondary sm"
                disabled={isLoadingMoreRates}
                onClick={() => void loadMoreRates()}
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px 10px' }}
              >
                {isLoadingMoreRates ? 'Loading directory…' : 'Load 50 more global rates'}
              </button>
            )}
          </div>
        </div>
        </div>
        {/* End of Expandable Search Deck + Desktop Table Container */}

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
              <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                {allAvailableRates.length === 0 ? 'No freight rates available' : 'No Matching Rates Found'}
              </div>
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--text-secondary, #64748B)', margin: '0 0 14px', maxWidth: '360px', marginLeft: 'auto', marginRight: 'auto' }}>
                {allAvailableRates.length === 0
                  ? 'Add your container rates using the editor or import freight tariffs.'
                  : 'Try changing search keywords, selecting another carrier, or clearing filters.'}
              </p>
              {allAvailableRates.length === 0 ? (
                <button
                  type="button"
                  className="btn primary sm"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '6px 14px', borderRadius: '5px' }}
                  onClick={() => { setEditingRateId(null); handleClearForm(false); setRatesEditorMode('create'); setShowRatesEditorModal(true); }}
                >
                  <Plus size={13} /> Open Rates Editor
                </button>
              ) : (
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '5px 12px', borderRadius: '5px' }}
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
            <div className="rates-mobile-stack-list">
              {paginatedRates.map((rate) => {
                const isCompared = comparedRateIds.includes(rate.id);
                const isExpiring = isExpiringSoon(rate.valid);
                const isSaved = savedRateIdSet.has(rate.id);
                const isFavorite = favoriteRateIdSet.has(rate.id);
                const rowTags = ratePrefs.tagsByRate[rate.id] || [];

                return (
                  <article
                    key={rate.id}
                    className={`rates-mobile-record ${isCompared ? 'compared' : ''}`}
                  >
                    <div className="rates-mobile-row-top">
                      <span className="rates-mobile-carrier">{getFullCarrierName(rate.carrier)}</span>
                      <button
                        type="button"
                        className="rates-mobile-fav-btn"
                        aria-pressed={isFavorite}
                        aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                        onClick={() => toggleFavoriteRate(rate.id)}
                      >
                        <Star size={16} fill={isFavorite ? '#f59e0b' : 'none'} color={isFavorite ? '#d97706' : 'currentColor'} />
                      </button>
                    </div>

                    <div className="rates-mobile-route">
                      <div className="rates-mobile-port">{(rate.pol || '—').toUpperCase()}</div>
                      <div className="rates-mobile-arrow" aria-hidden="true">
                        <ArrowDown size={13} />
                      </div>
                      <div className="rates-mobile-port">{(rate.pod || '—').toUpperCase()}</div>
                    </div>

                    <div className="rates-mobile-price-pair">
                      <div className="rates-mobile-price-item">
                        <span className="rates-mobile-price-key">20DV:</span>
                        <span className="rates-mobile-price-val">{formatRateUsd(rate.d20)}</span>
                      </div>
                      <div className="rates-mobile-price-item">
                        <span className="rates-mobile-price-key">40HC:</span>
                        <span className="rates-mobile-price-val">{formatRateUsd(rate.h40)}</span>
                      </div>
                    </div>

                    <div className={`rates-mobile-meta-line ${isExpiring ? 'expiring' : ''}`}>
                      <span>VALID TO: <strong>{formatMobileValidDate(rate.valid)}</strong>{isExpiredRate(rate) ? (
                        <span style={{ marginLeft: '6px', fontSize: '12px', fontWeight: 600, color: '#333333', padding: '1px 5px', borderRadius: '3px', background: '#F5F5F5', border: '1px solid #333333' }}>EXPIRED</span>
                      ) : isExpiring ? (
                        <span style={{ marginLeft: '6px', fontSize: '12px', fontWeight: 600, color: '#333333', padding: '1px 5px', borderRadius: '3px', background: '#FAFAFA', border: '1px solid #E8E8E8' }}>Expiring ≤7d</span>
                      ) : null}</span>
                    </div>
                    <div className="rates-mobile-meta-pair">
                      <span>T/T: <strong>{rate.tt ? `${String(rate.tt).toUpperCase().includes('DAY') ? String(rate.tt).toUpperCase() : `${rate.tt} DAYS`}` : '—'}</strong></span>
                      <span>F/T: <strong>{rate.ft ? String(rate.ft).toUpperCase() : '—'}</strong></span>
                    </div>

                    <div className="rates-mobile-meta-line">
                      <span>ROUTING: <strong>{(rate.route || '—').toUpperCase()}</strong></span>
                    </div>
                    <div className="rates-mobile-meta-line">
                      <span>REMARKS: <strong>{(rate.remarks || rate.remark || '—').toUpperCase()}</strong></span>
                    </div>

                    {rowTags.length > 0 && (
                      <div className="rates-mobile-tags">
                        {rowTags.map((tag) => (
                          <span key={tag} className="rates-tag-chip">{tag}</span>
                        ))}
                      </div>
                    )}

                    <div className="rates-mobile-btn-row">
                      <button
                        type="button"
                        className="btn secondary sm rates-mobile-act-btn"
                        onClick={() => setMobileDetailRate(rate)}
                      >
                        VIEW
                      </button>
                      <button
                        type="button"
                        className={`btn sm rates-mobile-act-btn ${isSaved ? 'primary' : 'secondary'}`}
                        aria-pressed={isSaved}
                        onClick={() => toggleSaveRate(rate.id)}
                      >
                        {isSaved ? 'SAVED' : 'SAVE'}
                      </button>
                      <button
                        type="button"
                        className="btn secondary sm rates-mobile-act-btn"
                        onClick={() => setMobileDetailRate(rate)}
                      >
                        MORE
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Mobile pagination summary & controls */}
          <div style={{ textAlign: 'center', padding: '14px 8px 6px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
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
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px' }}
                  disabled={safeRatesPage <= 1}
                  onClick={() => setRatesPage((p) => Math.max(1, p - 1))}
                >
                  ‹ Prev
                </button>
                <span style={{ fontWeight: 600, color: 'var(--ink)' }}>
                  Page {safeRatesPage} of {totalRatePages}
                </span>
                <label style={{ position: 'absolute', width: '1px', height: '1px', padding: 0, margin: '-1px', overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0 }} htmlFor="rates-mobile-page-select">Go to page</label>
                <select
                  id="rates-mobile-page-select"
                  aria-label="Go to page"
                  value={safeRatesPage}
                  onChange={(e) => setRatesPage(Number(e.target.value))}
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px', borderRadius: '4px', padding: '0 6px' }}
                >
                  {Array.from({ length: totalRatePages }, (_, pageIndex) => pageIndex + 1).map((page) => <option key={page} value={page}>{page}</option>)}
                </select>
                <button
                  type="button"
                  className="btn secondary sm"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px' }}
                  disabled={safeRatesPage >= totalRatePages}
                  onClick={() => setRatesPage((p) => Math.min(totalRatePages, p + 1))}
                >
                  Next ›
                </button>
              </div>
            )}
            <label style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '8px' }}>
              Rows per page
              <select
                aria-label="Rows per page"
                value={ratesPageSize}
                onChange={(e) => {
                  setRatesPageSize(Number(e.target.value));
                  setRatesPage(1);
                }}
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', height: '32px', borderRadius: '4px', padding: '0 8px' }}
              >
                <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
              </select>
            </label>
            {hasMoreRates && (
              <button
                type="button"
                className="btn secondary sm"
                disabled={isLoadingMoreRates}
                onClick={() => void loadMoreRates()}
                style={{ marginTop: '10px', fontSize: 'var(--fr8x-font-size, 13px)', padding: '8px 12px' }}
              >
                {isLoadingMoreRates ? 'Loading directory…' : 'Load 50 more global rates'}
              </button>
            )}
          </div>
        </div>
        </div>

      {/* Tag Manager Modal */}
      {tagModalRate && (
        <Modal
          isOpen={Boolean(tagModalRate)}
          onClose={() => { setTagModalRate(null); setEditingTagIndex(null); setNewTagInput(''); }}
          title={`Manage Tags · ${tagModalRate.carrier} (${tagModalRate.pol} → ${tagModalRate.pod})`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                className="input"
                placeholder="Add custom tag (e.g. Priority, Q1, Urgent)…"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTagToRate(tagModalRate.id, newTagInput);
                  }
                }}
                style={{ flex: 1, height: '32px', padding: '0 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
              />
              <button
                type="button"
                className="btn primary sm"
                onClick={() => addTagToRate(tagModalRate.id, newTagInput)}
              >
                Add
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {(ratePrefs.tagsByRate[tagModalRate.id] || []).length === 0 ? (
                <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', padding: '8px 0' }}>No tags added for this rate yet.</div>
              ) : (
                (ratePrefs.tagsByRate[tagModalRate.id] || []).map((tag, tagIdx) => (
                  <div key={`${tag}-${tagIdx}`} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 6px', border: '1px solid #E8E8E8', borderRadius: '4px' }}>
                    {editingTagIndex === tagIdx ? (
                      <>
                        <input
                          type="text"
                          className="input"
                          value={editingTagValue}
                          onChange={(e) => setEditingTagValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              updateTagOnRate(tagModalRate.id, tagIdx, editingTagValue);
                            }
                          }}
                          style={{ flex: 1, height: '26px', padding: '0 6px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                        />
                        <button type="button" className="btn primary sm" onClick={() => updateTagOnRate(tagModalRate.id, tagIdx, editingTagValue)}>Save</button>
                        <button type="button" className="btn secondary sm" onClick={() => setEditingTagIndex(null)}>Cancel</button>
                      </>
                    ) : (
                      <>
                        <span className="rates-tag-chip" style={{ flex: 1 }}>{tag}</span>
                        <button
                          type="button"
                          className="btn secondary sm"
                          style={{ padding: '2px 6px' }}
                          onClick={() => { setEditingTagIndex(tagIdx); setEditingTagValue(tag); }}
                          title="Edit tag"
                        >
                          <Pencil size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn danger sm"
                          style={{ padding: '2px 6px' }}
                          onClick={() => removeTagFromRate(tagModalRate.id, tagIdx)}
                          title="Remove tag"
                        >
                          <Trash2 size={11} />
                        </button>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
            <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
              Saved locally for your account. Supabase cross-device migration is included in the repository.
            </div>
          </div>
        </Modal>
      )}

      {/* Mobile Filter & Sort Drawer */}
      {mobileFilterDrawerOpen && (
        <div className="rates-mobile-sheet-backdrop" onClick={() => setMobileFilterDrawerOpen(false)}>
          <div className="rates-mobile-sheet" role="dialog" aria-modal="true" aria-label="Filter and sort rates" onClick={(e) => e.stopPropagation()}>
            <div className="rates-mobile-sheet-head">
              <strong>Filter &amp; Sort Rates</strong>
              <button type="button" className="close" onClick={() => setMobileFilterDrawerOpen(false)} aria-label="Close filter drawer">
                <X size={14} />
              </button>
            </div>
            <div className="rates-mobile-sheet-body">
              <label className="rates-sheet-field">
                <span>Sort by</span>
                <select
                  className="select"
                  value={sortConfig ? `${sortConfig.key}:${sortConfig.dir}` : ''}
                  onChange={(e) => {
                    if (!e.target.value) { setSortConfig(null); return; }
                    const [key, dir] = e.target.value.split(':') as [RateColumnKey, 'asc' | 'desc'];
                    setSortConfig({ key, dir });
                  }}
                >
                  <option value="">Default order</option>
                  <option value="d20:asc">20DV USD: 0 → 9</option>
                  <option value="d20:desc">20DV USD: 9 → 0</option>
                  <option value="h40:asc">40HC USD: 0 → 9</option>
                  <option value="h40:desc">40HC USD: 9 → 0</option>
                  <option value="valid:asc">Valid To: Oldest first</option>
                  <option value="valid:desc">Valid To: Newest first</option>
                  <option value="carrier:asc">Carrier: A → Z</option>
                  <option value="carrier:desc">Carrier: Z → A</option>
                  <option value="pol:asc">POL: A → Z</option>
                  <option value="pod:asc">POD: A → Z</option>
                  <option value="tt:asc">T/T: Shortest first</option>
                </select>
              </label>
              <label className="rates-sheet-field">
                <span>POL</span>
                <input className="input" placeholder="Port of loading…" value={polSearch} onChange={(e) => setPolSearch(e.target.value)} />
              </label>
              <label className="rates-sheet-field">
                <span>POD</span>
                <input className="input" placeholder="Port of discharge…" value={podSearch} onChange={(e) => setPodSearch(e.target.value)} />
              </label>
              <label className="rates-sheet-field">
                <span>Routing</span>
                <input className="input" placeholder="Filter routing…" value={colSearch.routing || ''} onChange={(e) => updateColSearch('routing', e.target.value)} />
              </label>
              <label className="rates-sheet-field">
                <span>Remarks</span>
                <input className="input" placeholder="Filter remarks…" value={colSearch.remarks || ''} onChange={(e) => updateColSearch('remarks', e.target.value)} />
              </label>
              <div className="rates-sheet-field">
                <span>Valid To Range</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <input type="date" className="input" value={colDateRange.from} onChange={(e) => setColDateRange((prev) => ({ ...prev, from: e.target.value }))} />
                  <input type="date" className="input" value={colDateRange.to} onChange={(e) => setColDateRange((prev) => ({ ...prev, to: e.target.value }))} />
                </div>
              </div>
            </div>
            <div className="rates-mobile-sheet-foot">
              <button type="button" className="btn secondary sm" onClick={() => { clearAllRateFilters(); setMobileFilterDrawerOpen(false); }}>Reset All</button>
              <button type="button" className="btn primary sm" onClick={() => setMobileFilterDrawerOpen(false)}>Apply</button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Rate Details & Actions Bottom Sheet */}
      {mobileDetailRate && (
        <div className="rates-mobile-sheet-backdrop" onClick={() => setMobileDetailRate(null)}>
          <div className="rates-mobile-sheet" role="dialog" aria-modal="true" aria-label="Rate details" onClick={(e) => e.stopPropagation()}>
            <div className="rates-mobile-sheet-head">
              <strong>{mobileDetailRate.carrier} · {mobileDetailRate.pol} → {mobileDetailRate.pod}</strong>
              <button type="button" className="close" onClick={() => setMobileDetailRate(null)} aria-label="Close rate details">
                <X size={14} />
              </button>
            </div>
            <div className="rates-mobile-sheet-body" style={{ fontSize: 'var(--fr8x-font-size, 13px)', gap: '6px' }}>
              <div><b>Provider:</b> {mobileDetailRate.sp || '—'}</div>
              <div><b>POR / FPOD:</b> {mobileDetailRate.por || '—'} / {mobileDetailRate.fpod || '—'}</div>
              <div><b>20DV USD:</b> {formatRateUsd(mobileDetailRate.d20)} ({mobileDetailRate.d20Type || 'Dry Std'})</div>
              <div><b>40HC USD:</b> {formatRateUsd(mobileDetailRate.h40)} ({mobileDetailRate.h40Type || 'HC'})</div>
              <div><b>Valid To:</b> {formatMobileValidDate(mobileDetailRate.valid)}</div>
              <div><b>T/T · F/T:</b> {mobileDetailRate.tt || '—'} · {mobileDetailRate.ft || '—'}</div>
              <div><b>Type:</b> {mobileDetailRate.rateType || 'Spot'}</div>
              <div><b>Routing:</b> {mobileDetailRate.route || '—'}</div>
              <div><b>Remarks:</b> {mobileDetailRate.remarks || mobileDetailRate.remark || '—'}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '8px' }}>
                <button type="button" className="btn secondary sm" onClick={() => { toggleFavoriteRate(mobileDetailRate.id); }}>
                  <Star size={12} fill={favoriteRateIdSet.has(mobileDetailRate.id) ? '#f59e0b' : 'none'} /> {favoriteRateIdSet.has(mobileDetailRate.id) ? 'Favorited' : 'Favorite'}
                </button>
                <button type="button" className="btn secondary sm" onClick={() => { toggleSaveRate(mobileDetailRate.id); }}>
                  <Bookmark size={12} fill={savedRateIdSet.has(mobileDetailRate.id) ? 'currentColor' : 'none'} /> {savedRateIdSet.has(mobileDetailRate.id) ? 'Saved' : 'Save'}
                </button>
                <button type="button" className="btn secondary sm" onClick={() => { setTagModalRate(mobileDetailRate); setMobileDetailRate(null); }}>
                  <Tag size={12} /> Manage Tags
                </button>
                <button type="button" className="btn secondary sm" onClick={() => { handleCopyQuote(mobileDetailRate, allAvailableRates.indexOf(mobileDetailRate)); }}>
                  <Copy size={12} /> Copy Quote
                </button>
                <button type="button" className="btn secondary sm" onClick={() => { handleOpenEmailModal(mobileDetailRate); setMobileDetailRate(null); }}>
                  <Mail size={12} /> Email Quote
                </button>
                <button type="button" className="btn secondary sm" onClick={() => { handleToggleCompare(mobileDetailRate.id); }}>
                  <ArrowRightLeft size={12} /> {comparedRateIds.includes(mobileDetailRate.id) ? 'Remove Compare' : 'Compare'}
                </button>
                <button type="button" className="btn primary sm" style={{ gridColumn: '1 / -1' }} onClick={() => { setSelectedRateDetail(mobileDetailRate); setMobileDetailRate(null); }}>
                  Open Full Dossier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Accessible Delete Confirmation Modal (replaces native window.confirm) */}
      <Modal
        isOpen={Boolean(confirmDeleteState)}
        onClose={() => { if (!isDeletingRate) setConfirmDeleteState(null); }}
        title={confirmDeleteState?.type === 'clearAll' ? 'Clear all custom i-Rates?' : 'Delete freight rate?'}
        maxWidth="440px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.5 }}>
          {confirmDeleteState?.type === 'clearAll' ? (
            <p style={{ margin: 0 }}>
              Permanently remove all <strong>{myRates.length}</strong> custom i-Rates from your inventory? This action cannot be undone.
            </p>
          ) : confirmDeleteState?.type === 'single' ? (
            <p style={{ margin: 0 }}>
              Delete rate <strong>{confirmDeleteState.rate.id}</strong> ({confirmDeleteState.rate.carrier}: <strong>{confirmDeleteState.rate.pol}</strong> → <strong>{confirmDeleteState.rate.pod}</strong>)?
            </p>
          ) : null}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
            <button
              type="button"
              className="btn secondary sm"
              disabled={isDeletingRate}
              onClick={() => setConfirmDeleteState(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn danger sm"
              disabled={isDeletingRate}
              onClick={async () => {
                if (!confirmDeleteState || isDeletingRate) return;
                setIsDeletingRate(true);
                try {
                  if (confirmDeleteState.type === 'clearAll') {
                    clearAllMyRates();
                    handleClearForm();
                    setConfirmDeleteState(null);
                  } else {
                    const target = confirmDeleteState.rate;
                    const ok = await deleteMyRate(target.id);
                    if (ok) {
                      if (editingRateId === target.id) handleClearForm();
                      setConfirmDeleteState(null);
                    }
                  }
                } finally {
                  setIsDeletingRate(false);
                }
              }}
            >
              {isDeletingRate ? 'Deleting…' : confirmDeleteState?.type === 'clearAll' ? 'Clear All' : 'Delete Rate'}
            </button>
          </div>
        </div>
      </Modal>
      </div>
    </div>
  );
}
