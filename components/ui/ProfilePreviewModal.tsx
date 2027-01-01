'use client';

import React, { useMemo } from 'react';
import { Modal } from './Modal';
import { LocalTimeBadge } from './LocalTimeBadge';
import { GoldenTick } from './GoldenTick';
import { computeTrustScore, getKycStatusMeta, isKycApproved } from '@/lib/trust-kyc';
import { UserAvatar } from './UserAvatar';
import { useChat } from '@/lib/context/ChatContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { UserProfile } from '@/lib/types';
import { resolveDisplayName } from '@/lib/utils';
import {
  getConnectionStatus,
  sendConnectionRequest,
  acceptConnectionRequest,
  declineConnectionRequest,
  cancelConnectionRequest,
  removeConnection,
  syncConnectionsFromServer,
  getUserPrivacySettings,
  getAllConnectionRequests,
  maskEmail,
  maskPhone,
  maskStatutory,
  CONNECTIONS_CHANGED_EVENT,
  ConnectionStatus,
} from '@/lib/connections';
import {
  MessageSquare,
  MapPin,
  Building2,
  Briefcase,
  Mail,
  Phone,
  ShieldCheck,
  Award,
  CheckCircle2,
  FileText,
  Star,
  Share2,
  UserPlus,
  UserMinus,
  UserCheck,
  Clock,
  Lock,
  Settings,
  Check,
  X,
  AlertCircle,
  GraduationCap,
  Calendar,
} from 'lucide-react';

export interface ProfilePreviewData {
  name: string;
  role?: string;
  company?: string;
  location?: string;
  email?: string;
  phone?: string;
  timezone?: string;
  hasGoldenTick?: boolean;
  isVerified?: boolean;
  bio?: string;
  specializations?: string[];
  contactAvailability?: string;
  trustScore?: number;
  kycStatus?: string;
  kycTier?: string;
  completedActivityCount?: number;
  reviewCount?: number;
  averageRating?: number;
  certifications?: string[];
  keyTradeLanes?: string[];
  teuVolumeYear?: string;
  avatarUrl?: string;
  companyLogoUrl?: string;
  companyId?: string;
  gstn?: string;
  pan?: string;
  iec?: string;
  mto?: string;
  taxId?: string;
  taxIdLabel?: string;
  corporateRegNumber?: string;
  corporateRegLabel?: string;
  uid?: string;
}

interface ProfilePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile?: ProfilePreviewData | null;
  personName?: string;
  targetUid?: string;
}

