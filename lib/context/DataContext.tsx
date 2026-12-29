'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import {
  FeedPost,
  PostComment,
  CommentReply,
  NestedReply,
  JobPost,
  NexusTopic,
  CompanyReview,
  BlacklistCase,
  BlacklistDispute,
  Auction,
  SubmittedBid,
  BidEvidenceDocket,
  RateItem,
  RateVersion,
  ContainerEquipmentRow,
  PostReport,
  AppNotification,
  LocationMasterItem,
  CarrierMasterItem,
  EquipmentMasterItem,
  CommodityMasterItem,
  IncotermMasterItem,
  TaxSACMasterItem,
} from '@/lib/types';
import {
  MASTER_LOCATIONS,
  MASTER_CARRIERS,
  MASTER_EQUIPMENT,
  MASTER_COMMODITIES,
  MASTER_INCOTERMS,
  MASTER_TAX_SAC,
} from '@/lib/utils';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import {
  postDbService,
  auctionDbService,
  rateDbService,
  notificationDbService,
} from '@/lib/supabase/db';
import { createClient } from '@/lib/supabase/client';
import { eventBus } from '@/lib/intelligence/events';
import { presenceService } from '@/lib/presence/presenceService';
import { useNetwork } from './NetworkContext';
import {
  getCachedMasterData,
  setCachedMasterData,
  saveDraft,
  getDraft,
  deleteDraft,
  recordRecentlyViewed,
  getRecentlyViewed,
} from '@/lib/cache/indexedDBCache';
import { CONNECTIONS_CHANGED_EVENT, syncConnectionsFromServer, getClientAuthHeaders } from '@/lib/connections';
import { HardenedRealtimeManager } from '@/lib/supabase/realtime';
import { FR8XLiveSyncEngine } from '@/lib/sync/FR8XLiveSyncEngine';
import { resolveAuctionLifecycleStatus } from '@/lib/auctions/lifecycle';

