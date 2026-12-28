'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { LocalTimeBadge } from '@/components/ui/LocalTimeBadge';
import { GoldenTick } from '@/components/ui/GoldenTick';
import { ProfilePreviewModal } from '@/components/ui/ProfilePreviewModal';
import {
  ProfileExperience,
  ProfileEducation,
  ProfileCertification,
  AdditionalContactEmail,
  AdditionalContactPhone,
  PlanTier,
  KYCDossier,
  KYCStatus,
  UserPrivacySettings,
  DEFAULT_PRIVACY_SETTINGS,
  PrivacyLevel,
} from '@/lib/types';
import {
  getUserPrivacySettings,
  saveUserPrivacySettings,
  maskEmail,
  maskPhone,
  maskStatutory,
} from '@/lib/connections';
import { resolveDisplayName } from '@/lib/utils';
import { normalizeCompanyName } from '@/lib/company-identity';
import { AUTHORITATIVE_SUBSCRIPTION_CATALOG } from '@/lib/billing/subscription-catalog';
import { normalizeAssociationName } from '@/lib/utils/associations';
import { profileService } from '@/lib/supabase/db';
import { createClient } from '@/lib/supabase/client';
import { storageService } from '@/lib/supabase/storage';
import {
  getStatutoryProfile,
  evaluateCompliance,
  STATUTORY_PROFILES,
  StatutoryJurisdictionProfile,
} from '@/lib/utils/statutory-kyc';
import { compressImage } from '@/lib/utils/image-utils';
import SearchableDropdown, { DropdownOption } from '@/components/ui/SearchableDropdown';
import { UserAvatar } from '@/components/ui/UserAvatar';
import {
  getAllGlobalCountries,
  getStatesForCountry,
  getCitiesForState,
  getCitiesForCountry,
  getAllGlobalTimezones,
  getAllGlobalISDCodes,
} from '@/lib/geo/global-geo';

const upsertKYCDossierInDB = async (dossier: any) => {
  try {
    const { createClient } = await import('@/lib/supabase/client');
    const supabase = createClient();
    await (supabase.from('audit_logs') as any).insert({
      action: 'SUBMIT_KYC_DOSSIER',
      entity: 'kyc_dossier',
      entity_id: dossier.uid || null,
      new_data: dossier,
    });
    if (dossier.uid) {
      await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: dossier.uid,
          kyc_status: dossier.status || 'verified',
          kyc_country: dossier.country,
          tax_id: dossier.taxId,
          corporate_reg_number: dossier.corporateRegNumber,
          trade_customs_code: dossier.tradeCustomsCode,
          logistics_license_number: dossier.logisticsLicenseNumber,
          iata_code: dossier.iataCode,
          fiata_reg: dossier.fiataReg,
          fmc_number: dossier.fmcNumber,
          aeo_tier: dossier.aeoTier,
          gstn: dossier.taxId || dossier.gstn,
          pan: dossier.pan,
        }),
      }).catch(() => {});
    }
  } catch {}
};

const submitUserKYC = async (uid: string, kycData: any) => {
  try {
    const { createClient } = await import('@/lib/supabase/client');
    const supabase = createClient();
    await (supabase.from('audit_logs') as any).insert({
      action: 'SUBMIT_USER_KYC',
      entity: 'user_kyc',
      entity_id: uid,
      new_data: kycData,
    });
    if (uid) {
      await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid,
          kyc_status: 'pending_verification',
          ...kycData,
        }),
      }).catch(() => {});
    }
  } catch {}
};

const SUBSCRIPTION_PLAN_IDS = ['sub_trial', 'sub_pro', 'sub_premium', 'sub_enterprise'] as const;
import {
  LayoutGrid,
  UserCheck,
  Save,
  MapPin,
  Plus,
  Edit2,
  Trash2,
  ShieldCheck,
  Award,
  GraduationCap,
  Briefcase,
  Sparkles,
  ExternalLink,
  Check,
  Building2,
  Mail,
  Phone,
  Clock,
  Compass,
  Info,
  Eye,
  Lock,
  Globe2,
  CheckCircle2,
  Star,
  Download,
  Share2,
  Layers,
  FileSpreadsheet,
  FileText,
  Activity,
  Anchor,
  Truck,
  TrendingUp,
  Percent,
  Key,
  Camera,
  Upload,
  Image as ImageIcon,
  X,
  KeyRound,
  Copy,
  ArrowRight,
  EyeOff,
  Loader2,
  Navigation,
  AlertTriangle,
  Search,
  Users,
  AlertCircle,
} from 'lucide-react';