export function ProfilePreviewModal({
  isOpen,
  onClose,
  profile,
  personName,
  targetUid,
}: ProfilePreviewModalProps) {
  const { openChatWith } = useChat();
  const { user, allUsers } = useAuth();
  const { toast } = useToast();

  const [connRevision, setConnRevision] = React.useState(0);
  const [showConnectModal, setShowConnectModal] = React.useState(false);
  const [connectNote, setConnectNote] = React.useState('');
  const [isSendingRequest, setIsSendingRequest] = React.useState(false);

  React.useEffect(() => {
    const handler = () => setConnRevision((v) => v + 1);
    window.addEventListener(CONNECTIONS_CHANGED_EVENT, handler);
    return () => window.removeEventListener(CONNECTIONS_CHANGED_EVENT, handler);
  }, []);

  const rawTargetName = (profile?.name || personName || '').trim();

  // 1. Is this the currently logged-in user?
  const isCurrentUser = Boolean(
    user && (
      (targetUid && user.uid && targetUid === user.uid) ||
      (user.displayName && rawTargetName.toLowerCase() === user.displayName.toLowerCase()) ||
      (user.email && rawTargetName.toLowerCase() === user.email.toLowerCase()) ||
      (user.firstName &&
        user.lastName &&
        rawTargetName.toLowerCase() === `${user.firstName} ${user.lastName}`.trim().toLowerCase()) ||
      (user.uid && rawTargetName === user.uid) ||
      (!rawTargetName && !targetUid && Boolean(user.displayName))
    )
  );

  // 2. Resolve target user from AuthContext or local storage
  const matchedUser: UserProfile | undefined = useMemo(() => {
    if (isCurrentUser) return user;
    if (targetUid) {
      const byUid = allUsers.find((u) => u.uid === targetUid);
      if (byUid) return byUid;
    }
    if (!rawTargetName) return undefined;
    const target = rawTargetName.toLowerCase();

    // Check allUsers from AuthContext
    const found = allUsers.find((u) => {
      const uDisp = (u.displayName || '').trim().toLowerCase();
      const uEmail = (u.email || '').trim().toLowerCase();
      const uHandle = uEmail.split('@')[0];
      const uFull = `${u.firstName || ''} ${u.lastName || ''}`.trim().toLowerCase();
      const uSlug = ((u as any).slug || '').toLowerCase();
      return (
        (uDisp && uDisp === target) ||
        (uEmail && uEmail === target) ||
        (uHandle && uHandle === target) ||
        (uFull && uFull === target) ||
        (uSlug && uSlug === target) ||
        (u.uid && (u.uid === rawTargetName || u.uid === targetUid))
      );
    });
    if (found) return found;

    // Check localStorage fallback
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('fr8x_all_users_v2');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            return parsed.find((u: any) => {
              const uDisp = (u.displayName || '').trim().toLowerCase();
              const uEmail = (u.email || '').trim().toLowerCase();
              const uHandle = uEmail.split('@')[0];
              const uFull = `${u.firstName || ''} ${u.lastName || ''}`.trim().toLowerCase();
              const uSlug = (u.slug || '').toLowerCase();
              return (
                (uDisp && uDisp === target) ||
                (uEmail && uEmail === target) ||
                (uHandle && uHandle === target) ||
                (uFull && uFull === target) ||
                (uSlug && uSlug === target) ||
                (u.uid && (u.uid === rawTargetName || u.uid === targetUid))
              );
            });
          }
        }
      } catch {}
    }

    return undefined;
  }, [isCurrentUser, user, rawTargetName, targetUid, allUsers]);

  const [remoteUser, setRemoteUser] = React.useState<UserProfile | null>(null);

  React.useEffect(() => {
    if (isOpen && !matchedUser && (targetUid || rawTargetName)) {
      const searchKey = targetUid || rawTargetName;
      fetch(`/api/members?q=${encodeURIComponent(searchKey)}`)
        .then((r) => r.json())
        .then((data) => {
          if (data && data.members && data.members.length > 0) {
            const found = targetUid
              ? data.members.find((m: any) => m.uid === targetUid) || data.members[0]
              : data.members[0];
            setRemoteUser(found);
          }
        })
        .catch(() => {});
    } else if (!isOpen) {
      setRemoteUser(null);
    }
  }, [isOpen, matchedUser, targetUid, rawTargetName]);

  const effectiveUser = matchedUser || remoteUser;

  // Genuine fields resolution (strict real-data mapping — real human First & Last name prioritised over handles)
  const resolvedName = resolveDisplayName(
    {
      firstName: effectiveUser?.firstName,
      lastName: effectiveUser?.lastName,
      displayName: effectiveUser?.displayName,
      email: effectiveUser?.email,
      name: profile?.name || personName,
    },
    'Freight Member'
  );

  const resolvedCompany =
    effectiveUser?.company?.trim() ||
    profile?.company?.trim() ||
    'Independent Freight Professional';

  const resolvedRole =
    effectiveUser?.designation?.trim() ||
    profile?.role?.trim() ||
    'Logistics Professional';

  const resolvedLocation =
    [effectiveUser?.city, effectiveUser?.state, effectiveUser?.country].filter(Boolean).join(', ') ||
    effectiveUser?.formattedAddress ||
    profile?.location ||
    'Location Not Specified';

  const resolvedTimezone =
    effectiveUser?.timezone ||
    profile?.timezone ||
    'Asia/Kolkata';

  const resolvedEmail =
    effectiveUser?.email ||
    profile?.email ||
    '';

  const resolvedPhone =
    effectiveUser?.mobile ||
    profile?.phone ||
    '';

  const resolvedAvailability =
    effectiveUser?.contactAvailability ||
    profile?.contactAvailability ||
    'Standard Business Hours';

  const resolvedAvatar =
    effectiveUser?.avatarUrl ||
    (profile as any)?.avatarUrl ||
    (isCurrentUser ? user?.avatarUrl : null);

  // Corporate KYC status is the ONLY basis for VERIFIED badge & Golden Tick
  const rawKycStatus =
    effectiveUser?.kycStatus ??
    (profile as any)?.kycStatus ??
    (profile as any)?.kyc_status;
  const kycMeta = getKycStatusMeta(rawKycStatus);
  const isVerified = kycMeta.isApproved;
  const hasGoldenTick = Boolean((effectiveUser?.hasGoldenTick ?? profile?.hasGoldenTick) && isVerified);

  const resolvedBio =
    effectiveUser?.summary?.trim() ||
    effectiveUser?.bio?.trim() ||
    profile?.bio?.trim() ||
    null;

  const targetUserUid = effectiveUser?.uid || targetUid || (profile as any)?.uid || undefined;

  const connStatus = useMemo<ConnectionStatus>(() => {
    void connRevision;
    if (isCurrentUser) return 'self';
    if (!user?.uid || !targetUserUid) return 'none';
    return getConnectionStatus(user.uid, targetUserUid);
  }, [isCurrentUser, user?.uid, targetUserUid, connRevision]);

  const isConnected = connStatus === 'connected';

  const targetPrivacy = useMemo(() => {
    void connRevision;
    return getUserPrivacySettings(effectiveUser);
  }, [effectiveUser, connRevision]);

  // Privacy evaluations for direct contact info (never leak private data to unconnected viewers)
  const isEmailPrivate = !isCurrentUser && targetPrivacy.emailVisibility === 'private';
  const isEmailVisible =
    isCurrentUser ||
    (!isEmailPrivate && (isConnected || targetPrivacy.emailVisibility === 'public'));
  const displayEmail = isEmailPrivate
    ? 'Private / Hidden'
    : isEmailVisible
    ? resolvedEmail
    : maskEmail(resolvedEmail);
  const isEmailMasked = !isEmailVisible && !isEmailPrivate && Boolean(resolvedEmail);

  const isPhonePrivate = !isCurrentUser && targetPrivacy.phoneVisibility === 'private';
  const isPhoneVisible =
    isCurrentUser ||
    (!isPhonePrivate && (isConnected || targetPrivacy.phoneVisibility === 'public'));
  const displayPhone = isPhonePrivate
    ? 'Private / Hidden'
    : isPhoneVisible
    ? resolvedPhone
    : maskPhone(resolvedPhone);
  const isPhoneMasked = !isPhoneVisible && !isPhonePrivate && Boolean(resolvedPhone);

  const isStatutoryPrivate = !isCurrentUser && targetPrivacy.statutoryVisibility === 'private';
  const isStatutoryVisible =
    isCurrentUser ||
    (!isStatutoryPrivate && (isConnected || targetPrivacy.statutoryVisibility === 'public'));

  const realTradeLanes: string[] = useMemo(() => {
    const raw = [
      ...(effectiveUser?.keyTradeLanes || []),
      ...(profile?.keyTradeLanes || []),
    ].filter(Boolean);
    return Array.from(new Set(raw));
  }, [effectiveUser?.keyTradeLanes, profile?.keyTradeLanes]);

  const resolvedVolume =
    effectiveUser?.teuVolumeYear ||
    profile?.teuVolumeYear ||
    null;

  const resolvedCompanyLogo = useMemo(() => {
    if (isCurrentUser) {
      return (
        effectiveUser?.companyLogoUrl ||
        user?.companyLogoUrl ||
        (typeof window !== 'undefined' && user?.uid ? localStorage.getItem(`fr8x_user_logo_${user.uid}`) : null) ||
        (typeof window !== 'undefined' ? localStorage.getItem('fr8x_user_logo') : null) ||
        null
      );
    }

    // STRICT MULTI-TENANT ISOLATION:
    // When viewing another member's profile/passport, NEVER leak or fall back to the active viewer's company logo.
    // The logo must strictly originate from the target member's authenticated profile.
    const targetLogo = effectiveUser?.companyLogoUrl || (profile as any)?.companyLogoUrl || null;
    if (!targetLogo) return null;

    // Safety guard against cross-account contamination in shared client state
    if (typeof window !== 'undefined') {
      const myCompany = (user?.company || '').trim().toLowerCase();
      const otherCompany = (resolvedCompany || '').trim().toLowerCase();
      if (myCompany && otherCompany && myCompany !== otherCompany) {
        const myLogo = user?.companyLogoUrl || localStorage.getItem('fr8x_user_logo');
        const myScopedLogo = user?.uid ? localStorage.getItem(`fr8x_user_logo_${user.uid}`) : null;
        if (targetLogo === myLogo || (myScopedLogo && targetLogo === myScopedLogo)) {
          return null;
        }
      }
    }

    return targetLogo;
  }, [isCurrentUser, effectiveUser?.companyLogoUrl, (profile as any)?.companyLogoUrl, user, resolvedCompany]);

  const resolvedExperiences = useMemo(() => {
    if (Array.isArray(effectiveUser?.experiences) && effectiveUser.experiences.length > 0) {
      return effectiveUser.experiences;
    }
    if (Array.isArray((profile as any)?.experiences) && (profile as any).experiences.length > 0) {
      return (profile as any).experiences;
    }
    if (typeof window !== 'undefined') {
      const uidKey = targetUserUid || (isCurrentUser ? user?.uid : null);
      if (uidKey) {
        try {
          const stored = localStorage.getItem(`fr8x_user_exp_${uidKey}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
      }
    }
    return [];
  }, [effectiveUser?.experiences, (profile as any)?.experiences, targetUserUid, isCurrentUser, user?.uid]);

  const resolvedEducations = useMemo(() => {
    if (Array.isArray(effectiveUser?.educations) && effectiveUser.educations.length > 0) {
      return effectiveUser.educations;
    }
    if (Array.isArray((profile as any)?.educations) && (profile as any).educations.length > 0) {
      return (profile as any).educations;
    }
    if (typeof window !== 'undefined') {
      const uidKey = targetUserUid || (isCurrentUser ? user?.uid : null);
      if (uidKey) {
        try {
          const stored = localStorage.getItem(`fr8x_user_edu_${uidKey}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
      }
    }
    return [];
  }, [effectiveUser?.educations, (profile as any)?.educations, targetUserUid, isCurrentUser, user?.uid]);

  const resolvedCertificationsDetail = useMemo(() => {
    if (Array.isArray(effectiveUser?.certifications) && effectiveUser.certifications.length > 0) {
      return effectiveUser.certifications;
    }
    if (Array.isArray((profile as any)?.certifications) && (profile as any).certifications.length > 0) {
      return (profile as any).certifications;
    }
    if (typeof window !== 'undefined') {
      const uidKey = targetUserUid || (isCurrentUser ? user?.uid : null);
      if (uidKey) {
        try {
          const stored = localStorage.getItem(`fr8x_user_cert_${uidKey}`);
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          }
        } catch {}
      }
    }
    return [];
  }, [effectiveUser?.certifications, (profile as any)?.certifications, targetUserUid, isCurrentUser, user?.uid]);

  const realSpecializations: string[] = useMemo(() => {
    const raw = [
      ...(effectiveUser?.specializations || []),
      ...(effectiveUser?.skills || []),
      ...(profile?.specializations || []),
    ].filter(Boolean);
    return Array.from(new Set(raw));
  }, [effectiveUser?.specializations, effectiveUser?.skills, profile?.specializations]);

  const realCredentials = useMemo(() => {
    const list: { label: string; verified?: boolean }[] = [];

    // Real profile certifications
    if (Array.isArray(effectiveUser?.certifications)) {
      effectiveUser.certifications.forEach((c) => {
        if (c && c.title) {
          list.push({
            label: `${c.title}${c.issuingAuthority ? ` (${c.issuingAuthority})` : ''}`,
            verified: c.verificationStatus === 'verified',
          });
        }
      });
    }

    // Real statutory filings & licenses with privacy masking
    if (effectiveUser?.gstn) {
      list.push({
        label: isStatutoryVisible
          ? `GSTIN: ${effectiveUser.gstn}`
          : `GSTIN: ${maskStatutory(effectiveUser.gstn)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.pan) {
      list.push({
        label: isStatutoryVisible
          ? `Income Tax PAN: ${effectiveUser.pan}`
          : `Income Tax PAN: ${maskStatutory(effectiveUser.pan)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.iec) {
      list.push({
        label: isStatutoryVisible
          ? `DGFT Import Export Code (IEC): ${effectiveUser.iec}`
          : `DGFT Import Export Code (IEC): ${maskStatutory(effectiveUser.iec)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.mto) {
      list.push({
        label: isStatutoryVisible
          ? `DG Shipping MTO: ${effectiveUser.mto}`
          : `DG Shipping MTO: ${maskStatutory(effectiveUser.mto)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.taxId && !effectiveUser?.gstn) {
      list.push({
        label: isStatutoryVisible
          ? `${effectiveUser.taxIdLabel || 'Tax ID'}: ${effectiveUser.taxId}`
          : `${effectiveUser.taxIdLabel || 'Tax ID'}: ${maskStatutory(effectiveUser.taxId)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.corporateRegNumber && !effectiveUser?.pan) {
      list.push({
        label: isStatutoryVisible
          ? `${effectiveUser.corporateRegLabel || 'Company Registration'}: ${effectiveUser.corporateRegNumber}`
          : `${effectiveUser.corporateRegLabel || 'Company Registration'}: ${maskStatutory(effectiveUser.corporateRegNumber)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.tradeCustomsCode && !effectiveUser?.iec) {
      list.push({
        label: isStatutoryVisible
          ? `${effectiveUser.tradeCustomsLabel || 'Customs Code'}: ${effectiveUser.tradeCustomsCode}`
          : `${effectiveUser.tradeCustomsLabel || 'Customs Code'}: ${maskStatutory(effectiveUser.tradeCustomsCode)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.logisticsLicenseNumber && !effectiveUser?.mto) {
      list.push({
        label: isStatutoryVisible
          ? `${effectiveUser.logisticsLicenseLabel || 'Transport License'}: ${effectiveUser.logisticsLicenseNumber}`
          : `${effectiveUser.logisticsLicenseLabel || 'Transport License'}: ${maskStatutory(effectiveUser.logisticsLicenseNumber)} (Connect to view)`,
        verified: isVerified,
      });
    }
    if (effectiveUser?.iataCode) {
      list.push({ label: `IATA Cargo Agent: ${effectiveUser.iataCode}`, verified: isVerified });
    }
    if (effectiveUser?.fiataReg) {
      list.push({ label: `FIATA Member: ${effectiveUser.fiataReg}`, verified: isVerified });
    }
    if (effectiveUser?.fmcNumber) {
      list.push({ label: `FMC OTI License: ${effectiveUser.fmcNumber}`, verified: isVerified });
    }
    if (effectiveUser?.aeoTier) {
      list.push({ label: `AEO Security Tier: ${effectiveUser.aeoTier}`, verified: isVerified });
    }
    if (effectiveUser?.associationName) {
      list.push({
        label: `${effectiveUser.associationName}${effectiveUser.associationId ? ` (${effectiveUser.associationId})` : ''}`,
        verified: isVerified,
      });
    }

    if (list.length === 0 && Array.isArray(profile?.certifications) && profile.certifications.length > 0) {
      profile.certifications.forEach((c) => list.push({ label: c }));
    }

    return list;
  }, [effectiveUser, profile?.certifications, isStatutoryVisible, isVerified]);

  // Real KYC status
  const kycStatus = kycMeta.normalized;
  const filingsSummary: string[] = [];
  if (effectiveUser?.gstn) filingsSummary.push('GSTIN');
  if (effectiveUser?.pan) filingsSummary.push('PAN');
  if (effectiveUser?.iec) filingsSummary.push('IEC');
  if (effectiveUser?.mto) filingsSummary.push('MTO');
  if (effectiveUser?.taxId) filingsSummary.push(effectiveUser.taxIdLabel || 'Tax ID');
  if (effectiveUser?.corporateRegNumber) filingsSummary.push(effectiveUser.corporateRegLabel || 'Company Reg');

  let kycDisplayLabel = 'Not Submitted (Statutory KYC Pending)';

  if (kycMeta.isApproved) {
    kycDisplayLabel =
      filingsSummary.length > 0
        ? `KYC Verified (${filingsSummary.join(' + ')} Validated)`
        : 'KYC Verified';
  } else if (kycMeta.normalized === 'pending' || kycMeta.normalized === 'under_review') {
    kycDisplayLabel =
      filingsSummary.length > 0
        ? `${kycMeta.label} (${filingsSummary.join(' + ')} Submitted)`
        : `${kycMeta.label} — Verification in Progress`;
  } else if (kycMeta.normalized === 'request_changes') {
    kycDisplayLabel = 'Action Required — Please Update KYC Documents';
  } else if (kycMeta.normalized === 'rejected') {
    kycDisplayLabel = 'KYC Rejected — Re-submission Required';
  }

  // Trust Score: computed strictly from real approved KYC, verified credentials, completed activity, and peer reviews.
  const verifiedCredentialCount = useMemo(() => {
    const certVerifiedCount = resolvedCertificationsDetail.filter(
      (c: any) => String(c?.verificationStatus || '').toLowerCase() === 'verified'
    ).length;
    const statutoryVerifiedCount = isVerified ? filingsSummary.length : 0;
    return certVerifiedCount + statutoryVerifiedCount;
  }, [resolvedCertificationsDetail, isVerified, filingsSummary.length]);

  const trustScoreResult = useMemo(
    () =>
      computeTrustScore({
        kycStatus: rawKycStatus,
        verifiedCredentialCount,
        completedActivityCount:
          (profile as any)?.completedActivityCount ??
          (effectiveUser as any)?.completedActivityCount ??
          0,
        reviewCount:
          (profile as any)?.reviewCount ??
          (effectiveUser as any)?.reviewCount ??
          0,
        averageRating:
          (profile as any)?.averageRating ??
          (effectiveUser as any)?.averageRating ??
          0,
      }),
    [rawKycStatus, verifiedCredentialCount, profile, effectiveUser]
  );
  const trustScore = trustScoreResult.score;

  // Company Reference Code & Share Link
  const compCode = ((resolvedCompany || 'FR8X').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'FR8X').toUpperCase();
  const nameCode = (resolvedName.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || '0000').toUpperCase();
  const companyRefNo =
    effectiveUser?.companyId ||
    (effectiveUser as any)?.companyRefNo ||
    (profile as any)?.companyRefNo ||
    `REF-FR8X-${compCode}-${nameCode}`;

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/ref/${encodeURIComponent(companyRefNo)}`
      : `https://con.fr8x.in/ref/${encodeURIComponent(companyRefNo)}`;

  if (!isOpen) return null;

  const handleSendConnection = () => {
    if (!user?.uid || !effectiveUser?.uid) {
      toast('Unable to send request: Incomplete user details.');
      return;
    }
    setIsSendingRequest(true);
    try {
      sendConnectionRequest(user, effectiveUser, connectNote);
      toast(`Connection request sent to ${resolvedName}!`);
      setShowConnectModal(false);
      setConnectNote('');
    } catch (err: any) {
      toast(err.message || 'Failed to send connection request.');
    } finally {
      setIsSendingRequest(false);
    }
  };

  const handleWithdrawRequest = async () => {
    if (!user?.uid || !effectiveUser?.uid) return;
    const reqs = getAllConnectionRequests();
    const req = reqs.find((r) => r.fromUid === user.uid && r.toUid === effectiveUser.uid && r.status === 'pending');
    try {
      await cancelConnectionRequest(req?.id || '', user, effectiveUser.uid);
      toast('Connection request withdrawn.');
      if (user.uid) {
        await syncConnectionsFromServer(user.uid);
      }
    } catch (err: any) {
      toast(err?.message || 'Failed to withdraw connection request.');
    }
  };

  const handleAcceptReceived = async () => {
    if (!user?.uid || !effectiveUser?.uid) return;
    const reqs = getAllConnectionRequests();
    const req = reqs.find((r) => r.fromUid === effectiveUser.uid && r.toUid === user.uid && r.status === 'pending');
    if (req) {
      try {
        await acceptConnectionRequest(req.id, user);
        toast(`Connected with ${resolvedName}! Direct communication unlocked.`);
        if (user.uid) {
          await syncConnectionsFromServer(user.uid);
        }
      } catch (err: any) {
        toast(err?.message || 'Failed to accept connection request.');
      }
    }
  };

  const handleDeclineReceived = async () => {
    if (!user?.uid || !effectiveUser?.uid) return;
    const reqs = getAllConnectionRequests();
    const req = reqs.find((r) => r.fromUid === effectiveUser.uid && r.toUid === user.uid && r.status === 'pending');
    if (req) {
      try {
        await declineConnectionRequest(req.id, user);
        toast('Connection request declined.');
        if (user.uid) {
          await syncConnectionsFromServer(user.uid);
        }
      } catch (err: any) {
        toast(err?.message || 'Failed to decline connection request.');
      }
    }
  };

  const handleDisconnect = () => {
    if (!user?.uid || !effectiveUser?.uid) return;
    if (confirm(`Remove ${resolvedName} from your connected contacts?`)) {
      removeConnection(user.uid, effectiveUser.uid);
      toast(`Removed ${resolvedName} from contacts.`);
    }
  };

  const handleStartChat = () => {
    onClose();
    const contactId = resolvedName.toLowerCase().replace(/\s+/g, '-');
    openChatWith(contactId, {
      type: 'company',
      id: resolvedCompany || 'Direct',
      title: `${resolvedName} · ${resolvedCompany}`,
    });
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          isCurrentUser
            ? 'Your Verified Enterprise Logistics Passport'
            : isConnected
            ? 'Verified Enterprise Logistics Passport (Connected Contact)'
            : 'Enterprise Logistics Passport (Public View)'
        }
        maxWidth="720px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button className="btn secondary cursor-pointer" onClick={onClose}>
                Close
              </button>
              {isConnected && !isCurrentUser && (
                <button
                  type="button"
                  className="btn secondary cursor-pointer"
                  onClick={handleDisconnect}
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#dc2626' }}
                  title="Remove from contacts"
                >
                  <UserMinus size={13} /> Disconnect
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {isCurrentUser ? (
                <a
                  href="/profile"
                  className="btn primary"
                  onClick={onClose}
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Settings size={13} /> Manage Privacy & Profile
                </a>
              ) : isConnected ? (
                <button className="btn primary cursor-pointer" onClick={handleStartChat}>
                  <MessageSquare size={14} /> Start Direct Trade Chat
                </button>
              ) : connStatus === 'pending_sent' ? (
                <button className="btn secondary cursor-pointer" onClick={handleWithdrawRequest} style={{ color: '#d97706' }}>
                  <Clock size={13} /> Request Pending (Withdraw)
                </button>
              ) : connStatus === 'pending_received' ? (
                <>
                  <button className="btn secondary cursor-pointer" onClick={handleDeclineReceived}>
                    <X size={13} /> Decline
                  </button>
                  <button className="btn primary cursor-pointer" onClick={handleAcceptReceived}>
                    <Check size={13} /> Accept Connection
                  </button>
                </>
              ) : (
                <button className="btn primary cursor-pointer" onClick={() => setShowConnectModal(true)}>
                  <UserPlus size={14} /> Connect & Add Contact
                </button>
              )}
            </div>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Connection & Privacy State Banner (When viewing another member) */}
          {!isCurrentUser && (
            <div
              style={{
                padding: '10px 14px',
                background: isConnected ? '#f0fdf4' : '#f8fafc',
                border: `1px solid ${isConnected ? '#bbf7d0' : '#cbd5e1'}`,
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--fr8x-font-size, 13px)', color: isConnected ? '#15803d' : '#475569' }}>
                {isConnected ? (
                  <>
                    <UserCheck size={16} color="#16a34a" />
                    <span>
                      <b>Connected Contact:</b> You and {resolvedName} are connected. Direct contact credentials and platform messaging are fully accessible.
                    </span>
                  </>
                ) : connStatus === 'pending_sent' ? (
                  <>
                    <Clock size={16} color="#0284c7" />
                    <span>
                      <b>Connection Request Pending:</b> You sent an invitation to connect with {resolvedName}. Full contact details will unlock once accepted.
                    </span>
                  </>
                ) : connStatus === 'pending_received' ? (
                  <>
                    <AlertCircle size={16} color="#d97706" />
                    <span>
                      <b>Connection Request Received:</b> {resolvedName} invited you to connect. Accept to unlock mutual direct communications.
                    </span>
                  </>
                ) : (
                  <>
                    <Lock size={16} color="#64748b" />
                    <span>
                      <b>Public Profile:</b> Connect with {resolvedName} to unlock direct phone, verified email, and statutory trade credentials.
                    </span>
                  </>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {connStatus === 'none' && (
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => setShowConnectModal(true)}
                    style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 12px' }}
                  >
                    <UserPlus size={12} /> Connect
                  </button>
                )}
                {connStatus === 'pending_sent' && (
                  <button
                    type="button"
                    className="btn secondary sm"
                    onClick={handleWithdrawRequest}
                    style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#dc2626', padding: '3px 8px' }}
                    title="Withdraw invitation"
                  >
                    <X size={11} /> Withdraw
                  </button>
                )}
                {connStatus === 'pending_received' && (
                  <div style={{ display: 'flex', gap: '5px' }}>
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={handleAcceptReceived}
                      style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 10px' }}
                    >
                      <Check size={12} /> Accept
                    </button>
                    <button
                      type="button"
                      className="btn secondary sm"
                      onClick={handleDeclineReceived}
                      style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '4px 8px' }}
                    >
                      <X size={12} /> Decline
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        {/* Profile Header Block */}
        <div
          style={{
            display: 'flex',
            gap: '16px',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            background: 'var(--surface-elevated, #F8FAFC)',
            padding: '16px',
            borderRadius: '10px',
            border: '1px solid var(--border-subtle, #E5E7EB)',
          }}
        >
          <UserAvatar
            name={resolvedName}
            avatarUrl={resolvedAvatar}
            companyLogoUrl={resolvedCompanyLogo}
            companyName={resolvedCompany}
            size={58}
          />

          <div style={{ flex: 1, minWidth: '220px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 800, margin: 0, color: 'var(--ink)' }}>
                {resolvedName}
              </h2>
              {hasGoldenTick && <GoldenTick />}
              {isVerified ? (
                <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                  <ShieldCheck size={11} /> Verified Member
                </span>
              ) : (
                <span
                  className={kycMeta.badgeClass}
                  style={{
                    fontSize: 'var(--fr8x-font-size, 13px)',
                    color: kycMeta.color,
                    background: kycMeta.background,
                    border: `1px solid ${kycMeta.borderColor}`,
                  }}
                >
                  {kycMeta.badgeLabel}
                </span>
              )}
              {trustScoreResult.isComputable && (
                <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                  <Star size={10} color="#f59e0b" /> Trust Score: {trustScore}/100
                </span>
              )}
            </div>

            <div style={{ color: 'var(--ink-secondary)', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: '4px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span>{resolvedRole}</span>
              <span style={{ color: 'var(--mut)' }}>at</span>
              <span style={{ color: 'var(--brand)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                {resolvedCompanyLogo && (
                  <img
                    src={resolvedCompanyLogo}
                    alt=""
                    style={{ width: '16px', height: '16px', objectFit: 'contain', borderRadius: '3px' }}
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                )}
                {resolvedCompany}
              </span>
            </div>

            <p style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)', margin: '3px 0 0' }}>
              <MapPin size={11} style={{ verticalAlign: '-2px', marginRight: '3px' }} />
              {resolvedLocation}
            </p>

            {/* Company Reference No & Share Link */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontFamily: 'monospace',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  fontWeight: 700,
                  color: 'var(--accent-primary, #006B68)',
                  background: 'var(--surface-primary, #FFFFFF)',
                  border: '1px solid var(--border-default, #D9DEE5)',
                  borderRadius: '4px',
                  padding: '2px 6px',
                  letterSpacing: '0.4px',
                }}
              >
                {companyRefNo}
              </span>
              <button
                type="button"
                className="btn secondary sm cursor-pointer"
                style={{
                  height: '22px',
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  padding: '0 7px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
                onClick={() => {
                  navigator.clipboard?.writeText?.(shareUrl);
                  toast(`Company reference link copied: ${shareUrl}`);
                }}
                title="Copy shareable reference link"
              >
                <Share2 size={10} /> Share Link
              </button>
            </div>
          </div>

          <LocalTimeBadge timezone={resolvedTimezone} boxFormat={true} />
        </div>

        {/* Corporate Trust & KYC Status Bar */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            padding: '10px 14px',
            background: kycMeta.isApproved ? 'rgba(21, 128, 61, 0.06)' : '#f8fafc',
            border: `1px solid ${kycMeta.borderColor}`,
            borderRadius: '8px',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {kycMeta.isApproved && <ShieldCheck size={16} color={kycMeta.color} />}
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                <b>KYC Status:</b> {kycDisplayLabel}
              </span>
            </div>

            {resolvedVolume ? (
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
                Annual Operational Volume: <b>{resolvedVolume}</b>
              </span>
            ) : (
              <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>
                Standing: <b>{isVerified ? 'Verified Enterprise' : kycMeta.label}</b>
              </span>
            )}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '6px',
              paddingTop: '6px',
              borderTop: '1px solid var(--border-subtle, #E5E7EB)',
              fontSize: 'var(--fr8x-font-size, 13px)',
            }}
          >
            {trustScoreResult.breakdown.map((item) => (
              <div key={item.key} style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', color: 'var(--mut)' }}>
                <span>{item.label}</span>
                <b style={{ color: item.points > 0 ? 'var(--ink)' : 'var(--mut)' }}>
                  {item.points}/{item.maxPoints}
                </b>
              </div>
            ))}
          </div>
          {!trustScoreResult.isComputable && (
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontStyle: 'italic' }}>
              Trust Score is hidden until corporate KYC is approved or verified credentials, activity, or reviews are recorded.
            </span>
          )}
        </div>

        {/* Company & Contact Card */}
        <div className="grid g2">
          <div className="card cardbody" style={{ background: 'var(--surface-secondary, #F9FAFB)' }}>
            <small style={{ color: 'var(--mut)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase' }}>
              Corporate Organization
            </small>
            <p
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                fontWeight: 600,
                margin: '4px 0 0',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Building2 size={13} color="var(--brand)" /> {resolvedCompany}
            </p>
            <p
              style={{
                fontSize: 'var(--fr8x-font-size, 13px)',
                color: 'var(--mut)',
                margin: '2px 0 0',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Briefcase size={13} /> {resolvedRole}
            </p>
            {effectiveUser?.companyId && (
              <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', margin: '2px 0 0', fontFamily: 'monospace' }}>
                ID: {effectiveUser.companyId}
              </p>
            )}
          </div>

          <div className="card cardbody" style={{ background: 'var(--surface-secondary, #F9FAFB)' }}>
            <small style={{ color: 'var(--mut)', fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase' }}>
              Direct B2B Communication
            </small>
            {displayEmail ? (
              <div
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  color: 'var(--ink-secondary)',
                  margin: '4px 0 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Mail size={12} /> {displayEmail}
                </div>
                {isEmailMasked && (
                  <button
                    type="button"
                    onClick={() => {
                      if (connStatus === 'none') setShowConnectModal(true);
                    }}
                    style={{
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      color: 'var(--accent-primary, #006B68)',
                      background: '#e0f2fe',
                      border: '1px solid var(--border-default, #D9DEE5)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      cursor: connStatus === 'none' ? 'pointer' : 'default',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                    }}
                  >
                    <Lock size={9} /> Connect to view
                  </button>
                )}
              </div>
            ) : (
              <p
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  color: 'var(--mut)',
                  margin: '4px 0 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Mail size={12} /> Direct Contact via Platform Trade Chat
              </p>
            )}
            {displayPhone && (
              <div
                style={{
                  fontSize: 'var(--fr8x-font-size, 13px)',
                  color: 'var(--ink-secondary)',
                  margin: '3px 0 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Phone size={11} /> {displayPhone}
                </div>
                {isPhoneMasked && (
                  <button
                    type="button"
                    onClick={() => {
                      if (connStatus === 'none') setShowConnectModal(true);
                    }}
                    style={{
                      fontSize: 'var(--fr8x-font-size, 13px)',
                      color: 'var(--accent-primary, #006B68)',
                      background: '#e0f2fe',
                      border: '1px solid var(--border-default, #D9DEE5)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      cursor: connStatus === 'none' ? 'pointer' : 'default',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                    }}
                  >
                    <Lock size={9} /> Connect to view
                  </button>
                )}
              </div>
            )}
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', margin: '2px 0 0' }}>
              Hours: {resolvedAvailability}
            </p>
          </div>
        </div>

        {/* Executive Logistics Summary */}
        <div className="card cardbody">
          <small
            style={{
              color: 'var(--mut)',
              fontWeight: 700,
              fontSize: 'var(--fr8x-font-size, 13px)',
              textTransform: 'uppercase',
              display: 'block',
              marginBottom: '6px',
            }}
          >
            Executive Logistics Summary
          </small>
          {resolvedBio ? (
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink-secondary)', lineHeight: 1.5, margin: 0 }}>
              {resolvedBio}
            </p>
          ) : (
            <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontStyle: 'italic', margin: 0 }}>
              Not provided.
            </p>
          )}
        </div>

        {/* SECTION 1: Full Professional Work Experience */}
        <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <Briefcase size={14} color="var(--brand)" />
            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>1. Work Experience</b>
          </div>
          {resolvedExperiences.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {resolvedExperiences.map((exp: any, idx: number) => (
                <div
                  key={exp.id || idx}
                  style={{
                    padding: '8px 12px',
                    background: 'var(--surface-secondary, #F9FAFB)',
                    borderRadius: '6px',
                    border: '1px solid var(--line-light)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '4px' }}>
                    <div>
                      <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>{exp.designation}</b>
                      <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)', marginLeft: '6px', fontWeight: 600 }}>
                        @ {exp.company}
                      </span>
                    </div>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)', padding: '1px 6px', borderRadius: '4px' }}>
                      {exp.startMonth || ''} {exp.startYear} – {exp.isCurrent ? 'Present' : `${exp.endMonth || ''} ${exp.endYear}`}
                    </span>
                  </div>
                  {(exp.city || exp.country) && (
                    <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MapPin size={10} /> {[exp.city, exp.country].filter(Boolean).join(', ')}
                      {exp.volumeTEU && <span>· Volume: <b>{exp.volumeTEU}</b></span>}
                    </div>
                  )}
                  {exp.description && (
                    <p style={{ margin: '4px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {exp.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '8px 12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontStyle: 'italic' }}>
              No records added yet.
            </div>
          )}
        </div>

        {/* SECTION 2: Full Academic & Maritime Education */}
        <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <GraduationCap size={14} color="var(--brand)" />
            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>2. Education</b>
          </div>
          {resolvedEducations.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {resolvedEducations.map((edu: any, idx: number) => (
                <div
                  key={edu.id || idx}
                  style={{
                    padding: '8px 12px',
                    background: 'var(--surface-secondary, #F9FAFB)',
                    borderRadius: '6px',
                    border: '1px solid var(--line-light)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '4px' }}>
                    <div>
                      <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>{edu.qualification} in {edu.fieldOfStudy}</b>
                      <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontWeight: 600 }}>{edu.institution}</div>
                    </div>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)', padding: '1px 6px', borderRadius: '4px' }}>
                      {edu.startYear} – {edu.endYear} {edu.grade ? `· ${edu.grade}` : ''}
                    </span>
                  </div>
                  {edu.description && (
                    <p style={{ margin: '4px 0 0', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {edu.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '8px 12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '6px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontStyle: 'italic' }}>
              No records added yet.
            </div>
          )}
        </div>

        {/* SECTION 3: Full Industry Certifications & Licences */}
        <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <Award size={14} color="var(--brand)" />
            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>3. Certifications & Licences</b>
          </div>
          {resolvedCertificationsDetail.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '8px' }}>
              {resolvedCertificationsDetail.map((c: any, idx: number) => (
                <div
                  key={c.id || idx}
                  style={{
                    padding: '8px 12px',
                    background: 'var(--surface-secondary, #F9FAFB)',
                    borderRadius: '6px',
                    border: '1px solid var(--line-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>{c.title}</b>
                    {c.verificationStatus === 'verified' ? (
                      <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 5px' }}>
                        <CheckCircle2 size={10} /> Verified
                      </span>
                    ) : (
                      <span className="badge gray" style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '1px 5px' }}>
                        Self-Reported
                      </span>
                    )}
                  </div>
                  {c.issuingAuthority && (
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)', fontWeight: 600 }}>
                      {c.issuingAuthority}
                    </span>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', marginTop: '2px' }}>
                    {c.credentialId && <span>ID: <code style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>{c.credentialId}</code></span>}
                    {c.issueDate && <span>Issued: {c.issueDate}</span>}
                  </div>
                </div>
              ))}
            </div>
          ) : realCredentials.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {realCredentials.map((cert, idx) => (
                <div
                  key={idx}
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: '5px' }}
                >
                  {cert.verified ? (
                    <CheckCircle2 size={12} color="var(--green)" />
                  ) : (
                    <Award size={12} color="var(--brand)" />
                  )}
                  <span>{cert.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontStyle: 'italic' }}>
              No records added yet.
            </span>
          )}
        </div>

        {/* SECTION 4: Corporate KYC & Statutory Trade Filings */}
        <div className="card cardbody" style={{ background: 'var(--surface-primary, #FFFFFF)', border: '1px solid var(--line-light)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <ShieldCheck size={14} color="var(--brand)" />
            <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>4. Corporate KYC & Filings</b>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '6px' }}>
            <div style={{ padding: '6px 10px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
              <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', textTransform: 'uppercase', display: 'block' }}>GSTIN Status</small>
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                {effectiveUser?.gstn ? (isStatutoryVisible ? effectiveUser.gstn : maskStatutory(effectiveUser.gstn)) : 'Not provided'}
              </b>
            </div>
            <div style={{ padding: '6px 10px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
              <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', textTransform: 'uppercase', display: 'block' }}>PAN Docket</small>
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                {effectiveUser?.pan ? (isStatutoryVisible ? effectiveUser.pan : maskStatutory(effectiveUser.pan)) : 'Not provided'}
              </b>
            </div>
            <div style={{ padding: '6px 10px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
              <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', textTransform: 'uppercase', display: 'block' }}>DGFT IEC</small>
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                {effectiveUser?.iec ? (isStatutoryVisible ? effectiveUser.iec : maskStatutory(effectiveUser.iec)) : 'Not provided'}
              </b>
            </div>
            <div style={{ padding: '6px 10px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '4px', border: '1px solid var(--line-light)' }}>
              <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', textTransform: 'uppercase', display: 'block' }}>MTO Transport</small>
              <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>
                {effectiveUser?.mto ? (isStatutoryVisible ? effectiveUser.mto : maskStatutory(effectiveUser.mto)) : 'Not provided'}
              </b>
            </div>
          </div>
        </div>

        {/* Specialization Tags & Corridors */}
        <div>
          <small
            style={{
              color: 'var(--mut)',
              fontWeight: 700,
              fontSize: 'var(--fr8x-font-size, 13px)',
              textTransform: 'uppercase',
              display: 'block',
              marginBottom: '6px',
            }}
          >
            Commodities &amp; Key Trade Corridors
          </small>
          {realSpecializations.length > 0 ? (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {realSpecializations.map((s, i) => (
                <span key={i} className="badge amber" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                  {s}
                </span>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', fontStyle: 'italic' }}>
              No records added yet.
            </span>
          )}
        </div>
      </div>
    </Modal>

    {/* Connection Invitation Modal */}
    {showConnectModal && (
      <Modal
        isOpen={showConnectModal}
        onClose={() => setShowConnectModal(false)}
        title={`Connect with ${resolvedName}`}
        maxWidth="480px"
        zIndex={1200}
        footer={
          <>
            <button
              type="button"
              className="btn secondary cursor-pointer"
              onClick={() => setShowConnectModal(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn primary cursor-pointer"
              onClick={handleSendConnection}
              disabled={isSendingRequest}
            >
              <UserPlus size={13} /> {isSendingRequest ? 'Sending…' : 'Send Invitation'}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', background: 'var(--surface-secondary, #F9FAFB)', borderRadius: '8px', border: '1px solid var(--border-subtle, #E5E7EB)' }}>
            <UserAvatar
              name={resolvedName}
              avatarUrl={resolvedAvatar}
              companyLogoUrl={resolvedCompanyLogo}
              companyName={resolvedCompany}
              size={40}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)' }}>{resolvedName}</div>
              <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>{resolvedRole} · {resolvedCompany}</div>
            </div>
          </div>

          <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink-secondary)', margin: 0, lineHeight: 1.4 }}>
            Connecting with <b>{resolvedName}</b> unlocks direct phone and WhatsApp contact, verified email communications, and mutual freight rate benchmarking.
          </p>

          <div className="field">
            <label style={{ fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: 'var(--ink)' }}>
              Add a personal note (Optional)
            </label>
            <textarea
              className="input"
              rows={3}
              value={connectNote}
              onChange={(e) => setConnectNote(e.target.value)}
              placeholder={`Hi ${resolvedName}, I would like to connect with you to explore freight collaboration and trade opportunities…`}
              style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}
            />
          </div>
        </div>
      </Modal>
    )}
  </>
  );
}