// Supabase DBMS Bridge Functions replacing legacy Firestore helpers
const upsertPostInDB = (post: Partial<FeedPost>) => postDbService.upsertPost(post);
const deletePostInDB = (id: string) => postDbService.deletePost(id);
const upsertRateInDB = (rate: Partial<RateItem>) => rateDbService.upsertRate(rate);
const deleteRateInDB = (id: string) => rateDbService.deleteRate(id);
const batchUpdateRatesInDB = async (items: { id: string; updates: Partial<RateItem> }[]) => {
  for (const item of items) {
    await rateDbService.upsertRate({ id: item.id, ...item.updates });
  }
};
const batchUpsertRatesInDB = async (rates: RateItem[]) => {
  for (const r of rates) {
    await rateDbService.upsertRate(r);
  }
};
const upsertJobInDB = async (job: JobPost) => {
  fetch('/api/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(job) }).catch(() => {});
};
const deleteJobInDB = async (id: string) => {
  fetch(`/api/jobs?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
};
const deleteNexusTopicInDB = async (id: string) => {
  fetch(`/api/nexus?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
};
const upsertReviewInDB = async (review: CompanyReview) => {
  fetch('/api/nexus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'review', ...review }) }).catch(() => {});
};
const upsertBlacklistCaseInDB = async (bCase: BlacklistCase) => {
  fetch('/api/nexus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'case', ...bCase }) }).catch(() => {});
};

// Clean Datasets — Production strict mode: only real, verified, user-created data is presented
const SEED_NOTIFICATIONS: AppNotification[] = [];
const SEED_POSTS: FeedPost[] = [];
const SEED_JOBS: JobPost[] = [];
const SEED_TOPICS: NexusTopic[] = [];
const SEED_REVIEWS: CompanyReview[] = [];
const SEED_BLACKLIST: BlacklistCase[] = [];
const SEED_AUCTIONS: Auction[] = [];
const SEED_RATES: RateItem[] = [];

// Identifiers of previous dummy seed data to strip from local client caches
const DUMMY_AUCTION_IDS = new Set([
  'RA-2026-0842', 'GB-2026-0311', 'RA-2026-0901', 'RA-2026-0788', 'RA-2026-0940', 'RA-2026-0955', 'RA-2026-0843'
]);

const DUMMY_AUCTION_TITLES = new Set([
  'Automotive Parts FCL - Mumbai to Rotterdam Direct',
  'Industrial Heavy Machinery - Nhava Sheva to Antwerp',
  'Chemical Specialty Resins - Chennai to Hamburg',
  'Consumer Electronics FCL - Mundra to Jebel Ali',
  'Solar PV Modules & Inverters - Pipavav to Singapore',
  'Organic Cotton Garments - Shanghai to Nhava Sheva',
  'Mumbai → Rotterdam | FCL Export Auto Parts',
  'Shanghai → Jebel Ali | Solar Modules Equipment',
  'Nhava Sheva → Antwerp | Open General Bidding'
]);

const DUMMY_RATE_IDS = new Set([
  'RT-884210', 'RT-992144', 'RT-773190', 'RT-662810', 'RT-551940', 'RT-448201', 'RT-339105', 'RT-227490',
  'RT-000001', 'RT-000002', 'RT-000003', 'RT-000004', 'RT-000005', 'RT-000006', 'RT-000007', 'RT-000008',
  'IRT-901234', 'RT-773322'
]);

const DUMMY_RATE_PROVIDERS = new Set([
  'Hapag-Lloyd Ocean', 'Maersk Line Direct', 'CMA CGM India Direct', 'Mediterranean Shipping Company',
  'Mediterranean Shipping', 'Ocean Network Express', 'COSCO Shipping Lines', 'Evergreen Marine Corp',
  'Yang Ming Marine', 'Atlas Logistics Self-Posted', 'OceanLine Logistics Global', 'Seaway Freight International',
  'Hapag Global Express'
]);

const DUMMY_TOPIC_IDS = new Set(['top-1', 'top-2', 'nt-1', 'nt-2']);
const DUMMY_TOPIC_TITLES = new Set([
  'Port congestion: practical routing alternatives via Colombo and Salalah',
  'What is reasonable detention-free time for Antwerp and Rotterdam imports?'
]);

const DUMMY_REVIEW_IDS = new Set(['cr-1', 'cr-2', 'cr-3', 'cr-4']);
const DUMMY_REVIEW_COMPANIES = new Set([
  'Apex Logistics', 'Starlight Shippers', 'Pacific Gateway Logistics',
  'Rotterdam Freight NV', 'Indo Ocean Lines', 'Blue Anchor Line', 'Trans-World Shipping'
]);

const DUMMY_CASE_IDS = new Set(['bl-1', 'bl-2', 'bl-3', 'case-1', 'case-2', 'case-3', 'BL-2026-004']);
const DUMMY_BLACKLIST_COMPANIES = new Set([
  'OceanStar Maritime Forwarding Ltd.', 'Orbit Freight Services Ltd.',
  'SwiftLine Carriers International', 'Apex Cargo Movers'
]);

const DUMMY_JOB_IDS = new Set(['j1', 'j2', 'j3', 'j4', 'job-1', 'job-2', 'job-3', 'job-4']);
const DUMMY_JOB_TITLES = new Set([
  'Senior Freight Pricing Analyst',
  'Trade Lane Manager (Middle East & Europe)',
  'Trade Lane Manager',
  'Customer Success & Procurement Lead',
  'Ocean Freight Operations Executive'
]);

function canViewSharedContent(
  item: { visibility?: string; visibleTo?: string[]; ownerUid?: string; authorUid?: string; createdBy?: string; isPublished?: boolean; isHidden?: boolean; status?: string },
  viewerUid?: string
): boolean {
  const ownerUid = item.ownerUid || item.authorUid || item.createdBy;
  if (viewerUid && ownerUid === viewerUid) return true;
  if (item.isHidden || item.isPublished === false || ['hidden', 'deleted', 'draft', 'suspended', 'inactive', 'private', 'archived'].includes(String(item.status || '').toLowerCase())) return false;
  if (item.visibility === 'private') return false;
  if (item.visibility === 'restricted') return Boolean(viewerUid && item.visibleTo?.some((uid) => uid.toLowerCase() === viewerUid.toLowerCase()));
  return !item.visibility || item.visibility === 'public';
}

const userScopedStorageKey = (key: string, uid?: string) => uid && uid !== 'guest' ? `${key}_${uid}` : key;

function canViewPrivateCase(item: BlacklistCase, viewerUid?: string, role?: string): boolean {
  return role === 'super_admin' || Boolean(viewerUid && item.reporterUid === viewerUid);
}

const DUMMY_NOTIFICATION_IDS = new Set(['notif-1', 'notif-2', 'notif-3', 'notif-4', 'notif-5', 'notif-6']);

const DUMMY_PERSONAS = new Set([
  'Priya Nair', 'Sarah Lewis', 'Elena Rostova', 'Kiran Mehta',
  'Vikram Patel', 'Rajesh Sharma', 'Michael Zhang', 'Carlos Mendez', 'Carlos Mendoza',
  'Ananya Deshmukh', 'Ahmed Al-Mansoor', 'Hannah Schmidt', 'Kenji Tanaka',
  'Sophie Dubois', 'Fatima Zahra', 'Viktor Lindqvist', 'Amara Okafor', 'Li Wei Chen',
  'Lucas Silva', 'Dmitri Pavlov', 'Yasmin Khan', 'Zoe Christensen', 'David Chen',
  'Capt. Sunil Deshmukh', 'Alex Van Der Meer', 'Kavita Reddy', 'Hans Gruber',
  'Meera Joshi', 'Amit Singhania', 'Robert Taylor'
]);

export function isDummyAuction(a: any): boolean {
  if (!a) return false;
  const id = String(a.id || '');
  const title = String(a.title || '');
  const creator = String(a.creatorName || '');
  return DUMMY_AUCTION_IDS.has(id) || DUMMY_AUCTION_TITLES.has(title) || DUMMY_PERSONAS.has(creator);
}

export function isDummyRate(r: any): boolean {
  if (!r) return false;
  const id = String(r.id || '');
  const sp = String(r.sp || '');
  if (r.isSelfPosted && r.ownerUid && !DUMMY_RATE_IDS.has(id)) return false;
  return DUMMY_RATE_IDS.has(id) || (DUMMY_RATE_PROVIDERS.has(sp) && !r.isSelfPosted);
}

export function isDummyNexusTopic(t: any): boolean {
  if (!t) return false;
  const id = String(t.id || '');
  const title = String(t.title || '');
  const author = String(t.author || '');
  return DUMMY_TOPIC_IDS.has(id) || DUMMY_TOPIC_TITLES.has(title) || DUMMY_PERSONAS.has(author);
}

export function isDummyCompanyReview(r: any): boolean {
  if (!r) return false;
  const id = String(r.id || '');
  const company = String(r.companyName || '');
  return DUMMY_REVIEW_IDS.has(id) || DUMMY_REVIEW_COMPANIES.has(company);
}

export function isDummyBlacklistCase(c: any): boolean {
  if (!c) return false;
  const id = String(c.id || '');
  const company = String(c.companyName || '');
  return DUMMY_CASE_IDS.has(id) || DUMMY_BLACKLIST_COMPANIES.has(company);
}

export function isDummyJob(j: any): boolean {
  if (!j) return false;
  const id = String(j.id || '');
  const title = String(j.title || '');
  const poster = String(j.postedBy || '');
  return DUMMY_JOB_IDS.has(id) || DUMMY_JOB_TITLES.has(title) || DUMMY_PERSONAS.has(poster);
}

export function isDummyNotification(n: any): boolean {
  if (!n) return false;
  const id = String(n.id || '');
  const relId = String(n.relatedId || '');
  return DUMMY_NOTIFICATION_IDS.has(id) || DUMMY_AUCTION_IDS.has(relId) || DUMMY_RATE_IDS.has(relId);
}

interface DataContextType {
  // Feeds
  posts: FeedPost[];
  addPost: (text: string, postType?: FeedPost['postType'], visibility?: FeedPost['visibility']) => void;
  editPost: (postId: string | number, newText: string) => void;
  deletePost: (postId: string | number) => void;
  toggleHidePost: (postId: string | number) => void;
  reactPost: (postId: string | number, reaction: 'like' | 'dis') => void;
  togglePostSupport: (postId: string | number) => void;
  togglePostCritique: (postId: string | number) => void;
  togglePostAmplify: (postId: string | number) => void;
  savePost: (postId: string | number) => void;
  reportTarget: (
    targetId: string,
    targetType: PostReport['targetType'],
    category: PostReport['category'],
    description: string
  ) => PostReport;
  reports: PostReport[];
  // Threaded Comments
  addComment: (postId: string | number, text: string) => void;
  addReply: (postId: string | number, commentId: string, text: string) => void;
  addNestedReply: (postId: string | number, commentId: string, parentReplyId: string, text: string) => void;
  reactComment: (postId: string | number, commentId: string, reaction: 'like' | 'dis') => void;
  reactReply: (postId: string | number, commentId: string, replyId: string, reaction: 'like' | 'dis') => void;
  // Jobs
  jobs: JobPost[];
  addJob: (jobData: Omit<JobPost, 'id' | 'postedDate' | 'postedBy' | 'isOwner' | 'status'> & Partial<JobPost>) => void;
  deleteJob: (jobId: string) => void;
  verifyJobPayment: (jobId: string, verifiedBy?: string) => void;
  // Nexus
  topics: NexusTopic[];
  addTopic: (title: string, category: string, text: string, visibility?: NexusTopic['visibility']) => void;
  updateTopic: (topicId: string, title: string, category: string, text: string) => void;
  deleteTopic: (topicId: string) => void;
  addTopicReply: (topicId: string, text: string) => void;
  deleteTopicReply: (topicId: string, replyId: string) => void;
  reactTopic: (topicId: string, reaction: 'like' | 'dis') => void;
  reactTopicReply: (topicId: string, replyId: string, reaction: 'like' | 'dis') => void;
  reviews: CompanyReview[];
  addReview: (companyName: string, location: string, rating: number, text: string) => void;
  updateReviewRemark: (companyId: string, remarkId: string, rating: number, text: string) => void;
  reactReviewRemark: (companyId: string, reviewId: string, action: 'like' | 'dis') => void;
  cases: BlacklistCase[];
  addCase: (caseData: Omit<BlacklistCase, 'id' | 'reportedDate' | 'status' | 'reporter' | 'reporterUid'>) => void;
  agreeCase: (caseId: string) => void;
  disputeCase: (caseId: string, text: string, evidenceDoc?: string) => void;
  // Auctions
  auctions: Auction[];
  addAuction: (auctionData: Partial<Auction>) => string;
  updateAuctionStatus: (auctionId: string, status: Auction['status']) => void;
  cancelAuction: (auctionId: string) => Promise<boolean>;
  verifyAuctionPayment: (auctionId: string, verifiedBy?: string) => void;
  submitBid: (input: {
    auctionId: string;
    charges: SubmittedBid['charges'];
    grandTotalUSD: number;
    evidenceMetadata?: Partial<BidEvidenceDocket>;
    bidId: string;
    rank: number;
    bidsCount: number;
    submittedAt?: string;
  }) => boolean;
  mySubmittedBids: SubmittedBid[];
  // Rates
  rates: RateItem[];
  myRates: RateItem[];
  hasMoreRates: boolean;
  isLoadingMoreRates: boolean;
  loadMoreRates: () => Promise<void>;
  addMyRate: (rateData: Omit<RateItem, 'id' | 'isOwner' | 'sp'>) => Promise<boolean>;
  updateMyRate: (rateId: string, updates: Partial<RateItem>) => Promise<boolean>;
  deleteMyRate: (rateId: string) => Promise<boolean> | void;
  clearAllMyRates: () => void;
  bulkImportRates: (importedRates: Partial<RateItem>[], sourceFile?: File | null) => Promise<{ count: number; errors: string[] }>;
  bulkUpdateRates: (rateIds: string[], updates: Partial<RateItem>, adjustmentPercentage?: number) => Promise<void>;
  // Notifications
  notifications: AppNotification[];
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  clearNotification: (notifId: string) => void;
  clearAllNotifications: () => void;
  // Master Data
  masterLocations: LocationMasterItem[];
  masterCarriers: CarrierMasterItem[];
  masterEquipment: EquipmentMasterItem[];
  masterCommodities: CommodityMasterItem[];
  masterIncoterms: IncotermMasterItem[];
  masterTaxCodes: TaxSACMasterItem[];
  // Loading & Hydration State for Progressive Response & Skeleton Screens
  isLoading: boolean;
  isHydrated: boolean;
  // Offline Drafts & Recently Viewed (Low-Bandwidth / Offline-First)
  saveDraftAction: (id: string, type: 'auction' | 'rate' | 'post' | 'shipment', data: any) => Promise<void>;
  getDraftAction: <T = any>(id: string) => Promise<T | null>;
  deleteDraftAction: (id: string) => Promise<void>;
  recordRecentAction: (id: string, type: 'shipment' | 'auction' | 'quotation' | 'rate', title: string, summary?: string) => Promise<void>;
  getRecentlyViewedAction: (type?: 'shipment' | 'auction' | 'quotation' | 'rate', limitCount?: number) => Promise<Array<{ id: string; type: string; title: string; summary?: string; viewedAt: number }>>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user, bidPostingFee } = useAuth();
  const { toast } = useToast();
  const { isLowBandwidth, recommendedBatchSize, queueAction } = useNetwork();

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [jobs, setJobs] = useState<JobPost[]>([]);
  const [topics, setTopics] = useState<NexusTopic[]>([]);
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [cases, setCases] = useState<BlacklistCase[]>([]);
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [reports, setReports] = useState<PostReport[]>([]);
  const [rates, setRates] = useState<RateItem[]>([]);
  const [myRates, setMyRates] = useState<RateItem[]>([]);
  const [hasMoreRates, setHasMoreRates] = useState(false);
  const [isLoadingMoreRates, setIsLoadingMoreRates] = useState(false);
  const [nextRateOffset, setNextRateOffset] = useState(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  useEffect(() => {
    // Shared browser caches can outlive an account switch. Drop records the
    // current viewer is not allowed to see before the next server refresh.
    setPosts((items) => items.filter((item) => canViewSharedContent(item, user?.uid)));
    setTopics((items) => items.filter((item) => canViewSharedContent(item, user?.uid)));
    setRates((items) => items.filter((item) => canViewSharedContent(item, user?.uid)));
    setMyRates((items) => items.filter((item) => item.ownerUid === user?.uid));
    setCases((items) => items.filter((item) => canViewPrivateCase(item, user?.uid, user?.role)));
  }, [user?.uid, user?.role]);

  const persistNexusTopic = async (topic: NexusTopic, successMessage?: string) => {
    try {
      const response = await fetch('/api/nexus', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...getClientAuthHeaders(user.uid) },
        body: JSON.stringify({ type: 'topic', topic }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        if (successMessage) {
          setTopics((previous) => {
            const next = previous.filter((item) => item.id !== topic.id);
            try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
            return next;
          });
        }
        toast(result?.error || 'Nexus could not save this topic. Please try again.');
        return;
      }
      if (successMessage) toast(successMessage);
    } catch {
      toast('Nexus is unavailable. The topic was not shared with other users.');
    }
  };

  // Master Data States with Live Synchronizer
  const [masterLocations, setMasterLocations] = useState<LocationMasterItem[]>(MASTER_LOCATIONS);
  const [masterCarriers, setMasterCarriers] = useState<CarrierMasterItem[]>(MASTER_CARRIERS);
  const [masterEquipment, setMasterEquipment] = useState<EquipmentMasterItem[]>(MASTER_EQUIPMENT);
  const [masterCommodities, setMasterCommodities] = useState<CommodityMasterItem[]>(MASTER_COMMODITIES);
  const [masterIncoterms, setMasterIncoterms] = useState<IncotermMasterItem[]>(MASTER_INCOTERMS);
  const [masterTaxCodes, setMasterTaxCodes] = useState<TaxSACMasterItem[]>(MASTER_TAX_SAC);

  // Presence heartbeat lifecycle
  useEffect(() => {
    if (user?.uid) {
      presenceService.initialize(user.uid);
    }
    return () => {
      presenceService.cleanup();
    };
  }, [user?.uid]);

  // SWR Data Synchronization: Non-sensitive local cache -> Live Firestore revalidation
  useEffect(() => {
    let isMounted = true;

    // 0. Hydrate Master Logistics Data from IndexedDB cache (0ms instant access)
    if (typeof window !== 'undefined') {
      getCachedMasterData<LocationMasterItem[]>('master_locations').then((locs) => {
        if (locs && Array.isArray(locs) && locs.length > 0 && isMounted) setMasterLocations(locs);
        else setCachedMasterData('master_locations', MASTER_LOCATIONS);
      }).catch(() => {});

      getCachedMasterData<CarrierMasterItem[]>('master_carriers').then((cars) => {
        if (cars && Array.isArray(cars) && cars.length > 0 && isMounted) setMasterCarriers(cars);
        else setCachedMasterData('master_carriers', MASTER_CARRIERS);
      }).catch(() => {});

      getCachedMasterData<EquipmentMasterItem[]>('master_equipment').then((eq) => {
        if (eq && Array.isArray(eq) && eq.length > 0 && isMounted) setMasterEquipment(eq);
        else setCachedMasterData('master_equipment', MASTER_EQUIPMENT);
      }).catch(() => {});

      getCachedMasterData<CommodityMasterItem[]>('master_commodities').then((com) => {
        if (com && Array.isArray(com) && com.length > 0 && isMounted) setMasterCommodities(com);
        else setCachedMasterData('master_commodities', MASTER_COMMODITIES);
      }).catch(() => {});
    }

    // 1. Instant paint from non-sensitive local cache (0ms paint for offline / slow connections)
    try {
      const savedTopics = localStorage.getItem('fr8x_nexus_topics');
      if (savedTopics) {
        try {
          const parsed = JSON.parse(savedTopics);
          if (Array.isArray(parsed)) {
            const cleanTopics = parsed.filter((t: NexusTopic) => !isDummyNexusTopic(t) && canViewSharedContent(t, user?.uid));
            setTopics(cleanTopics);
            localStorage.setItem('fr8x_nexus_topics', JSON.stringify(cleanTopics));
          }
        } catch {}
      } else {
        setTopics([]);
      }

      const savedReviews = localStorage.getItem('fr8x_nexus_reviews');
      if (savedReviews) {
        try {
          const parsed = JSON.parse(savedReviews);
          if (Array.isArray(parsed)) {
            const cleanReviews = parsed.filter((r: any) => !isDummyCompanyReview(r));
            setReviews(cleanReviews);
            localStorage.setItem('fr8x_nexus_reviews', JSON.stringify(cleanReviews));
          }
        } catch {}
      } else {
        setReviews([]);
      }

      const savedCases = localStorage.getItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid));
      if (savedCases) {
        try {
          const parsed = JSON.parse(savedCases);
          if (Array.isArray(parsed)) {
            const cleanCases = parsed.filter((c: BlacklistCase) => !isDummyBlacklistCase(c) && canViewPrivateCase(c, user?.uid, user?.role));
            setCases(cleanCases);
            localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(cleanCases));
          }
        } catch {}
      } else {
        setCases([]);
      }

      const savedPosts = localStorage.getItem('fr8x_feed_posts');
      if (savedPosts) {
        try {
          const parsed = JSON.parse(savedPosts);
          if (Array.isArray(parsed)) {
            const realPosts = parsed.filter((p: any) => {
              const id = String(p.id || '');
              const author = String(p.author || '');
              const isDummyId = /^post-(?:[1-9]|1[0-9]|2[0-2])$/.test(id);
              const isDummyAuthor = DUMMY_PERSONAS.has(author);
              return !isDummyId && !isDummyAuthor && canViewSharedContent(p, user?.uid);
            });
            setPosts(realPosts);
            localStorage.setItem('fr8x_feed_posts', JSON.stringify(realPosts));
          }
        } catch {}
      } else {
        setPosts([]);
      }

      const savedJobs = localStorage.getItem('fr8x_jobs');
      if (savedJobs) {
        try {
          const parsed = JSON.parse(savedJobs);
          if (Array.isArray(parsed)) {
            const cleanJobs = parsed.filter((j: any) => !isDummyJob(j));
            setJobs(cleanJobs);
            localStorage.setItem('fr8x_jobs', JSON.stringify(cleanJobs));
          }
        } catch {}
      } else {
        setJobs([]);
      }

      const savedAuctions = localStorage.getItem('fr8x_auctions');
      if (savedAuctions) {
        try {
          const parsed = JSON.parse(savedAuctions);
          if (Array.isArray(parsed)) {
            const cleanAuctions = parsed.filter((a: any) => !isDummyAuction(a));
            setAuctions(cleanAuctions);
            localStorage.setItem('fr8x_auctions', JSON.stringify(cleanAuctions));
          }
        } catch {}
      } else {
        setAuctions([]);
      }

      const savedRates = localStorage.getItem('fr8x_rates');
      if (savedRates) {
        try {
          const parsed = JSON.parse(savedRates);
          if (Array.isArray(parsed)) {
            const cleanRates = parsed.filter((r: RateItem) => !isDummyRate(r) && canViewSharedContent(r, user?.uid));
            setRates(cleanRates);
            localStorage.setItem('fr8x_rates', JSON.stringify(cleanRates));
          }
        } catch {}
      } else {
        setRates([]);
      }

      const savedMyRates = localStorage.getItem('fr8x_my_rates');
      if (savedMyRates) {
        try {
          const parsed = JSON.parse(savedMyRates);
          if (Array.isArray(parsed)) {
            const cleanMyRates = parsed.filter((r: RateItem) => !isDummyRate(r) && r.ownerUid === user?.uid);
            setMyRates(cleanMyRates);
            localStorage.setItem('fr8x_my_rates', JSON.stringify(cleanMyRates));
          }
        } catch {}
      } else {
        setMyRates([]);
      }

      const savedNotifs = localStorage.getItem(userScopedStorageKey('fr8x_notifications', user?.uid));
      if (savedNotifs) {
        try {
          const parsed = JSON.parse(savedNotifs);
          if (Array.isArray(parsed)) {
            const cleanNotifs = parsed.filter((n: any) => !isDummyNotification(n));
            setNotifications(cleanNotifs);
            localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(cleanNotifs));
          }
        } catch {}
      } else {
        setNotifications([]);
      }

      const savedReports = localStorage.getItem(userScopedStorageKey('fr8x_reports', user?.uid));
      if (savedReports) {
        try {
          const parsed = JSON.parse(savedReports);
          if (Array.isArray(parsed)) {
            setReports(parsed);
          }
        } catch {}
      }

      const savedLocs = localStorage.getItem('fr8x_gf_master_locations');
      if (savedLocs) setMasterLocations(JSON.parse(savedLocs));
      const savedCars = localStorage.getItem('fr8x_gf_master_carriers');
      if (savedCars) setMasterCarriers(JSON.parse(savedCars));
    } catch {}

    // Mark local client cache hydration complete (Principle 1 & 2)
    if (isMounted) {
      setIsHydrated(true);
      setIsLoading(false);
    }

    // 2. Adaptive revalidation against live authoritative database
    async function revalidateLiveDatabase() {
      // Guard: only query live DB when authenticated (user.uid is non-empty)
      if (!user?.uid) return;
      try {
        const activeUid = user.uid;
        const authHeaders: Record<string, string> = {
          'x-fr8x-user-uid': activeUid,
          'x-fr8x-session': activeUid,
        };

        // Fetch feed posts immediately (primary UI surface)
        fetch('/api/feed', { headers: authHeaders })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!isMounted) return;
              if (data?.success && Array.isArray(data.posts)) {
              const apiPosts = data.posts.filter((p: FeedPost) => {
                const id = String(p.id || '');
                const author = String(p.author || '');
                return !/^post-(?:[1-9]|1[0-9]|2[0-2])$/.test(id) && !DUMMY_PERSONAS.has(author);
              });
              setPosts((prev) => {
                const map = new Map<string, FeedPost>();
                prev.filter((p) => !/^post-(?:[1-9]|1[0-9]|2[0-2])$/.test(String(p.id)) && !DUMMY_PERSONAS.has(String(p.author)) && canViewSharedContent(p, user?.uid))
                  .forEach((p) => map.set(String(p.id), p));
                apiPosts.forEach((p: FeedPost) => map.set(String(p.id), p));
                const merged = Array.from(map.values());
                try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(merged)); } catch {}
                return merged;
              });
            }
          })
          .catch(() => {});

        // Stagger secondary data queries (auctions, rates, jobs, nexus) to keep 500kbps-1mbps connections blazing fast
        const fetchSecondary = async () => {
          if (!isMounted) return;

          // Sync Reverse Auctions across devices
          fetch('/api/auctions?limit=50&offset=0', { headers: authHeaders })
            .then((res) => res.json())
            .then((data) => {
              if (data?.success && Array.isArray(data.auctions)) {
                const apiAuctions = data.auctions.filter((a: Auction) => !isDummyAuction(a));
                setAuctions((prev) => {
                  const merged = new Map<string, Auction>();
                  prev.filter((a) => !isDummyAuction(a)).forEach((auction: Auction) => merged.set(auction.id, auction));
                  apiAuctions.forEach((auction: Auction) => merged.set(auction.id, auction));
                  const result = Array.from(merged.values());
                  try { localStorage.setItem('fr8x_auctions', JSON.stringify(result)); } catch {}
                  return result;
                });
              }
            })
            .catch(() => {});

          fetch('/api/rates?limit=50&offset=0', { headers: authHeaders })
            .then((res) => res.json())
            .then((data) => {
              if (data?.success && Array.isArray(data.rates)) {
                const apiRates = data.rates.filter((r: RateItem) => !isDummyRate(r));
                setHasMoreRates(Boolean(data.hasMore));
                setNextRateOffset(Number(data.nextOffset) || apiRates.length);
                setRates((prev) => {
                  const merged = new Map<string, RateItem>();
                  prev.filter((r) => !isDummyRate(r) && canViewSharedContent(r, user?.uid)).forEach((r) => merged.set(r.id, r));
                  apiRates.forEach((r: RateItem) => merged.set(r.id, r));
                  const result = Array.from(merged.values());
                  try { localStorage.setItem('fr8x_rates', JSON.stringify(result)); } catch {}
                  return result;
                });
                setMyRates((prev) => {
                  const myFromApi = apiRates.filter((r: RateItem) => r.ownerUid === user?.uid);
                  const merged = new Map<string, RateItem>();
                  prev.filter((r) => !isDummyRate(r) && r.ownerUid === user?.uid).forEach((r) => merged.set(r.id, r));
                  myFromApi.forEach((r: RateItem) => merged.set(r.id, r));
                  const result = Array.from(merged.values());
                  try { localStorage.setItem('fr8x_my_rates', JSON.stringify(result)); } catch {}
                  return result;
                });
              }
            })
            .catch(() => {});


          fetch('/api/jobs', { headers: authHeaders })
            .then((res) => res.json())
            .then((data) => {
              if (data?.success && Array.isArray(data.jobs)) {
                const apiJobs = data.jobs.filter((j: JobPost) => !isDummyJob(j));
                setJobs(apiJobs);
                try { localStorage.setItem('fr8x_jobs', JSON.stringify(apiJobs)); } catch {}
              }
            })
            .catch(() => {});

          fetch('/api/nexus', { headers: authHeaders })
            .then((res) => res.json())
            .then((data) => {
              if (data?.success) {
                if (Array.isArray(data.topics)) {
                  const apiTopics = data.topics.filter((t: NexusTopic) => !isDummyNexusTopic(t));
                  setTopics((prev) => {
                    const map = new Map<string, NexusTopic>();
                    prev.filter((t) => !isDummyNexusTopic(t) && canViewSharedContent(t, user?.uid)).forEach((t) => map.set(t.id, t));
                    apiTopics.forEach((t: NexusTopic) => map.set(t.id, t));
                    const merged = Array.from(map.values());
                    try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(merged)); } catch {}
                    return merged;
                  });
                }
                if (Array.isArray(data.reviews) && data.reviews.length > 0) {
                  const apiReviews = data.reviews.filter((r: CompanyReview) => !isDummyCompanyReview(r));
                  setReviews((prev) => {
                    const map = new Map<string, CompanyReview>();
                    prev.filter((r) => !isDummyCompanyReview(r)).forEach((r) => map.set(r.id, r));
                    apiReviews.forEach((r: CompanyReview) => map.set(r.id, r));
                    const merged = Array.from(map.values());
                    try { localStorage.setItem('fr8x_nexus_reviews', JSON.stringify(merged)); } catch {}
                    return merged;
                  });
                }
                if (Array.isArray(data.cases)) {
                  const apiCases = data.cases.filter((c: BlacklistCase) => !isDummyBlacklistCase(c) && canViewPrivateCase(c, user?.uid, user?.role));
                  setCases((prev) => {
                    const map = new Map<string, BlacklistCase>();
                    prev.filter((c) => !isDummyBlacklistCase(c) && canViewPrivateCase(c, user?.uid, user?.role)).forEach((c) => map.set(c.id, c));
                    apiCases.forEach((c: BlacklistCase) => map.set(c.id, c));
                    const merged = Array.from(map.values());
                    try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(merged)); } catch {}
                    return merged;
                  });
                }
              }
            })
            .catch(() => {});

          // Fetch authoritative user notifications from database / notifications API
          if (user?.uid) {
            const authHeaders = getClientAuthHeaders(user.uid);
            fetch('/api/notifications', { headers: authHeaders, credentials: 'include' })
              .then((res) => (res.ok ? res.json() : null))
              .then((json) => {
                if (json?.success && Array.isArray(json.notifications)) {
                  setNotifications(json.notifications);
                  try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(json.notifications)); } catch {}
                } else {
                  return notificationDbService.getNotifications(user.uid);
                }
              })
              .then((dbNotifs) => {
                if (Array.isArray(dbNotifs) && dbNotifs.length > 0) {
                  const mapped: AppNotification[] = dbNotifs.map((n: any) => ({
                    id: String(n.id),
                    title: n.title || 'Notification',
                    desc: n.description || n.message || '',
                    time: n.created_at ? new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now',
                    createdAt: n.created_at || new Date().toISOString(),
                    read: Boolean(n.read),
                    type: (n.type as any) || 'network',
                    category: (n.category as any) || 'platform',
                    targetUrl: n.target_url || n.link || undefined,
                    relatedId: n.related_id || undefined,
                    actionLabel: n.metadata?.actionLabel || (n.type?.includes('connection') ? 'Review Request' : undefined),
                  }));
                  setNotifications(mapped);
                  try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(mapped)); } catch {}
                }
              })
              .catch(() => {});
          }
        };

        // Defer secondary queries by 1200ms to keep initial paint and login completely unblocked
        setTimeout(fetchSecondary, isLowBandwidth ? 2000 : 1200);
      } catch (err) {
        console.warn('[DataContext] SWR fallback active:', err);
      }
    }

    revalidateLiveDatabase();

    return () => {
      isMounted = false;
    };
  }, [user?.uid, user?.role, isLowBandwidth]);

  // Active DBMS Notifications synchronization
  const refreshNotifications = useCallback(async () => {
    if (!user?.uid) return;
    const authHeaders = getClientAuthHeaders(user.uid);
    try {
      const res = await fetch('/api/notifications', { headers: authHeaders, credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.notifications)) {
          setNotifications(json.notifications);
          try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(json.notifications)); } catch {}
          return;
        }
      }
    } catch {}

    // Direct fallback to notificationDbService
    try {
      const dbNotifs = await notificationDbService.getNotifications(user.uid);
      if (Array.isArray(dbNotifs)) {
        const mapped: AppNotification[] = dbNotifs.map((n: any) => ({
          id: String(n.id),
          title: n.title || 'Notification',
          desc: n.description || n.message || '',
          time: n.created_at ? new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now',
          createdAt: n.created_at || new Date().toISOString(),
          read: Boolean(n.read),
          type: n.type || 'system',
          category: n.category || 'system',
          targetUrl: n.target_url || n.link || undefined,
          relatedId: n.related_id || undefined,
          actionLabel: n.metadata?.actionLabel,
        }));
        setNotifications(mapped);
        try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(mapped)); } catch {}
      }
    } catch {}
  }, [user?.uid]);

  // Periodic and event-driven notifications synchronization
  useEffect(() => {
    if (!user?.uid) return;

    let isSubscribed = true;

    // Initial background sync once on mount
    syncConnectionsFromServer(user.uid);
    refreshNotifications();

    let lastFocusSync = 0;
    const handleFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastFocusSync >= 45000) {
          lastFocusSync = now;
          refreshNotifications();
          syncConnectionsFromServer(user.uid);
        }
      }
    };

    window.addEventListener('focus', handleFocusOrVisible);
    window.addEventListener('visibilitychange', handleFocusOrVisible);
    window.addEventListener(CONNECTIONS_CHANGED_EVENT, refreshNotifications);
    window.addEventListener('fr8x_refresh_notifications', refreshNotifications);

    // Background sync: poll DBMS every 45 seconds when tab is active (conserves edge worker function quotas)
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        refreshNotifications();
      }
    }, 45000);

    return () => {
      isSubscribed = false;
      window.removeEventListener('focus', handleFocusOrVisible);
      window.removeEventListener('visibilitychange', handleFocusOrVisible);
      window.removeEventListener(CONNECTIONS_CHANGED_EVENT, refreshNotifications);
      window.removeEventListener('fr8x_refresh_notifications', refreshNotifications);
      clearInterval(interval);
    };
  }, [user?.uid, refreshNotifications]);

  // FR8X LiveSync Engine: unified, zero-polling Realtime sync for feeds, rates, jobs, and nexus.
  // Uses a single shared WebSocket channel, 600ms event coalescing, visibility gating,
  // and bounded API refreshes so updates arrive reliably without impacting server load.
  useEffect(() => {
    if (!user?.uid) {
      // Clear in-memory workspace state immediately on logout so a new login never sees stale data.
      setPosts([]);
      setRates([]);
      setMyRates([]);
      setJobs([]);
      setTopics([]);
      setReviews([]);
      setCases([]);
      setNotifications([]);
      setAuctions([]);
      return;
    }

    const activeUid = user.uid;
    const authHeaders = () => getClientAuthHeaders(activeUid);

    const syncFeeds = async () => {
      const res = await fetch('/api/feed', { credentials: 'include', cache: 'no-store', headers: authHeaders() });
      const data = res.ok ? await res.json() : null;
      if (data?.success && Array.isArray(data.posts)) {
        const apiPosts = data.posts.filter((p: FeedPost) => {
          const id = String(p.id || '');
          const author = String(p.author || '');
          return !/^post-(?:[1-9]|1[0-9]|2[0-2])$/.test(id) && !DUMMY_PERSONAS.has(author);
        });
        setPosts((prev) => {
          const map = new Map<string, FeedPost>();
          prev
            .filter((p) => !/^post-(?:[1-9]|1[0-9]|2[0-2])$/.test(String(p.id)) && !DUMMY_PERSONAS.has(String(p.author)) && canViewSharedContent(p, activeUid))
            .forEach((p) => map.set(String(p.id), p));
          apiPosts.forEach((p: FeedPost) => map.set(String(p.id), p));
          const merged = Array.from(map.values());
          try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(merged)); } catch {}
          return merged;
        });
      }
    };

    const syncRates = async () => {
      const res = await fetch('/api/rates?limit=50&offset=0', { credentials: 'include', cache: 'no-store', headers: authHeaders() });
      const data = res.ok ? await res.json() : null;
      if (data?.success && Array.isArray(data.rates)) {
        const apiRates = data.rates.filter((r: RateItem) => !isDummyRate(r));
        setHasMoreRates(Boolean(data.hasMore));
        setNextRateOffset(Number(data.nextOffset) || apiRates.length);
        setRates((prev) => {
          const merged = new Map<string, RateItem>();
          prev.filter((r) => !isDummyRate(r) && canViewSharedContent(r, activeUid)).forEach((r) => merged.set(r.id, r));
          apiRates.forEach((r: RateItem) => merged.set(r.id, r));
          const result = Array.from(merged.values());
          try { localStorage.setItem('fr8x_rates', JSON.stringify(result)); } catch {}
          return result;
        });
        setMyRates((prev) => {
          const myFromApi = apiRates.filter((r: RateItem) => r.ownerUid === activeUid);
          const merged = new Map<string, RateItem>();
          prev.filter((r) => !isDummyRate(r) && r.ownerUid === activeUid).forEach((r) => merged.set(r.id, r));
          myFromApi.forEach((r: RateItem) => merged.set(r.id, r));
          const result = Array.from(merged.values());
          try { localStorage.setItem('fr8x_my_rates', JSON.stringify(result)); } catch {}
          return result;
        });
      }
    };

    const syncJobs = async () => {
      const response = await fetch('/api/jobs', { credentials: 'include', cache: 'no-store', headers: authHeaders() });
      const result = response.ok ? await response.json() : null;
      if (result?.success && Array.isArray(result.jobs)) {
        const freshJobs = result.jobs.filter((job: JobPost) => !isDummyJob(job));
        setJobs(freshJobs);
        try { localStorage.setItem('fr8x_jobs', JSON.stringify(freshJobs)); } catch {}
      }
    };

    const syncNexus = async () => {
      const res = await fetch('/api/nexus', { credentials: 'include', cache: 'no-store', headers: authHeaders() });
      const data = res.ok ? await res.json() : null;
      if (data?.success) {
        if (Array.isArray(data.topics)) {
          const apiTopics = data.topics.filter((t: NexusTopic) => !isDummyNexusTopic(t));
          setTopics((prev) => {
            const map = new Map<string, NexusTopic>();
            prev.filter((t) => !isDummyNexusTopic(t) && canViewSharedContent(t, activeUid)).forEach((t) => map.set(t.id, t));
            apiTopics.forEach((t: NexusTopic) => map.set(t.id, t));
            const merged = Array.from(map.values());
            try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(merged)); } catch {}
            return merged;
          });
        }
        if (Array.isArray(data.reviews)) {
          const apiReviews = data.reviews.filter((r: CompanyReview) => !isDummyCompanyReview(r));
          setReviews((prev) => {
            const map = new Map<string, CompanyReview>();
            prev.filter((r) => !isDummyCompanyReview(r)).forEach((r) => map.set(r.id, r));
            apiReviews.forEach((r: CompanyReview) => map.set(r.id, r));
            const merged = Array.from(map.values());
            try { localStorage.setItem('fr8x_nexus_reviews', JSON.stringify(merged)); } catch {}
            return merged;
          });
        }
        if (Array.isArray(data.cases)) {
          const apiCases = data.cases.filter((c: BlacklistCase) => !isDummyBlacklistCase(c) && canViewPrivateCase(c, activeUid, user?.role));
          setCases((prev) => {
            const map = new Map<string, BlacklistCase>();
            prev.filter((c) => !isDummyBlacklistCase(c) && canViewPrivateCase(c, activeUid, user?.role)).forEach((c) => map.set(c.id, c));
            apiCases.forEach((c: BlacklistCase) => map.set(c.id, c));
            const merged = Array.from(map.values());
            try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', activeUid), JSON.stringify(merged)); } catch {}
            return merged;
          });
        }
      }
    };

    const liveSync = new FR8XLiveSyncEngine({ debounceMs: 600, focusCooldownMs: 30_000 });
    return liveSync.start({
      feeds: syncFeeds,
      rates: syncRates,
      jobs: syncJobs,
      nexus: syncNexus,
    });
  }, [user?.uid, user?.role]);

  // Supabase Realtime Listener for Connections & Notifications
  useEffect(() => {
    if (!user?.uid) return;

    const manager = new HardenedRealtimeManager(user.uid);
    const unsubscribe = manager.subscribe({
      currentUserId: user.uid,
      onStateChange: () => {
        syncConnectionsFromServer(user.uid);
        const authHeaders = getClientAuthHeaders(user.uid);
        fetch('/api/notifications', { headers: authHeaders, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (json?.success && Array.isArray(json.notifications)) {
              setNotifications(json.notifications);
              try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(json.notifications)); } catch {}
            }
          })
          .catch(() => {});
      },
      onNotificationChange: () => {
        const authHeaders = getClientAuthHeaders(user.uid);
        fetch('/api/notifications', { headers: authHeaders, credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (json?.success && Array.isArray(json.notifications)) {
              setNotifications(json.notifications);
              try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(json.notifications)); } catch {}
            }
          })
          .catch(() => {});
      },
      onError: (err) => {
        console.warn('[DataContext] Realtime connection:', err.message);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [user?.uid]);

  const [mySubmittedBids, setMySubmittedBids] = useState<SubmittedBid[]>([]);

  // Notification Actions
  const markNotificationRead = (notifId: string) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === notifId ? { ...n, read: true } : n));
      try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(next)); } catch {}
      return next;
    });
    const authHeaders = getClientAuthHeaders(user?.uid);
    fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      credentials: 'include',
      body: JSON.stringify({ action: 'mark_read', id: notifId }),
    }).catch(() => {
      notificationDbService.markAsRead(notifId).catch(() => {});
    });
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(next)); } catch {}
      return next;
    });
    const authHeaders = getClientAuthHeaders(user?.uid);
    fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      credentials: 'include',
      body: JSON.stringify({ action: 'mark_all_read' }),
    }).catch(() => {
      if (user?.uid) {
        notificationDbService.markAllAsRead(user.uid).catch(() => {});
      }
    });
    toast('All notifications marked as read.');
  };

  const clearNotification = (notifId: string) => {
    setNotifications((prev) => {
      const next = prev.filter((n) => n.id !== notifId);
      try { localStorage.setItem(userScopedStorageKey('fr8x_notifications', user?.uid), JSON.stringify(next)); } catch {}
      return next;
    });
    const authHeaders = getClientAuthHeaders(user?.uid);
    fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      credentials: 'include',
      body: JSON.stringify({ action: 'clear', id: notifId }),
    }).catch(() => {
      if (user?.uid) {
        notificationDbService.clearNotification(notifId, user.uid).catch(() => {});
      }
    });
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    try { localStorage.removeItem(userScopedStorageKey('fr8x_notifications', user?.uid)); } catch {}
    const authHeaders = getClientAuthHeaders(user?.uid);
    fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      credentials: 'include',
      body: JSON.stringify({ action: 'clear_all' }),
    }).catch(() => {
      if (user?.uid) {
        notificationDbService.clearAllNotifications(user.uid).catch(() => {});
      }
    });
    toast('All notifications cleared.');
  };

  // Feed Actions
  const addPost = (text: string, postType: FeedPost['postType'] = 'general', visibility: FeedPost['visibility'] = 'public') => {
    if (!text.trim()) return;

    // Prevent immediate duplicate post submission
    const trimmed = text.trim();
    const isDup = posts.some((p) => {
      const isSameAuthor = p.authorUid === user.uid || p.author === user.displayName;
      const isSameText = (p.text || '').trim().toLowerCase() === trimmed.toLowerCase();
      const timeDiff = Date.now() - new Date(p.createdAt || 0).getTime();
      return isSameAuthor && isSameText && timeDiff < 60000;
    });
    if (isDup) {
      toast('Identical post was recently submitted. Auto-duplicate prevented.');
      return;
    }

    const now = new Date().toISOString();
    const newPost: FeedPost = {
      id: `post-${Date.now()}`,
      authorUid: user.uid,
      author: user.displayName,
      authorRole: `${user.designation} · ${user.city}`,
      authorCompany: user.company,
      authorTimezone: user.timezone,
      hasGoldenTick: user.hasGoldenTick,
      time: 'Just now',
      text: trimmed,
      postType,
      likes: 0,
      dis: 0,
      liked: false,
      disliked: false,
      supportCount: 0,
      critiqueCount: 0,
      amplifyCount: 0,
      isSupported: false,
      isCritiqued: false,
      isAmplified: false,
      isSaved: false,
      comments: [],
      createdAt: now,
      updatedAt: now,
      status: 'active',
      visibility,
      schemaVersion: 2,
    };
    setPosts((prev) => {
      const next = [newPost, ...prev];
      try {
        localStorage.setItem('fr8x_feed_posts', JSON.stringify(next));
      } catch {}
      return next;
    });

    // A successful browser request is not enough: reject failed HTTP writes so
    // local-only posts are never described as globally published.
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    if (isOnline) {
      fetch('/api/feed', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify(newPost),
      }).then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success) {
          setPosts((previous) => {
            const next = previous.filter((post) => post.id !== newPost.id);
            try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
            return next;
          });
          toast(result?.error || 'The post was not published. Please try again.');
          return;
        }
        toast('Post published to Global Freight Feed.');
      }).catch(() => {
        queueAction('create_post', newPost, user.uid);
        toast('Connection lost. The post is queued and will publish when the service is available.');
      });
    } else {
      queueAction('create_post', newPost, user.uid);
      toast('You are offline. The post is queued and will publish when the connection returns.');
    }
    eventBus.recordEvent({
      eventType: 'post_create',
      actorId: user.uid,
      actorCompany: user.company,
      targetId: newPost.id,
      targetType: 'post',
      immediate: true,
    });
  };

  const editPost = (postId: string | number, newText: string) => {
    const target = posts.find((p) => String(p.id) === String(postId));
    if (!target) return;

    // Check ownership
    if (target.authorUid !== user.uid) {
      toast('Permission denied: You can only edit your own posts.');
      return;
    }

    if (target.isAuctionAnnouncement) {
      toast('Cannot edit reverse auction postings directly through feed. Use Auction workflow.');
      return;
    }

    setPosts((prev) => {
      const next = prev.map((p) => (String(p.id) === String(postId) ? { ...p, text: newText.trim(), updatedAt: new Date().toISOString() } : p));
      try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
      return next;
    });

    const updated = { ...target, text: newText.trim(), updatedAt: new Date().toISOString() };
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    if (!isOnline) {
      queueAction('edit_post', updated, user.uid);
    }
    upsertPostInDB(updated).catch(() => {
      if (isOnline) queueAction('edit_post', updated, user.uid);
    });
    toast('Post updated.');
  };

  const deletePost = (postId: string | number) => {
    const target = posts.find((p) => String(p.id) === String(postId));
    if (!target) return;

    if (target.authorUid !== user.uid && user.role !== 'super_admin') {
      toast('Permission denied: You can only delete your own posts.');
      return;
    }

    setPosts((prev) => {
      const next = prev.filter((p) => String(p.id) !== String(postId));
      try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
      return next;
    });
    fetch(`/api/feed?id=${encodeURIComponent(String(postId))}`, {
      method: 'DELETE',
    }).catch(() => {});
    deletePostInDB(String(postId)).catch(() => {});
    toast('Post removed from feed.');
  };

  const toggleHidePost = (postId: string | number) => {
    const target = posts.find((p) => String(p.id) === String(postId));
    if (!target) return;

    if (target.authorUid !== user.uid && user.role !== 'super_admin') {
      toast('Permission denied: You can only hide or unhide your own posts.');
      return;
    }

    const isCurrentlyHidden = target.status === 'hidden' || target.isHidden === true;
    const nextStatus = isCurrentlyHidden ? 'active' : 'hidden';
    const nextIsHidden = !isCurrentlyHidden;

    setPosts((prev) => {
      const next = prev.map((p) =>
        String(p.id) === String(postId)
          ? {
              ...p,
              status: nextStatus as any,
              isHidden: nextIsHidden,
              hiddenAt: nextIsHidden ? new Date().toISOString() : undefined,
              updatedAt: new Date().toISOString(),
            }
          : p
      );
      try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
      return next;
    });

    const updated: FeedPost = {
      ...target,
      status: nextStatus as any,
      isHidden: nextIsHidden,
      hiddenAt: nextIsHidden ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    };

    queueAction('edit_post', updated, user.uid);
    upsertPostInDB(updated).catch(() => {});
    fetch('/api/feed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-fr8x-user-uid': user.uid },
      body: JSON.stringify(updated),
    }).catch(() => {});

    toast(
      nextIsHidden
        ? 'Post hidden from feed for rectification. Only you can view it.'
        : 'Post unhidden. Published back to feed.'
    );
  };

  const reactPost = (postId: string | number, reaction: 'like' | 'dis') => {
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        const liked = reaction === 'like' ? !p.liked : false;
        const disliked = reaction === 'dis' ? !p.disliked : false;
        const likes = p.likes + (liked ? 1 : p.liked ? -1 : 0);
        const dis = p.dis + (disliked ? 1 : p.disliked ? -1 : 0);
        const updated = { ...p, liked, disliked, likes: Math.max(0, likes), dis: Math.max(0, dis) };

        // Optimistic cache update + offline outbox queue
        queueAction('like_post', updated, user.uid);
        upsertPostInDB(updated).catch(() => {});
        eventBus.recordEvent({
          eventType: reaction === 'like' ? 'post_like' : 'post_critique',
          actorId: user.uid,
          targetId: String(postId),
        });
        return updated;
      });

      try {
        localStorage.setItem('fr8x_feed_posts', JSON.stringify(next));
      } catch {}

      return next;
    });
  };

  const togglePostSupport = (postId: string | number) => {
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        const isSupported = !p.isSupported;
        const currentCount = typeof p.supportCount === 'number' ? p.supportCount : 0;
        const supportCount = isSupported ? currentCount + 1 : Math.max(0, currentCount - 1);
        const updated = { ...p, isSupported, supportCount };
        upsertPostInDB(updated).catch(() => {});
        return updated;
      });
      try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const togglePostCritique = (postId: string | number) => {
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        const isCritiqued = !p.isCritiqued;
        const currentCount = typeof p.critiqueCount === 'number' ? p.critiqueCount : 0;
        const critiqueCount = isCritiqued ? currentCount + 1 : Math.max(0, currentCount - 1);
        const updated = { ...p, isCritiqued, critiqueCount };
        upsertPostInDB(updated).catch(() => {});
        return updated;
      });
      try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const togglePostAmplify = (postId: string | number) => {
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        const isAmplified = !p.isAmplified;
        const currentCount = typeof p.amplifyCount === 'number' ? p.amplifyCount : 0;
        const amplifyCount = isAmplified ? currentCount + 1 : Math.max(0, currentCount - 1);
        const updated = { ...p, isAmplified, amplifyCount };
        upsertPostInDB(updated).catch(() => {});
        return updated;
      });
      try { localStorage.setItem('fr8x_feed_posts', JSON.stringify(next)); } catch {}
      return next;
    });
    toast('Post amplified to your enterprise freight network.');
  };

  const savePost = (postId: string | number) => {
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        const nextSaved = !p.isSaved;
        queueAction('save_post', { postId: String(postId), isSaved: nextSaved }, user.uid);
        toast(nextSaved ? 'Post saved to your bookmarks.' : 'Post removed from saved bookmarks.');
        return { ...p, isSaved: nextSaved };
      });

      try {
        localStorage.setItem('fr8x_feed_posts', JSON.stringify(next));
      } catch {}

      return next;
    });
  };

  const reportTarget = (
    targetId: string,
    targetType: PostReport['targetType'],
    category: PostReport['category'],
    description: string
  ): PostReport => {
    const newReport: PostReport = {
      id: `rep-${Date.now()}`,
      targetId,
      targetType,
      reporterUid: user.uid,
      reporterName: user.displayName,
      category,
      description: description.trim(),
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    setReports((prev) => {
      const next = [newReport, ...prev];
      try {
        localStorage.setItem(userScopedStorageKey('fr8x_reports', user?.uid), JSON.stringify(next));
      } catch {}
      return next;
    });
    return newReport;
  };

  // Threaded Comment Actions (Post -> Comment -> Reply -> Reply-to-Reply)
  const addComment = (postId: string | number, text: string) => {
    if (!text.trim()) return;
    const newComment: PostComment = {
      id: `c-${Date.now()}`,
      authorUid: user.uid,
      author: user.displayName,
      authorRole: user.designation,
      authorCompany: user.company,
      authorTimezone: user.timezone,
      hasGoldenTick: user.hasGoldenTick,
      text: text.trim(),
      time: 'Just now',
      likes: 0,
      dis: 0,
      replies: [],
    };
    setPosts((prev) =>
      prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        return { ...p, comments: [...p.comments, newComment] };
      })
    );
    toast('Comment added.');
  };

  const addReply = (postId: string | number, commentId: string, text: string) => {
    if (!text.trim()) return;
    const newReply: CommentReply = {
      id: `r-${Date.now()}`,
      authorUid: user.uid,
      author: user.displayName,
      authorRole: user.designation,
      authorCompany: user.company,
      authorTimezone: user.timezone,
      hasGoldenTick: user.hasGoldenTick,
      text: text.trim(),
      time: 'Just now',
      likes: 0,
      dis: 0,
      replies: [],
    };
    setPosts((prev) =>
      prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        return {
          ...p,
          comments: p.comments.map((c) => {
            if (c.id !== commentId) return c;
            return { ...c, replies: [...(c.replies || []), newReply] };
          }),
        };
      })
    );
    toast('Reply posted.');
  };

  const addNestedReply = (
    postId: string | number,
    commentId: string,
    parentReplyId: string,
    text: string
  ) => {
    if (!text.trim()) return;
    const nested: NestedReply = {
      id: `nr-${Date.now()}`,
      parentReplyId,
      authorUid: user.uid,
      author: user.displayName,
      authorRole: user.designation,
      authorCompany: user.company,
      authorTimezone: user.timezone,
      hasGoldenTick: user.hasGoldenTick,
      text: text.trim(),
      time: 'Just now',
      likes: 0,
      dis: 0,
    };

    setPosts((prev) =>
      prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        return {
          ...p,
          comments: p.comments.map((c) => {
            if (c.id !== commentId) return c;
            return {
              ...c,
              replies: (c.replies || []).map((r) => {
                if (r.id !== parentReplyId) return r;
                return { ...r, replies: [...(r.replies || []), nested] };
              }),
            };
          }),
        };
      })
    );
    toast('Nested reply posted.');
  };

  const reactComment = (postId: string | number, commentId: string, reaction: 'like' | 'dis') => {
    setPosts((prev) =>
      prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        return {
          ...p,
          comments: p.comments.map((c) => {
            if (c.id !== commentId) return c;
            const liked = reaction === 'like' ? !c.liked : false;
            const disliked = reaction === 'dis' ? !c.disliked : false;
            const likes = c.likes + (liked ? 1 : c.liked ? -1 : 0);
            const dis = c.dis + (disliked ? 1 : c.disliked ? -1 : 0);
            return { ...c, liked, disliked, likes: Math.max(0, likes), dis: Math.max(0, dis) };
          }),
        };
      })
    );
  };

  const reactReply = (
    postId: string | number,
    commentId: string,
    replyId: string,
    reaction: 'like' | 'dis'
  ) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (String(p.id) !== String(postId)) return p;
        return {
          ...p,
          comments: p.comments.map((c) => {
            if (c.id !== commentId) return c;
            return {
              ...c,
              replies: (c.replies || []).map((r) => {
                if (r.id !== replyId) return r;
                const liked = reaction === 'like' ? !r.liked : false;
                const disliked = reaction === 'dis' ? !r.disliked : false;
                const likes = r.likes + (liked ? 1 : r.liked ? -1 : 0);
                const dis = r.dis + (disliked ? 1 : r.disliked ? -1 : 0);
                return { ...r, liked, disliked, likes: Math.max(0, likes), dis: Math.max(0, dis) };
              }),
            };
          }),
        };
      })
    );
  };

  // Job Actions
  const addJob = (jobData: Omit<JobPost, 'id' | 'postedDate' | 'postedBy' | 'isOwner' | 'status'> & Partial<JobPost>) => {
    const isPaidOrWaived = jobData.paymentStatus === 'paid' || jobData.paymentStatus === 'waived_promotional';
    const initialStatus = jobData.status || (isPaidOrWaived ? 'active' : 'pending');
    const newJob: JobPost = {
      ...jobData,
      id: `j-${Date.now()}`,
      postedBy: user.displayName,
      posterUid: user.uid,
      posterEmail: jobData.posterEmail || user.email,
      posterTimezone: user.timezone,
      postedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: initialStatus,
      paymentStatus: jobData.paymentStatus || 'unpaid',
      paidAmount: jobData.paidAmount,
      paymentMethod: jobData.paymentMethod,
      paymentReference: jobData.paymentReference,
      paymentVerifiedAt: jobData.paymentVerifiedAt,
      paymentVerifiedBy: jobData.paymentVerifiedBy,
      createdAt: jobData.createdAt || new Date().toISOString(),
      applicantsCount: jobData.applicantsCount || 0,
    };
    setJobs((prev) => {
      const next = [newJob, ...prev];
      try { localStorage.setItem('fr8x_jobs', JSON.stringify(next)); } catch {}
      return next;
    });

    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch('/api/jobs', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
      },
      body: JSON.stringify(newJob),
    })
      .then(async (res) => {
        const result = await res.json().catch(() => null);
        if (!res.ok || !result?.success) {
          setJobs((prev) => {
            const next = prev.filter((j) => j.id !== newJob.id);
            try { localStorage.setItem('fr8x_jobs', JSON.stringify(next)); } catch {}
            return next;
          });
          toast(`Failed to save job: ${result?.error || 'Database error'}`);
          return;
        }
        if (isPaidOrWaived) {
          toast(`Job opportunity '${newJob.title}' saved & posted successfully.`);
        } else {
          toast(`Job opportunity '${newJob.title}' saved. Pending payment verification.`);
        }
      })
      .catch((err) => {
        setJobs((prev) => {
          const next = prev.filter((j) => j.id !== newJob.id);
          try { localStorage.setItem('fr8x_jobs', JSON.stringify(next)); } catch {}
          return next;
        });
        toast(`Failed to save job: ${err?.message || 'Network error'}`);
      });
  };

  const verifyJobPayment = (jobId: string, verifiedBy: string = 'Godfather Platform Tech') => {
    let updatedJob: JobPost | undefined;
    setJobs((prev) => {
      const next = prev.map((j) => {
        if (j.id === jobId) {
          const u: JobPost = {
            ...j,
            status: 'active' as const,
            paymentStatus: 'paid' as const,
            paymentVerifiedAt: new Date().toISOString(),
            paymentVerifiedBy: verifiedBy,
          };
          updatedJob = u;
          return u;
        }
        return j;
      });
      try { localStorage.setItem('fr8x_jobs', JSON.stringify(next)); } catch {}
      return next;
    });

    if (updatedJob) {
      const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      fetch('/api/jobs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify(updatedJob),
      }).catch(() => {});
      upsertJobInDB(updatedJob).catch(() => {});
    }

    toast(`Job listing ${jobId} payment verified & activated live.`);
  };

  const deleteJob = (jobId: string) => {
    setJobs((prev) => {
      const next = prev.filter((j) => j.id !== jobId);
      try { localStorage.setItem('fr8x_jobs', JSON.stringify(next)); } catch {}
      return next;
    });

    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch(`/api/jobs?id=${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
      headers: {
        ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
      },
    }).catch(() => {});
    deleteJobInDB(jobId).catch(() => {});

    toast('Job listing removed.');
  };

  // Nexus Actions
  const addTopic = (title: string, category: string, text: string, visibility: NexusTopic['visibility'] = 'public') => {
    if (!title.trim() && !text.trim()) return;
    const newTopic: NexusTopic = {
      id: `top-${Date.now()}`,
      title: title.trim() || 'Untitled Trade Discussion',
      category: category || 'General Trade',
      text: text.trim(),
      author: user.displayName,
      authorUid: user.uid,
      authorCompany: user.company,
      authorTimezone: user.timezone,
      hasGoldenTick: user.hasGoldenTick,
      likes: 0,
      dis: 0,
      commentsCount: 0,
      createdAt: 'Just now',
      replies: [],
      visibility,
    };
    setTopics((prev) => {
      const next = [newTopic, ...prev];
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    void persistNexusTopic(newTopic, 'Discussion topic published to Nexus Community.');
  };

  const updateTopic = (topicId: string, title: string, category: string, text: string) => {
    if (!title.trim() && !text.trim()) return;
    let updatedTopic: NexusTopic | undefined;
    setTopics((prev) => {
      const next = prev.map((t) => {
        if (t.id !== topicId) return t;
        const u = {
          ...t,
          title: title.trim(),
          category: category || t.category,
          text: text.trim(),
          isEdited: true,
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        updatedTopic = u;
        return u;
      });
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    if (updatedTopic) {
      void persistNexusTopic(updatedTopic);
    }

    toast('Topic successfully updated.');
  };

  const deleteTopic = (topicId: string) => {
    setTopics((prev) => {
      const next = prev.filter((t) => t.id !== topicId);
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch(`/api/nexus?type=topic&id=${encodeURIComponent(topicId)}`, {
      method: 'DELETE',
      headers: {
        ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
      },
    }).catch(() => {});
    deleteNexusTopicInDB(topicId).catch(() => {});

    toast('Discussion topic deleted.');
  };

  const addTopicReply = (topicId: string, text: string) => {
    if (!text.trim()) return;
    const newReply = {
      id: `tr-${Date.now()}`,
      author: user.displayName,
      authorUid: user.uid,
      text: text.trim(),
      time: 'Just now',
      hasGoldenTick: user.hasGoldenTick,
    };
    let updatedTopic: NexusTopic | undefined;
    setTopics((prev) => {
      const next = prev.map((t) => {
        if (t.id !== topicId) return t;
        const u = {
          ...t,
          commentsCount: t.commentsCount + 1,
          replies: [...t.replies, newReply],
        };
        updatedTopic = u;
        return u;
      });
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    if (updatedTopic) {
      void persistNexusTopic(updatedTopic);
    }

    toast('Discussion response submitted.');
  };

  const deleteTopicReply = (topicId: string, replyId: string) => {
    let updatedTopic: NexusTopic | undefined;
    setTopics((prev) => {
      const next = prev.map((t) => {
        if (t.id !== topicId) return t;
        const u = {
          ...t,
          commentsCount: Math.max(0, t.commentsCount - 1),
          replies: t.replies.filter((r) => r.id !== replyId),
        };
        updatedTopic = u;
        return u;
      });
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    if (updatedTopic) {
      void persistNexusTopic(updatedTopic);
    }

    toast('Reply removed.');
  };

  const reactTopic = (topicId: string, reaction: 'like' | 'dis') => {
    let updatedTopic: NexusTopic | undefined;
    setTopics((prev) => {
      const next = prev.map((t) => {
        if (t.id !== topicId) return t;
        const liked = reaction === 'like' ? !t.liked : false;
        const disliked = reaction === 'dis' ? !t.disliked : false;
        const likes = (t.likes || 0) + (liked ? 1 : t.liked ? -1 : 0);
        const dis = (t.dis || 0) + (disliked ? 1 : t.disliked ? -1 : 0);
        const u = { ...t, liked, disliked, likes: Math.max(0, likes), dis: Math.max(0, dis) };
        updatedTopic = u;
        return u;
      });
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    if (updatedTopic) {
      void persistNexusTopic(updatedTopic);
    }
  };

  const reactTopicReply = (topicId: string, replyId: string, reaction: 'like' | 'dis') => {
    let updatedTopic: NexusTopic | undefined;
    setTopics((prev) => {
      const next = prev.map((t) => {
        if (t.id !== topicId) return t;
        const u = {
          ...t,
          replies: (t.replies || []).map((r) => {
            if (r.id !== replyId) return r;
            const liked = reaction === 'like' ? !r.liked : false;
            const disliked = reaction === 'dis' ? !r.disliked : false;
            const likes = (r.likes || 0) + (liked ? 1 : r.liked ? -1 : 0);
            const dis = (r.dis || 0) + (disliked ? 1 : r.disliked ? -1 : 0);
            return { ...r, liked, disliked, likes: Math.max(0, likes), dis: Math.max(0, dis) };
          }),
        };
        updatedTopic = u;
        return u;
      });
      try { localStorage.setItem('fr8x_nexus_topics', JSON.stringify(next)); } catch {}
      return next;
    });

    if (updatedTopic) {
      void persistNexusTopic(updatedTopic);
    }
  };

  const addReview = (companyName: string, location: string, rating: number, text: string) => {
    if (!companyName.trim() && !text.trim()) return;
    const resolvedCompany = companyName.trim() || 'Unspecified Partner';
    const newReviewItem = {
      id: `rv-${Date.now()}`,
      author: user.displayName,
      authorUid: user.uid,
      rating,
      text: text.trim(),
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      verified: true,
    };

    let targetReviewDoc: CompanyReview | undefined;
    setReviews((prev) => {
      const existing = prev.find((r) => r.companyName.toLowerCase() === companyName.toLowerCase());
      let next: CompanyReview[];
      if (existing) {
        next = prev.map((r) => {
          if (r.id === existing.id) {
            const u = {
              ...r,
              totalReviews: r.totalReviews + 1,
              recentReviews: [newReviewItem, ...r.recentReviews],
            };
            targetReviewDoc = u;
            return u;
          }
          return r;
        });
      } else {
        const created: CompanyReview = {
          id: `cr-${Date.now()}`,
          companyName: companyName.trim(),
          location: location.trim() || 'Global',
          ratingAverage: rating,
          totalReviews: 1,
          starDistribution: [1, 0, 0, 0, 0],
          recentReviews: [newReviewItem],
        };
        targetReviewDoc = created;
        next = [created, ...prev];
      }
      try { localStorage.setItem('fr8x_nexus_reviews', JSON.stringify(next)); } catch {}
      return next;
    });

    if (targetReviewDoc) {
      const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      fetch('/api/nexus', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify({ type: 'review', review: targetReviewDoc }),
      })
        .then(async (res) => {
          const result = await res.json().catch(() => null);
          if (!res.ok || !result?.success) {
            toast(`Failed to save review: ${result?.error || 'Database error'}`);
            return;
          }
          toast(`Verified review for ${resolvedCompany} saved.`);
        })
        .catch((err) => {
          toast(`Failed to save review: ${err?.message || 'Network error'}`);
        });
    }
  };

  const updateReviewRemark = (companyId: string, remarkId: string, rating: number, text: string) => {
    if (!text.trim()) return;
    let targetReviewDoc: CompanyReview | undefined;
    setReviews((prev) => {
      const next = prev.map((comp) => {
        if (comp.id !== companyId && comp.companyName.toLowerCase() !== companyId.toLowerCase()) return comp;
        const updatedRecent = comp.recentReviews.map((r) => {
          if (r.id !== remarkId) return r;
          return {
            ...r,
            rating: Math.max(1, Math.min(5, rating)),
            text: text.trim(),
            isEdited: true,
            editedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          };
        });

        // Recalculate average rating & star distribution
        const validRatings = updatedRecent.map((r) => r.rating || 5);
        const avg = validRatings.length > 0
          ? Number((validRatings.reduce((a, b) => a + b, 0) / validRatings.length).toFixed(1))
          : comp.ratingAverage;

        const dist: [number, number, number, number, number] = [0, 0, 0, 0, 0];
        validRatings.forEach((rt) => {
          const starIndex = Math.max(1, Math.min(5, Math.round(rt)));
          dist[5 - starIndex] = (dist[5 - starIndex] || 0) + 1;
        });

        const updatedComp = {
          ...comp,
          ratingAverage: avg,
          starDistribution: dist,
          recentReviews: updatedRecent,
        };
        targetReviewDoc = updatedComp;
        return updatedComp;
      });
      try { localStorage.setItem('fr8x_nexus_reviews', JSON.stringify(next)); } catch {}
      return next;
    });

    if (targetReviewDoc) {
      const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      fetch('/api/nexus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify({ type: 'review', review: targetReviewDoc }),
      }).catch(() => {});
      upsertReviewInDB(targetReviewDoc).catch(() => {});
    }

    toast('Your verified peer remark has been updated.');
  };

  const reactReviewRemark = (companyId: string, reviewId: string, action: 'like' | 'dis') => {
    let targetReviewDoc: CompanyReview | undefined;
    setReviews((prev) => {
      const next = prev.map((comp) => {
        if (comp.id !== companyId) return comp;
        const u = {
          ...comp,
          recentReviews: comp.recentReviews.map((r) => {
            if (r.id !== reviewId) return r;
            const liked = action === 'like' ? !r.liked : false;
            const disliked = action === 'dis' ? !r.disliked : false;
            const likes = (r.likes || 0) + (liked ? 1 : r.liked ? -1 : 0);
            const dis = (r.dis || 0) + (disliked ? 1 : r.disliked ? -1 : 0);
            return { ...r, liked, disliked, likes: Math.max(0, likes), dis: Math.max(0, dis) };
          }),
        };
        targetReviewDoc = u;
        return u;
      });
      try { localStorage.setItem('fr8x_nexus_reviews', JSON.stringify(next)); } catch {}
      return next;
    });

    if (targetReviewDoc) {
      const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      fetch('/api/nexus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify({ type: 'review', review: targetReviewDoc }),
      }).catch(() => {});
      upsertReviewInDB(targetReviewDoc).catch(() => {});
    }
  };

  const addCase = (
    caseData: Omit<BlacklistCase, 'id' | 'reportedDate' | 'status' | 'reporter' | 'reporterUid'>
  ) => {
    const newCase: BlacklistCase = {
      ...caseData,
      id: `bl-${Date.now()}`,
      reportedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: 'under_investigation',
      reporter: user.company,
      reporterUid: user.uid,
      agreedCount: 1,
      disputeCount: 0,
      userAgreed: true,
      userDisputed: false,
      disputes: [],
    };
    setCases((prev) => {
      const next = [newCase, ...prev];
      try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(next)); } catch {}
      return next;
    });

    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch('/api/nexus', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
      },
      body: JSON.stringify({ type: 'case', case: newCase }),
    })
      .then(async (res) => {
        const result = await res.json().catch(() => null);
        if (!res.ok || !result?.success) {
          setCases((prev) => {
            const next = prev.filter((c) => c.id !== newCase.id);
            try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(next)); } catch {}
            return next;
          });
          toast(`Failed to save compliance case: ${result?.error || 'Database error'}`);
          return;
        }
        toast(`Compliance report for ${newCase.companyName} saved for verification.`);
      })
      .catch((err) => {
        setCases((prev) => {
          const next = prev.filter((c) => c.id !== newCase.id);
          try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(next)); } catch {}
          return next;
        });
        toast(`Failed to save compliance case: ${err?.message || 'Network error'}`);
      });
  };

  const agreeCase = (caseId: string) => {
    let targetCase: BlacklistCase | undefined;
    setCases((prev) => {
      const next = prev.map((c) => {
        if (c.id !== caseId) return c;
        const willAgree = !c.userAgreed;
        const u = {
          ...c,
          userAgreed: willAgree,
          agreedCount: Math.max(0, (c.agreedCount || 0) + (willAgree ? 1 : -1)),
        };
        targetCase = u;
        return u;
      });
      try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(next)); } catch {}
      return next;
    });

    if (targetCase) {
      const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      fetch('/api/nexus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify({ type: 'case', case: targetCase }),
      }).catch(() => {});
      upsertBlacklistCaseInDB(targetCase).catch(() => {});
    }

    toast('Recorded your agreement with this blacklist default record.');
  };

  const disputeCase = (caseId: string, text: string, evidenceDoc: string = 'Counter Evidence Dossier') => {
    if (!text.trim()) return;
    const newDispute: BlacklistDispute = {
      id: `dsp-${Date.now()}`,
      author: user.displayName,
      authorCompany: user.company,
      authorUid: user.uid,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      text: text.trim(),
      evidenceDoc,
      status: 'under_review',
    };

    let targetCase: BlacklistCase | undefined;
    setCases((prev) => {
      const next = prev.map((c) => {
        if (c.id !== caseId) return c;
        const u = {
          ...c,
          userDisputed: true,
          disputeCount: (c.disputeCount || 0) + 1,
          disputes: [newDispute, ...(c.disputes || [])],
        };
        targetCase = u;
        return u;
      });
      try { localStorage.setItem(userScopedStorageKey('fr8x_nexus_cases', user?.uid), JSON.stringify(next)); } catch {}
      return next;
    });

    if (targetCase) {
      const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      fetch('/api/nexus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify({ type: 'case', case: targetCase }),
      }).catch(() => {});
      upsertBlacklistCaseInDB(targetCase).catch(() => {});
    }

    toast('Counter-dispute statement and evidence docket submitted for arbitration.');
  };

  // Reverse Auctions Workflow
  const addAuction = (auctionData: Partial<Auction>): string => {
    // Check if an identical draft auction already exists for this user/route to prevent duplicate records
    const existingDraft = auctions.find((a) =>
      a.creatorUid === user.uid &&
      a.status === 'Draft' &&
      a.shipment?.pol === (auctionData.shipment?.pol || 'Nhava Sheva (INNSA), India') &&
      a.shipment?.pod === (auctionData.shipment?.pod || 'Rotterdam (NLRTM), Netherlands')
    );

    const id = existingDraft ? existingDraft.id : (auctionData.id || `RA-2026-${String(Math.floor(1000 + Math.random() * 9000))}`);
    const rfqId = existingDraft?.rfqId || auctionData.rfqId || `RFQ-${String(Math.floor(10000 + Math.random() * 90000))}`;

    const isPaidOrWaived = auctionData.paymentStatus === 'paid' || auctionData.paymentStatus === 'waived_promotional';
    const initialStatus = resolveAuctionLifecycleStatus({
      status: auctionData.status || (isPaidOrWaived ? 'Live' : 'Draft'),
      start_date: auctionData.startDate || new Date().toISOString().slice(0, 10),
      start_time: auctionData.startTime || '10:00',
      timezone: auctionData.timezone || user.timezone,
      duration_minutes: auctionData.durationMinutes || 120,
      end_date_time: auctionData.endDateTime,
      is_published: isPaidOrWaived,
      payment_status: auctionData.paymentStatus || (isPaidOrWaived ? 'paid' : 'unpaid'),
    });

    const newAuction: Auction = {
      id,
      title: auctionData.title || `Shipment ${id}`,
      rfqId,
      creatorUid: user.uid,
      creatorName: user.displayName,
      creatorCompany: user.company,
      auctionType: auctionData.auctionType || 'Specific bidder',
      startDate: auctionData.startDate || new Date().toISOString().slice(0, 10),
      startTime: auctionData.startTime || '10:00',
      durationMinutes: auctionData.durationMinutes || 120,
      endDateTime: auctionData.endDateTime || 'Auto calculated',
      timezone: auctionData.timezone || user.timezone,
      status: initialStatus,
      rank: 'Pending',
      timeLeft: `${auctionData.durationMinutes || 120}m`,
      isPublished: isPaidOrWaived,
      publishedAt: new Date().toISOString(),
      competitionCeiling: auctionData.competitionCeiling || 2800,
      bidsSubmittedCount: 0,
      paymentStatus: auctionData.paymentStatus || (isPaidOrWaived ? 'paid' : 'unpaid'),
      paidAmount: auctionData.paidAmount,
      paymentMethod: auctionData.paymentMethod,
      paymentReference: auctionData.paymentReference,
      paymentVerifiedAt: auctionData.paymentVerifiedAt,
      paymentVerifiedBy: auctionData.paymentVerifiedBy,
      shipment: auctionData.shipment || {
        por: 'Nhava Sheva (INNSA), India',
        pol: 'Nhava Sheva (INNSA), India',
        pod: 'Rotterdam (NLRTM), Netherlands',
        finalDestination: 'Rotterdam (NLRTM), Netherlands',
        cargoReadyDate: new Date().toISOString().slice(0, 10),
        shipmentType: 'FCL',
        incoterm: 'FOB - Free on Board',
        rateCurrency: 'USD',
        commodity: 'General Cargo',
        hsCode: '8400.00',
        weightKg: 20000,
        cbm: 60,
      },
      containers: auctionData.containers || [
        {
          id: 'c-1',
          equipmentType: '40HC',
          containerType: 'Standard',
          quantity: 1,
          pickupLocation: 'Nhava Sheva CFS',
          emptyReturnLocation: 'Rotterdam ECT',
          isSpecial: false,
          commodity: 'General Cargo',
          hsCode: '8400.00',
          grossWeight: 20000,
          weightUnit: 'KG',
        },
      ],
      originCharges: auctionData.originCharges || {
        transportation: false,
        clearance: false,
        carrierLocal: true,
      },
      destinationCharges: auctionData.destinationCharges || {
        transportation: false,
        clearance: false,
        carrierLocal: true,
      },
      selectedBidders: auctionData.selectedBidders || [],
      blockedBidders: auctionData.blockedBidders || [],
      rules: auctionData.rules || {
        autoExtension: true,
        rankingVisible: true,
        hideCompetitorNames: true,
        bidderAnonymity: true,
        bidLimit: 5,
      },
      historicalSnapshot: {
        publishedAt: new Date().toISOString(),
        creatorSnapshot: {
          name: user.displayName,
          company: user.company,
          email: user.email,
          location: `${user.city}, ${user.country}`,
        },
      },
      bids: [],
    };

    setAuctions((prev) => {
      const filtered = prev.filter((a) => a.id !== id);
      const next = [newAuction, ...filtered];
      try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
      return next;
    });

    // Server-side persistence across devices; queue to offline outbox only if offline or fetch fails
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    if (isOnline) {
      fetch('/api/auctions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify(newAuction),
      }).then(async (response) => {
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.success !== true) {
          setAuctions((prev) => {
            const next = prev.filter((auction) => auction.id !== id);
            try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
            return next;
          });
          toast(`Auction ${id} was not published: ${result?.error || 'the server rejected the submission'}.`);
          return;
        }
        const savedStatus = result.auction?.status;
        if (savedStatus && savedStatus !== newAuction.status) {
          setAuctions((prev) => {
            const next = prev.map((auction) => auction.id === id ? { ...auction, status: savedStatus } : auction);
            try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
            return next;
          });
        }
        const publishedStatus = savedStatus || newAuction.status;
        const inviteesNotified = newAuction.auctionType !== 'Specific bidder' ||
          Number(result.inviteNotificationsSent) >= newAuction.selectedBidders.length;
        if (newAuction.auctionType === 'Specific bidder' && isPaidOrWaived && !inviteesNotified) {
          toast(`Auction ${id} is saved, but bidder notifications could not be delivered. Retry or contact invitees directly.`);
          return;
        }
        toast(publishedStatus === 'Draft' && isPaidOrWaived
          ? `Auction ${id} is scheduled and will open at its start time.`
          : publishedStatus === 'Expired' ? `Auction ${id} has expired and is filed under completed bidding.`
          : publishedStatus === 'Draft' ? `Auction ${id} saved as Draft.` : `Reverse Auction ${id} published successfully.`);
      }).catch(() => {
        queueAction('create_auction', newAuction, user.uid);
        toast(`Auction ${id} is saved offline and will sync when your connection returns.`);
      });
    } else {
      queueAction('create_auction', newAuction, user.uid);
      toast(`Auction ${id} is saved offline and will sync when your connection returns.`);
    }
    eventBus.recordEvent({
      eventType: 'auction_create',
      actorId: user.uid,
      actorCompany: user.company,
      targetId: id,
      immediate: true,
    });

    // Public feed announcements are only for auctions discoverable to all verified members.
    if (newAuction.status === 'Live' && newAuction.auctionType === 'General bidding') {
      const feedAnnouncement: FeedPost = {
        id: `post-auc-${Date.now()}`,
        authorUid: user.uid,
        author: user.displayName,
        authorRole: `${user.designation} · ${user.city}`,
        authorCompany: user.company,
        authorTimezone: user.timezone,
        hasGoldenTick: user.hasGoldenTick,
        time: 'Just now',
        text: `📢 **Reverse Auction Published: ${newAuction.title}**\n- **Route**: ${newAuction.shipment.pol} → ${newAuction.shipment.pod}\n- **Incoterm**: ${newAuction.shipment.incoterm}\n- **Containers**: ${newAuction.containers.map((c) => `${c.quantity}x ${c.equipmentType}`).join(', ')}\n- **Status**: Live\n\n*This is an immutable auction record.*`,
        likes: 0,
        dis: 0,
        liked: false,
        disliked: false,
        isSaved: false,
        isAuctionAnnouncement: true,
        auctionRefId: id,
        comments: [],
        createdAt: new Date().toISOString(),
        status: 'active',
        schemaVersion: 2,
      };
      setPosts((prev) => [feedAnnouncement, ...prev]);
      upsertPostInDB(feedAnnouncement).catch(() => {});
    }

    return id;
  };

  const updateAuctionStatus = (auctionId: string, status: Auction['status']) => {
    const previousStatus = auctions.find((auction) => auction.id === auctionId)?.status;
    setAuctions((prev) => {
      const next = prev.map((a) => (a.id === auctionId ? { ...a, status } : a));
      try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
      return next;
    });
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch('/api/auctions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
      },
      body: JSON.stringify({ id: auctionId, status }),
    }).then(async (response) => {
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success !== true) {
        if (previousStatus) {
          setAuctions((prev) => {
            const next = prev.map((auction) => auction.id === auctionId ? { ...auction, status: previousStatus } : auction);
            try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
            return next;
          });
        }
        toast(`Auction status was not changed: ${result?.error || 'the server rejected the update'}.`);
        return;
      }
      const savedStatus = result.auction?.status || status;
      setAuctions((prev) => {
        const next = prev.map((auction) => auction.id === auctionId ? { ...auction, status: savedStatus } : auction);
        try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
        return next;
      });
      toast(`Auction ${auctionId} status changed to ${savedStatus}.`);
    }).catch(() => {
      if (previousStatus) {
        setAuctions((prev) => {
          const next = prev.map((auction) => auction.id === auctionId ? { ...auction, status: previousStatus } : auction);
          try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
          return next;
        });
      }
      toast('Auction status could not be saved. Check your connection and retry.');
    });
  };

  const cancelAuction = async (auctionId: string): Promise<boolean> => {
    const now = new Date().toISOString();
    setAuctions((prev) => {
      const next = prev.map((a) =>
        a.id === auctionId
          ? { ...a, status: 'Cancelled' as const, isActive: false, cancelledAt: now }
          : a
      );
      try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
      return next;
    });

    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    try {
      await fetch(`/api/auctions?id=${encodeURIComponent(auctionId)}`, {
        method: 'DELETE',
        headers: activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {},
      });
    } catch {}

    toast(`Reverse Auction ${auctionId} cancelled and deactivated.`);
    return true;
  };

  const verifyAuctionPayment = (auctionId: string, verifiedBy: string = 'Godfather Platform Tech') => {
    const auction = auctions.find((item) => item.id === auctionId);
    if (!auction) {
      toast(`Auction ${auctionId} could not be found.`);
      return;
    }
    const verifiedAt = new Date().toISOString();
    const verifiedAuction: Auction = {
      ...auction,
      status: resolveAuctionLifecycleStatus({
        status: 'Live',
        start_date: auction.startDate,
        start_time: auction.startTime,
        timezone: auction.timezone,
        duration_minutes: auction.durationMinutes,
        end_date_time: auction.endDateTime,
        is_published: true,
        payment_status: 'paid',
      }),
      isPublished: true,
      paymentStatus: 'paid',
      paymentVerifiedAt: verifiedAt,
      paymentVerifiedBy: verifiedBy,
    };
    setAuctions((prev) => {
      const next = prev.map((a) => {
        if (a.id === auctionId) {
          return verifiedAuction;
        }
        return a;
      });
      try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
      return next;
    });
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch('/api/auctions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
      },
      body: JSON.stringify(verifiedAuction),
    }).then(async (response) => {
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success !== true) throw new Error(result?.error || 'Server rejected the payment verification.');
      if (verifiedAuction.auctionType === 'Specific bidder' && Number(result.inviteNotificationsSent) < verifiedAuction.selectedBidders.length) {
        toast(`Payment verified, but invitation notifications for auction ${auctionId} could not be delivered.`);
        return;
      }
      toast(verifiedAuction.status === 'Draft'
        ? `Payment verified. Auction ${auctionId} will open at its scheduled start time.`
        : `Reverse Auction ${auctionId} payment verified and activated.`);
    }).catch((error: unknown) => {
      setAuctions((prev) => {
        const next = prev.map((item) => item.id === auctionId ? auction : item);
        try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
        return next;
      });
      toast(error instanceof Error ? error.message : 'Payment verification could not be saved.');
    });
  };

  const submitBid = ({ auctionId, charges, grandTotalUSD, evidenceMetadata, bidId, rank, bidsCount, submittedAt }: Parameters<DataContextType['submitBid']>[0]): boolean => {
    const evidenceDocket: BidEvidenceDocket = {
      docketRef: evidenceMetadata?.docketRef || `FR8X-EVID-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      termsAccepted: Boolean(evidenceMetadata?.termsAccepted ?? true),
      termsAcceptedAt: evidenceMetadata?.termsAcceptedAt || new Date().toISOString(),
      proposedCarrier: evidenceMetadata?.proposedCarrier || 'Direct Liner Service',
      proposedRouting: evidenceMetadata?.proposedRouting || 'Direct Ocean Passage',
      proposedTransitTime: evidenceMetadata?.proposedTransitTime || '28 Days',
      proposedVesselDate: evidenceMetadata?.proposedVesselDate || new Date().toISOString().slice(0, 10),
      offeredOriginFreeDays: Number(evidenceMetadata?.offeredOriginFreeDays ?? 14),
      offeredDestFreeDays: Number(evidenceMetadata?.offeredDestFreeDays ?? 14),
      bidderUid: user.uid,
      bidderName: user.displayName,
      bidderCompany: user.company,
      bidderEmail: user.email,
      evidenceHash: evidenceMetadata?.evidenceHash || `SHA256:BID:${Date.now()}:${user.uid}:${grandTotalUSD}`,
      ipAddress: 'Not captured',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'FR8X-Client/1.0',
    };

    const newBid: SubmittedBid = {
      id: bidId,
      auctionId,
      bidderUid: user.uid,
      bidderName: user.displayName,
      bidderCompany: user.company,
      bidderHasGoldenTick: user.hasGoldenTick,
      charges,
      grandTotalUSD,
      rank,
      feePaid: 0,
      currency: 'USD',
      submittedAt: submittedAt || new Date().toISOString(),
      status: rank === 1 ? 'winning' : 'outbid',
      evidenceDocket,
    };

    setMySubmittedBids((prev) => [newBid, ...prev.filter((bid) => bid.id !== bidId)]);

    setAuctions((prev) => {
      const next = prev.map((a) => {
        if (a.id !== auctionId) return a;
        return {
          ...a,
          rank: `#${rank}`,
          bidsSubmittedCount: bidsCount,
          bids: [...(a.bids || []).filter((bid) => bid.id !== bidId), newBid],
        };
      });
      try { localStorage.setItem('fr8x_auctions', JSON.stringify(next)); } catch {}
      return next;
    });

    // Save evidence docket directly into audit_logs in Supabase for Godfather
    try {
      const supabase = createClient();
      supabase.from('audit_logs').insert({
        action: 'SUBMIT_BID_EVIDENCE',
        target_id: evidenceDocket.docketRef,
        details: {
          ...evidenceDocket,
          auctionId,
          grandTotalUSD,
          status: 'VERIFIED_LEGAL_EVIDENCE',
        },
      }).then(() => {}).catch(() => {});
    } catch {}

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      queueAction('submit_bid', { auctionId, bid: newBid }, user.uid);
    }

    eventBus.recordEvent({
      eventType: 'auction_bid',
      actorId: user.uid,
      actorCompany: user.company,
      targetId: auctionId,
      metadata: { grandTotalUSD, rank, docketRef: evidenceDocket.docketRef, evidenceDocket },
      immediate: true,
    });

    toast(
      `Bid of USD $${grandTotalUSD.toFixed(2)} submitted with Terms Evidence (${evidenceDocket.docketRef}).`
    );

    return true;
  };

  // Rates
  const addMyRate = async (rateData: Omit<RateItem, 'id' | 'isOwner' | 'sp'>): Promise<boolean> => {
    if (!user?.uid || user.uid === 'guest') throw new Error('Sign in before saving a rate.');
    const providerCompany = (user.company || '').trim();
    if (!providerCompany) {
      throw new Error('Complete your company profile before posting a rate. Provider is mandatory and automatically assigned from your verified organisation.');
    }
    const id = `IRT-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const newRate: RateItem = {
      ...rateData,
      id,
      sp: providerCompany,
      ownerUid: user.uid,
      isOwner: true,
      isSelfPosted: true,
      createdAt: now,
      updatedAt: now,
      status: 'active',
      schemaVersion: 2,
    };
    const cacheRate = () => {
      setMyRates((previous) => {
        const next = [newRate, ...previous.filter((rate) => rate.id !== id)];
        try { localStorage.setItem('fr8x_my_rates', JSON.stringify(next)); } catch {}
        return next;
      });
      setRates((previous) => {
        const next = [newRate, ...previous.filter((rate) => rate.id !== id)];
        try { localStorage.setItem('fr8x_rates', JSON.stringify(next)); } catch {}
        return next;
      });
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      queueAction('create_rate', newRate, user.uid);
      cacheRate();
      return false;
    }

    let response: Response;
    try {
      response = await fetch('/api/rates', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-fr8x-user-uid': user.uid, 'x-fr8x-session': user.uid },
        body: JSON.stringify(newRate),
      });
    } catch {
      queueAction('create_rate', newRate, user.uid);
      cacheRate();
      return false;
    }

    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success !== true) {
      throw new Error(result?.error || `Rate ${id} could not be saved.`);
    }
    cacheRate();
    eventBus.recordEvent({
      eventType: 'rate_edit',
      actorId: user.uid,
      actorCompany: user.company,
      targetId: id,
    });
    return true;
  };

  const updateMyRate = async (rateId: string, updates: Partial<RateItem>): Promise<boolean> => {
    if (!user?.uid || user.uid === 'guest') throw new Error('Sign in before updating a rate.');
    const now = new Date().toISOString();
    const currentRate = myRates.find((rate) => rate.id === rateId);
    if (!currentRate || currentRate.ownerUid !== user.uid) throw new Error('Only the rate owner can update this rate.');
    const updatedRate = { ...currentRate, ...updates, updatedAt: now };
    const cacheRate = () => {
      setMyRates((previous) => {
        const next = previous.map((rate) => rate.id === rateId ? updatedRate : rate);
        try { localStorage.setItem('fr8x_my_rates', JSON.stringify(next)); } catch {}
        return next;
      });
      setRates((previous) => {
        const next = previous.map((rate) => rate.id === rateId ? updatedRate : rate);
        try { localStorage.setItem('fr8x_rates', JSON.stringify(next)); } catch {}
        return next;
      });
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      queueAction('update_rate', { id: rateId, ...updates, updatedAt: now }, user.uid);
      cacheRate();
      return false;
    }

    let response: Response;
    try {
      response = await fetch('/api/rates', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-fr8x-user-uid': user.uid, 'x-fr8x-session': user.uid },
        body: JSON.stringify({ id: rateId, ...updates, updatedAt: now }),
      });
    } catch {
      queueAction('update_rate', { id: rateId, ...updates, updatedAt: now }, user.uid);
      cacheRate();
      return false;
    }

    const result = await response.json().catch(() => null);
    if (!response.ok || result?.success !== true) {
      throw new Error(result?.error || `Rate ${rateId} could not be updated.`);
    }
    cacheRate();
    return true;
  };

  const deleteMyRate = async (rateId: string): Promise<boolean> => {
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

    const removeLocally = () => {
      setMyRates((prev) => {
        const next = prev.filter((r) => r.id !== rateId);
        try { localStorage.setItem('fr8x_my_rates', JSON.stringify(next)); } catch {}
        return next;
      });
      setRates((prev) => {
        const next = prev.filter((r) => r.id !== rateId);
        try { localStorage.setItem('fr8x_rates', JSON.stringify(next)); } catch {}
        return next;
      });
    };

    if (!isOnline) {
      queueAction('delete_rate', { id: rateId }, user.uid);
      removeLocally();
      toast(`Rate ${rateId} queued for deletion (offline).`);
      return true;
    }

    try {
      const response = await fetch(`/api/rates?id=${encodeURIComponent(rateId)}`, {
        method: 'DELETE',
        headers: activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {},
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.success !== true) {
        const msg = result?.error || `Failed to delete rate (${response.status}).`;
        toast(msg);
        return false;
      }
      removeLocally();
      deleteRateInDB(rateId).catch(() => {});
      toast(`Rate ${rateId} deleted.`);
      return true;
    } catch (err: any) {
      toast(err?.message || 'Network error while deleting rate. Please try again.');
      return false;
    }
  };

  const clearAllMyRates = () => {
    setMyRates([]);
    setRates((prev) => {
      const next = prev.filter((r) => !r.isOwner && !r.isSelfPosted && r.ownerUid !== user.uid && !r.id.startsWith('IRT-'));
      try { localStorage.setItem('fr8x_rates', JSON.stringify(next)); } catch {}
      return next;
    });
    try { localStorage.removeItem('fr8x_my_rates'); } catch {}
    toast('All custom i-Rates cleared.');
  };

  const bulkUpdateRates = async (
    rateIds: string[],
    updates: Partial<RateItem>,
    adjustmentPercentage?: number
  ) => {
    const now = new Date().toISOString();
    const updateBatch: { id: string; updates: Partial<RateItem>; revision?: RateVersion }[] = [];

    const updatedRates = rates.map((r) => {
      if (!rateIds.includes(r.id)) return r;

      const revisedD20 = adjustmentPercentage
        ? Math.round(r.d20 * (1 + adjustmentPercentage / 100))
        : updates.d20 ?? r.d20;
      const revisedH40 = adjustmentPercentage
        ? Math.round(r.h40 * (1 + adjustmentPercentage / 100))
        : updates.h40 ?? r.h40;

      const revision: RateVersion = {
        id: `rv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        version: (r.versions?.length || 0) + 1,
        status: 'current',
        createdAt: now,
        d20: revisedD20,
        h40: revisedH40,
        valid: updates.valid || r.valid,
        remark: updates.remark || (adjustmentPercentage ? `Adjusted by ${adjustmentPercentage}%` : r.remark),
        changedBy: user.displayName,
        adjustmentPercentage,
      };

      const newRate: RateItem = {
        ...r,
        ...updates,
        d20: revisedD20,
        h40: revisedH40,
        versions: [revision, ...(r.versions || [])],
        updatedAt: now,
        updatedBy: user.uid,
      };

      updateBatch.push({ id: r.id, updates: newRate, revision });
      return newRate;
    });

    // Persist only the selected rows through the ownership-checked server API.
    const response = await fetch('/api/rates/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rates: updateBatch.map(({ id, updates: rateUpdates }) => ({ ...rateUpdates, id })) }),
    }).catch(() => null);

    if (!response?.ok) {
      const result = await response?.json().catch(() => null);
      toast(result?.error || 'Could not save the selected rates. Refresh and try again.');
      return;
    }

    setRates(updatedRates);
    try { localStorage.setItem('fr8x_rates', JSON.stringify(updatedRates)); } catch {}
    setMyRates((previous) => {
      const next = previous.map((rate) => updatedRates.find((updated) => updated.id === rate.id) || rate);
      try { localStorage.setItem('fr8x_my_rates', JSON.stringify(next)); } catch {}
      return next;
    });

    try {
      await batchUpdateRatesInDB(updateBatch);
    } catch {}

    toast(`Successfully updated ${rateIds.length} rates with revision history.`);
  };

  const bulkImportRates = async (importedRates: Partial<RateItem>[], sourceFile?: File | null) => {
    const validRows: RateItem[] = [];
    const errors: string[] = [];

    importedRates.forEach((row, index) => {
      const lineNum = index + 2;
      const blankFields = [
        ['Carrier', row.carrier], ['POR', row.por], ['POL', row.pol], ['POD', row.pod], ['FPOD', row.fpod],
        ['20DV', Number(row.d20) > 0 ? 'present' : ''], ['40HC', Number(row.h40) > 0 ? 'present' : ''],
        ['Free time', row.ft], ['Validity', row.valid], ['Transit time', row.tt], ['Routing', row.route], ['Remarks', row.remarks || row.remark],
      ].filter(([, value]) => !String(value || '').trim()).map(([label]) => label);
      if (blankFields.length) {
        errors.push(`Row ${lineNum} saved with blank fields: ${blankFields.slice(0, 6).join(', ')}${blankFields.length > 6 ? ', and more' : ''}.`);
      }

      const id = `IRT-${crypto.randomUUID()}`;
      validRows.push({
        id,
        sp: user.company || '',
        carrier: row.carrier || '',
        por: (row.por || '').trim(),
        pol: (row.pol || '').trim(),
        pod: (row.pod || '').trim(),
        fpod: (row.fpod || '').trim(),
        d20: Number(row.d20) > 0 ? Number(row.d20) : 0,
        h40: Number(row.h40) > 0 ? Number(row.h40) : 0,
        ft: row.ft || '',
        tt: row.tt || '',
        valid: row.valid || '',
        rateType: row.rateType || '',
        route: row.route || '',
        remark: (row.remarks || row.remark || '').trim(),
        remarks: (row.remarks || row.remark || '').trim(),
        ownerUid: user.uid,
        isOwner: true,
        isSelfPosted: true,
        createdAt: new Date().toISOString(),
        status: 'active',
        schemaVersion: 2,
      });
    });

    if (validRows.length > 0) {
      if (!sourceFile) {
        return { count: 0, errors: [...errors, 'The original CSV file is required so the server can inspect it before import.'] };
      }

      const formData = new FormData();
      formData.append('rates', JSON.stringify(validRows));
      formData.append('sourceFile', sourceFile, sourceFile.name);
      const response = await fetch('/api/rates/bulk', { method: 'POST', body: formData }).catch(() => null);
      const serverResult = await response?.json().catch(() => null);
      if (!response?.ok || !serverResult?.success) {
        return {
          count: 0,
          errors: [...errors, serverResult?.error || 'Rate import failed. The uploaded file was not saved.'],
        };
      }

      setMyRates((prev) => {
        const next = [...validRows, ...prev];
        try { localStorage.setItem('fr8x_my_rates', JSON.stringify(next)); } catch {}
        return next;
      });
      setRates((prev) => {
        const next = [...validRows, ...prev];
        try { localStorage.setItem('fr8x_rates', JSON.stringify(next)); } catch {}
        return next;
      });

      toast(`Successfully imported ${serverResult.count} scanned rates into i-Rates inventory.`);
    }

    return { count: validRows.length, errors };
  };

  const loadMoreRates = useCallback(async () => {
    if (!hasMoreRates || isLoadingMoreRates) return;
    setIsLoadingMoreRates(true);
    try {
      const response = await fetch(`/api/rates?limit=50&offset=${nextRateOffset}`);
      const data = await response.json();
      if (!response.ok || !data?.success || !Array.isArray(data.rates)) {
        throw new Error(data?.error || 'Could not load more rates.');
      }

      const pageRates = data.rates.filter((rate: RateItem) => !isDummyRate(rate));
      setRates((previous) => {
        const merged = new Map(previous.filter((rate) => !isDummyRate(rate)).map((rate) => [rate.id, rate]));
        pageRates.forEach((rate: RateItem) => merged.set(rate.id, rate));
        const result = Array.from(merged.values());
        try { localStorage.setItem('fr8x_rates', JSON.stringify(result)); } catch {}
        return result;
      });
      const ownPageRates = pageRates.filter((rate: RateItem) => rate.ownerUid === user?.uid);
      if (ownPageRates.length > 0) {
        setMyRates((previous) => {
          const merged = new Map(previous.filter((rate) => !isDummyRate(rate)).map((rate) => [rate.id, rate]));
          ownPageRates.forEach((rate: RateItem) => merged.set(rate.id, rate));
          const result = Array.from(merged.values());
          try { localStorage.setItem('fr8x_my_rates', JSON.stringify(result)); } catch {}
          return result;
        });
      }
      setNextRateOffset(Number(data.nextOffset) || nextRateOffset + pageRates.length);
      setHasMoreRates(Boolean(data.hasMore));
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not load more rates.');
    } finally {
      setIsLoadingMoreRates(false);
    }
  }, [hasMoreRates, isLoadingMoreRates, nextRateOffset, toast, user?.uid]);

  const dataContextValue = useMemo<DataContextType>(
    () => ({
      posts,
      addPost,
      editPost,
      deletePost,
      toggleHidePost,
      reactPost,
      togglePostSupport,
      togglePostCritique,
      togglePostAmplify,
      savePost,
      reportTarget,
      reports,
      addComment,
      addReply,
      addNestedReply,
      reactComment,
      reactReply,
      jobs,
      addJob,
      deleteJob,
      verifyJobPayment,
      topics,
      addTopic,
      updateTopic,
      deleteTopic,
      addTopicReply,
      deleteTopicReply,
      reactTopic,
      reactTopicReply,
      reviews,
      addReview,
      updateReviewRemark,
      reactReviewRemark,
      cases,
      addCase,
      agreeCase,
      disputeCase,
      auctions,
      addAuction,
      updateAuctionStatus,
      cancelAuction,
      verifyAuctionPayment,
      submitBid,
      mySubmittedBids,
      rates,
      myRates,
      hasMoreRates,
      isLoadingMoreRates,
      loadMoreRates,
      addMyRate,
      updateMyRate,
      deleteMyRate,
      clearAllMyRates,
      bulkImportRates,
      bulkUpdateRates,
      notifications,
      refreshNotifications,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotification,
      clearAllNotifications,
      masterLocations,
      masterCarriers,
      masterEquipment,
      masterCommodities,
      masterIncoterms,
      masterTaxCodes,
      isLoading,
      isHydrated,
      saveDraftAction: async (id, type, data) => {
        await saveDraft(id, type, data);
      },
      getDraftAction: async (id) => {
        return await getDraft(id);
      },
      deleteDraftAction: async (id) => {
        await deleteDraft(id);
      },
      recordRecentAction: async (id, type, title, summary) => {
        await recordRecentlyViewed(id, type, title, summary);
      },
      getRecentlyViewedAction: async (type, limitCount) => {
        return await getRecentlyViewed(type, limitCount);
      },
    }),
    // Intentional: Context value is memoized on dataset mutations; handler closures reference live state
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      posts,
      reports,
      jobs,
      topics,
      reviews,
      cases,
      auctions,
      mySubmittedBids,
      rates,
      myRates,
      hasMoreRates,
      isLoadingMoreRates,
      loadMoreRates,
      notifications,
      masterLocations,
      masterCarriers,
      masterEquipment,
      masterCommodities,
      masterIncoterms,
      masterTaxCodes,
      isLoading,
      isHydrated,
    ]
  );

  return (
    <DataContext.Provider value={dataContextValue}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