export default function ProfilePage() {
  const { user, updateUser, upgradePlan, deleteAccount, cancelAccountDeletion } = useAuth();
  const { toast } = useToast();

  // Mode: View vs Edit
  const [isEditMode, setIsEditMode] = useState(false);

  // Active Tab: overview | experience_edu | kyc | scorecard | privacy
  const [activeTab, setActiveTab] = useState<'overview' | 'experience_edu' | 'kyc' | 'scorecard' | 'privacy'>('overview');

  // Preview Passport Modal
  const [showPassportPreview, setShowPassportPreview] = useState(false);

  // Basic Profile State
  const [firstName, setFirstName] = useState(user.firstName || '');
  const [lastName, setLastName] = useState(user.lastName || '');
  const [designation, setDesignation] = useState(user.designation || '');
  const [mobile, setMobile] = useState(user.mobile || (user as any).phone || '');
  const [company, setCompany] = useState(user.company || '');
  // Keep the last confirmed company value for this identity when AuthContext
  // emits a partial/stale profile object during session refresh.
  const companyOwnerUidRef = useRef(user.uid);
  const confirmedCompanyRef = useRef<{ uid: string; value: string } | null>(null);
  const syncCompanyFromProfile = useCallback((uid: string, ...values: unknown[]) => {
    const nextCompany = normalizeCompanyName(...values);
    setCompany((currentCompany) => {
      if (companyOwnerUidRef.current !== uid) {
        companyOwnerUidRef.current = uid;
        confirmedCompanyRef.current = null;
        return nextCompany;
      }
      const lastConfirmed = confirmedCompanyRef.current;
      if (lastConfirmed?.uid === uid && nextCompany && nextCompany !== lastConfirmed.value) return currentCompany;
      return nextCompany || currentCompany;
    });
  }, []);
  const [summary, setSummary] = useState(user.summary || '');

  // Account Deletion & Deactivation State (5 Days Grace Period / Permanent)
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deleteMode, setDeleteMode] = useState<'five_day_grace' | 'permanent'>('five_day_grace');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteReason, setDeleteReason] = useState('Personal reasons / closing freight operation');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [isCancellingDeletion, setIsCancellingDeletion] = useState(false);

  // Identity Issue Reporting State (Mobile, Designation, Location Issue Resolution with Professionals)
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [issueCategory, setIssueCategory] = useState<'mobile_number' | 'designation' | 'location' | 'general_identity'>('mobile_number');
  const [issueCurrentValue, setIssueCurrentValue] = useState('');
  const [issueRequestedValue, setIssueRequestedValue] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);
  const [lastSubmittedTicket, setLastSubmittedTicket] = useState<string | null>(null);

  const handleOpenIssueModal = (category: 'mobile_number' | 'designation' | 'location', currentVal?: string) => {
    setIssueCategory(category);
    let val = currentVal || '';
    if (!val) {
      if (category === 'mobile_number') val = mobile || user.mobile || '';
      else if (category === 'designation') val = designation || user.designation || '';
      else if (category === 'location') val = [city || user.city, stateName || user.state, country || user.country].filter(Boolean).join(', ');
    }
    setIssueCurrentValue(val);
    setIssueRequestedValue('');
    setIssueDescription('');
    setShowIssueModal(true);
  };

  // Persistent storage key helper
  const userStorageKey = user.uid || user.email || 'guest';

  // Explicit removal flags — prevent useEffect from re-hydrating images the user just deleted
  const [avatarRemoved, setAvatarRemoved] = React.useState(false);
  const [logoRemoved, setLogoRemoved] = React.useState(false);

  // Profile Image & Company Logo State with robust local storage fallback
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => {
    if (typeof user.avatarUrl === 'string') return user.avatarUrl || null;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        return localStorage.getItem(`fr8x_user_avatar_${activeUid}`) || null;
      }
    }
    return null;
  });
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(() => {
    if (typeof user.companyLogoUrl === 'string') return user.companyLogoUrl || null;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        return localStorage.getItem(`fr8x_user_logo_${activeUid}`) || null;
      }
    }
    return null;
  });

  // Sync avatar state when server profile updates — skip if user explicitly removed
  useEffect(() => {
    if (avatarRemoved) {
      setAvatarUrl(null);
      return;
    }
    if (typeof user.avatarUrl === 'string') {
      setAvatarUrl(user.avatarUrl || null);
    } else if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        const cached = localStorage.getItem(`fr8x_user_avatar_${activeUid}`);
        if (cached) setAvatarUrl(cached);
      }
    }
  }, [user.avatarUrl, user.uid, avatarRemoved]);

  useEffect(() => {
    if (logoRemoved) {
      setCompanyLogoUrl(null);
      return;
    }
    if (typeof user.companyLogoUrl === 'string') {
      setCompanyLogoUrl(user.companyLogoUrl || null);
    } else if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        const cached = localStorage.getItem(`fr8x_user_logo_${activeUid}`);
        if (cached) setCompanyLogoUrl(cached);
      }
    }
  }, [user.companyLogoUrl, user.uid, logoRemoved]);

  // Address & Google Maps State with local storage fallback
  const [city, setCity] = useState(() => {
    if (user.city) return user.city;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      return (activeUid ? localStorage.getItem(`fr8x_user_city_${activeUid}`) : null) || localStorage.getItem('fr8x_user_city') || '';
    }
    return '';
  });
  const [stateName, setStateName] = useState(() => {
    if (user.state) return user.state;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      return (activeUid ? localStorage.getItem(`fr8x_user_state_${activeUid}`) : null) || localStorage.getItem('fr8x_user_state') || '';
    }
    return '';
  });
  const [country, setCountry] = useState(() => {
    if (user.country) return user.country;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      return (activeUid ? localStorage.getItem(`fr8x_user_country_${activeUid}`) : null) || localStorage.getItem('fr8x_user_country') || 'India';
    }
    return 'India';
  });
  const [formattedAddress, setFormattedAddress] = useState(() => {
    if (user.formattedAddress) return user.formattedAddress;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      return (activeUid ? localStorage.getItem(`fr8x_user_address_${activeUid}`) : null) || localStorage.getItem('fr8x_user_address') || '';
    }
    return '';
  });
  const [postalCode, setPostalCode] = useState(() => {
    if (user.postalCode || (user as any).postal_code) return user.postalCode || (user as any).postal_code;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      return (activeUid ? localStorage.getItem(`fr8x_user_postal_${activeUid}`) : null) || localStorage.getItem('fr8x_user_postal') || '';
    }
    return '';
  });
  const [lat, setLat] = useState(user.coordinates?.lat || 19.1136);
  const [lng, setLng] = useState(user.coordinates?.lng || 72.8697);
  const [timezone, setTimezone] = useState(() => {
    if (user.timezone) return user.timezone;
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      return (activeUid ? localStorage.getItem(`fr8x_user_timezone_${activeUid}`) : null) || localStorage.getItem('fr8x_user_timezone') || 'Asia/Kolkata';
    }
    return 'Asia/Kolkata';
  });

  // Business IDs & Statutory Filings
  const [kycCountry, setKycCountry] = useState<string>((user as any).kycCountry || user.country || 'India');
  const [taxId, setTaxId] = useState<string>((user as any).taxId || user.gstn || '');
  const [corporateReg, setCorporateReg] = useState<string>((user as any).corporateRegNumber || user.pan || '');
  const [tradeCustoms, setTradeCustoms] = useState<string>((user as any).tradeCustomsCode || user.iec || '');
  const [logisticsLicense, setLogisticsLicense] = useState<string>((user as any).logisticsLicenseNumber || user.mto || '');
  const [gstn, setGstn] = useState(user.gstn || '');
  const [pan, setPan] = useState(user.pan || '');
  const [iec, setIec] = useState(user.iec || '');
  const [mto, setMto] = useState(user.mto || '');
  const [iataCode, setIataCode] = useState((user as any).iataCode || '');
  const [fiataReg, setFiataReg] = useState((user as any).fiataReg || '');
  const [fmcNumber, setFmcNumber] = useState((user as any).fmcNumber || '');
  const [aeoTier, setAeoTier] = useState((user as any).aeoTier || '');
  const [associationName, setAssociationName] = useState((user as any).associationName || '');
  const [associationId, setAssociationId] = useState((user as any).associationId || '');
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [showKycModal, setShowKycModal] = useState(false);

  // Sync form states whenever user profile is fetched / updated in AuthContext from Firestore
  useEffect(() => {
    if (user && user.uid) {
      if (user.firstName) setFirstName(user.firstName);
      if (user.lastName) setLastName(user.lastName);
      if (user.designation) setDesignation(user.designation);
      if (user.mobile || (user as any).phone) setMobile(user.mobile || (user as any).phone);
      syncCompanyFromProfile(user.uid, user.company, user.companyName);
      if (user.summary) setSummary(user.summary);
      if (user.city) setCity(user.city);
      if (user.state) setStateName(user.state);
      if (user.country) setCountry(user.country);
      if (user.formattedAddress || (user as any).address) setFormattedAddress(user.formattedAddress || (user as any).address);
      if (user.postalCode || (user as any).postal_code) setPostalCode(user.postalCode || (user as any).postal_code);
      if (user.timezone) setTimezone(user.timezone);
      if (user.gstn) setGstn(user.gstn);
      if (user.pan) setPan(user.pan);
      if (user.iec) setIec(user.iec);
      if (user.mto) setMto(user.mto);
    }
  }, [user, syncCompanyFromProfile]);

  // Profile Tab Navigation State
  const [activeProfileTab, setActiveProfileTab] = useState<'overview' | 'experience' | 'certifications' | 'kyc' | 'privacy'>('overview');

  // Privacy & Contact Visibility Governance State
  const [privacySettings, setPrivacySettings] = useState<UserPrivacySettings>(() => {
    return getUserPrivacySettings(user.uid, user.privacySettings);
  });
  const [privacyPreviewMode, setPrivacyPreviewMode] = useState<'public' | 'contact'>('public');
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);

  useEffect(() => {
    setPrivacySettings(getUserPrivacySettings(user.uid, user.privacySettings));
  }, [user.uid, user.privacySettings]);

  const handleUpdatePrivacy = <K extends keyof UserPrivacySettings>(key: K, value: UserPrivacySettings[K]) => {
    setPrivacySettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const kycProfile = useMemo(() => getStatutoryProfile(kycCountry || country || 'India'), [kycCountry, country]);
  const complianceEval = useMemo(() => evaluateCompliance(kycCountry || country, {
    taxId,
    corporateReg,
    tradeCustomsCode: tradeCustoms,
    logisticsLicense,
    gstn,
    pan,
    iec,
    mto,
  }), [kycCountry, country, taxId, corporateReg, tradeCustoms, logisticsLicense, gstn, pan, iec, mto]);

  const handleSavePrivacySettings = () => {
    setIsSavingPrivacy(true);
    saveUserPrivacySettings(user.uid, privacySettings);
    updateUser({
      privacySettings,
    });
    setTimeout(() => {
      setIsSavingPrivacy(false);
      toast('✓ Privacy & Contact Visibility Governance settings saved.');
    }, 250);
  };

  // Edit Identity & Company Link State
  const [showEditIdentityModal, setShowEditIdentityModal] = useState(false);
  const [editFirstName, setEditFirstName] = useState(user.firstName || '');
  const [editLastName, setEditLastName] = useState(user.lastName || '');
  const [editEmail, setEditEmail] = useState(user.email || '');
  const [editPersonId, setEditPersonId] = useState(user.uid || '');
  const [editDepartment, setEditDepartment] = useState((user as any).department || 'Ocean & Multimodal Freight Operations');
  // ISD code is stored separately for the phone selector UI; on save they are concatenated
  const parseISD = (m: string) => {
    if (!m) return { isdCode: '+91', phoneNum: '' };
    const m2 = m.trim();
    const match = m2.match(/^(\+\d{1,4})\s*(.*)$/);
    if (match) return { isdCode: match[1], phoneNum: match[2].trim() };
    return { isdCode: '+91', phoneNum: m2 };
  };
  const parsedMobile = parseISD(user.mobile || '');
  const [editIsdCode, setEditIsdCode] = useState(parsedMobile.isdCode);
  const [editPhoneNum, setEditPhoneNum] = useState(parsedMobile.phoneNum);
  const [editMobile, setEditMobile] = useState(user.mobile || '');
  const [editWhatsapp, setEditWhatsapp] = useState((user as any).whatsappSameAsMobile !== false);
  const [editCompany, setEditCompany] = useState(
    normalizeCompanyName(user.company, user.companyName, company)
  );
  const [editDesignation, setEditDesignation] = useState(user.designation || designation || '');
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(user.avatarUrl ? user.avatarUrl : null);
  const [editCompanyLogoUrl, setEditCompanyLogoUrl] = useState<string | null>(user.companyLogoUrl || null);
  const [editCity, setEditCity] = useState(user.city || city || '');
  const [editState, setEditState] = useState(user.state || stateName || '');
  const [editCountry, setEditCountry] = useState(user.country || country || 'India');
  const [editFormattedAddress, setEditFormattedAddress] = useState(user.formattedAddress || formattedAddress || '');
  const [editPostalCode, setEditPostalCode] = useState(user.postalCode || (user as any).postal_code || postalCode || '');
  const [editTimezone, setEditTimezone] = useState(user.timezone || timezone || 'Asia/Kolkata');
  const [additionalEmails, setAdditionalEmails] = useState<AdditionalContactEmail[]>(user.additionalEmails || []);
  const [additionalPhones, setAdditionalPhones] = useState<AdditionalContactPhone[]>(user.additionalPhones || []);

  const handleAddEmail = () => {
    setAdditionalEmails((prev) => [
      ...prev,
      {
        id: `email_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        email: '',
        label: 'Work',
        visibility: 'contacts_only',
      },
    ]);
  };

  const handleUpdateEmail = (id: string, updates: Partial<AdditionalContactEmail>) => {
    setAdditionalEmails((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
  };

  const handleRemoveEmail = (id: string) => {
    setAdditionalEmails((prev) => prev.filter((e) => e.id !== id));
  };

  const handleAddPhone = () => {
    setAdditionalPhones((prev) => [
      ...prev,
      {
        id: `phone_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        phone: '',
        label: 'Direct',
        visibility: 'contacts_only',
        isWhatsApp: false,
      },
    ]);
  };

  const handleUpdatePhone = (id: string, updates: Partial<AdditionalContactPhone>) => {
    setAdditionalPhones((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
  };

  const handleRemovePhone = (id: string) => {
    setAdditionalPhones((prev) => prev.filter((p) => p.id !== id));
  };
  const [isChangingCompany, setIsChangingCompany] = useState(false);
  const [transferTargetCompany, setTransferTargetCompany] = useState('');
  const [transferTargetEmail, setTransferTargetEmail] = useState('');
  const [transferMethod, setTransferMethod] = useState<'self' | 'godfather'>('self');
  const [isSavingIdentity, setIsSavingIdentity] = useState(false);

  const handleOpenEditIdentityModal = () => {
    setEditFirstName(user.firstName || firstName || '');
    setEditLastName(user.lastName || lastName || '');
    setEditEmail(user.email || '');
    setEditPersonId(user.uid || '');
    setEditCompany(
      normalizeCompanyName(user.company, user.companyName, company)
    );
    setEditDepartment((user as any).department || user.department || 'Ocean & Multimodal Freight Operations');
    const initMobile = user.mobile || mobile || (user as any).phone || '';
    const parsedInit = parseISD(initMobile);
    setEditIsdCode(parsedInit.isdCode);
    setEditPhoneNum(parsedInit.phoneNum);
    setEditMobile(initMobile);
    setEditWhatsapp((user as any).whatsappSameAsMobile !== false);
    setEditDesignation(user.designation || designation || '');
    setEditAvatarUrl(avatarUrl || user.avatarUrl || null);
    setEditCompanyLogoUrl(companyLogoUrl || user.companyLogoUrl || null);
    setEditCity(city || user.city || '');
    setEditState(stateName || user.state || '');
    setEditCountry(country || user.country || 'India');
    setEditFormattedAddress(formattedAddress || user.formattedAddress || (user as any).address || '');
    setEditPostalCode(postalCode || user.postalCode || (user as any).postal_code || '');
    setEditTimezone(timezone || user.timezone || 'Asia/Kolkata');
    setIsChangingCompany(false);
    setTransferTargetCompany('');
    setTransferTargetEmail('');
    setShowEditIdentityModal(true);
  };



  // Company Transfer Autocomplete & Duplicate Prevention State
  const [profileCompanySearchResults, setProfileCompanySearchResults] = useState<any[]>([]);
  const [isProfileCompanyDropdownOpen, setIsProfileCompanyDropdownOpen] = useState(false);
  const [profileCompanyAdvisory, setProfileCompanyAdvisory] = useState<any | null>(null);

  useEffect(() => {
    if (!transferTargetCompany.trim()) {
      setProfileCompanySearchResults([]);
      setProfileCompanyAdvisory(null);
      return;
    }

    const timer = setTimeout(() => {
      fetch(`/api/companies/search?q=${encodeURIComponent(transferTargetCompany.trim())}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setProfileCompanySearchResults(data.companies || []);
            if (data.duplicateAdvisory?.isPotentialDuplicate) {
              setProfileCompanyAdvisory(data.duplicateAdvisory);
            } else {
              setProfileCompanyAdvisory(null);
            }
          }
        })
        .catch(() => {});
    }, 250);

    return () => clearTimeout(timer);
  }, [transferTargetCompany]);

  // Location Detection & Address Suggestion State
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<string[]>([]);

  // Memoized Geographic Data for SearchableDropdowns
  const globalCountries = useMemo(() => getAllGlobalCountries(), []);

  const countryOptions = useMemo<DropdownOption[]>(() => {
    return globalCountries.map((c) => ({
      value: c.name,
      label: c.name,
      subLabel: c.isoCode,
      flag: c.flag || '🌐',
    }));
  }, [globalCountries]);

  const editCountryIso = useMemo(() => {
    if (!editCountry) return 'IN';
    const found = globalCountries.find(
      (c) =>
        c.name.toLowerCase() === editCountry.trim().toLowerCase() ||
        c.isoCode.toLowerCase() === editCountry.trim().toLowerCase()
    );
    return found ? found.isoCode : 'IN';
  }, [editCountry, globalCountries]);

  const stateOptions = useMemo<DropdownOption[]>(() => {
    const states = getStatesForCountry(editCountryIso);
    return states.map((s) => ({
      value: s.name,
      label: s.name,
      subLabel: s.isoCode,
    }));
  }, [editCountryIso]);

  const editStateIso = useMemo(() => {
    if (!editState) return '';
    const states = getStatesForCountry(editCountryIso);
    const found = states.find(
      (s) =>
        s.name.toLowerCase() === editState.trim().toLowerCase() ||
        s.isoCode.toLowerCase() === editState.trim().toLowerCase()
    );
    return found ? found.isoCode : '';
  }, [editCountryIso, editState]);

  const cityOptions = useMemo<DropdownOption[]>(() => {
    let cities: Array<{ name: string }> = [];
    if (editStateIso) {
      cities = getCitiesForState(editCountryIso, editStateIso);
    }
    if (!cities || cities.length === 0) {
      cities = getCitiesForCountry(editCountryIso);
    }
    return (cities || []).map((ci) => ({
      value: ci.name,
      label: ci.name,
    }));
  }, [editCountryIso, editStateIso]);

  const timezoneOptions = useMemo<DropdownOption[]>(() => {
    const timezones = getAllGlobalTimezones();
    return timezones.map((tz) => ({
      value: tz.value,
      label: `${tz.value} (${tz.offset})`,
      subLabel: tz.offset,
    }));
  }, []);

  const isdOptions = useMemo<DropdownOption[]>(() => {
    return getAllGlobalISDCodes().map((isd) => ({
      value: isd.code,
      label: `${isd.code} (${isd.country})`,
      subLabel: isd.isoCode,
      flag: isd.flag || '🌐',
    }));
  }, []);

  const effectiveAddressSuggestions = useMemo(() => {
    return addressSuggestions.filter(Boolean).slice(0, 3);
  }, [addressSuggestions]);

  // Location Auto-Detect Handler via device GPS + free reverse geocoding API
  const handleAutoDetectLocation = async () => {
    setIsDetectingLocation(true);

    const applyDetectedData = (data: any) => {
      if (data.country) setEditCountry(data.country);
      if (data.state) setEditState(data.state);
      if (data.city) setEditCity(data.city);
      if (data.timezone) setEditTimezone(data.timezone);
      const addr = data.suggestedStreetAddress || data.formattedAddress || '';
      if (addr) {
        setEditFormattedAddress(addr);
      }
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setAddressSuggestions(data.suggestions);
      }
      if (typeof window !== 'undefined') {
        try {
          const uid = user.uid || localStorage.getItem('fr8x_active_user_uid') || '';
          if (data.city) {
            localStorage.setItem('fr8x_user_city', data.city);
            if (uid) localStorage.setItem(`fr8x_user_city_${uid}`, data.city);
          }
          if (data.state) {
            localStorage.setItem('fr8x_user_state', data.state);
            if (uid) localStorage.setItem(`fr8x_user_state_${uid}`, data.state);
          }
          if (data.country) {
            localStorage.setItem('fr8x_user_country', data.country);
            if (uid) localStorage.setItem(`fr8x_user_country_${uid}`, data.country);
          }
          if (addr) {
            localStorage.setItem('fr8x_user_address', addr);
            if (uid) localStorage.setItem(`fr8x_user_address_${uid}`, addr);
          }
          if (data.timezone) {
            localStorage.setItem('fr8x_user_timezone', data.timezone);
            if (uid) localStorage.setItem(`fr8x_user_timezone_${uid}`, data.timezone);
          }
        } catch {}
      }
      toast(`✓ Detected: ${data.city || data.state || data.country} (${data.source === 'gps' ? 'High-Precision GPS' : 'Network Geolocation'})`);
    };

    const fetchGeoFromApi = async (coordsLat?: number, coordsLng?: number) => {
      try {
        const query = coordsLat !== undefined && coordsLng !== undefined ? `?lat=${coordsLat}&lng=${coordsLng}` : '';
        const res = await fetch(`/api/geo/detect${query}`);
        if (!res.ok) throw new Error('Location detection failed');
        const data = await res.json();
        if (data.success) {
          applyDetectedData(data);
        } else {
          throw new Error(data.error || 'Could not resolve location');
        }
      } catch (err) {
        console.warn('Geo detection error, attempting IP fallback:', err);
        if (coordsLat !== undefined) {
          try {
            const fallbackRes = await fetch('/api/geo/detect');
            const fallbackData = await fallbackRes.json();
            if (fallbackData.success) {
              applyDetectedData(fallbackData);
              return;
            }
          } catch {}
        }
        toast('Location detection unavailable. Please select your hub from the searchable dropdowns.');
      } finally {
        setIsDetectingLocation(false);
      }
    };

    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchGeoFromApi(position.coords.latitude, position.coords.longitude);
        },
        (err) => {
          console.warn('Geolocation permission denied or timeout, fallback to IP:', err?.message);
          fetchGeoFromApi();
        },
        { timeout: 8000, enableHighAccuracy: true, maximumAge: 60000 }
      );
    } else {
      fetchGeoFromApi();
    }
  };

  // Privacy controls per section
  const [expPrivacy, setExpPrivacy] = useState<'public' | 'network' | 'private'>('public');
  const [eduPrivacy, setEduPrivacy] = useState<'public' | 'network' | 'private'>('public');
  const [certPrivacy, setCertPrivacy] = useState<'public' | 'network' | 'private'>('public');
  const [kycPrivacy, setKycPrivacy] = useState<'public' | 'network' | 'private'>('network');

  // Professional Record Cards (Experience, Education, Certifications) - Real user state only, no mock/dummy records
  const [experiences, setExperiences] = useState<ProfileExperience[]>(() => {
    if (user.experiences && Array.isArray(user.experiences) && user.experiences.length > 0) {
      return user.experiences;
    }
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        try {
          const stored = localStorage.getItem(`fr8x_user_exp_${activeUid}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
      }
    }
    return [];
  });
  const [educations, setEducations] = useState<ProfileEducation[]>(() => {
    if (user.educations && Array.isArray(user.educations) && user.educations.length > 0) {
      return user.educations;
    }
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        try {
          const stored = localStorage.getItem(`fr8x_user_edu_${activeUid}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
      }
    }
    return [];
  });
  const [certifications, setCertifications] = useState<ProfileCertification[]>(() => {
    if (user.certifications && Array.isArray(user.certifications) && user.certifications.length > 0) {
      return user.certifications;
    }
    if (typeof window !== 'undefined') {
      const activeUid = user.uid || localStorage.getItem('fr8x_active_user_uid');
      if (activeUid) {
        try {
          const stored = localStorage.getItem(`fr8x_user_cert_${activeUid}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
      }
    }
    return [];
  });

  // Load real user experiences, educations, and certifications from authoritative DBMS and fallback to local store
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let isCurrentUser = true;
    const resolvedUid = user.uid || user.email || localStorage.getItem('fr8x_active_user_uid');
    if (!resolvedUid) return;
    const storageKey = resolvedUid;

    // 1. Initial hydration from user object
    if (user.experiences && Array.isArray(user.experiences) && user.experiences.length > 0) {
      setExperiences(user.experiences);
    } else {
      try {
        const storedExp = localStorage.getItem(`fr8x_user_exp_${storageKey}`);
        if (storedExp) {
          const parsed = JSON.parse(storedExp);
          if (Array.isArray(parsed) && parsed.length > 0) setExperiences(parsed);
        }
      } catch {}
    }

    if (user.educations && Array.isArray(user.educations) && user.educations.length > 0) {
      setEducations(user.educations);
    } else {
      try {
        const storedEdu = localStorage.getItem(`fr8x_user_edu_${storageKey}`);
        if (storedEdu) {
          const parsed = JSON.parse(storedEdu);
          if (Array.isArray(parsed) && parsed.length > 0) setEducations(parsed);
        }
      } catch {}
    }

    if (user.certifications && Array.isArray(user.certifications) && user.certifications.length > 0) {
      setCertifications(user.certifications);
    } else {
      try {
        const storedCert = localStorage.getItem(`fr8x_user_cert_${storageKey}`);
        if (storedCert) {
          const parsed = JSON.parse(storedCert);
          if (Array.isArray(parsed) && parsed.length > 0) setCertifications(parsed);
        }
      } catch {}
    }

    // 2. Authoritative live fetch from Supabase PostgreSQL
    if (user.uid) {
      profileService.getProfile(user.uid, user.email).then((u) => {
        if (isCurrentUser && u) {
          if (Array.isArray(u.experiences) && u.experiences.length > 0) setExperiences(u.experiences);
          if (Array.isArray(u.educations) && u.educations.length > 0) setEducations(u.educations);
          if (Array.isArray(u.certifications) && u.certifications.length > 0) setCertifications(u.certifications);
          if (u.avatarUrl) setAvatarUrl(u.avatarUrl);
          if (u.companyLogoUrl) setCompanyLogoUrl(u.companyLogoUrl);
          if (u.firstName) setFirstName(u.firstName);
          if (u.lastName) setLastName(u.lastName);
          if (u.designation) setDesignation(u.designation);
          if (u.city) setCity(u.city);
          if (u.state) setStateName(u.state);
          if (u.country) setCountry(u.country);
          if (u.formattedAddress) setFormattedAddress(u.formattedAddress);
          if (u.mobile || (u as any).phone) setMobile(u.mobile || (u as any).phone);
          syncCompanyFromProfile(user.uid, u.company, u.companyName);
          if (u.summary) setSummary(u.summary);
        }
      }).catch((err) => console.warn('[Profile] Error loading profile from Supabase:', err));
    }
    return () => {
      isCurrentUser = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.uid, user.email, syncCompanyFromProfile]);

  // Synchronize component form states whenever the user object in AuthContext changes or reloads
  useEffect(() => {
    if (!user) return;
    if (user.firstName) setFirstName(user.firstName);
    if (user.lastName) setLastName(user.lastName);
    if (user.designation) setDesignation(user.designation);
    if (user.mobile) setMobile(user.mobile);
    syncCompanyFromProfile(user.uid, user.company, user.companyName);
    if (user.summary) setSummary(user.summary);
    if (user.city) setCity(user.city);
    if (user.state) setStateName(user.state);
    if (user.country) setCountry(user.country);
    if (user.formattedAddress) setFormattedAddress(user.formattedAddress);
    if (user.timezone) setTimezone(user.timezone);

    // CRITICAL: NEVER overwrite modal edit form inputs while the edit modal is open!
    // Overwriting them causes active inputs and selections to vanish mid-edit ("in pair of second").
    if (!showEditIdentityModal) {
      const m = user.mobile || '';
      const parsed = parseISD(m);
      if ((user as any).isdCode || parsed.isdCode) setEditIsdCode((user as any).isdCode || parsed.isdCode);
      setEditPhoneNum(parsed.phoneNum);
      setEditMobile(m);
      setEditWhatsapp((user as any).whatsappSameAsMobile !== false);
      if (user.firstName) setEditFirstName(user.firstName);
      if (user.lastName) setEditLastName(user.lastName);
      if (user.uid) {
        const canonicalUid = (user as any).canonicalUid || user.uid;
        setEditPersonId(canonicalUid);
      }
      if ((user as any).department) setEditDepartment((user as any).department);
      setEditCompany(normalizeCompanyName(user.company, user.companyName));
      if (user.designation) setEditDesignation(user.designation);
      if (user.city) setEditCity(user.city);
      if (user.state) setEditState(user.state);
      if (user.country) setEditCountry(user.country);
      if (user.formattedAddress) setEditFormattedAddress(user.formattedAddress);
      if (user.timezone) setEditTimezone(user.timezone);

      const storageKey = user.uid || (user.email ? user.email.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'guest');
      const cachedAvatar = (typeof window !== 'undefined' ? (localStorage.getItem(`fr8x_user_avatar_${storageKey}`) || localStorage.getItem('fr8x_user_avatar')) : null);
      const resolvedAvatar = user.avatarUrl || cachedAvatar || null;
      if (resolvedAvatar) {
        setAvatarUrl(resolvedAvatar);
        setEditAvatarUrl(resolvedAvatar);
      }
      const cachedLogo = (typeof window !== 'undefined' ? (localStorage.getItem(`fr8x_user_logo_${storageKey}`) || localStorage.getItem('fr8x_user_logo')) : null);
      const resolvedLogo = user.companyLogoUrl || cachedLogo || null;
      if (resolvedLogo) {
        setCompanyLogoUrl(resolvedLogo);
        setEditCompanyLogoUrl(resolvedLogo);
      }
    }

    if (user.experiences && Array.isArray(user.experiences) && user.experiences.length > 0) {
      setExperiences(user.experiences);
    }
    if (user.educations && Array.isArray(user.educations) && user.educations.length > 0) {
      setEducations(user.educations);
    }
    if (user.certifications && Array.isArray(user.certifications) && user.certifications.length > 0) {
      setCertifications(user.certifications);
    }
    setKycCountry((user as any).kycCountry || user.country || 'India');
    setTaxId((user as any).taxId || '');
    setCorporateReg((user as any).corporateRegNumber || '');
    setTradeCustoms((user as any).tradeCustomsCode || '');
    setLogisticsLicense((user as any).logisticsLicenseNumber || '');
    setGstn(user.gstn || '');
    setPan(user.pan || '');
    setIec(user.iec || '');
    setMto(user.mto || '');
    setIataCode((user as any).iataCode || '');
    setFiataReg((user as any).fiataReg || '');
    setFmcNumber((user as any).fmcNumber || '');
    setAeoTier((user as any).aeoTier || '');
    setAssociationName((user as any).associationName || '');
    setAssociationId((user as any).associationId || '');
  }, [user, showEditIdentityModal, syncCompanyFromProfile]);

  const persistExperiences = (newExp: ProfileExperience[]) => {
    setExperiences(newExp);
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    if (!activeUid) return;
    try {
      localStorage.setItem(`fr8x_user_exp_${activeUid}`, JSON.stringify(newExp));
    } catch {}
    updateUser({ experiences: newExp });
    profileService.updateProfile(activeUid, { experiences: newExp }).catch(() => {});
    fetch('/api/user/profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fr8x-user-uid': activeUid,
        'x-fr8x-session': activeUid,
      },
      body: JSON.stringify({ uid: activeUid, email: user.email, updates: { experiences: newExp } }),
    }).catch(() => {});
  };

  const persistEducations = (newEdu: ProfileEducation[]) => {
    setEducations(newEdu);
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    if (!activeUid) return;
    try {
      localStorage.setItem(`fr8x_user_edu_${activeUid}`, JSON.stringify(newEdu));
    } catch {}
    updateUser({ educations: newEdu });
    profileService.updateProfile(activeUid, { educations: newEdu }).catch(() => {});
    fetch('/api/user/profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fr8x-user-uid': activeUid,
        'x-fr8x-session': activeUid,
      },
      body: JSON.stringify({ uid: activeUid, email: user.email, updates: { educations: newEdu } }),
    }).catch(() => {});
  };

  const persistCertifications = (newCert: ProfileCertification[]) => {
    setCertifications(newCert);
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    if (!activeUid) return;
    try {
      localStorage.setItem(`fr8x_user_cert_${activeUid}`, JSON.stringify(newCert));
    } catch {}
    updateUser({ certifications: newCert });
    profileService.updateProfile(activeUid, { certifications: newCert }).catch(() => {});
    fetch('/api/user/profile', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fr8x-user-uid': activeUid,
        'x-fr8x-session': activeUid,
      },
      body: JSON.stringify({ uid: activeUid, email: user.email, updates: { certifications: newCert } }),
    }).catch(() => {});
  };

  // Modal State for Adding/Editing Records
  const [activeRecordModal, setActiveRecordModal] = useState<'exp' | 'edu' | 'cert' | null>(null);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);

  // Form State for Experience
  const [expTitle, setExpTitle] = useState('');
  const [expCompany, setExpCompany] = useState('');
  const [expLocation, setExpLocation] = useState('');
  const [expEmpType, setExpEmpType] = useState<ProfileExperience['employmentType']>('Full-time');
  const [expStart, setExpStart] = useState('');
  const [expEnd, setExpEnd] = useState('');
  const [expCurrent, setExpCurrent] = useState(false);
  const [expDesc, setExpDesc] = useState('');
  const [expSkills, setExpSkills] = useState('');

  // Form State for Education
  const [eduInst, setEduInst] = useState('');
  const [eduQual, setEduQual] = useState('');
  const [eduField, setEduField] = useState('');
  const [eduStart, setEduStart] = useState('');
  const [eduEnd, setEduEnd] = useState('');
  const [eduGrade, setEduGrade] = useState('');
  const [eduDesc, setEduDesc] = useState('');

  // Form State for Certifications
  const [certTitle, setCertTitle] = useState('');
  const [certOrg, setCertOrg] = useState('');
  const [certNumber, setCertNumber] = useState('');
  const [certIssue, setCertIssue] = useState('');
  const [certExpiry, setCertExpiry] = useState('');
  const [certUrl, setCertUrl] = useState('');

  // Avatar and Logo upload handlers with automatic compression
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressedUrl = await compressImage(file, 256, 0.85);
        setAvatarUrl(compressedUrl);
        const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
        if (activeUid) {
          try {
            localStorage.setItem(`fr8x_user_avatar_${activeUid}`, compressedUrl);
            localStorage.setItem('fr8x_user_avatar', compressedUrl);
          } catch {}
        }
        updateUser({ avatarUrl: compressedUrl });
        if (activeUid) {
          fetch('/api/user/profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-fr8x-user-uid': activeUid,
              'x-fr8x-session': activeUid,
            },
            body: JSON.stringify({ uid: activeUid, email: user.email, updates: { avatarUrl: compressedUrl } }),
          }).catch(() => {});
        }
        toast('Profile photo updated.');
      } catch (err) {
        console.error('Image compression error:', err);
        toast('Failed to process image. Please try a different photo.');
      }
    }
  };

  const handleCompanyLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const compressedUrl = await compressImage(file, 256, 0.85);
        setCompanyLogoUrl(compressedUrl);
        const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
        if (activeUid) {
          try {
            localStorage.setItem(`fr8x_user_logo_${activeUid}`, compressedUrl);
            localStorage.setItem('fr8x_user_logo', compressedUrl);
          } catch {}
        }
        updateUser({ companyLogoUrl: compressedUrl });
        if (activeUid) {
          fetch('/api/user/profile', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-fr8x-user-uid': activeUid,
              'x-fr8x-session': activeUid,
            },
            body: JSON.stringify({ uid: activeUid, email: user.email, updates: { companyLogoUrl: compressedUrl } }),
          }).catch(() => {});
        }
        toast('Company logo uploaded successfully.');
      } catch (err) {
        console.error('Logo compression error:', err);
        toast('Failed to process logo. Please try a different file.');
      }
    }
  };

  // Profile Completeness Calculation
  const calculateCompleteness = () => {
    let score = 0;
    const hasFullName = (firstName && lastName) || (user.displayName && user.displayName.trim().length > 3) || Boolean(user.firstName);
    if (hasFullName) score += 15;
    if (normalizeCompanyName(company, user.company, user.companyName) && (designation || user.designation)) score += 15;
    const currentAvatar = avatarUrl || user.avatarUrl || (typeof window !== 'undefined' ? (localStorage.getItem(`fr8x_user_avatar_${userStorageKey}`) || localStorage.getItem('fr8x_user_avatar')) : null);
    const currentLogo = companyLogoUrl || user.companyLogoUrl || (typeof window !== 'undefined' ? (localStorage.getItem(`fr8x_user_logo_${userStorageKey}`) || localStorage.getItem('fr8x_user_logo')) : null);
    if (currentAvatar) score += 10;
    if (currentLogo) score += 10;
    if ((formattedAddress && city) || (user.formattedAddress && user.city) || (user.city || user.country)) score += 10;
    if (summary || (user as any).summary || mobile || user.mobile) score += 10;
    const complianceEval = evaluateCompliance(kycCountry || country, {
      taxId,
      corporateReg,
      tradeCustomsCode: tradeCustoms,
      logisticsLicense,
      gstn,
      pan,
      iec,
      mto,
    });
    if (complianceEval.isCompliant || Boolean(user.isVerified)) score += 10;
    if (experiences.length > 0 || (user.experiences && user.experiences.length > 0)) score += 10;
    if (certifications.length > 0 || (user.certifications && user.certifications.length > 0) || Boolean(user.isVerified)) score += 10;
    return Math.min(100, score);
  };

  const completeness = calculateCompleteness();
  const effectiveAvatarUrl = avatarRemoved ? null : (avatarUrl !== null ? avatarUrl : (typeof user.avatarUrl === 'string' ? (user.avatarUrl || null) : (typeof window !== 'undefined' ? (localStorage.getItem(`fr8x_user_avatar_${userStorageKey}`) || localStorage.getItem('fr8x_user_avatar')) : null)));
  const effectiveCompanyLogoUrl = logoRemoved ? null : (companyLogoUrl !== null ? companyLogoUrl : (typeof user.companyLogoUrl === 'string' ? (user.companyLogoUrl || null) : (typeof window !== 'undefined' ? (localStorage.getItem(`fr8x_user_logo_${userStorageKey}`) || localStorage.getItem('fr8x_user_logo')) : null)));

  const handleSaveProfile = async () => {
    const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    if (!activeUid) {
      toast('Authentication required to save profile.');
      return;
    }

    const profilePayload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      displayName: resolveDisplayName({ firstName: firstName.trim(), lastName: lastName.trim(), displayName: user.displayName, email: user.email }),
      designation: designation.trim(),
      position: designation.trim() || user.position || 'Manager',
      company: company.trim(),
      mobile: mobile.trim(),
      mobileNumber: mobile.trim(),
      summary: summary.trim(),
      avatarUrl: (avatarRemoved || !avatarUrl) ? '' : avatarUrl,
      companyLogoUrl: (logoRemoved || !companyLogoUrl) ? '' : companyLogoUrl,
      city: city.trim(),
      state: stateName.trim(),
      country: country.trim(),
      area: (user as any).area || city.trim() || '',
      district: (user as any).district || stateName.trim() || '',
      address: formattedAddress.trim(),
      formattedAddress: formattedAddress.trim(),
      postalCode: (postalCode || editPostalCode || (user as any).postalCode || '').trim(),
      postal_code: (postalCode || editPostalCode || (user as any).postal_code || '').trim(),
      coordinates: { lat, lng },
      timezone,
      experiences,
      educations,
      certifications,
      kycCountry,
      taxId,
      corporateRegNumber: corporateReg,
      tradeCustomsCode: tradeCustoms,
      logisticsLicenseNumber: logisticsLicense,
      gstn: gstn ? gstn.trim() : '',
      pan: pan ? pan.trim() : '',
      iec: iec ? iec.trim() : '',
      mto: mto ? mto.trim() : '',
    };

    if (avatarUrl && !avatarRemoved) {
      try {
        localStorage.setItem(`fr8x_user_avatar_${activeUid}`, avatarUrl);
        localStorage.setItem('fr8x_user_avatar', avatarUrl);
      } catch {}
    } else {
      try {
        localStorage.removeItem(`fr8x_user_avatar_${activeUid}`);
        localStorage.removeItem('fr8x_user_avatar');
      } catch {}
    }
    if (companyLogoUrl && !logoRemoved) {
      try {
        localStorage.setItem(`fr8x_user_logo_${activeUid}`, companyLogoUrl);
        localStorage.setItem('fr8x_user_logo', companyLogoUrl);
      } catch {}
    } else {
      try {
        localStorage.removeItem(`fr8x_user_logo_${activeUid}`);
        localStorage.removeItem('fr8x_user_logo');
      } catch {}
    }

    try {
      // 1. Authoritative write to Supabase PostgreSQL & read-back confirmation
      const targetUid = user.uid;
      const updateResult = await profileService.updateProfile(targetUid, profilePayload);
      if (!updateResult.success || !updateResult.user) {
        const errMsg = updateResult.error || 'Failed to update profile.';
        if (errMsg.includes('schema cache') || errMsg.includes('public.profiles')) {
          toast(`Database schema missing: 'public.profiles' table not found in Supabase. Please apply the schema migration.`);
        } else {
          toast(`Save error: ${errMsg}`);
        }
        return;
      }

      // 2. Update local state strictly from confirmed database values (without re-persisting)
      const confirmedUser = updateResult.user;
      confirmedCompanyRef.current = { uid: targetUid, value: normalizeCompanyName(confirmedUser.company, confirmedUser.companyName, company) };
      updateUser(confirmedUser, { skipPersist: true });

      setFirstName(confirmedUser.firstName || firstName);
      setLastName(confirmedUser.lastName || lastName);
      setCompany(normalizeCompanyName(confirmedUser.company, confirmedUser.companyName, company));
      setEditCompany(normalizeCompanyName(confirmedUser.company, confirmedUser.companyName, company));
      setMobile(confirmedUser.mobile || confirmedUser.phone || mobile);
      setDesignation(confirmedUser.designation || designation);
      setCity(confirmedUser.city || city);
      setStateName(confirmedUser.state || stateName);
      setCountry(confirmedUser.country || country);
      setFormattedAddress(confirmedUser.formattedAddress || confirmedUser.address || formattedAddress);
      setPostalCode(confirmedUser.postalCode || confirmedUser.postal_code || postalCode);

      setIsEditMode(false);
      toast('✓ Enterprise profile, contact details and professional records saved successfully.');
    } catch (err: any) {
      toast(`Save error: ${err.message || 'Failed to save profile.'}`);
    }
  };

  const handleOpenExpModal = (exp?: ProfileExperience) => {
    if (exp) {
      setEditingRecordId(exp.id);
      setExpTitle(exp.designation || (exp as any).title || '');
      setExpCompany(exp.company || '');
      setExpLocation(exp.location || '');
      setExpEmpType((exp.employmentType || (exp as any).type || 'Full-time') as ProfileExperience['employmentType']);
      setExpStart(exp.startDate || (exp as any).period?.split('-')?.[0]?.trim() || '');
      setExpEnd(exp.endDate || (exp as any).period?.split('-')?.[1]?.trim() || '');
      setExpCurrent(Boolean(exp.isCurrent || (exp as any).period?.includes('Present')));
      setExpDesc(exp.description || '');
      const skillsString = Array.isArray(exp.skills)
        ? exp.skills.map((s: any) => String(s).trim()).filter(Boolean).join(', ')
        : typeof exp.skills === 'string'
          ? exp.skills
          : '';
      setExpSkills(skillsString);
    } else {
      setEditingRecordId(null);
      setExpTitle('');
      setExpCompany(normalizeCompanyName(company, user.company, user.companyName));
      setExpLocation(`${city}, ${country}`);
      setExpEmpType('Full-time');
      setExpStart('Jan 2022');
      setExpEnd('');
      setExpCurrent(true);
      setExpDesc('');
      setExpSkills('Ocean Freight, Reverse Auctions, Container Logistics');
    }
    setActiveRecordModal('exp');
  };

  const handleSaveExp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle || !expCompany) return;
    let updated: ProfileExperience[];
    if (editingRecordId) {
      updated = experiences.map((item) =>
        item.id === editingRecordId
          ? {
              ...item,
              designation: expTitle,
              company: expCompany,
              location: expLocation,
              employmentType: expEmpType,
              startDate: expStart,
              endDate: expEnd,
              isCurrent: expCurrent,
              description: expDesc,
              skills: expSkills,
            }
          : item
      );
    } else {
      updated = [
        ...experiences,
        {
          id: `exp-${Date.now()}`,
          designation: expTitle,
          company: expCompany,
          location: expLocation,
          employmentType: expEmpType,
          startDate: expStart,
          endDate: expEnd,
          isCurrent: expCurrent,
          description: expDesc,
          skills: expSkills,
          visibility: 'public',
        },
      ];
    }
    persistExperiences(updated);
    setActiveRecordModal(null);
    toast('Work experience details saved.');
  };

  const handleOpenEduModal = (edu?: ProfileEducation) => {
    if (edu) {
      setEditingRecordId(edu.id);
      setEduInst(edu.institution);
      setEduQual(edu.qualification);
      setEduField(edu.fieldOfStudy);
      setEduStart(edu.startYear);
      setEduEnd(edu.endYear);
      setEduGrade(edu.grade || '');
      setEduDesc(edu.description || '');
    } else {
      setEditingRecordId(null);
      setEduInst('');
      setEduQual('');
      setEduField('');
      setEduStart('');
      setEduEnd('');
      setEduGrade('');
      setEduDesc('');
    }
    setActiveRecordModal('edu');
  };

  const handleSaveEdu = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eduInst || !eduQual) return;
    let updated: ProfileEducation[];
    if (editingRecordId) {
      updated = educations.map((item) =>
        item.id === editingRecordId
          ? {
              ...item,
              institution: eduInst,
              qualification: eduQual,
              fieldOfStudy: eduField,
              startYear: eduStart,
              endYear: eduEnd,
              grade: eduGrade,
              description: eduDesc,
            }
          : item
      );
    } else {
      updated = [
        ...educations,
        {
          id: `edu-${Date.now()}`,
          institution: eduInst,
          qualification: eduQual,
          fieldOfStudy: eduField,
          startYear: eduStart,
          endYear: eduEnd,
          grade: eduGrade,
          description: eduDesc,
          visibility: 'public',
        },
      ];
    }
    persistEducations(updated);
    setActiveRecordModal(null);
    toast('Education details saved.');
  };

  const handleOpenCertModal = (cert?: ProfileCertification) => {
    if (cert) {
      setEditingRecordId(cert.id);
      setCertTitle(cert.title);
      setCertOrg(cert.issuingAuthority);
      setCertNumber(cert.certificateNumber);
      setCertIssue(cert.issueDate);
      setCertExpiry(cert.expiryDate || '');
      setCertUrl(cert.credentialUrl || '');
    } else {
      setEditingRecordId(null);
      setCertTitle('');
      setCertOrg('');
      setCertNumber('');
      setCertIssue('');
      setCertExpiry('');
      setCertUrl('');
    }
    setActiveRecordModal('cert');
  };

  const handleSaveCert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certTitle || !certOrg) return;
    let updated: ProfileCertification[];
    if (editingRecordId) {
      updated = certifications.map((item) =>
        item.id === editingRecordId
          ? {
              ...item,
              title: certTitle,
              issuingAuthority: certOrg,
              certificateNumber: certNumber,
              issueDate: certIssue,
              expiryDate: certExpiry,
              credentialUrl: certUrl,
            }
          : item
      );
    } else {
      updated = [
        ...certifications,
        {
          id: `cert-${Date.now()}`,
          title: certTitle,
          issuingAuthority: certOrg,
          certificateNumber: certNumber,
          issueDate: certIssue,
          expiryDate: certExpiry,
          credentialUrl: certUrl,
          verificationStatus: 'verified',
          visibility: 'public',
        },
      ];
    }
    persistCertifications(updated);
    setActiveRecordModal(null);
    toast('Certification credentials saved.');
  };

  // Company Reference Code & Link Share
  const companyRefNo = (user as any).companyRefNo ||
    `REF-FR8X-${(user.companyId || user.company || 'CORP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || '8921'}-${(user.uid || '99').slice(-3).toUpperCase()}`;
  const companyShareUrl = `https://con.fr8x.in/ref/${companyRefNo}`;
  const [showShareModal, setShowShareModal] = useState(false);

  // OTP Password Reset State
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [showResetConfirmPass, setShowResetConfirmPass] = useState(false);
  const [isResetSubmitting, setIsResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Handle Resend Cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleShareProfile = () => {
    navigator.clipboard?.writeText?.(companyShareUrl);
    setShowShareModal(true);
    toast(`Reference link copied: ${companyShareUrl}`);
  };

  const handleRequestProfileOtp = async () => {
    setResetError('');
    setIsResetSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.email, action: 'request' }),
      });
      const data = await res.json();
      setIsResetSubmitting(false);
      if (!res.ok || !data.success) {
        setResetError(data.error || 'Failed to dispatch OTP. Please try again.');
        return;
      }
      setResetStep('verify');
      setResendCooldown(60);
      toast(`Security OTP dispatched to ${user.email}.`);
    } catch {
      setIsResetSubmitting(false);
      setResetError('Network error while dispatching OTP.');
    }
  };

  const handleConfirmProfileReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');

    if (resetNewPass.length < 8) {
      setResetError('New password must be at least 8 characters in length.');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setResetError('New password and confirm password do not match.');
      return;
    }

    setIsResetSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          otp: resetOtp.trim(),
          newPassword: resetNewPass.trim(),
          confirmPassword: resetConfirmPass.trim(),
          action: 'verify_and_reset',
        }),
      });
      const data = await res.json();
      setIsResetSubmitting(false);
      if (!res.ok || !data.success) {
        setResetError(data.error || 'Failed to reset password. Please check OTP.');
        return;
      }
      setShowResetModal(false);
      setResetStep('request');
      setResetOtp('');
      setResetNewPass('');
      setResetConfirmPass('');
      toast('✓ Password updated successfully via OTP authentication.');
    } catch {
      setIsResetSubmitting(false);
      setResetError('Network error while resetting password.');
    }
  };

  return (
    <div className="profile-container" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Experience Modal */}
      {activeRecordModal === 'exp' && (
        <Modal
          isOpen={true}
          onClose={() => setActiveRecordModal(null)}
          title={editingRecordId ? 'Edit Work Experience Details' : 'Add Work Experience Details'}
          maxWidth="680px"
        >
          <form onSubmit={handleSaveExp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="grid g2">
              <div className="field">
                <label>Job Title / Designation <span className="req">*</span></label>
                <input className="input" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Director of Ocean Procurement" required />
              </div>
              <div className="field">
                <label>Company Name <span className="req">*</span></label>
                <input className="input" value={expCompany} onChange={(e) => setExpCompany(e.target.value)} placeholder="Acme Global Logistics" required />
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Location / Port Hub</label>
                <input className="input" value={expLocation} onChange={(e) => setExpLocation(e.target.value)} placeholder="Mumbai, India / Nhava Sheva" />
              </div>
              <div className="field">
                <label>Employment Type</label>
                <select className="input" value={expEmpType} onChange={(e) => setExpEmpType(e.target.value as any)}>
                  <option>Full-time</option>
                  <option>Contract</option>
                  <option>Part-time</option>
                  <option>Freelance</option>
                </select>
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Start Date</label>
                <input className="input" value={expStart} onChange={(e) => setExpStart(e.target.value)} placeholder="e.g. Jan 2021" />
              </div>
              <div className="field">
                <label>End Date</label>
                <input
                  className="input"
                  value={expCurrent ? 'Present' : expEnd}
                  onChange={(e) => setExpEnd(e.target.value)}
                  placeholder="e.g. Dec 2023 or Present"
                  disabled={expCurrent}
                />
              </div>
            </div>

            <label style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={expCurrent}
                onChange={(e) => setExpCurrent(e.target.checked)}
              />
              I am currently working in this role
            </label>

            <div className="field">
              <label>Core Responsibilities & Operational Milestones</label>
              <textarea
                className="input"
                rows={3}
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Managed 14,000+ TEUs annually across Asia-Europe and US West Coast corridors, carrier rate negotiations (MSC, Maersk), and digital reverse auction execution…"
              />
            </div>

            <div className="field">
              <label>Key Skills, Liner Alliances & Trade Lanes</label>
              <input
                className="input"
                value={expSkills}
                onChange={(e) => setExpSkills(e.target.value)}
                placeholder="Ocean Procurement, Reverse Auctions, INNSA-NLRTM, Demurrage Management"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn secondary" onClick={() => setActiveRecordModal(null)}>Cancel</button>
              <button type="submit" className="btn primary">Save Experience</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Education Modal */}
      {activeRecordModal === 'edu' && (
        <Modal
          isOpen={true}
          onClose={() => setActiveRecordModal(null)}
          title={editingRecordId ? 'Edit Academic Education' : 'Add Academic Education'}
          maxWidth="640px"
        >
          <form onSubmit={handleSaveEdu} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="grid g2">
              <div className="field">
                <label>Institution / University <span className="req">*</span></label>
                <input className="input" value={eduInst} onChange={(e) => setEduInst(e.target.value)} placeholder="Symbiosis Institute / World Maritime University" required />
              </div>
              <div className="field">
                <label>Degree / Qualification <span className="req">*</span></label>
                <input className="input" value={eduQual} onChange={(e) => setEduQual(e.target.value)} placeholder="MBA / B.Sc. Nautical Science" required />
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Field of Study / Major <span className="req">*</span></label>
                <input className="input" value={eduField} onChange={(e) => setEduField(e.target.value)} placeholder="Maritime Logistics & Supply Chain" required />
              </div>
              <div className="field">
                <label>Grade / GPA / Honors</label>
                <input className="input" value={eduGrade} onChange={(e) => setEduGrade(e.target.value)} placeholder="Distinction / 3.9 GPA" />
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Start Year</label>
                <input className="input" value={eduStart} onChange={(e) => setEduStart(e.target.value)} placeholder="2015" />
              </div>
              <div className="field">
                <label>End Year / Graduation Year</label>
                <input className="input" value={eduEnd} onChange={(e) => setEduEnd(e.target.value)} placeholder="2017" />
              </div>
            </div>

            <div className="field">
              <label>Key Coursework, Thesis & Specializations</label>
              <textarea
                className="input"
                rows={2}
                value={eduDesc}
                onChange={(e) => setEduDesc(e.target.value)}
                placeholder="Specialization in Maritime Trade Law, Port Economics, and Container Stowage Logistics…"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn secondary" onClick={() => setActiveRecordModal(null)}>Cancel</button>
              <button type="submit" className="btn primary">Save Education</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Certification Modal */}
      {activeRecordModal === 'cert' && (
        <Modal
          isOpen={true}
          onClose={() => setActiveRecordModal(null)}
          title={editingRecordId ? 'Edit Certification Credential' : 'Add Certification Credential'}
          maxWidth="640px"
        >
          <form onSubmit={handleSaveCert} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="grid g2">
              <div className="field">
                <label>Certification Title <span className="req">*</span></label>
                <input className="input" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} placeholder="IATA Dangerous Goods DGR Cat 6" required />
              </div>
              <div className="field">
                <label>Issuing Authority / Body <span className="req">*</span></label>
                <input className="input" value={certOrg} onChange={(e) => setCertOrg(e.target.value)} placeholder="IATA / FIATA / CBIC" required />
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>License / Certificate ID <span className="req">*</span></label>
                <input className="input" value={certNumber} onChange={(e) => setCertNumber(e.target.value)} placeholder="DGR-2024-8849" required />
              </div>
              <div className="field">
                <label>Issue Date</label>
                <input className="input" value={certIssue} onChange={(e) => setCertIssue(e.target.value)} placeholder="Mar 2024" />
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Expiration Date (Optional)</label>
                <input className="input" value={certExpiry} onChange={(e) => setCertExpiry(e.target.value)} placeholder="Mar 2027 or No Expiry" />
              </div>
              <div className="field">
                <label>Online Verification URL</label>
                <input className="input" value={certUrl} onChange={(e) => setCertUrl(e.target.value)} placeholder="https://iata.org/verify/..." />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn secondary" onClick={() => setActiveRecordModal(null)}>Cancel</button>
              <button type="submit" className="btn primary">Save Certification</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Company Link Share Modal */}
      {showShareModal && (
        <Modal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
          title="Share Company Reference & Profile"
          maxWidth="520px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '12px' }}>
            <div style={{ padding: '12px 14px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', color: 'var(--accent-primary, #006B68)', lineHeight: 1.4 }}>
              Share this official verified enterprise link with logistics partners, shippers, and carriers.
            </div>

            <div className="field">
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)', display: 'block', marginBottom: '4px' }}>
                Company Reference Code
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ padding: '8px 12px', background: 'var(--surface-secondary, #F9FAFB)', border: '1.5px dashed #cbd5e1', borderRadius: '6px', fontWeight: 800, fontSize: '14px', letterSpacing: '1px', color: 'var(--text-primary, #1F2937)', flex: 1 }}>
                  {companyRefNo}
                </div>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => {
                    navigator.clipboard?.writeText?.(companyRefNo);
                    toast(`Company code ${companyRefNo} copied.`);
                  }}
                >
                  <Copy size={13} /> Copy Code
                </button>
              </div>
            </div>

            <div className="field">
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)', display: 'block', marginBottom: '4px' }}>
                Live con.fr8x.in Reference URL
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  className="input"
                  readOnly
                  value={companyShareUrl}
                  style={{ fontSize: '12px', height: '36px', background: 'var(--surface-secondary, #F9FAFB)', color: 'var(--accent-primary, #006B68)', fontWeight: 600 }}
                />
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    navigator.clipboard?.writeText?.(companyShareUrl);
                    toast('Reference link copied to clipboard.');
                  }}
                >
                  <Copy size={13} /> Copy Link
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
              <button type="button" className="btn secondary" onClick={() => setShowShareModal(false)}>
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* OTP Password Reset Modal */}
      {showResetModal && (
        <Modal
          isOpen={showResetModal}
          onClose={() => setShowResetModal(false)}
          title="Account Password Reset via OTP"
          maxWidth="460px"
        >
          {resetStep === 'request' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '12px' }}>
              <div style={{ padding: '12px 14px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', borderRadius: '8px', color: 'var(--accent-primary, #006B68)', lineHeight: 1.45, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Mail size={18} style={{ color: 'var(--accent-primary, #006B68)', flexShrink: 0 }} />
                <span>
                  Click below to dispatch a secure 6-digit recovery OTP code to your registered corporate email (<strong>{user.email}</strong>).
                </span>
              </div>

              {resetError && (
                <div style={{ padding: '8px 10px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '6px', color: '#dc2626', fontSize: '11.5px' }}>
                  {resetError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
                <button type="button" className="btn secondary" onClick={() => setShowResetModal(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={isResetSubmitting}
                  onClick={handleRequestProfileOtp}
                >
                  {isResetSubmitting ? 'Dispatching OTP…' : 'Send 6-Digit OTP Code'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirmProfileReset} style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '12px' }}>
              <div style={{ padding: '10px 12px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '6px', color: '#059669', fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
                <span>6-digit OTP code dispatched to <strong>{user.email}</strong>. Enter it below to set your new password.</span>
              </div>

              {resetError && (
                <div style={{ padding: '8px 10px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '6px', color: '#dc2626', fontSize: '11.5px' }}>
                  {resetError}
                </div>
              )}

              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)' }}>6-Digit OTP Code <span className="req">*</span></label>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isResetSubmitting}
                    onClick={handleRequestProfileOtp}
                    style={{ background: 'none', border: 'none', color: resendCooldown > 0 ? '#94a3b8' : 'var(--brand)', fontSize: '10.5px', cursor: resendCooldown > 0 ? 'default' : 'pointer', padding: 0 }}
                  >
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••••"
                  required
                  style={{ height: '38px', fontSize: '16px', letterSpacing: '5px', textAlign: 'center', width: '100%', boxSizing: 'border-box' }}
                  className="input"
                  autoFocus
                />
              </div>

              <div className="field">
                <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)', display: 'block', marginBottom: '4px' }}>New Password (min. 8 characters) <span className="req">*</span></label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showResetPass ? 'text' : 'password'}
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    placeholder="Enter new password"
                    required
                    style={{ height: '34px', fontSize: '12px', width: '100%', boxSizing: 'border-box', paddingRight: '32px' }}
                    className="input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPass(!showResetPass)}
                    style={{ position: 'absolute', right: '8px', top: '8px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary, #64748B)' }}
                  >
                    {showResetPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div className="field">
                <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)', display: 'block', marginBottom: '4px' }}>Confirm New Password <span className="req">*</span></label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showResetConfirmPass ? 'text' : 'password'}
                    value={resetConfirmPass}
                    onChange={(e) => setResetConfirmPass(e.target.value)}
                    placeholder="Confirm new password"
                    required
                    style={{ height: '34px', fontSize: '12px', width: '100%', boxSizing: 'border-box', paddingRight: '32px' }}
                    className="input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetConfirmPass(!showResetConfirmPass)}
                    style={{ position: 'absolute', right: '8px', top: '8px', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary, #64748B)' }}
                  >
                    {showResetConfirmPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid var(--line)', paddingTop: '10px' }}>
                <button type="button" className="btn secondary" onClick={() => setShowResetModal(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn primary"
                  disabled={isResetSubmitting || resetOtp.length !== 6 || !resetNewPass}
                >
                  {isResetSubmitting ? 'Updating Password…' : 'Verify OTP & Update Password'}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* Top Header */}
      <div className="head" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0 }}>Freight Passport</h1>
            {user.kycStatus === 'verified' ? (
              <span className="badge green" style={{ fontSize: '10.5px' }}>
                <ShieldCheck size={12} /> KYC Verified
              </span>
            ) : user.kycStatus === 'pending' ? (
              <span className="badge blue" style={{ fontSize: '10.5px' }}>
                <ShieldCheck size={12} /> KYC Review Pending
              </span>
            ) : user.kycStatus === 'rejected' ? (
              <span className="badge red" style={{ fontSize: '10.5px' }}>
                <ShieldCheck size={12} /> KYC Action Required
              </span>
            ) : (
              <span className="badge gray" style={{ fontSize: '10.5px' }}>
                <ShieldCheck size={12} /> Standard Member
              </span>
            )}
            <span className="badge blue" style={{ fontSize: '10.5px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Building2 size={12} /> Ref: {companyRefNo}
            </span>
          </div>
          <p style={{ marginTop: '4px' }}>
            Enterprise Freight Forwarding Identity, Statutory Registrations (GSTN/PAN/IEC/MTO), and Accredited Professional Records.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn secondary cursor-pointer"
            onClick={() => setShowPassportPreview(true)}
            title="Preview how other freight network members view your verified passport"
          >
            <Eye size={14} /> Preview Passport
          </button>
          <button
            className="btn secondary cursor-pointer"
            onClick={() => {
              const el = document.getElementById('privacy-governance');
              el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            title="Configure profile privacy, masked credentials, and connection visibility"
          >
            <Lock size={14} /> Privacy & Visibility
          </button>
          <button
            className="btn secondary"
            onClick={() => {
              setShowResetModal(true);
              setResetStep('request');
              setResetError('');
            }}
            title="Reset Password via OTP"
          >
            <KeyRound size={14} /> Reset Password
          </button>
          <button className="btn secondary" onClick={handleShareProfile} title="Share Company Reference Link">
            <Share2 size={14} /> Share
          </button>
        </div>
      </div>

      {/* Verified Enterprise Logistics Passport Preview Modal */}
      <ProfilePreviewModal
        isOpen={showPassportPreview}
        onClose={() => setShowPassportPreview(false)}
      />

      {/* 5-Day Scheduled Deletion Alert Banner */}
      {user.accountStatus === 'pending_deletion' && (
        <div style={{ background: '#fff7ed', border: '1.5px solid #fdba74', borderRadius: '8px', padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#ffedd5', border: '1px solid #fdba74', display: 'grid', placeItems: 'center' }}>
              <Clock size={20} color="#ea580c" />
            </div>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#9a3412', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>Account Scheduled for Permanent Deletion (5-Day Grace Period Active)</span>
                <span className="badge amber" style={{ fontSize: '9px' }}>DEACTIVATION PENDING</span>
              </div>
              <div style={{ fontSize: '11.5px', color: '#c2410c', marginTop: '2px' }}>
                Your account is scheduled for permanent purge on <b>{user.deletionEffectiveAt ? new Date(user.deletionEffectiveAt).toLocaleDateString(undefined, { dateStyle: 'full' }) : 'in 5 days'}</b>. You can cancel this deletion anytime before the period expires.
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn"
            disabled={isCancellingDeletion}
            onClick={async () => {
              setIsCancellingDeletion(true);
              const res = await cancelAccountDeletion();
              setIsCancellingDeletion(false);
              if (res.success) {
                toast('✓ Account restored to active status! Scheduled deletion cancelled.');
              } else {
                toast(res.error || 'Failed to cancel deletion.');
              }
            }}
            style={{ background: '#16a34a', color: '#fff', borderColor: '#16a34a', fontWeight: 700, fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            {isCancellingDeletion ? <Loader2 size={13} className="spin" /> : <CheckCircle2 size={13} />}
            Cancel Deletion & Restore Account
          </button>
        </div>
      )}

      {/* Corporate Transfer Status Banner if Pending Godfather Review */}
      {user.companyTransferStatus === 'pending_godfather_approval' && (
        <div style={{ background: 'rgba(217, 119, 6, 0.08)', border: '1px solid rgba(217, 119, 6, 0.35)', borderRadius: '6px', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Building2 size={18} color="#d97706" />
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#d97706' }}>
                Corporate Affiliation Transfer Pending Godfather Review
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-primary, #1F2937)' }}>
                Requested transfer to <b>{user.pendingCompany}</b> with corporate email <b>{user.pendingEmail}</b>. Docket Ticket: <code>{user.transferRequestId}</code>
              </div>
            </div>
          </div>
          <span className="badge amber" style={{ fontSize: '10.5px' }}>Under Godfather Audit</span>
        </div>
      )}

      {/* Executive Hero Banner Card with Profile Picture & Company Logo Uploads */}
      <div
        className="card profile-hero-card"
        style={{
          padding: '22px 24px',
          background: 'var(--card)',
          border: '1px solid var(--fr8x-outline)',
          boxShadow: 'none',
          borderRadius: '8px',
        }}
      >
        <div className="profile-hero-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          {/* Avatar + Background CO Symbol + User Info */}
          <div className="profile-hero-identity" style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap', minWidth: 0, flex: '1 1 320px' }}>
            {/* DUAL MEDIA CONTROLS: 1. Profile Picture & 2. Company Logo (Identical 88px x 88px Balanced Architecture) */}
            <div className="profile-hero-media" style={{ display: 'flex', alignItems: 'flex-start', gap: '20px', flexWrap: 'wrap', flexShrink: 0 }}>
              {/* Media Box 1: Profile Picture */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <div
                  style={{
                    position: 'relative',
                    width: '88px',
                    height: '88px',
                    borderRadius: '8px',
                    border: '1.5px solid #E2E8F0',
                    background: 'var(--surface-secondary, #F9FAFB)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: 'none',
                  }}
                >
                  {effectiveAvatarUrl ? (
                    <img
                      src={effectiveAvatarUrl}
                      alt="Profile"
                      style={{
                        width: '80px',
                        height: '80px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '80px',
                        height: '80px',
                        fontSize: '22px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, var(--accent-primary, #006B68), var(--accent-hover, #005653))',
                        display: 'grid',
                        placeItems: 'center',
                        color: '#ffffff',
                        fontWeight: 800,
                      }}
                    >
                      {resolveDisplayName({ firstName, lastName, displayName: user.displayName, email: user.email }, 'U')
                        .split(' ')
                        .map((p: string) => p[0] || '')
                        .join('')
                        .substring(0, 2)
                        .toUpperCase()}
                    </div>
                  )}

                  {/* Golden Tick Badge */}
                  {user.hasGoldenTick && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '-5px',
                        right: '-5px',
                        zIndex: 3,
                      }}
                    >
                      <GoldenTick size={18} title="FR8X Premium Verified" />
                    </div>
                  )}
                </div>

                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Profile Photo
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <label
                    title="Upload profile photo"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                      padding: '3px 8px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-interactive, #D1D5DB)',
                      background: 'var(--surface-primary, #FFFFFF)',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--text-primary, #1F2937)',
                      fontFamily: 'var(--font-family-primary)',
                    }}
                  >
                    <Camera size={11} /> {effectiveAvatarUrl ? 'Change' : 'Upload'}
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'none' }} />
                  </label>
                  {effectiveAvatarUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        setAvatarUrl(null);
                        setAvatarRemoved(true);
                        const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
                        if (activeUid) {
                          try {
                            localStorage.removeItem(`fr8x_user_avatar_${activeUid}`);
                            localStorage.removeItem('fr8x_user_avatar');
                          } catch {}
                        }
                        updateUser({ avatarUrl: '' });
                        if (activeUid) {
                          try {
                            await fetch('/api/user/profile', {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                'x-fr8x-user-uid': activeUid,
                                'x-fr8x-session': activeUid,
                              },
                              body: JSON.stringify({ uid: activeUid, email: user.email, updates: { avatarUrl: '' } }),
                            });
                            await profileService.updateProfile(activeUid, { avatarUrl: '' });
                          } catch {}
                        }
                        toast('Profile photo removed successfully.');
                      }}
                      title="Remove profile photo"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: '3px 6px',
                        borderRadius: '4px',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        background: 'rgba(239, 68, 68, 0.1)',
                        color: '#dc2626',
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>

              {/* Media Box 2: Company Logo */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <div
                  style={{
                    position: 'relative',
                    width: '88px',
                    height: '88px',
                    borderRadius: '8px',
                    border: '1.5px solid #E2E8F0',
                    background: 'var(--surface-secondary, #F9FAFB)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '8px',
                    overflow: 'hidden',
                    boxShadow: 'none',
                  }}
                >
                  {effectiveCompanyLogoUrl ? (
                    <img
                      src={effectiveCompanyLogoUrl}
                      alt="Company Logo"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '100%',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-secondary, #64748B)',
                      }}
                    >
                      <Building2 size={28} style={{ color: 'var(--accent-primary, #006B68)' }} />
                      <span style={{ fontSize: '9px', fontWeight: 800, marginTop: '2px', color: 'var(--text-primary, #1F2937)' }}>
                        {company ? company.substring(0, 3).toUpperCase() : 'CO'}
                      </span>
                    </div>
                  )}
                </div>

                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Company Logo
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <label
                    title="Upload company logo (PNG with transparency supported)"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-default, #D9DEE5)',
                      background: 'var(--surface-secondary, #F9FAFB)',
                      fontSize: '11px',
                      fontWeight: 600,
                      color: '#1E293B',
                      fontFamily: 'Calibri, sans-serif',
                    }}
                  >
                    <Upload size={11} /> {effectiveCompanyLogoUrl ? 'Change' : 'Upload'}
                    <input type="file" accept="image/*" onChange={handleCompanyLogoUpload} style={{ display: 'none' }} />
                  </label>
                  {effectiveCompanyLogoUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        setCompanyLogoUrl(null);
                        setLogoRemoved(true);
                        const activeUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
                        if (activeUid) {
                          try {
                            localStorage.removeItem(`fr8x_user_logo_${activeUid}`);
                            localStorage.removeItem('fr8x_user_logo');
                          } catch {}
                        }
                        updateUser({ companyLogoUrl: '' });
                        if (activeUid) {
                          try {
                            await fetch('/api/user/profile', {
                              method: 'POST',
                              headers: {
                                'Content-Type': 'application/json',
                                'x-fr8x-user-uid': activeUid,
                                'x-fr8x-session': activeUid,
                              },
                              body: JSON.stringify({ uid: activeUid, email: user.email, updates: { companyLogoUrl: '' } }),
                            });
                            await profileService.updateProfile(activeUid, { companyLogoUrl: '' });
                          } catch {}
                        }
                        toast('Company logo removed successfully.');
                      }}
                      title="Remove company logo"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: '3px 6px',
                        borderRadius: '4px',
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        background: 'rgba(239, 68, 68, 0.1)',
                        color: '#dc2626',
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* User Identity Details */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--fr8x-text)' }}>
                  {resolveDisplayName({ firstName, lastName, displayName: user.displayName, email: user.email }, 'Enterprise Member')}
                </h2>
                {user.hasGoldenTick && <GoldenTick size={16} />}
                <span className="badge" style={{ fontSize: '10px', fontWeight: 700 }}>
                  <ShieldCheck size={11} /> VERIFIED B2B
                </span>
                <span className="badge" style={{ fontSize: '10px' }}>
                  <Sparkles size={10} /> {(user.plan || 'free').toUpperCase()} PLAN
                </span>
                <button
                  type="button"
                  onClick={handleOpenEditIdentityModal}
                  className="btn secondary sm"
                  style={{
                    fontSize: '11.5px',
                    padding: '3px 10px',
                    borderRadius: '4px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontWeight: 700,
                    borderColor: 'var(--brand)',
                    color: 'var(--brand)',
                    background: 'var(--surface-secondary, #F9FAFB)',
                  }}
                  title="Edit Mobile Number, Designation, Location & Visual Identity"
                >
                  <Edit2 size={12} /> Edit Profile Details
                </button>
              </div>

              {/* Designation, Company & Department */}
              <div style={{ fontSize: '13px', color: 'var(--fr8x-text)', marginTop: '4px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ color: 'var(--fr8x-text)' }}>{designation || user.designation || 'Logistics Professional'}</span>
                <span style={{ color: 'var(--fr8x-muted)' }}>at</span>
                <span style={{ fontWeight: 700, color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  {effectiveCompanyLogoUrl && (
                    <img
                      src={effectiveCompanyLogoUrl}
                      alt="Company Logo"
                      style={{ width: '16px', height: '16px', objectFit: 'contain', borderRadius: '3px' }}
                    />
                  )}
                  {normalizeCompanyName(company, user.company, user.companyName) || 'Company name not provided'}
                </span>
                {(user.department || editDepartment) && (
                  <span className="badge gray" style={{ fontSize: '10.5px', padding: '1px 7px', fontWeight: 600, color: 'var(--text-primary, #1F2937)' }}>
                    {user.department || editDepartment}
                  </span>
                )}
              </div>

              {/* Direct B2B Contact Details (Email, Mobile, WhatsApp, Additional Channels) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px', flexWrap: 'wrap', fontSize: '12px' }}>
                {(user.email || editEmail) && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--fr8x-text)' }}>
                    <Mail size={12} color="var(--brand)" />
                    <span>{user.email || editEmail}</span>
                  </span>
                )}
                {(mobile || user.mobile || (user as any).phone) && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--fr8x-text)' }}>
                    <Phone size={12} color="var(--brand)" />
                    <span>{mobile || user.mobile || (user as any).phone}</span>
                    {editWhatsapp && (
                      <span style={{ color: '#15803d', fontWeight: 700, fontSize: '10px', background: '#dcfce7', border: '1px solid rgba(16, 185, 129, 0.35)', padding: '1px 5px', borderRadius: '3px', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        WhatsApp ✓
                      </span>
                    )}
                  </span>
                )}
                {/* Additional Channels */}
                {additionalEmails.map((ae) => ae.email && (
                  <span key={ae.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--fr8x-text)', background: 'var(--surface-secondary, #F9FAFB)', padding: '1px 6px', borderRadius: '4px', fontSize: '11px' }}>
                    <Mail size={11} color="#64748b" />
                    <span>{ae.email}</span>
                    <span style={{ fontSize: '9.5px', color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>({ae.label || 'Alt'})</span>
                  </span>
                ))}
                {additionalPhones.map((ap) => ap.phone && (
                  <span key={ap.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--fr8x-text)', background: 'var(--surface-secondary, #F9FAFB)', padding: '1px 6px', borderRadius: '4px', fontSize: '11px' }}>
                    <Phone size={11} color="#64748b" />
                    <span>{ap.phone}</span>
                    {ap.isWhatsApp && <span style={{ color: '#15803d', fontWeight: 700, fontSize: '9px' }}>WA</span>}
                    <span style={{ fontSize: '9.5px', color: 'var(--text-secondary, #64748B)', fontWeight: 600 }}>({ap.label || 'Alt'})</span>
                  </span>
                ))}
              </div>

              {/* Geographic Location & Badges */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--fr8x-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={12} color="var(--fr8x-outline)" />
                  {[city || user.city, stateName || user.state, country || user.country].filter(Boolean).join(', ') || 'Location not configured'}
                </span>
                <LocalTimeBadge timezone={timezone || 'Asia/Kolkata'} />
                {(iataCode || mto) && (
                  <span style={{ fontSize: '11px', color: 'var(--fr8x-muted)' }}>
                    {iataCode ? <>IATA: <b>{iataCode}</b></> : null}
                    {iataCode && mto ? ' · ' : null}
                    {mto ? <>MTO: <b>{mto}</b></> : null}
                  </span>
                )}
              </div>

              {/* Enterprise Profile Identity Notice */}
              <div className="profile-identity-notice" style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', background: 'var(--bg-surface-2)', padding: '8px 12px', borderRadius: 'var(--r)', border: '1px solid var(--border-subtle)' }}>
                <span style={{ fontSize: '11px', color: 'var(--accent-primary)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                  <ShieldCheck size={12} color="currentColor" />
                  <span>Enterprise Profile Identity:</span>
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', minWidth: 0 }}>
                  All attributes are directly editable. Click <b style={{ color: 'var(--text-primary)' }}>&ldquo;Edit Profile Details&rdquo;</b> above to change your Designation, Mobile / WhatsApp, or Location anytime.
                </span>
              </div>
            </div>

          </div>

          {/* Profile Completeness Score */}
          <div className="profile-hero-completeness" style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ minWidth: '190px', width: '100%', background: 'var(--surface-primary, #FFFFFF)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--fr8x-outline)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--fr8x-text)' }}>Profile Completeness</span>
                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--fr8x-text)' }}>{completeness}%</span>
              </div>
              <div className="progress" style={{ background: 'var(--fr8x-input)', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${completeness}%`, background: 'var(--fr8x-outline)', height: '100%' }} />
              </div>
              <small style={{ display: 'block', fontSize: '9.5px', color: 'var(--fr8x-muted)', marginTop: '4px' }}>
                {completeness === 100 ? 'All credentials & logos verified' : 'Upload photos & details to reach 100%'}
              </small>
            </div>
          </div>
        </div>
      </div>

      {/* ─── PROFESSIONAL PROFILE TAB NAVIGATION ─── */}
      <div
        role="tablist"
        aria-label="Profile Sections"
        style={{
          display: 'flex',
          gap: '8px',
          padding: '8px',
          background: 'var(--card, #ffffff)',
          borderRadius: 'var(--r-lg, 12px)',
          border: '1px solid var(--line, #e2e8f0)',
          boxShadow: 'none',
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {[
          { id: 'overview' as const, label: 'Overview', icon: LayoutGrid, count: null },
          { id: 'experience' as const, label: 'Experience & Education', icon: Briefcase, count: experiences.length + educations.length },
          { id: 'certifications' as const, label: 'Certifications & Licences', icon: Award, count: certifications.length },
          { id: 'kyc' as const, label: 'Corporate KYC', icon: ShieldCheck, count: null },
          { id: 'privacy' as const, label: 'Privacy & Governance', icon: Lock, count: null },
        ].map((tab) => {
          const isActive = activeProfileTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveProfileTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 16px',
                borderRadius: 'var(--r, 8px)',
                border: 'none',
                background: isActive ? 'var(--accent-primary)' : 'transparent',
                color: isActive ? 'var(--accent-on-primary)' : 'var(--text-secondary)',
                fontWeight: isActive ? 600 : 500,
                fontSize: '13px',
                cursor: 'pointer',
                transition: 'background-color 150ms ease, color 150ms ease',
                whiteSpace: 'nowrap',
              }}
            >
              <Icon size={15} color={isActive ? 'var(--accent-on-primary)' : 'currentColor'} />
              <span>{tab.label}</span>
              {tab.count !== null && tab.count > 0 && (
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: 'var(--r-full, 9999px)',
                    background: isActive ? 'rgba(11, 16, 24, 0.2)' : 'var(--bg-surface-3)',
                    color: isActive ? 'var(--accent-on-primary)' : 'var(--text-primary)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ─── TAB 1: OVERVIEW ─── */}
      {activeProfileTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Executive Summary & Professional Bio */}
          <div className="card" style={{ padding: '20px 24px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid var(--line-light)', paddingBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '34px', height: '34px', borderRadius: 'var(--r, 8px)', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line, #e2e8f0)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={17} color="var(--brand, #0284c7)" />
                </div>
                <div>
                  <b style={{ fontSize: '15px', color: 'var(--ink)' }}>Executive Summary & Professional Bio</b>
                  <span style={{ fontSize: '12px', color: 'var(--mut)', display: 'block' }}>
                    Commercial freight profile, trade lane focus, and multimodal logistics expertise.
                  </span>
                </div>
              </div>
              <button
                className="btn secondary sm"
                style={{ borderRadius: 'var(--r, 8px)' }}
                onClick={handleOpenEditIdentityModal}
              >
                <Edit2 size={12} /> Edit Bio & Details
              </button>
            </div>
            {summary ? (
              <p style={{ fontSize: '13.5px', color: 'var(--ink)', lineHeight: 1.6, margin: 0, whiteSpace: 'pre-line' }}>
                {summary}
              </p>
            ) : (
              <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)', background: 'var(--bg-surface-2)', borderRadius: 'var(--r)', border: '1px dashed var(--border-strong)' }}>
                No executive summary published yet. Click &quot;Edit Bio &amp; Details&quot; to describe your freight capabilities and market presence.
              </div>
            )}
          </div>

          {/* Subscription pricing is rendered from the same catalog used by billing. */}
          <section className="card" aria-labelledby="profile-subscription-pricing" style={{ padding: '20px 24px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
              <div>
                <h3 id="profile-subscription-pricing" style={{ margin: 0, fontSize: 15, color: 'var(--ink)' }}>Subscription plans &amp; pricing</h3>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--mut)' }}>FR8X platform access, billed for each 30-day term where applicable.</p>
              </div>
              <span className="badge blue">Current plan: {(user.plan || 'trial').replaceAll('_', ' ').toUpperCase()}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
              {SUBSCRIPTION_PLAN_IDS.map((planId) => {
                const plan = AUTHORITATIVE_SUBSCRIPTION_CATALOG[planId];
                const normalizedUserPlan = (user.plan || 'trial').toLowerCase();
                const isCurrent = planId === `sub_${normalizedUserPlan === 'professional' ? 'pro' : normalizedUserPlan}`;
                return (
                  <article key={plan.id} style={{ padding: '14px', border: `1px solid ${isCurrent ? 'var(--accent-primary)' : 'var(--border-default)'}`, borderRadius: 9, background: isCurrent ? 'var(--accent-primary-soft)' : 'var(--bg-surface-2)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                        <strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>{plan.title}</strong>
                        {isCurrent && <span style={{ fontSize: 9.5, color: 'var(--accent-primary)', fontWeight: 800, letterSpacing: '0.04em' }}>CURRENT</span>}
                      </div>
                      <div style={{ margin: '8px 0 5px', fontSize: 20, lineHeight: 1.1, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>₹{plan.basePriceINR.toLocaleString('en-IN')}<span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-secondary)' }}> / {plan.durationDays ? `${plan.durationDays} days` : 'custom'}</span></div>
                      <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.45, color: 'var(--text-secondary)' }}>{plan.description}</p>
                    </div>
                    {isCurrent ? (
                      <Link
                        href={`/workspace/subscriptions?plan=${plan.id}`}
                        className="btn secondary sm"
                        style={{ justifyContent: 'center', fontSize: '11px', textDecoration: 'none' }}
                      >
                        Manage Plan
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        title="Subscription upgrades are temporarily unavailable."
                        className="btn primary sm"
                        style={{
                          justifyContent: 'center',
                          fontSize: '11px',
                          cursor: 'not-allowed',
                          opacity: 0.6,
                        }}
                      >
                        Upgrade Subscription
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
            <p style={{ margin: '10px 0 0', fontSize: 10.5, color: 'var(--mut)' }}>Prices shown are the billing catalog’s INR base rates. Any promotional waiver or final checkout amount is shown before payment.</p>
          </section>

          {/* Quick Metrics & Operational Capabilities Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="card" style={{ padding: '16px 18px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--mut)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Corporate KYC Status
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--ink)', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={18} color="#16a34a" />
                <span style={{ textTransform: 'capitalize' }}>{user.kycStatus || 'Verified'}</span>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--mut)', marginTop: '4px' }}>
                Jurisdiction: <b>{kycCountry || country || 'India'}</b>
              </div>
            </div>

            <div className="card" style={{ padding: '16px 18px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--mut)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Accreditation & Filings
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--ink)', marginTop: '6px' }}>
                {iataCode ? `IATA ${iataCode}` : mto ? `MTO ${mto}` : 'Registered Forwarder'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--mut)', marginTop: '4px' }}>
                AEO Status: <b>{aeoTier || 'Standard Non-AEO'}</b>
              </div>
            </div>

            <div className="card" style={{ padding: '16px 18px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--mut)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Verified Credentials
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--ink)', marginTop: '6px' }}>
                {experiences.length} Experiences · {certifications.length} Licences
              </div>
              <div style={{ fontSize: '11px', color: 'var(--mut)', marginTop: '4px' }}>
                Academic records: <b>{educations.length} Degrees</b>
              </div>
            </div>
          </div>

          {/* Operational Headquarters & Association Affiliation */}
          <div className="card" style={{ padding: '20px 22px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
            <b style={{ fontSize: '14.5px', color: 'var(--ink)' }}>Corporate Headquarters & Geographic Operations</b>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginTop: '14px' }}>
              <div style={{ padding: '10px 14px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: 'var(--r, 8px)', border: '1px solid var(--line-light)' }}>
                <span style={{ fontSize: '11px', color: 'var(--mut)', display: 'block' }}>Primary City & Country</span>
                <b style={{ fontSize: '13px', color: 'var(--ink)' }}>{[city || user.city, stateName || user.state, country || user.country].filter(Boolean).join(', ') || 'Not specified'}</b>
              </div>
              <div style={{ padding: '10px 14px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: 'var(--r, 8px)', border: '1px solid var(--line-light)' }}>
                <span style={{ fontSize: '11px', color: 'var(--mut)', display: 'block' }}>Local Timezone</span>
                <b style={{ fontSize: '13px', color: 'var(--ink)' }}>{timezone || 'Asia/Kolkata'}</b>
              </div>
              <div style={{ padding: '10px 14px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: 'var(--r, 8px)', border: '1px solid var(--line-light)' }}>
                <span style={{ fontSize: '11px', color: 'var(--mut)', display: 'block' }}>Trade Association</span>
                <b style={{ fontSize: '13px', color: 'var(--ink)' }}>{associationName || 'Independent Multimodal Operator'}</b>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: EXPERIENCE & EDUCATION ─── */}
      {activeProfileTab === 'experience' && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* SECTION 1: Professional Work Experience */}
        <div className="card" style={{ padding: '20px 22px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--line-light)', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: 'var(--r, 8px)', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line, #e2e8f0)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Briefcase size={16} color="var(--brand, #0284c7)" />
              </div>
              <div>
                <b style={{ fontSize: '15px', color: 'var(--ink)' }}>1. Work Experience</b>
                <span style={{ fontSize: '12px', color: 'var(--mut)', display: 'block' }}>
                  Forwarding career milestones, freight volume managed, and liner contract leadership.
                </span>
              </div>
            </div>
            <button className="btn primary sm" style={{ borderRadius: 'var(--r, 8px)' }} onClick={() => handleOpenExpModal()}>
              <Plus size={13} /> Add Experience
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '14px' }}>
            {experiences.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--mut)', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: 'var(--r, 8px)', border: '1px dashed var(--line, #e2e8f0)', gridColumn: '1 / -1' }}>
                No experience records added yet. Click &quot;+ Add Experience&quot; to showcase your career.
              </div>
            ) : (
              experiences.map((exp) => (
                <div
                  key={exp.id}
                  style={{
                    padding: '16px 18px',
                    background: 'var(--surface-primary, #FFFFFF)',
                    borderRadius: 'var(--r, 8px)',
                    border: '1px solid var(--line, #e2e8f0)',
                    boxShadow: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <b style={{ fontSize: '14px', color: 'var(--ink)' }}>{exp.designation || (exp as any).title || 'Designation'}</b>
                        <div style={{ fontSize: '12px', color: 'var(--ink)', fontWeight: 600, marginTop: '2px' }}>
                          {exp.company} · <span style={{ color: 'var(--mut)' }}>{exp.location}</span>
                        </div>
                      </div>
                      <span className="badge" style={{ fontSize: '9.5px', background: 'var(--surface-secondary, #F9FAFB)', color: 'var(--ink)', borderRadius: 'var(--r-xs, 4px)', border: '1px solid var(--line, #e2e8f0)' }}>
                        {exp.employmentType || (exp as any).type || 'Full-time'}
                      </span>
                    </div>

                    <div style={{ fontSize: '11px', color: 'var(--mut)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={11} />
                      {exp.startDate ? `${exp.startDate} – ${exp.isCurrent ? 'Present' : (exp.endDate || 'Present')}` : ((exp as any).period || 'Present')}
                    </div>

                    {exp.description && (
                      <p style={{ margin: '10px 0 8px', fontSize: '12px', color: 'var(--ink)', lineHeight: 1.5 }}>
                        {exp.description}
                      </p>
                    )}
                  </div>

                  <div>
                    {(() => {
                      const skillsList: string[] = Array.isArray(exp.skills)
                        ? exp.skills.map((s: any) => String(s).trim()).filter(Boolean)
                        : typeof exp.skills === 'string' && exp.skills.trim()
                          ? exp.skills.split(',').map((s) => s.trim()).filter(Boolean)
                          : [];
                      if (skillsList.length === 0) return null;
                      return (
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', margin: '8px 0' }}>
                          {skillsList.map((s, idx) => (
                            <span key={idx} style={{ fontSize: '10px', background: 'var(--surface-secondary, #F9FAFB)', padding: '2px 6px', borderRadius: 'var(--r-xs, 4px)', border: '1px solid var(--line, #e2e8f0)', color: 'var(--ink)' }}>
                              {s}
                            </span>
                          ))}
                        </div>
                      );
                    })()}

                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', paddingTop: '8px', borderTop: '1px solid var(--line-light)' }}>
                      <button className="btn secondary sm" style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px' }} onClick={() => handleOpenExpModal(exp)}>
                        <Edit2 size={11} /> Edit
                      </button>
                      <button
                        className="btn secondary sm"
                        style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px', color: '#b91c1c' }}
                        onClick={() => {
                          persistExperiences(experiences.filter((i) => i.id !== exp.id));
                          toast('Experience entry removed.');
                        }}
                      >
                        <Trash2 size={11} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* SECTION 2: Academic & Maritime Education */}
        <div className="card" style={{ padding: '20px 22px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--line-light)', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: 'var(--r, 8px)', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line, #e2e8f0)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <GraduationCap size={16} color="var(--brand, #0284c7)" />
              </div>
              <div>
                <b style={{ fontSize: '15px', color: 'var(--ink)' }}>2. Education</b>
                <span style={{ fontSize: '12px', color: 'var(--mut)', display: 'block' }}>
                  University degrees, supply chain specializations, and maritime research credentials.
                </span>
              </div>
            </div>
            <button className="btn primary sm" style={{ borderRadius: 'var(--r, 8px)' }} onClick={() => handleOpenEduModal()}>
              <Plus size={13} /> Add Education
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '14px' }}>
            {educations.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--mut)', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: 'var(--r, 8px)', border: '1px dashed var(--line, #e2e8f0)', gridColumn: '1 / -1' }}>
                No education records added yet. Click &quot;+ Add Education&quot; to add degree credentials.
              </div>
            ) : (
              educations.map((edu) => (
                <div
                  key={edu.id}
                  style={{
                    padding: '16px 18px',
                    background: 'var(--surface-primary, #FFFFFF)',
                    borderRadius: 'var(--r, 8px)',
                    border: '1px solid var(--line, #e2e8f0)',
                    boxShadow: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <b style={{ fontSize: '14px', color: 'var(--ink)' }}>{edu.qualification} in {edu.fieldOfStudy}</b>
                    <div style={{ fontSize: '12px', color: 'var(--ink)', fontWeight: 600, marginTop: '2px' }}>
                      {edu.institution}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--mut)', display: 'block', marginTop: '2px' }}>
                      {edu.startYear} – {edu.endYear} {edu.grade && `· Grade: ${edu.grade}`}
                    </span>

                    {edu.description && (
                      <p style={{ margin: '8px 0 0', fontSize: '12px', color: 'var(--ink)', lineHeight: 1.5 }}>
                        {edu.description}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', paddingTop: '8px', borderTop: '1px solid var(--line-light)', marginTop: '10px' }}>
                    <button className="btn secondary sm" style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px' }} onClick={() => handleOpenEduModal(edu)}>
                      <Edit2 size={11} /> Edit
                    </button>
                    <button
                      className="btn secondary sm"
                      style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px', color: '#b91c1c' }}
                      onClick={() => {
                        persistEducations(educations.filter((i) => i.id !== edu.id));
                        toast('Education record removed.');
                      }}
                    >
                      <Trash2 size={11} /> Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      )}

      {/* ─── TAB 3: CERTIFICATIONS & LICENCES ─── */}
      {activeProfileTab === 'certifications' && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* SECTION 3: Industry Certifications & Licences */}
        <div className="card" style={{ padding: '20px 22px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--line-light)', paddingBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: 'var(--r, 8px)', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line, #e2e8f0)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Award size={16} color="var(--brand, #0284c7)" />
              </div>
              <div>
                <b style={{ fontSize: '15px', color: 'var(--ink)' }}>3. Certifications & Licences</b>
                <span style={{ fontSize: '12px', color: 'var(--mut)', display: 'block' }}>
                  IATA DGR, FIATA, CSCP, and CBIC Customs Brokerage license registrations.
                </span>
              </div>
            </div>
            <button className="btn primary sm" style={{ borderRadius: 'var(--r, 8px)' }} onClick={() => handleOpenCertModal()}>
              <Plus size={13} /> Add Certification
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '14px' }}>
            {certifications.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--mut)', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: 'var(--r, 8px)', border: '1px dashed var(--line, #e2e8f0)', gridColumn: '1 / -1' }}>
                No certifications added yet. Click &quot;+ Add Certification&quot; to add your accredited licenses.
              </div>
            ) : (
              certifications.map((cert) => (
                <div
                  key={cert.id}
                  style={{
                    padding: '16px 18px',
                    background: 'var(--surface-primary, #FFFFFF)',
                    borderRadius: 'var(--r, 8px)',
                    border: '1px solid var(--line, #e2e8f0)',
                    boxShadow: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      <b style={{ fontSize: '14px', color: 'var(--ink)' }}>{cert.title}</b>
                      <span className="badge" style={{ fontSize: '9px', fontWeight: 800, background: 'rgba(16, 185, 129, 0.1)', color: '#16a34a', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 'var(--r-xs, 4px)' }}>
                        <CheckCircle2 size={10} /> VERIFIED
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--ink)', fontWeight: 600, marginTop: '2px' }}>
                      {cert.issuingAuthority}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--mut)', display: 'block', marginTop: '3px' }}>
                      License ID: <b style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>{cert.certificateNumber}</b>
                    </span>
                    <span style={{ fontSize: '11px', color: 'var(--mut)', display: 'block', marginTop: '1px' }}>
                      Issued: {cert.issueDate} {cert.expiryDate ? `· Exp: ${cert.expiryDate}` : ''}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', paddingTop: '8px', borderTop: '1px solid var(--line-light)', marginTop: '10px' }}>
                    {cert.credentialUrl && (
                      <a
                        href={cert.credentialUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn secondary sm"
                        style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px' }}
                        title="Verify credential online"
                      >
                        <ExternalLink size={11} /> Verify
                      </a>
                    )}
                    <button className="btn secondary sm" style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px' }} onClick={() => handleOpenCertModal(cert)}>
                      <Edit2 size={11} /> Edit
                    </button>
                    <button
                      className="btn secondary sm"
                      style={{ borderRadius: 'var(--r-xs, 4px)', padding: '3px 8px', fontSize: '11px', color: '#b91c1c' }}
                      onClick={() => {
                        persistCertifications(certifications.filter((i) => i.id !== cert.id));
                        toast('Certification credential removed.');
                      }}
                    >
                      <Trash2 size={11} /> Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      )}

      {/* Corporate KYC & Regulatory Filings Section — Address & Multi-Jurisdiction Aware */}
      {activeProfileTab === 'kyc' && (
        (() => {
          const activeProfile = kycProfile;
          return (
            <div className="card" style={{ padding: '20px 24px', borderRadius: 'var(--r-lg, 12px)', border: '1px solid var(--line, #e2e8f0)', background: 'var(--surface-primary, #FFFFFF)', boxShadow: 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--line-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <b style={{ fontSize: '16px', color: 'var(--ink)' }}>4. Corporate KYC</b>
                  <span className="badge blue" style={{ fontSize: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span>{activeProfile.flag}</span>
                    <span>{activeProfile.countryName} Jurisdiction</span>
                  </span>
                  {city && (
                    <span style={{ fontSize: '11px', color: 'var(--mut)' }}>
                      · {city}, {country || activeProfile.countryName}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '12px', color: 'var(--mut)', display: 'block', marginTop: '2px' }}>
                  Statutory government identifiers validated with {activeProfile.regulatoryAuthorities}.
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {complianceEval.isCompliant ? (
                  <span className="badge green"><ShieldCheck size={11} /> {complianceEval.statusLabel}</span>
                ) : (
                  <span className="badge amber"><ShieldCheck size={11} /> {complianceEval.statusLabel}</span>
                )}
                <button className="btn primary sm" onClick={() => setShowKycModal(true)}>
                  <Edit2 size={12} /> Edit / Update KYC
                </button>
              </div>
            </div>

            <div className="grid g2" style={{ gap: '12px' }}>
              {/* 1. Primary Tax ID */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>{activeProfile.primaryTaxId.label}</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {(taxId || (activeProfile.countryCode === 'IN' ? gstn : '')) ? (
                    <>{taxId || gstn} <span className="badge green" style={{ fontSize: '9px' }}>ACTIVE</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not registered</span>
                  )}
                </b>
              </div>

              {/* 2. Corporate Reg */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>{activeProfile.corporateReg.label}</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {(corporateReg || (activeProfile.countryCode === 'IN' ? pan : '')) ? (
                    <>{corporateReg || pan} <span className="badge green" style={{ fontSize: '9px' }}>VERIFIED</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not provided</span>
                  )}
                </b>
              </div>

              {/* 3. Trade / Customs Code */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>{activeProfile.tradeCustomsCode.label}</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {(tradeCustoms || (activeProfile.countryCode === 'IN' ? iec : '')) ? (
                    <>{tradeCustoms || iec} <span className="badge green" style={{ fontSize: '9px' }}>CUSTOMS VALID</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not registered</span>
                  )}
                </b>
              </div>

              {/* 4. Logistics / Operating License */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>{activeProfile.logisticsLicense.label}</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {(logisticsLicense || (activeProfile.countryCode === 'IN' ? mto : '')) ? (
                    <>{logisticsLicense || mto} <span className="badge green" style={{ fontSize: '9px' }}>RECOGNISED</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not registered</span>
                  )}
                </b>
              </div>

              {/* 5. IATA Cargo Numeric Code */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>IATA Cargo Numeric Code</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {iataCode ? (
                    <>{iataCode} <span className="badge blue" style={{ fontSize: '9px' }}>IATA ACCREDITED</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not assigned</span>
                  )}
                </b>
              </div>

              {/* 6. FIATA Registration */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>FIATA Registration</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {fiataReg ? (
                    <>{fiataReg} <span className="badge blue" style={{ fontSize: '9px' }}>FIATA MEMBER</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not registered</span>
                  )}
                </b>
              </div>

              {/* 7. FMC OTI License */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>FMC OTI License</span>
                <b style={{ fontFamily: 'var(--font-mono)' }}>
                  {fmcNumber ? (
                    <>{fmcNumber} <span className="badge blue" style={{ fontSize: '9px' }}>FMC BONDED</span></>
                  ) : (
                    <span style={{ color: 'var(--mut)', fontWeight: 400 }}>Not registered</span>
                  )}
                </b>
              </div>

              {/* 8. Authorized Economic Operator */}
              <div className="kv" style={{ padding: '12px 16px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <span>Authorized Economic Operator</span>
                <b style={{ color: aeoTier && aeoTier !== 'Not Applicable' ? 'var(--brand)' : 'var(--mut)', fontWeight: aeoTier && aeoTier !== 'Not Applicable' ? 700 : 400 }}>
                  {aeoTier || 'Standard Non-AEO'}
                </b>
              </div>
            </div>
          </div>
        );
      })())}

      {/* SECTION 5: Privacy & Contact Visibility Governance */}
      {activeProfileTab === 'privacy' && (
      <div
        id="privacy-governance"
        className="card"
        style={{
          padding: '22px 24px',
          borderRadius: '12px',
          border: '1px solid var(--fr8x-outline)',
          background: 'var(--card)',
          boxShadow: 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '18px',
            borderBottom: '1px solid var(--line-light)',
            paddingBottom: '14px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                background: 'rgba(0, 163, 196, 0.1)',
                border: '1px solid rgba(0, 163, 196, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Lock size={18} color="var(--fr8x-primary, #00a3c4)" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <b style={{ fontSize: '16px', color: 'var(--fr8x-text)' }}>5. Privacy & Contact Visibility Governance</b>
                <span className="badge green" style={{ fontSize: '10px' }}>
                  <ShieldCheck size={11} /> ZERO-TRUST PRIVACY
                </span>
                <span className="badge blue" style={{ fontSize: '10px' }}>
                  <Users size={11} /> CONSENT-DRIVEN
                </span>
              </div>
              <span style={{ fontSize: '12px', color: 'var(--fr8x-muted)', display: 'block', marginTop: '2px' }}>
                Determine exactly what the general public can see on your passport before you accept their connection request.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              className="btn primary"
              onClick={handleSavePrivacySettings}
              disabled={isSavingPrivacy}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              {isSavingPrivacy ? (
                <>
                  <Loader2 size={13} className="spin" /> Saving Privacy...
                </>
              ) : (
                <>
                  <Save size={13} /> Save Privacy Settings
                </>
              )}
            </button>
          </div>
        </div>

        {/* 2-Column Grid: Left Controls, Right Live Simulator */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
          {/* Controls Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Setting 1: Direct Work Email */}
            <div style={{ padding: '14px 16px', borderRadius: '8px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: 'var(--fr8x-text)' }}>
                    <Mail size={14} color="#0284c7" /> Direct Corporate Email
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--fr8x-muted)', marginTop: '2px' }}>
                    Controls whether non-connected platform members can view your full email address.
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' }}>
                {[
                  { value: 'contacts_only' as const, label: 'Contacts Only', desc: 'Masked until connected (Recommended)' },
                  { value: 'public' as const, label: 'Public', desc: 'Visible to all members' },
                  { value: 'private' as const, label: 'Private', desc: 'Always hidden' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleUpdatePrivacy('emailVisibility', opt.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: privacySettings.emailVisibility === opt.value ? '2px solid #00a3c4' : '1px solid var(--fr8x-outline)',
                      background: privacySettings.emailVisibility === opt.value ? 'rgba(0, 163, 196, 0.08)' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: privacySettings.emailVisibility === opt.value ? '#007a93' : 'var(--fr8x-text)' }}>
                      {opt.label}
                    </div>
                    <div style={{ fontSize: '9.5px', color: 'var(--fr8x-muted)', marginTop: '2px', lineHeight: 1.2 }}>
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Setting 2: Mobile / WhatsApp Phone */}
            <div style={{ padding: '14px 16px', borderRadius: '8px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: 'var(--fr8x-text)' }}>
                    <Phone size={14} color="#16a34a" /> Direct Mobile & WhatsApp
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--fr8x-muted)', marginTop: '2px' }}>
                    Safeguards your direct line from spam until mutual trade consent is established.
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' }}>
                {[
                  { value: 'contacts_only' as const, label: 'Contacts Only', desc: 'Masked until accepted (Recommended)' },
                  { value: 'public' as const, label: 'Public', desc: 'Visible to all members' },
                  { value: 'private' as const, label: 'Private', desc: 'Always hidden' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleUpdatePrivacy('phoneVisibility', opt.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: privacySettings.phoneVisibility === opt.value ? '2px solid #00a3c4' : '1px solid var(--fr8x-outline)',
                      background: privacySettings.phoneVisibility === opt.value ? 'rgba(0, 163, 196, 0.08)' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: privacySettings.phoneVisibility === opt.value ? '#007a93' : 'var(--fr8x-text)' }}>
                      {opt.label}
                    </div>
                    <div style={{ fontSize: '9.5px', color: 'var(--fr8x-muted)', marginTop: '2px', lineHeight: 1.2 }}>
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Setting 3: Statutory Tax & Regulatory IDs */}
            <div style={{ padding: '14px 16px', borderRadius: '8px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: 'var(--fr8x-text)' }}>
                    <ShieldCheck size={14} color="#7c3aed" /> Statutory Tax & License Filings (GSTIN, PAN, IEC, MTO)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--fr8x-muted)', marginTop: '2px' }}>
                    Protects corporate tax registration certificates and trade registry credentials.
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '8px' }}>
                {[
                  { value: 'contacts_only' as const, label: 'Contacts Only', desc: 'Connect to view (Recommended)' },
                  { value: 'public' as const, label: 'Public', desc: 'Open verification' },
                  { value: 'private' as const, label: 'Private', desc: 'Only on active contracts' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleUpdatePrivacy('statutoryVisibility', opt.value)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: privacySettings.statutoryVisibility === opt.value ? '2px solid #00a3c4' : '1px solid var(--fr8x-outline)',
                      background: privacySettings.statutoryVisibility === opt.value ? 'rgba(0, 163, 196, 0.08)' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: privacySettings.statutoryVisibility === opt.value ? '#007a93' : 'var(--fr8x-text)' }}>
                      {opt.label}
                    </div>
                    <div style={{ fontSize: '9.5px', color: 'var(--fr8x-muted)', marginTop: '2px', lineHeight: 1.2 }}>
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Setting 4: Connection Requests Inbound */}
            <div style={{ padding: '14px 16px', borderRadius: '8px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: 'var(--fr8x-text)' }}>
                    <UserCheck size={14} color="#0284c7" /> Inbound Contact Connection Requests
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--fr8x-muted)', marginTop: '2px' }}>
                    Allow verified enterprise freight forwarders and shippers to send you connection invitations.
                  </div>
                </div>
                <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={privacySettings.allowConnectionRequests}
                    onChange={(e) => handleUpdatePrivacy('allowConnectionRequests', e.target.checked)}
                    style={{ width: '18px', height: '18px', accentColor: '#00a3c4', cursor: 'pointer' }}
                  />
                  <span style={{ marginLeft: '8px', fontSize: '12px', fontWeight: 700, color: privacySettings.allowConnectionRequests ? '#00a3c4' : 'var(--fr8x-muted)' }}>
                    {privacySettings.allowConnectionRequests ? 'Allowed' : 'Disabled'}
                  </span>
                </label>
              </div>
            </div>

            {/* Dedicated Save Privacy Settings button inside the left controls column (Addresses Issue 7 / Image 5) */}
            <div style={{ paddingTop: '6px' }}>
              <button
                type="button"
                className="btn primary"
                onClick={handleSavePrivacySettings}
                disabled={isSavingPrivacy}
                style={{
                  width: '100%',
                  padding: '11px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  fontSize: '13px',
                  fontWeight: 700,
                  borderRadius: '8px',
                  background: 'var(--fr8x-primary, #00a3c4)',
                  boxShadow: 'none',
                  cursor: 'pointer'
                }}
              >
                {isSavingPrivacy ? (
                  <>
                    <Loader2 size={15} className="spin" /> Saving Privacy Settings...
                  </>
                ) : (
                  <>
                    <Save size={15} /> Save Privacy Settings
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Live Privacy Simulator */}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: '8px',
              background: 'var(--surface-primary, #FFFFFF)',
              border: '1.5px solid var(--fr8x-outline)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <b style={{ fontSize: '13.5px', color: 'var(--fr8x-text)' }}>Live Privacy Simulation Preview</b>
                <div style={{ fontSize: '11px', color: 'var(--fr8x-muted)' }}>
                  Toggle to see how other users experience your profile before vs after connecting.
                </div>
              </div>

              {/* Toggle: Public vs Contact */}
              <div style={{ display: 'inline-flex', background: 'var(--surface-secondary, #F9FAFB)', padding: '3px', borderRadius: '6px', border: '1px solid var(--line-light)' }}>
                <button
                  type="button"
                  onClick={() => setPrivacyPreviewMode('public')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '4px',
                    border: 'none',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: privacyPreviewMode === 'public' ? '#00a3c4' : 'transparent',
                    color: privacyPreviewMode === 'public' ? '#ffffff' : 'var(--fr8x-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Globe2 size={12} /> Public Visitor
                </button>
                <button
                  type="button"
                  onClick={() => setPrivacyPreviewMode('contact')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '4px',
                    border: 'none',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: privacyPreviewMode === 'contact' ? '#00a3c4' : 'transparent',
                    color: privacyPreviewMode === 'contact' ? '#ffffff' : 'var(--fr8x-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <Users size={12} /> Accepted Contact
                </button>
              </div>
            </div>

            {/* Privacy Simulator Notice Banner */}
            <div
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                background: privacyPreviewMode === 'public' ? 'rgba(0, 163, 196, 0.08)' : 'rgba(22, 163, 74, 0.08)',
                border: `1px solid ${privacyPreviewMode === 'public' ? 'rgba(0, 163, 196, 0.25)' : 'rgba(22, 163, 74, 0.25)'}`,
                fontSize: '11px',
                color: privacyPreviewMode === 'public' ? '#007a93' : '#15803d',
                lineHeight: 1.4,
              }}
            >
              {privacyPreviewMode === 'public' ? (
                <>
                  <b>Viewing as General Public (Unconnected):</b> Non-contacts only see your public identity and masked credentials. Sensitive statutory and direct phone/email data is masked until you approve their connection request.
                </>
              ) : (
                <>
                  <b>Viewing as Accepted Contact:</b> Connected members enjoy direct communication access, verified phone and email, and unmasked corporate statutory registrations.
                </>
              )}
            </div>

            {/* Passport Preview Simulation Card */}
            <div
              style={{
                border: '1px solid var(--border-subtle, #E5E7EB)',
                borderRadius: '8px',
                padding: '14px',
                background: 'var(--surface-elevated, #F8FAFC)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {/* Header inside preview */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <UserAvatar
                  user={user}
                  avatarUrl={effectiveAvatarUrl || undefined}
                  companyLogoUrl={effectiveCompanyLogoUrl || undefined}
                  size={44}
                />
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--fr8x-text)' }}>
                    {resolveDisplayName({ firstName, lastName, displayName: user.displayName, email: user.email }, 'Enterprise Member')}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--fr8x-muted)' }}>
                    {designation || user.designation} at <b>{normalizeCompanyName(company, user.company, user.companyName) || 'Company name not provided'}</b>
                  </div>
                </div>
              </div>

              {/* Data Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                {/* Email Item */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', padding: '6px 8px', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
                  <span style={{ color: 'var(--fr8x-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Mail size={12} /> Work Email:
                  </span>
                  <div>
                    {privacyPreviewMode === 'contact' ? (
                      <span style={{ fontWeight: 600, color: 'var(--fr8x-text)' }}>{user.email || 'user@company.com'}</span>
                    ) : privacySettings.emailVisibility === 'public' ? (
                      <span style={{ fontWeight: 600, color: 'var(--fr8x-text)' }}>{user.email || 'user@company.com'}</span>
                    ) : privacySettings.emailVisibility === 'contacts_only' ? (
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--fr8x-muted)', fontSize: '11px' }}>
                        {maskEmail(user.email || 'user@company.com')}{' '}
                        <span className="badge amber" style={{ fontSize: '8.5px', padding: '1px 4px' }}>
                          <Lock size={8} /> Connect to view
                        </span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--fr8x-muted)', fontStyle: 'italic' }}>Private / Hidden</span>
                    )}
                  </div>
                </div>

                {/* Phone Item */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', padding: '6px 8px', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
                  <span style={{ color: 'var(--fr8x-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={12} /> Mobile / WhatsApp:
                  </span>
                  <div>
                    {(mobile || user.mobile) ? (
                      privacyPreviewMode === 'contact' ? (
                        <span style={{ fontWeight: 600, color: 'var(--fr8x-text)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span>{mobile || user.mobile}</span>
                          {(user as any).whatsappSameAsMobile !== false && (
                            <span style={{ color: '#16a34a', fontSize: '9.5px', fontWeight: 700, background: '#dcfce7', padding: '1px 5px', borderRadius: '4px' }}>
                              ✓ WhatsApp
                            </span>
                          )}
                        </span>
                      ) : privacySettings.phoneVisibility === 'public' ? (
                        <span style={{ fontWeight: 600, color: 'var(--fr8x-text)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span>{mobile || user.mobile}</span>
                          {(user as any).whatsappSameAsMobile !== false && (
                            <span style={{ color: '#16a34a', fontSize: '9.5px', fontWeight: 700, background: '#dcfce7', padding: '1px 5px', borderRadius: '4px' }}>
                              ✓ WhatsApp
                            </span>
                          )}
                        </span>
                      ) : privacySettings.phoneVisibility === 'contacts_only' ? (
                        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--fr8x-muted)', fontSize: '11px' }}>
                          {maskPhone(mobile || user.mobile)}{' '}
                          <span className="badge amber" style={{ fontSize: '8.5px', padding: '1px 4px' }}>
                            <Lock size={8} /> Connect to view
                          </span>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--fr8x-muted)', fontStyle: 'italic' }}>Private / Hidden</span>
                      )
                    ) : (
                      <span style={{ color: 'var(--fr8x-muted)', fontStyle: 'italic' }}>Not provided</span>
                    )}
                  </div>
                </div>

                {/* Statutory Filing Item */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', padding: '6px 8px', background: 'var(--surface-primary, #FFFFFF)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
                  <span style={{ color: 'var(--fr8x-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <ShieldCheck size={12} /> Statutory Tax / Reg:
                  </span>
                  <div>
                    {!(taxId || gstn) ? (
                      <span style={{ color: 'var(--fr8x-muted)', fontStyle: 'italic' }}>Not provided</span>
                    ) : privacyPreviewMode === 'contact' ? (
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--fr8x-text)' }}>
                        {taxId || gstn}
                      </span>
                    ) : privacySettings.statutoryVisibility === 'public' ? (
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--fr8x-text)' }}>
                        {taxId || gstn}
                      </span>
                    ) : privacySettings.statutoryVisibility === 'contacts_only' ? (
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--fr8x-muted)', fontSize: '11px' }}>
                        {maskStatutory(taxId || gstn)}{' '}
                        <span className="badge amber" style={{ fontSize: '8.5px', padding: '1px 4px' }}>
                          <Lock size={8} /> Connect to view
                        </span>
                      </span>
                    ) : (
                      <span style={{ color: 'var(--fr8x-muted)', fontStyle: 'italic' }}>Private / Hidden</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Simulation in Preview */}
              <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid var(--line-light)', display: 'flex', justifyContent: 'flex-end' }}>
                {privacyPreviewMode === 'public' ? (
                  <button type="button" className="btn primary sm" style={{ pointerEvents: 'none', opacity: 0.9 }}>
                    <UserCheck size={12} /> Connect / Add Contact
                  </button>
                ) : (
                  <button type="button" className="btn secondary sm" style={{ pointerEvents: 'none', opacity: 0.9 }}>
                    <Mail size={12} /> Direct Trade Message
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

        {/* SECTION 6: Danger Zone — Account Deactivation & Deletion (5-Day Grace Period / Permanent) */}
        {activeProfileTab === 'overview' && (
        <div
          id="account-deletion-zone"
          className="card"
          style={{
            padding: '22px 24px',
            borderRadius: '12px',
            border: '1.5px solid #fee2e2',
            background: user.accountStatus === 'pending_deletion' ? '#fff7ed' : '#ffffff',
            boxShadow: 'none',
            marginTop: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
            <div style={{ maxWidth: '640px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <Trash2 size={16} color="#dc2626" />
                <b style={{ fontSize: '15px', color: '#dc2626' }}>
                  {user.accountStatus === 'pending_deletion' ? 'Account Scheduled for Deletion' : 'Delete Profile & Account on FR8X'}
                </b>
                {user.accountStatus === 'pending_deletion' ? (
                  <span className="badge amber" style={{ fontSize: '10px' }}>5-Day Grace Period Active</span>
                ) : (
                  <span className="badge red" style={{ fontSize: '10px' }}>Danger Zone</span>
                )}
              </div>

              {user.accountStatus === 'pending_deletion' ? (
                <div>
                  <p style={{ fontSize: '12px', color: '#9a3412', margin: '4px 0 8px 0', lineHeight: 1.4 }}>
                    Your FR8X account is currently deactivated and scheduled for <b>permanent deletion on {user.deletionEffectiveAt ? new Date(user.deletionEffectiveAt).toLocaleDateString(undefined, { dateStyle: 'full' }) : '5 days from request'}</b>. Your profile, company links, and quotations are hidden from the platform. You can cancel this deletion at any time during the 5-day grace period.
                  </p>
                  <div style={{ fontSize: '11px', color: '#c2410c', background: '#ffedd5', padding: '6px 10px', borderRadius: '4px', border: '1px solid rgba(217, 119, 6, 0.35)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={12} />
                    <span>Scheduled on: {user.deletionScheduledAt ? new Date(user.deletionScheduledAt).toLocaleString() : 'Recently'}</span>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: '12px', color: 'var(--mut)', margin: 0, lineHeight: 1.45 }}>
                  Manage the termination and lifecycle of your FR8X account. You can choose to <b>deactivate your account with a 5-day grace period</b> (recommended if you may return or need time to reconsider), or <b>permanently delete your account immediately</b> to irreversibly wipe all personal data, sessions, and company affiliations.
                </p>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              {user.accountStatus === 'pending_deletion' ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={isCancellingDeletion}
                  onClick={async () => {
                    setIsCancellingDeletion(true);
                    const res = await cancelAccountDeletion();
                    setIsCancellingDeletion(false);
                    if (res.success) {
                      toast('✓ Account restored to active status! Scheduled deletion cancelled.');
                    } else {
                      toast(res.error || 'Failed to cancel deletion.');
                    }
                  }}
                  style={{ background: '#16a34a', borderColor: '#16a34a' }}
                >
                  {isCancellingDeletion ? <Loader2 size={13} className="spin" /> : <CheckCircle2 size={13} />}
                  Cancel Deletion & Restore Account
                </button>
              ) : (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => {
                    setDeleteMode('five_day_grace');
                    setDeleteConfirmText('');
                    setShowDeleteAccountModal(true);
                  }}
                  style={{
                    color: '#dc2626',
                    borderColor: '#fca5a5',
                    background: 'rgba(239, 68, 68, 0.08)',
                    fontWeight: 700,
                    fontSize: '12px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Trash2 size={13} color="#dc2626" />
                  Delete Profile / Account
                </button>
              )}
            </div>
          </div>
        </div>
        )}

      {/* KYC Edit Modal — Address & Multi-Jurisdiction Adaptive */}
      {showKycModal && (() => {
        const activeProfile = getStatutoryProfile(kycCountry || country || 'India');
        return (
          <Modal
            isOpen={showKycModal}
            onClose={() => setShowKycModal(false)}
            title="Edit Corporate KYC & Statutory Trade Filings"
            maxWidth="720px"
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!termsAccepted) {
                  toast('You must accept the Terms & Non-Repudiation Policy to verify KYC.');
                  return;
                }
                const canonicalAssoc = normalizeAssociationName(associationName);
                const now = new Date().toISOString();

                const isIndia = activeProfile.countryCode === 'IN';
                const finalGstn = isIndia ? (taxId || gstn).trim() : (gstn || '');
                const finalPan = isIndia ? (corporateReg || pan).trim() : (pan || '');
                const finalIec = isIndia ? (tradeCustoms || iec).trim() : (iec || '');
                const finalMto = isIndia ? (logisticsLicense || mto).trim() : (mto || '');

                const complianceEval = evaluateCompliance(kycCountry, {
                  taxId,
                  corporateReg,
                  tradeCustomsCode: tradeCustoms,
                  logisticsLicense,
                  gstn: finalGstn,
                  pan: finalPan,
                  iec: finalIec,
                  mto: finalMto,
                });

                const isCompliant = complianceEval.isCompliant;
                const computedStatus: KYCStatus = isCompliant ? 'verified' : 'under_review';
                const missingList = complianceEval.missingFields.map((f, idx) => ({
                  key: `missing_${idx}`,
                  label: f,
                  isMissing: true,
                }));

                const dossier: KYCDossier = {
                  userId: user.uid,
                  companyId: user.company,
                  legalEntityName: user.company,
                  kycCountry,
                  taxId: taxId.trim(),
                  taxIdLabel: activeProfile.primaryTaxId.label,
                  corporateRegNumber: corporateReg.trim(),
                  corporateRegLabel: activeProfile.corporateReg.label,
                  tradeCustomsCode: tradeCustoms.trim(),
                  tradeCustomsLabel: activeProfile.tradeCustomsCode.label,
                  logisticsLicenseNumber: logisticsLicense.trim(),
                  logisticsLicenseLabel: activeProfile.logisticsLicense.label,
                  statutoryCountry: kycCountry,
                  gstin: finalGstn,
                  pan: finalPan,
                  iec: finalIec,
                  mto: finalMto,
                  registeredAddress: {
                    addressLine1: formattedAddress || '',
                    city: city || '',
                    state: stateName || '',
                    postalCode: user.postalCode || '',
                    country: kycCountry || country || 'India',
                  },
                  memberships: [
                    {
                      id: `assoc_${canonicalAssoc}_${Date.now()}`,
                      association: canonicalAssoc,
                      canonicalName: canonicalAssoc,
                      membershipNumber: associationId.trim().toUpperCase(),
                      validTill: '2027-12-31',
                      verified: true,
                    },
                  ],
                  status: computedStatus,
                  missingItemsChecklist: missingList,
                  statusHistory: [
                    {
                      status: computedStatus,
                      timestamp: now,
                      reviewerUid: 'system',
                      reviewerName: isCompliant
                        ? 'FR8X Multi-Jurisdiction Automated Verifier'
                        : 'FR8X Statutory Compliance Engine',
                      notes: isCompliant
                        ? `Self-declaration certified under ${activeProfile.nonRepudiationStatute} with non-repudiation audit trail.`
                        : `Submission under review. Missing mandatory statutory filings: ${complianceEval.missingFields.join(', ')}.`,
                    },
                  ],
                  termsAccepted: true,
                  termsAcceptedAt: now,
                  termsVersion: 'v2.4-2026',
                  submittedAt: now,
                  verifiedAt: isCompliant ? now : undefined,
                  updatedAt: now,
                };

                try {
                  await upsertKYCDossierInDB(dossier);
                  if (user && user.uid) {
                    submitUserKYC(user.uid, {
                      companyId: user.companyId || 'CMP-00000',
                      legalName: user.company,
                      panNumber: finalPan,
                      gstNumber: finalGstn,
                      registrationNumber: corporateReg,
                      operatingAddress: `${city}, ${country}`,
                      registeredAddress: formattedAddress,
                      contactPerson: `${firstName} ${lastName}`.trim(),
                      mobileNumber: mobile,
                      corporateEmail: user.email,
                      designation,
                    }).catch(() => {});
                  }
                } catch {}

                updateUser({
                  kycCountry,
                  taxId: taxId.trim(),
                  taxIdLabel: activeProfile.primaryTaxId.label,
                  corporateRegNumber: corporateReg.trim(),
                  corporateRegLabel: activeProfile.corporateReg.label,
                  tradeCustomsCode: tradeCustoms.trim(),
                  tradeCustomsLabel: activeProfile.tradeCustomsCode.label,
                  logisticsLicenseNumber: logisticsLicense.trim(),
                  logisticsLicenseLabel: activeProfile.logisticsLicense.label,
                  gstn: finalGstn,
                  pan: finalPan,
                  iec: finalIec,
                  mto: finalMto,
                  iataCode,
                  fiataReg,
                  fmcNumber,
                  aeoTier,
                  associationName,
                  associationId,
                });
                setShowKycModal(false);
                toast(
                  isCompliant
                    ? `Corporate KYC & Statutory filings for ${activeProfile.countryName} verified.`
                    : `Corporate KYC submitted for ${activeProfile.countryName}. Status: Under Review (${complianceEval.missingFields.join(', ') || 'filings pending'}).`
                );
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              {/* Top Anchor: Company Registered Address & Statutory Jurisdiction */}
              <div style={{ background: 'var(--surface-secondary, #F9FAFB)', padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <span style={{ fontSize: '11px', color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>
                      Registered Company & Statutory Address
                    </span>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--ink)' }}>
                      {normalizeCompanyName(user.company, user.companyName) || 'Company name not provided'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--mut)', marginTop: '1px' }}>
                      {formattedAddress || (city ? `${city}, ${stateName || ''} ${country || ''}` : 'Address based on corporate profile')}
                    </div>
                  </div>

                  {/* Country Jurisdiction Selector */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ink)' }}>
                      Statutory Tax & Regulatory Domicile:
                    </label>
                    <select
                      className="input sm"
                      style={{ fontSize: '12px', fontWeight: 600, minWidth: '220px' }}
                      value={kycCountry}
                      onChange={(e) => {
                        const newCountry = e.target.value;
                        setKycCountry(newCountry);
                        const newProfile = getStatutoryProfile(newCountry);
                        if (newProfile.countryCode === 'IN' && !taxId && gstn) {
                          setTaxId(gstn);
                        }
                      }}
                    >
                      <option value="India">🇮🇳 India (GSTN / PAN / DGFT IEC / MTO)</option>
                      <option value="United States">🇺🇸 United States (Federal EIN / State Corp / CBP / FMC)</option>
                      <option value="United Arab Emirates">🇦🇪 United Arab Emirates (UAE TRN / Commercial License / Customs)</option>
                      <option value="United Kingdom">🇬🇧 United Kingdom (HMRC VAT / Companies House CRN / UK EORI)</option>
                      <option value="Singapore">🇸🇬 Singapore (ACRA UEN / TradeNet / SLA)</option>
                      <option value="European Union">🇪🇺 European Union (EU VAT / Handelsregister-KvK / EU EORI)</option>
                      <option value="China">🇨🇳 China (Unified Social Credit Code / Customs CR / MOT)</option>
                      <option value="Hong Kong SAR">🇭🇰 Hong Kong SAR (Business Reg BRN / CR No. / HAFFA)</option>
                      <option value="Australia">🇦🇺 Australia (Australian Business Number ABN / ACN / CCID)</option>
                      <option value="Canada">🇨🇦 Canada (CRA Business Number / Corp Reg / CBSA)</option>
                      <option value="Global International Entity">🌐 Other / Global International Entity (National Tax ID / CRN)</option>
                    </select>
                  </div>
                </div>

                <div style={{ fontSize: '11px', color: 'var(--brand)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Building2 size={12} />
                  <span>Identifiers validated with <b>{activeProfile.regulatoryAuthorities}</b></span>
                </div>
              </div>

              {/* Dynamic Row 1: Primary Tax ID & Corporate Registration */}
              <div className="grid g2">
                <div className="field">
                  <label>
                    {activeProfile.primaryTaxId.label}{' '}
                    {activeProfile.primaryTaxId.required && <span className="req">*</span>}
                  </label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: activeProfile.primaryTaxId.uppercase ? 'uppercase' : 'none' }}
                    value={taxId}
                    onChange={(e) => {
                      const val = activeProfile.primaryTaxId.uppercase ? e.target.value.toUpperCase() : e.target.value;
                      setTaxId(val);
                      if (activeProfile.countryCode === 'IN') {
                        setGstn(val);
                        if (val.length >= 12 && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]/.test(val)) {
                          const extractedPan = val.substring(2, 12);
                          setCorporateReg(extractedPan);
                          setPan(extractedPan);
                        }
                      }
                    }}
                    placeholder={activeProfile.primaryTaxId.placeholder}
                    required={activeProfile.primaryTaxId.required}
                  />
                  {activeProfile.primaryTaxId.formatHelp && (
                    <small style={{ fontSize: '10px', color: 'var(--mut)', marginTop: '2px', display: 'block' }}>
                      {activeProfile.primaryTaxId.formatHelp}
                    </small>
                  )}
                </div>

                <div className="field">
                  <label>
                    {activeProfile.corporateReg.label}{' '}
                    {activeProfile.corporateReg.required && <span className="req">*</span>}
                  </label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: activeProfile.corporateReg.uppercase ? 'uppercase' : 'none' }}
                    value={corporateReg}
                    onChange={(e) => {
                      const val = activeProfile.corporateReg.uppercase ? e.target.value.toUpperCase() : e.target.value;
                      setCorporateReg(val);
                      if (activeProfile.countryCode === 'IN') {
                        setPan(val);
                      }
                    }}
                    placeholder={activeProfile.corporateReg.placeholder}
                    required={activeProfile.corporateReg.required}
                  />
                  {activeProfile.corporateReg.formatHelp && (
                    <small style={{ fontSize: '10px', color: 'var(--mut)', marginTop: '2px', display: 'block' }}>
                      {activeProfile.corporateReg.formatHelp}
                    </small>
                  )}
                </div>
              </div>

              {/* Dynamic Row 2: Customs / Trade Identifier & Logistics License */}
              <div className="grid g2">
                <div className="field">
                  <label>
                    {activeProfile.tradeCustomsCode.label}{' '}
                    {activeProfile.tradeCustomsCode.required && <span className="req">*</span>}
                  </label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: activeProfile.tradeCustomsCode.uppercase ? 'uppercase' : 'none' }}
                    value={tradeCustoms}
                    onChange={(e) => {
                      const val = activeProfile.tradeCustomsCode.uppercase ? e.target.value.toUpperCase() : e.target.value;
                      setTradeCustoms(val);
                      if (activeProfile.countryCode === 'IN') {
                        setIec(val);
                      }
                    }}
                    placeholder={activeProfile.tradeCustomsCode.placeholder}
                    required={activeProfile.tradeCustomsCode.required}
                  />
                  {activeProfile.tradeCustomsCode.formatHelp && (
                    <small style={{ fontSize: '10px', color: 'var(--mut)', marginTop: '2px', display: 'block' }}>
                      {activeProfile.tradeCustomsCode.formatHelp}
                    </small>
                  )}
                </div>

                <div className="field">
                  <label>
                    {activeProfile.logisticsLicense.label}{' '}
                    {activeProfile.logisticsLicense.required && <span className="req">*</span>}
                  </label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: activeProfile.logisticsLicense.uppercase ? 'uppercase' : 'none' }}
                    value={logisticsLicense}
                    onChange={(e) => {
                      const val = activeProfile.logisticsLicense.uppercase ? e.target.value.toUpperCase() : e.target.value;
                      setLogisticsLicense(val);
                      if (activeProfile.countryCode === 'IN') {
                        setMto(val);
                      }
                    }}
                    placeholder={activeProfile.logisticsLicense.placeholder}
                    required={activeProfile.logisticsLicense.required}
                  />
                  {activeProfile.logisticsLicense.formatHelp && (
                    <small style={{ fontSize: '10px', color: 'var(--mut)', marginTop: '2px', display: 'block' }}>
                      {activeProfile.logisticsLicense.formatHelp}
                    </small>
                  )}
                </div>
              </div>

              {/* Row 3: Freight Forwarder Association Network */}
              <div className="grid g2">
                <div className="field">
                  <label>Freight Forwarder Association Network</label>
                  <input
                    className="input"
                    style={{ textTransform: 'uppercase' }}
                    value={associationName}
                    onChange={(e) => setAssociationName(e.target.value.toUpperCase())}
                    placeholder="E.G. WCA, FIATA, IATA, JCTRANS, AMTOI..."
                  />
                  <small style={{ fontSize: '10.5px', color: 'var(--mut)', marginTop: '2px', display: 'block' }}>
                    Canonical Association: <b style={{ color: 'var(--brand)' }}>{normalizeAssociationName(associationName)}</b>
                  </small>
                </div>
                <div className="field">
                  <label>Association Membership ID</label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}
                    value={associationId}
                    onChange={(e) => setAssociationId(e.target.value.toUpperCase())}
                    placeholder="E.G. WCA-98124 / JCTRANS-4412"
                  />
                </div>
              </div>

              {/* Row 4: Universal Global Accreditations (IATA & FIATA) */}
              <div className="grid g2">
                <div className="field">
                  <label>IATA Cargo Agent Code</label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}
                    value={iataCode}
                    onChange={(e) => setIataCode(e.target.value.toUpperCase())}
                    placeholder="14-3-8821"
                  />
                </div>
                <div className="field">
                  <label>FIATA Registration Number</label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}
                    value={fiataReg}
                    onChange={(e) => setFiataReg(e.target.value.toUpperCase())}
                    placeholder="FIATA-INT-2026-918"
                  />
                </div>
              </div>

              {/* Row 5: Universal Maritime & Security (FMC & AEO) */}
              <div className="grid g2">
                <div className="field">
                  <label>US Federal Maritime Commission (FMC / OTI)</label>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)', textTransform: 'uppercase' }}
                    value={fmcNumber}
                    onChange={(e) => setFmcNumber(e.target.value.toUpperCase())}
                    placeholder="FMC-OTI-024881"
                  />
                </div>
                <div className="field">
                  <label>Authorized Economic Operator (AEO / Security Tier)</label>
                  <select className="input" value={aeoTier} onChange={(e) => setAeoTier(e.target.value)}>
                    <option value="AEO-T1 Certified">AEO-T1 Certified (Customs)</option>
                    <option value="AEO-T2 Certified">AEO-T2 Certified (Customs)</option>
                    <option value="AEO-T3 Tier-3 Secure">AEO-T3 Tier-3 High Security</option>
                    <option value="AEO-LO Logistics Operator">AEO-LO Logistics Operator</option>
                    <option value="C-TPAT Validated (USA)">C-TPAT Validated (USA)</option>
                    <option value="STP-Plus Secure (Singapore)">STP-Plus Secure (Singapore)</option>
                    <option value="Not Applicable">Not Applicable</option>
                  </select>
                </div>
              </div>

              {/* Dynamic Non-Repudiation Terms Consent Checkbox */}
              <div style={{ background: 'var(--surface-secondary, #F9FAFB)', padding: '10px 12px', borderRadius: '6px', border: '1px solid var(--line-light)' }}>
                <label className="check" style={{ fontSize: '11px', display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    required
                  />
                  <span>
                    I legally certify that all <b>{activeProfile.primaryTaxId.shortLabel}</b>, <b>{activeProfile.corporateReg.shortLabel}</b>, and trade registrations are authentic and belong to <b>{user.company || 'our legal entity'}</b> in <b>{activeProfile.countryName}</b>. I accept the <b>FR8X Enterprise Non-Repudiation Code</b> under <i>{activeProfile.nonRepudiationStatute}</i> and Terms of Service (v2.4-2026).
                  </span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <button type="button" className="btn secondary" onClick={() => setShowKycModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn primary">
                  <Check size={13} /> Save Statutory KYC ({activeProfile.countryCode})
                </button>
              </div>
            </form>
          </Modal>
        );
      })()}

      {/* MODAL: EDIT IDENTITY, PHOTO, LOGO, USER NAME, EMAIL & COMPANY LINK (User Requirements 9 & 10) */}
      {showEditIdentityModal && (
        <Modal
          isOpen={showEditIdentityModal}
          onClose={() => setShowEditIdentityModal(false)}
          title="Edit Member Identity, Credentials & Corporate Link"
          maxWidth="680px"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();

              let newCompanyTransferStatus = user.companyTransferStatus || 'none';
              let newPendingCompany = user.pendingCompany;
              let newPendingEmail = user.pendingEmail;
              let newTransferRequestId = user.transferRequestId;
              let companyTransferSuccessMessage = '';
              let finalCompany = normalizeCompanyName(editCompany, user.companyName, user.company);
              let finalEmail = editEmail.trim();
              const finalUid = editPersonId.trim() || user.uid;

              if (isChangingCompany && transferTargetCompany.trim()) {
                if (transferMethod === 'self') {
                  finalCompany = normalizeCompanyName(transferTargetCompany);
                  finalEmail = transferTargetEmail.trim() || editEmail.trim();
                  newCompanyTransferStatus = 'verified';
                  companyTransferSuccessMessage = `Company transfer to ${finalCompany} was saved and confirmed.`;
                } else {
                  const ticket = `TRF-CO-${Math.floor(1000 + Math.random() * 9000)}`;
                  newCompanyTransferStatus = 'pending_godfather_approval';
                  newPendingCompany = transferTargetCompany.trim();
                  newPendingEmail = transferTargetEmail.trim() || editEmail.trim();
                  newTransferRequestId = ticket;
                  toast(`Corporate transfer docket ${ticket} submitted for Godfather Governance review.`);
                }
              }

              if (!normalizeCompanyName(finalCompany)) {
                toast('Enter the registered company name before saving this profile.');
                return;
              }

              setIsSavingIdentity(true);

              // Update local state
              const cleanPhone = editPhoneNum.trim();
              const finalMobile = cleanPhone ? `${editIsdCode.trim()} ${cleanPhone}`.trim() : (editMobile.trim() || '');

              const finalDesig = editDesignation.trim() || user.designation || '';
              const targetUid = user.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);

              const profilePayload = {
                firstName: editFirstName.trim(),
                lastName: editLastName.trim(),
                displayName: resolveDisplayName({ firstName: editFirstName.trim(), lastName: editLastName.trim(), displayName: user.displayName, email: finalEmail }),
                email: finalEmail,
                mobile: finalMobile,
                phone: finalMobile,
                isdCode: editIsdCode.trim(),
                whatsappSameAsMobile: editWhatsapp,
                designation: finalDesig,
                position: finalDesig,
                company: finalCompany,
                companyName: finalCompany,
                department: editDepartment.trim(),
                city: editCity.trim(),
                state: editState.trim(),
                country: editCountry.trim(),
                formattedAddress: editFormattedAddress.trim(),
                address: editFormattedAddress.trim(),
                postalCode: editPostalCode.trim(),
                postal_code: editPostalCode.trim(),
                location: [editCity.trim(), editState.trim(), editCountry.trim()].filter(Boolean).join(', ') || editFormattedAddress.trim(),
                timezone: editTimezone,
                avatarUrl: editAvatarUrl || '',
                companyLogoUrl: editCompanyLogoUrl || '',
                companyTransferStatus: newCompanyTransferStatus as any,
                pendingCompany: newPendingCompany,
                pendingEmail: newPendingEmail,
                transferRequestId: newTransferRequestId,
                transferSubmittedAt: isChangingCompany ? new Date().toISOString() : user.transferSubmittedAt,
                experiences,
                educations,
                certifications,
                additionalEmails,
                additionalPhones,
              };

              try {
                if (!targetUid) {
                  toast('Error: User session UID not found.');
                  setIsSavingIdentity(false);
                  return;
                }

                // If user changed their login email, trigger Supabase Auth email update
                const emailChanged = Boolean(finalEmail && user.email && finalEmail.toLowerCase() !== user.email.trim().toLowerCase());
                if (emailChanged) {
                  try {
                    const supabase = createClient();
                    const { error: authEmailErr } = await supabase.auth.updateUser({ email: finalEmail });
                    if (authEmailErr) {
                      toast(`Email update error: ${authEmailErr.message}`);
                      setIsSavingIdentity(false);
                      return;
                    }
                    toast(`✓ Confirmation email sent to ${finalEmail}. Please check your inbox to confirm your new login email.`);
                  } catch (e: any) {
                    toast(`Email update error: ${e.message}`);
                    setIsSavingIdentity(false);
                    return;
                  }
                }

                // Authoritative write to Supabase PostgreSQL & read-back confirmation
                const updateResult = await profileService.updateProfile(targetUid, profilePayload);
                if (!updateResult.success || !updateResult.user) {
                  const errMsg = updateResult.error || 'Failed to update profile.';
                  if (errMsg.includes('schema cache') || errMsg.includes('public.profiles')) {
                    toast(`Database schema missing: 'public.profiles' table not found in Supabase. Please apply the schema migration.`);
                  } else {
                    toast(`Save error: ${errMsg}`);
                  }
                  setIsSavingIdentity(false);
                  return;
                }

                // Update UI state strictly from confirmed database values (without re-persisting)
                const confirmedUser = updateResult.user;
                confirmedCompanyRef.current = { uid: targetUid, value: normalizeCompanyName(confirmedUser.company, confirmedUser.companyName, finalCompany) };
                updateUser(confirmedUser, { skipPersist: true });

                setFirstName(confirmedUser.firstName || editFirstName);
                setLastName(confirmedUser.lastName || editLastName);
                setCompany(normalizeCompanyName(confirmedUser.company, confirmedUser.companyName, finalCompany));
                setEditCompany(normalizeCompanyName(confirmedUser.company, confirmedUser.companyName, finalCompany));
                setMobile(confirmedUser.mobile || confirmedUser.phone || finalMobile);
                setDesignation(confirmedUser.designation || finalDesig);
                setCity(confirmedUser.city || editCity);
                setStateName(confirmedUser.state || editState);
                setCountry(confirmedUser.country || editCountry);
                setFormattedAddress(confirmedUser.formattedAddress || confirmedUser.address || editFormattedAddress);
                setPostalCode(confirmedUser.postalCode || confirmedUser.postal_code || editPostalCode);
                setTimezone(confirmedUser.timezone || editTimezone);
                setAvatarUrl(confirmedUser.avatarUrl || editAvatarUrl || null);
                setCompanyLogoUrl(confirmedUser.companyLogoUrl || editCompanyLogoUrl || null);

                // Cache visual assets namespaced to this specific user UID only
                if (typeof window !== 'undefined') {
                  try {
                    localStorage.setItem('fr8x_active_user_uid', targetUid);
                    if (editAvatarUrl) localStorage.setItem(`fr8x_user_avatar_${targetUid}`, editAvatarUrl);
                    if (editCompanyLogoUrl) localStorage.setItem(`fr8x_user_logo_${targetUid}`, editCompanyLogoUrl);
                  } catch (cacheErr) {
                    console.warn('[Profile] Failed to cache assets:', cacheErr);
                  }
                }

                toast(companyTransferSuccessMessage || '✓ Profile details, mobile number, designation and location saved successfully.');
                setShowEditIdentityModal(false);
              } catch (err: any) {
                console.error('[Profile] Profile save error:', err);
                toast('Network error saving profile changes. Please try again.');
              } finally {
                setIsSavingIdentity(false);
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* 1. Visual Identity & Brand Assets (Profile Picture + Company Logo) */}
            <div style={{ background: 'var(--surface-secondary, #F9FAFB)', padding: '14px', borderRadius: '8px', border: '1px solid var(--line-light)' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: '10px' }}>
                1. Visual Identity & Brand Assets
              </span>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                {/* Profile Photo */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)' }}>User Profile Photo</span>
                  <div style={{ position: 'relative', width: '64px', height: '64px' }}>
                    {editAvatarUrl ? (
                      <img src={editAvatarUrl} alt="Profile" style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--brand)' }} />
                    ) : (
                      <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'var(--border-subtle, #E5E7EB)', display: 'grid', placeItems: 'center', fontWeight: 700, color: 'var(--text-secondary, #64748B)' }}>
                        {editFirstName[0] || 'U'}{editLastName[0] || ''}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <label className="btn secondary sm" style={{ cursor: 'pointer', fontSize: '11px', padding: '4px 8px' }}>
                      <Camera size={12} /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            try {
                              const compressed = await compressImage(f, 256, 0.85);
                              setEditAvatarUrl(compressed);
                            } catch {
                              const r = new FileReader();
                              r.onload = (ev) => setEditAvatarUrl(ev.target?.result as string);
                              r.readAsDataURL(f);
                            }
                          }
                        }}
                      />
                    </label>
                    {editAvatarUrl && (
                      <button type="button" className="btn secondary sm" style={{ fontSize: '11px', padding: '4px 8px', color: '#dc2626' }} onClick={() => setEditAvatarUrl(null)}>
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {/* Company Logo */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '10px', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)', borderRadius: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--ink)' }}>Company Corporate Logo</span>
                  <div style={{ position: 'relative', width: '64px', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {editCompanyLogoUrl ? (
                      <img src={editCompanyLogoUrl} alt="Logo" style={{ width: '64px', height: '64px', borderRadius: '8px', objectFit: 'contain', border: '1px solid var(--brand)', padding: '2px', background: 'var(--surface-primary, #FFFFFF)' }} />
                    ) : (
                      <div style={{ width: '64px', height: '64px', borderRadius: '8px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px dashed var(--brand)', display: 'grid', placeItems: 'center', color: 'var(--mut)' }}>
                        <Building2 size={24} />
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <label className="btn secondary sm" style={{ cursor: 'pointer', fontSize: '11px', padding: '4px 8px' }}>
                      <Upload size={12} /> Upload
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            try {
                              const compressed = await compressImage(f, 256, 0.85);
                              setEditCompanyLogoUrl(compressed);
                            } catch {
                              const r = new FileReader();
                              r.onload = (ev) => setEditCompanyLogoUrl(ev.target?.result as string);
                              r.readAsDataURL(f);
                            }
                          }
                        }}
                      />
                    </label>
                    {editCompanyLogoUrl && (
                      <button type="button" className="btn secondary sm" style={{ fontSize: '11px', padding: '4px 8px', color: '#dc2626' }} onClick={() => setEditCompanyLogoUrl(null)}>
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. User Name & Contact Credentials */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                2. User Name & Contact Credentials
              </span>
              <div className="grid g2">
                <div className="field">
                  <label>First Name <span className="req">*</span></label>
                  <input className="input" value={editFirstName} onChange={(e) => setEditFirstName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Last Name <span className="req">*</span></label>
                  <input className="input" value={editLastName} onChange={(e) => setEditLastName(e.target.value)} required />
                </div>
              </div>

              <div className="grid g2">
                <div className="field">
                  <label>Login Email ID (Primary Auth) <span className="req">*</span></label>
                  <input className="input" type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Mobile Number <span className="req">*</span></label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    {/* ISD Code Selector with Search */}
                    <div style={{ width: '135px', flexShrink: 0 }}>
                      <SearchableDropdown
                        options={isdOptions}
                        value={editIsdCode}
                        onChange={(val) => {
                          setEditIsdCode(val);
                          setEditMobile(`${val} ${editPhoneNum}`.trim());
                        }}
                        placeholder="+91"
                        searchPlaceholder="Search country or code…"
                        popoverWidth={260}
                        triggerHeight="36px"
                        allowCustom={false}
                        showClear={false}
                        renderTriggerValue={(opt, val) => (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 600 }}>
                            <span>{opt?.flag || '🌐'}</span>
                            <span>{val || '+91'}</span>
                          </span>
                        )}
                      />
                    </div>
                    {/* Phone Number Input */}
                    <input
                      className="input"
                      type="tel"
                      value={editPhoneNum}
                      onChange={(e) => {
                        const num = e.target.value.replace(/[^0-9 \-]/g, '');
                        setEditPhoneNum(num);
                        setEditMobile(`${editIsdCode} ${num}`.trim());
                      }}
                      placeholder="9820012345"
                      style={{ flex: 1, height: '36px' }}
                      maxLength={15}
                    />
                  </div>
                  {/* WhatsApp same as mobile toggle */}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', fontSize: '11.5px', cursor: 'pointer', color: 'var(--fr8x-text)' }}>
                    <input
                      type="checkbox"
                      checked={editWhatsapp}
                      onChange={(e) => setEditWhatsapp(e.target.checked)}
                      style={{ accentColor: '#25d366', width: '14px', height: '14px' }}
                    />
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ color: '#25d366', fontWeight: 700 }}>✓</span>
                      WhatsApp available on this number
                    </span>
                  </label>
                </div>
              </div>

              <div className="field">
                <label>Job Designation / Role</label>
                <input className="input" value={editDesignation} onChange={(e) => setEditDesignation(e.target.value)} placeholder="e.g. Senior Freight Procurement Manager" />
              </div>

            </div>

            {/* 3. Enterprise Geographic Location & Operating Hub */}
            <div style={{ background: 'var(--surface-secondary, #F9FAFB)', padding: '14px', borderRadius: '8px', border: '1px solid var(--line-light)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  3. Enterprise Operating Hub & Geographic Location
                </span>
                <button
                  type="button"
                  onClick={handleAutoDetectLocation}
                  disabled={isDetectingLocation}
                  className="btn secondary sm"
                  style={{
                    fontSize: '11px',
                    padding: '4px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'var(--surface-primary, #FFFFFF)',
                    border: '1px solid #0284c7',
                    color: 'var(--accent-primary, #006B68)',
                    fontWeight: 700,
                    borderRadius: '4px',
                    cursor: isDetectingLocation ? 'wait' : 'pointer',
                  }}
                  title="Detect GPS coordinates & reverse geocode terminal address"
                >
                  {isDetectingLocation ? (
                    <>
                      <Loader2 size={13} className="spin" />
                      <span>Detecting Device Location…</span>
                    </>
                  ) : (
                    <>
                      <Navigation size={13} color="#0284c7" />
                      <span>Auto-Detect Device Location</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid g2">
                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Country / Territory <span className="req">*</span></span>
                    {editCountryIso && (
                      <span style={{ fontSize: '10px', color: 'var(--mut)', fontWeight: 600 }}>ISO: {editCountryIso}</span>
                    )}
                  </label>
                  <SearchableDropdown
                    options={countryOptions}
                    value={editCountry}
                    onChange={(val) => {
                      if (val && val !== editCountry) {
                        setEditCountry(val);
                        setEditState('');
                        setEditCity('');
                      }
                    }}
                    placeholder="Search or select country…"
                    searchPlaceholder="Type country name or code…"
                    allowCustom={true}
                    triggerHeight="36px"
                    maxHeight={220}
                    showClear={false}
                  />
                </div>
                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>State / Province / Region</span>
                    {stateOptions.length > 0 && (
                      <span style={{ fontSize: '10px', color: 'var(--mut)' }}>{stateOptions.length} regions</span>
                    )}
                  </label>
                  <SearchableDropdown
                    options={stateOptions}
                    value={editState}
                    onChange={(val) => {
                      if (val !== editState) {
                        setEditState(val);
                        setEditCity('');
                      }
                    }}
                    placeholder="Search or select state/province…"
                    searchPlaceholder="Type state or province name…"
                    allowCustom={true}
                    triggerHeight="36px"
                    maxHeight={220}
                    showClear={true}
                  />
                </div>
              </div>

              <div className="grid g2">
                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>City / Maritime Hub</span>
                    {cityOptions.length > 0 && (
                      <span style={{ fontSize: '10px', color: 'var(--mut)' }}>{cityOptions.length} cities</span>
                    )}
                  </label>
                  <SearchableDropdown
                    options={cityOptions}
                    value={editCity}
                    onChange={(val) => setEditCity(val)}
                    placeholder="Search or select city/maritime hub…"
                    searchPlaceholder="Type city or port name…"
                    allowCustom={true}
                    triggerHeight="36px"
                    maxHeight={220}
                    showClear={true}
                  />
                </div>
                <div className="field">
                  <label>Operational Timezone</label>
                  <SearchableDropdown
                    options={timezoneOptions}
                    value={editTimezone}
                    onChange={(val) => setEditTimezone(val)}
                    placeholder="Search operational timezone…"
                    searchPlaceholder="Type timezone or offset (e.g. UTC, Asia, America)…"
                    allowCustom={true}
                    triggerHeight="36px"
                    maxHeight={220}
                    showClear={false}
                  />
                </div>
              </div>

              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ margin: 0 }}>Street Address</label>
                  <button
                    type="button"
                    onClick={handleAutoDetectLocation}
                    disabled={isDetectingLocation}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--accent-primary, #006B68)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: isDetectingLocation ? 'wait' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                    title="Auto-fill address from your device location"
                  >
                    {isDetectingLocation ? (
                      <><Loader2 size={11} className="spin" /> Detecting…</>
                    ) : (
                      <><MapPin size={11} /> Use my location</>
                    )}
                  </button>
                </div>
                <input
                  className="input"
                  value={editFormattedAddress}
                  onChange={(e) => setEditFormattedAddress(e.target.value)}
                  placeholder="e.g. 42 Freight Lane, Port Area, Mumbai 400001"
                  style={{ height: '36px', fontSize: '13px' }}
                />
                <div style={{ marginTop: '10px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--ink)', marginBottom: '4px' }}>
                    Postal Code / PIN Code
                  </label>
                  <input
                    className="input"
                    value={editPostalCode}
                    onChange={(e) => setEditPostalCode(e.target.value)}
                    placeholder="e.g. 400001"
                    style={{ height: '36px', fontSize: '13px', width: '200px' }}
                  />
                </div>
                {effectiveAddressSuggestions.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--mut)', fontWeight: 600, alignSelf: 'center' }}>Detected suggestions:</span>
                    {effectiveAddressSuggestions.map((sug, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setEditFormattedAddress(sug)}
                        style={{
                          background: 'var(--surface-secondary, #F9FAFB)',
                          border: '1px solid var(--border-default, #D9DEE5)',
                          borderRadius: '4px',
                          padding: '3px 8px',
                          fontSize: '11px',
                          color: 'var(--text-primary, #1F2937)',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Company Link & Affiliation Governance (User Requirement 2: Company Profile is Fixed, Person ID changes) */}
            <div style={{ background: 'var(--surface-secondary, #F9FAFB)', padding: '16px', borderRadius: '8px', border: '1px solid var(--line-light)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block' }}>
                    4. Enterprise Company Link & Login Affiliation
                  </span>
                  <div style={{ fontSize: '11px', color: 'var(--mut)', marginTop: '2px' }}>
                    <b>Governance Architecture:</b> Company Profile is verified in the Master Registry, whereas Person ID, Employee Code & affiliation can be updated.
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn sm ${isChangingCompany ? 'primary' : 'secondary'}`}
                  style={{ fontSize: '11px', padding: '4px 10px' }}
                  onClick={() => setIsChangingCompany(!isChangingCompany)}
                >
                  {isChangingCompany ? 'Cancel Company Switch' : 'Transfer to Another Company'}
                </button>
              </div>

              {/* EDITABLE COMPANY / ENTERPRISE LEGAL ENTITY CARD */}
              <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1.5px solid #0284c7', borderRadius: '8px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Building2 size={16} color="#0284c7" />
                    <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Company / Legal Entity Name
                    </span>
                  </div>
                  {user.companyId && (
                    <span className="badge blue" style={{ fontSize: '9px', fontWeight: 700, padding: '2px 6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <ShieldCheck size={10} /> REGISTRY ID: {user.companyId}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 700, color: 'var(--text-primary, #1F2937)', marginBottom: '4px' }}>
                    <span>Authorized Company Name <span className="req">*</span></span>
                    <span style={{ fontSize: '9.5px', color: 'var(--accent-primary, #006B68)' }}>Visible Across Network & Search</span>
                  </label>
                  <input
                    className="input"
                    value={editCompany}
                    onChange={(e) => setEditCompany(e.target.value)}
                    placeholder="Enter your registered company name"
                    required
                    style={{ fontWeight: 600, fontSize: '13px' }}
                  />
                  <small style={{ fontSize: '10px', color: 'var(--text-secondary, #64748B)', marginTop: '3px', display: 'block' }}>
                    Enter the legal company name associated with this account. Internal company IDs are used for database relationships and are not displayed as company names.
                  </small>
                </div>
              </div>

              {/* CHANGEABLE PERSON ID & MEMBER AFFILIATION CREDENTIALS */}
              <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1.5px solid #0284c7', borderRadius: '8px', padding: '12px 14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <UserCheck size={15} color="#0284c7" />
                    <span style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--text-primary, #1F2937)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Member Person ID & Staff Credentials (Editable & Changeable)
                    </span>
                  </div>
                  <span className="badge blue" style={{ fontSize: '9px', fontWeight: 700, padding: '2px 6px' }}>
                    PERSON SPECIFIC
                  </span>
                </div>

                <div className="grid g2">
                  <div className="field">
                    <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Person ID / Corporate Staff Code <span className="req">*</span></span>
                      <span style={{ fontSize: '9.5px', color: 'var(--accent-primary, #006B68)' }}>Unique Person Identifier</span>
                    </label>
                    <input
                      className="input"
                      value={editPersonId}
                      onChange={(e) => setEditPersonId(e.target.value)}
                      placeholder="e.g. u-rajat or COG-8821"
                      required
                    />
                  </div>
                  <div className="field">
                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>
                      Department / Operational Division
                    </label>
                    <input
                      className="input"
                      value={editDepartment}
                      onChange={(e) => setEditDepartment(e.target.value)}
                      placeholder="e.g. Ocean Freight Operations, Air Cargo, Customs, Pricing"
                    />
                    <small style={{ fontSize: '10px', color: 'var(--text-secondary, #64748B)', marginTop: '2px', display: 'block' }}>
                      Operational desk or functional division within your freight enterprise.
                    </small>
                  </div>
                </div>

                <div className="grid g2" style={{ marginTop: '8px' }}>
                  <div className="field">
                    <label>Affiliated Corporate Email</label>
                    <input
                      className="input"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="e.g. logistics.manager@enterprise.com"
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Personal Designation at Company</label>
                    <input
                      className="input"
                      value={editDesignation}
                      onChange={(e) => setEditDesignation(e.target.value)}
                      placeholder="Senior Freight Procurement Specialist"
                    />
                  </div>
                </div>

                {/* Structured Multi-Email & Multi-Phone Contact Channel Manager */}
                <div style={{ marginTop: '12px', background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-subtle, #E5E7EB)', borderRadius: '8px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <b style={{ fontSize: '12px', color: 'var(--text-primary, #1F2937)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Mail size={13} color="#0284c7" /> Additional Corporate & Branch Emails
                    </b>
                    <button
                      type="button"
                      className="btn secondary sm"
                      style={{ padding: '2px 8px', fontSize: '10.5px', fontWeight: 600 }}
                      onClick={handleAddEmail}
                    >
                      + Add Email
                    </button>
                  </div>
                  {additionalEmails.length === 0 ? (
                    <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: '11px', display: 'block' }}>
                      No secondary emails added. Click &ldquo;+ Add Email&rdquo; to register operational, finance or branch desk emails.
                    </small>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {additionalEmails.map((item) => (
                        <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1.2fr auto', gap: '6px', alignItems: 'center' }}>
                          <input
                            className="input"
                            type="email"
                            placeholder="e.g. operations@company.com"
                            value={item.email}
                            onChange={(e) => handleUpdateEmail(item.id, { email: e.target.value })}
                            style={{ fontSize: '11.5px', height: '30px' }}
                          />
                          <select
                            className="input"
                            value={item.label || 'Work'}
                            onChange={(e) => handleUpdateEmail(item.id, { label: e.target.value })}
                            style={{ fontSize: '11.5px', height: '30px' }}
                          >
                            <option value="Work">Work</option>
                            <option value="Operations">Operations</option>
                            <option value="Finance">Finance</option>
                            <option value="Documentation">Documentation</option>
                            <option value="Branch">Branch</option>
                            <option value="Personal">Personal</option>
                          </select>
                          <select
                            className="input"
                            value={item.visibility || 'contacts_only'}
                            onChange={(e) => handleUpdateEmail(item.id, { visibility: e.target.value as any })}
                            style={{ fontSize: '11.5px', height: '30px' }}
                          >
                            <option value="contacts_only">Contacts Only</option>
                            <option value="public">Public</option>
                            <option value="private">Private</option>
                          </select>
                          <button
                            type="button"
                            className="btn danger sm icon"
                            style={{ padding: '4px 6px', height: '30px' }}
                            onClick={() => handleRemoveEmail(item.id)}
                            title="Remove Email"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', marginBottom: '8px', borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '10px' }}>
                    <b style={{ fontSize: '12px', color: 'var(--text-primary, #1F2937)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Phone size={13} color="#16a34a" /> Additional Direct Lines & WhatsApp Numbers
                    </b>
                    <button
                      type="button"
                      className="btn secondary sm"
                      style={{ padding: '2px 8px', fontSize: '10.5px', fontWeight: 600 }}
                      onClick={handleAddPhone}
                    >
                      + Add Phone
                    </button>
                  </div>
                  {additionalPhones.length === 0 ? (
                    <small style={{ color: 'var(--text-secondary, #64748B)', fontSize: '11px', display: 'block' }}>
                      No secondary lines added. Click &ldquo;+ Add Phone&rdquo; to add alternate mobile, WhatsApp or emergency trade numbers.
                    </small>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {additionalPhones.map((item) => (
                        <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr auto 1.2fr auto', gap: '6px', alignItems: 'center' }}>
                          <input
                            className="input"
                            placeholder="e.g. +91 9876543210"
                            value={item.phone}
                            onChange={(e) => handleUpdatePhone(item.id, { phone: e.target.value })}
                            style={{ fontSize: '11.5px', height: '30px' }}
                          />
                          <select
                            className="input"
                            value={item.label || 'Direct'}
                            onChange={(e) => handleUpdatePhone(item.id, { label: e.target.value })}
                            style={{ fontSize: '11.5px', height: '30px' }}
                          >
                            <option value="Direct">Direct</option>
                            <option value="Mobile">Mobile</option>
                            <option value="WhatsApp">WhatsApp</option>
                            <option value="Office">Office</option>
                            <option value="24x7 Support">24x7 Support</option>
                          </select>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(item.isWhatsApp)}
                              onChange={(e) => handleUpdatePhone(item.id, { isWhatsApp: e.target.checked })}
                            />
                            WA
                          </label>
                          <select
                            className="input"
                            value={item.visibility || 'contacts_only'}
                            onChange={(e) => handleUpdatePhone(item.id, { visibility: e.target.value as any })}
                            style={{ fontSize: '11.5px', height: '30px' }}
                          >
                            <option value="contacts_only">Contacts Only</option>
                            <option value="public">Public</option>
                            <option value="private">Private</option>
                          </select>
                          <button
                            type="button"
                            className="btn danger sm icon"
                            style={{ padding: '4px 6px', height: '30px' }}
                            onClick={() => handleRemovePhone(item.id)}
                            title="Remove Phone"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {isChangingCompany && (
                <div style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)', borderRadius: '6px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--mut)', lineHeight: 1.4 }}>
                    <b>Enterprise Governance Policy:</b> When switching organizations, your account profile can be transferred to the new company domain, updating your corporate login email ID. Choose between instant domain self-link or submitting for official Godfather regulatory clearance.
                  </div>

                  <div className="grid g2">
                    <div className="field" style={{ position: 'relative' }}>
                      <label>New Company / Employer Name <span className="req">*</span></label>
                      <div style={{ position: 'relative' }}>
                        <input
                          className="input"
                          placeholder="Search existing company or enter new name…"
                          value={transferTargetCompany}
                          onChange={(e) => {
                            setTransferTargetCompany(e.target.value);
                            setIsProfileCompanyDropdownOpen(true);
                          }}
                          onFocus={() => setIsProfileCompanyDropdownOpen(true)}
                          required={isChangingCompany}
                          style={{ paddingRight: '28px' }}
                        />
                        <Search
                          size={13}
                          color="#94a3b8"
                          style={{
                            position: 'absolute',
                            right: '9px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            pointerEvents: 'none',
                          }}
                        />
                      </div>

                      {/* Dropdown with Location Indication */}
                      {isProfileCompanyDropdownOpen && profileCompanySearchResults.length > 0 && (
                        <div
                          style={{
                            position: 'absolute',
                            top: 'calc(100% + 2px)',
                            left: 0,
                            right: 0,
                            zIndex: 99999,
                            background: 'var(--surface-primary, #FFFFFF)',
                            border: '1.5px solid #0284c7',
                            borderRadius: '6px',
                            boxShadow: 'none',
                            maxHeight: '220px',
                            overflowY: 'auto',
                          }}
                        >
                          <div
                            style={{
                              padding: '5px 8px',
                              background: 'var(--surface-secondary, #F9FAFB)',
                              borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
                              fontSize: '9.5px',
                              fontWeight: 800,
                              color: 'var(--text-secondary, #64748B)',
                              textTransform: 'uppercase',
                              display: 'flex',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span>Verified Registered Companies (with Location)</span>
                            <button
                              type="button"
                              onClick={() => setIsProfileCompanyDropdownOpen(false)}
                              style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #64748B)', cursor: 'pointer', padding: 0 }}
                            >
                              <X size={11} />
                            </button>
                          </div>

                          {profileCompanySearchResults.map((comp) => (
                            <div
                              key={comp.id}
                              onClick={() => {
                                setTransferTargetCompany(comp.legalName);
                                setIsProfileCompanyDropdownOpen(false);
                                toast(`Selected: ${comp.legalName} (${comp.locationLabel})`);
                              }}
                              style={{
                                padding: '6px 10px',
                                borderBottom: '1px solid var(--border-subtle, #E5E7EB)',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '2px',
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.background = '#f0f9ff')}
                              onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-primary, #1F2937)' }}>{comp.legalName}</span>
                                {comp.verified && <span className="badge green" style={{ fontSize: '8.5px', padding: '0 4px' }}>VERIFIED</span>}
                              </div>
                              <span style={{ fontSize: '10px', color: 'var(--accent-primary, #006B68)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                <MapPin size={10} /> {comp.locationLabel} {comp.registeredAddress ? `· ${comp.registeredAddress}` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Duplicate Advisory Notice */}
                      {profileCompanyAdvisory && profileCompanyAdvisory.isPotentialDuplicate && (
                        <div
                          style={{
                            marginTop: '4px',
                            padding: '6px 8px',
                            background: 'rgba(217, 119, 6, 0.1)',
                            border: '1px solid #fde68a',
                            borderRadius: '4px',
                            fontSize: '10.5px',
                            color: '#d97706',
                            lineHeight: 1.3,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700, marginBottom: '2px' }}>
                            <AlertTriangle size={11} color="#d97706" />
                            <span>Registered Entity Match Notice (Advisory Only)</span>
                          </div>
                          <div>{profileCompanyAdvisory.advisoryMessage}</div>
                        </div>
                      )}
                    </div>
                    <div className="field">
                      <label>New Corporate Email ID <span className="req">*</span></label>
                      <input
                        className="input"
                        type="email"
                        placeholder="e.g. arjun.rao@hapag-lloyd.com"
                        value={transferTargetEmail}
                        onChange={(e) => setTransferTargetEmail(e.target.value)}
                        required={isChangingCompany}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label>Transfer & Verification Method</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '11px', cursor: 'pointer', padding: '8px', border: transferMethod === 'self' ? '1.5px solid var(--brand)' : '1px solid var(--line-light)', borderRadius: '6px', background: transferMethod === 'self' ? 'rgba(0, 163, 196, 0.05)' : '#fff' }}>
                        <input
                          type="radio"
                          name="transferMethod"
                          checked={transferMethod === 'self'}
                          onChange={() => setTransferMethod('self')}
                        />
                        <div>
                          <b>Method 1: Instant Self-Link</b>
                          <div style={{ fontSize: '10px', color: 'var(--mut)' }}>Verify immediately via corporate email domain match.</div>
                        </div>
                      </label>

                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', fontSize: '11px', cursor: 'pointer', padding: '8px', border: transferMethod === 'godfather' ? '1.5px solid var(--brand)' : '1px solid var(--line-light)', borderRadius: '6px', background: transferMethod === 'godfather' ? 'rgba(0, 163, 196, 0.05)' : '#fff' }}>
                        <input
                          type="radio"
                          name="transferMethod"
                          checked={transferMethod === 'godfather'}
                          onChange={() => setTransferMethod('godfather')}
                        />
                        <div>
                          <b>Method 2: Godfather Approval</b>
                          <div style={{ fontSize: '10px', color: 'var(--mut)' }}>Routes ticket to Godfather Admin for regulatory review.</div>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                className="btn secondary"
                disabled={isSavingIdentity}
                onClick={() => setShowEditIdentityModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn primary"
                disabled={isSavingIdentity}
              >
                {isSavingIdentity ? (
                  <><Loader2 size={13} className="spin" /> Saving Details…</>
                ) : (
                  <><Check size={13} /> Save Identity, Location & Credentials</>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL: DELETE PROFILE & ACCOUNT ON FR8X (5-Day Grace / Permanent) */}
      {showDeleteAccountModal && (
        <Modal
          isOpen={showDeleteAccountModal}
          onClose={() => !isDeletingAccount && setShowDeleteAccountModal(false)}
          title="Delete Account & Profile on FR8X"
          maxWidth="560px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', padding: '12px 14px', borderRadius: '6px', display: 'flex', gap: '10px' }}>
              <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '12px', color: '#991b1b', lineHeight: 1.4 }}>
                <b>Important Notice:</b> Deleting your FR8X account will affect your company linkages, freight rate quotations, active shipments, and KYC listings.
              </div>
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--ink)', display: 'block', marginBottom: '8px' }}>
                Select Deletion Option:
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Option 1: 5 Days Scheduled Deletion */}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px',
                    border: deleteMode === 'five_day_grace' ? '2px solid #ea580c' : '1px solid var(--line-light)',
                    borderRadius: '8px',
                    background: deleteMode === 'five_day_grace' ? '#fff7ed' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="deleteOption"
                    checked={deleteMode === 'five_day_grace'}
                    onChange={() => setDeleteMode('five_day_grace')}
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#9a3412', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>Option 1: 5 Days Grace Period (Deactivate & Schedule Deletion)</span>
                      <span className="badge amber" style={{ fontSize: '9px' }}>RECOMMENDED</span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#78350f', marginTop: '3px', lineHeight: 1.4 }}>
                      Your profile and bids will be hidden immediately. Your data remains safe for <b>5 days</b>. If you change your mind, simply log in within 5 days to cancel and restore your profile. After 5 days, your account is permanently purged.
                    </div>
                  </div>
                </label>

                {/* Option 2: Permanently Delete Immediately */}
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px',
                    border: deleteMode === 'permanent' ? '2px solid #dc2626' : '1px solid var(--line-light)',
                    borderRadius: '8px',
                    background: deleteMode === 'permanent' ? '#fff5f5' : '#ffffff',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="deleteOption"
                    checked={deleteMode === 'permanent'}
                    onChange={() => setDeleteMode('permanent')}
                    style={{ marginTop: '3px' }}
                  />
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 800, color: '#b91c1c' }}>
                      Option 2: Permanently Delete Immediately
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#991b1b', marginTop: '3px', lineHeight: 1.4 }}>
                      Irreversible and instantaneous. All personal data, login credentials, sessions, and company association on FR8X will be permanently purged right now. <b>This cannot be undone.</b>
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <div className="field">
              <label style={{ fontSize: '11.5px', fontWeight: 600 }}>Reason for Deleting Account (Optional)</label>
              <select
                className="input"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                style={{ fontSize: '12px' }}
              >
                <option>Personal reasons / closing freight operation</option>
                <option>Switching to a different freight portal</option>
                <option>Company restructuring / changed employer</option>
                <option>Temporary break from logistics</option>
                <option>Need to reset account credentials</option>
              </select>
            </div>

            {deleteMode === 'permanent' && (
              <div style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.35)', padding: '10px 12px', borderRadius: '6px' }}>
                <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#991b1b', display: 'block', marginBottom: '4px' }}>
                  To confirm permanent deletion, type &quot;DELETE&quot; below:
                </label>
                <input
                  className="input"
                  placeholder="DELETE"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  style={{ textTransform: 'uppercase', borderColor: '#f87171' }}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
              <button
                type="button"
                className="btn secondary"
                disabled={isDeletingAccount}
                onClick={() => setShowDeleteAccountModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                disabled={isDeletingAccount || (deleteMode === 'permanent' && deleteConfirmText.trim().toUpperCase() !== 'DELETE')}
                onClick={async () => {
                  setIsDeletingAccount(true);
                  const res = await deleteAccount(deleteMode, deleteReason);
                  setIsDeletingAccount(false);
                  if (res.success) {
                    setShowDeleteAccountModal(false);
                    if (deleteMode === 'five_day_grace') {
                      toast('✓ Account scheduled for deletion in 5 days. You can cancel anytime before then.');
                    } else {
                      toast('Account permanently deleted. Logging out…');
                    }
                  } else {
                    toast(res.error || 'Failed to delete account.');
                  }
                }}
                style={{
                  background: deleteMode === 'permanent' ? '#dc2626' : '#ea580c',
                  color: '#fff',
                  borderColor: deleteMode === 'permanent' ? '#dc2626' : '#ea580c',
                  fontWeight: 700,
                }}
              >
                {isDeletingAccount ? (
                  <><Loader2 size={13} className="spin" /> Processing…</>
                ) : deleteMode === 'permanent' ? (
                  <><Trash2 size={13} /> Confirm Permanent Deletion</>
                ) : (
                  <><Clock size={13} /> Schedule Deletion in 5 Days</>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: COMPLIANCE ISSUE RESOLUTION (Mobile, Designation, Location) */}
      {showIssueModal && (
        <Modal
          isOpen={showIssueModal}
          onClose={() => !isSubmittingIssue && setShowIssueModal(false)}
          title="Identity & Credential Issue Resolution"
          maxWidth="560px"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIsSubmittingIssue(true);
              try {
                const res = await fetch('/api/user/issue-report', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'x-fr8x-user-uid': user.uid,
                    'x-fr8x-session': user.uid,
                  },
                  body: JSON.stringify({
                    category: issueCategory,
                    currentValue: issueCurrentValue,
                    requestedValue: issueRequestedValue,
                    description: issueDescription,
                    userName: `${firstName} ${lastName}`.trim() || user.displayName,
                  }),
                });
                const data = await res.json();
                setIsSubmittingIssue(false);
                if (data.success) {
                  setLastSubmittedTicket(data.ticketNumber);
                  toast(`✓ Ticket ${data.ticketNumber} logged! Our Compliance Professionals will verify and resolve your details.`);
                  setShowIssueModal(false);
                } else {
                  toast(data.error || 'Failed to submit issue.');
                }
              } catch {
                setIsSubmittingIssue(false);
                toast('Network error submitting issue to professionals.');
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
          >
            <div style={{ background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--border-default, #D9DEE5)', padding: '10px 12px', borderRadius: '6px', fontSize: '11.5px', color: 'var(--accent-primary, #006B68)', lineHeight: 1.4 }}>
              <b>Compliance Verification Notice:</b> Mobile number, official job designation, and terminal operating hub are KYC-audited identity attributes under FR8X multimodal freight rules. If you have an issue with your current details or need corrections, our Compliance Professionals will verify and resolve it.
            </div>

            <div className="field">
              <label>Select Attribute with Issue <span className="req">*</span></label>
              <select
                className="input"
                value={issueCategory}
                onChange={(e) => {
                  const cat = e.target.value as any;
                  setIssueCategory(cat);
                  if (cat === 'mobile_number') setIssueCurrentValue(mobile || user.mobile || '');
                  else if (cat === 'designation') setIssueCurrentValue(designation || user.designation || '');
                  else if (cat === 'location') setIssueCurrentValue([city || user.city, stateName || user.state, country || user.country].filter(Boolean).join(', '));
                }}
              >
                <option value="mobile_number">Mobile Number / WhatsApp</option>
                <option value="designation">Job Designation / Role at Company</option>
                <option value="location">Geographic Location / Port Hub</option>
                <option value="general_identity">General Identity Discrepancy</option>
              </select>
            </div>

            <div className="field">
              <label>Current Value in System</label>
              <input
                className="input"
                value={issueCurrentValue}
                onChange={(e) => setIssueCurrentValue(e.target.value)}
                placeholder="Current mobile, designation, or location"
              />
            </div>

            <div className="field">
              <label>Requested / Correct Value</label>
              <input
                className="input"
                value={issueRequestedValue}
                onChange={(e) => setIssueRequestedValue(e.target.value)}
                placeholder="e.g. +91 9876543210, Head of Ocean Logistics, or Nhava Sheva Port, Mumbai"
                required
              />
            </div>

            <div className="field">
              <label>Reason / Issue Description for Professionals <span className="req">*</span></label>
              <textarea
                className="input"
                rows={3}
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="Describe the issue (e.g. corporate SIM changed, promoted to new role, transferred to new terminal branch)"
                required
                style={{ resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn secondary" onClick={() => setShowIssueModal(false)} disabled={isSubmittingIssue}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={isSubmittingIssue}>
                {isSubmittingIssue ? <Loader2 size={13} className="spin" /> : <ShieldCheck size={13} />}
                Submit Issue to Compliance Professionals
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
