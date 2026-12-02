'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Search,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Edit,
  LogOut,
  Clock,
  MapPin,
  Mail,
  Phone,
  Building,
  Award,
  Lock,
  Eye,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { UserProfile } from '@/lib/types';
import { ActionConfirmModal } from '@/components/godfather/ActionConfirmModal';
import { BlockScope } from '@/lib/godfather/types';
import { EnterpriseDataTable, EnterpriseColumn } from '@/components/godfather/EnterpriseDataTable';

export default function UsersGovernancePage() {
  const {
    users,
    blocks,
    toggleUserVerification,
    toggleUserGoldTick,
    updateUserProfileAudited,
    blockUserScoped,
    forceUserLogout,
    grantFreeTrial,
    deleteUserRecord,
  } = useGodfatherData();
  const { requestStepUpVerification, checkPermission } = useGodfatherAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'verified' | 'gold' | 'blocked'>('active');

  // URL query parameter support (e.g. ?filter=active or ?filter=all)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const f = params.get('filter');
      if (f === 'all' || f === 'active' || f === 'verified' || f === 'gold' || f === 'blocked') {
        setActiveTab(f);
      }
    }
  }, []);

  const isUserBlocked = (uid: string) => {
    return Array.isArray(blocks) && blocks.some((b: any) => (b.uid === uid || b.subjectId === uid) && b.status === 'active');
  };

  const isUserActive = (u: UserProfile) => {
    return !isUserBlocked(u.uid) && !u.isPlanExpired;
  };

  const activeUsers = useMemo(() => users.filter(isUserActive), [users, blocks]);
  const verifiedUsers = useMemo(() => users.filter((u) => u.isVerified), [users]);
  const goldUsers = useMemo(() => users.filter((u) => u.hasGoldenTick), [users]);
  const blockedUsers = useMemo(() => users.filter((u) => isUserBlocked(u.uid)), [users, blocks]);

  const displayedUsers = useMemo(() => {
    let list = users;
    if (activeTab === 'active') {
      list = activeUsers;
    } else if (activeTab === 'verified') {
      list = verifiedUsers;
    } else if (activeTab === 'gold') {
      list = goldUsers;
    } else if (activeTab === 'blocked') {
      list = blockedUsers;
    }

    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (u) =>
        u.displayName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.company?.toLowerCase().includes(q) ||
        (u.gstn && u.gstn.toLowerCase().includes(q)) ||
        (u.role && u.role.toLowerCase().includes(q))
    );
  }, [users, activeTab, activeUsers, verifiedUsers, goldUsers, blockedUsers, searchQuery]);

  // Free trial modal state
  const [trialUserTarget, setTrialUserTarget] = useState<UserProfile | null>(null);
  const [trialDuration, setTrialDuration] = useState(30);
  const [trialReason, setTrialReason] = useState('Promotional enterprise onboarding approved by Godfather');
  const [isTrialModalOpen, setIsTrialModalOpen] = useState(false);

  // Modal states
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    actionType: string;
    targetLabel: string;
    targetId: string;
    beforeSnapshot?: any;
    afterSnapshot?: any;
    isDestructive?: boolean;
    onConfirm: (reason: string) => void;
  } | null>(null);

  // Block modal specific state
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [blockUserTarget, setBlockUserTarget] = useState<UserProfile | null>(null);
  const [selectedScopes, setSelectedScopes] = useState<BlockScope[]>(['feed_post', 'auction_bid', 'chat']);
  const [blockReasonCode, setBlockReasonCode] = useState<any>('fraud_risk');
  const [blockReasonText, setBlockReasonText] = useState('');

  // Profile correction modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState<Partial<UserProfile>>({});

  const handleToggleVerification = (u: UserProfile) => {
    const newState = !u.isVerified;
    setModalConfig({
      isOpen: true,
      title: newState ? 'Approve Member Verification' : 'Revoke Member Verification',
      actionType: newState ? 'USER_VERIFICATION_GRANT' : 'USER_VERIFICATION_REVOKE',
      targetLabel: u.displayName,
      targetId: u.uid,
      beforeSnapshot: { isVerified: u.isVerified },
      afterSnapshot: { isVerified: newState },
      isDestructive: !newState,
      onConfirm: async (reason) => {
        await toggleUserVerification(u.uid, newState, reason);
        setModalConfig(null);
      },
    });
  };

  const handleToggleGoldTick = async (u: UserProfile) => {
    // Step-up verification required for Gold verification
    const verified = await requestStepUpVerification('Grant / Revoke Premium Gold Verification Tick');
    if (!verified) return;

    const newState = !u.hasGoldenTick;
    setModalConfig({
      isOpen: true,
      title: newState ? 'Grant Gold Verified Badge (Premium)' : 'Revoke Gold Verified Badge',
      actionType: newState ? 'GOLDEN_TICK_GRANTED' : 'GOLDEN_TICK_REVOKED',
      targetLabel: u.displayName,
      targetId: u.uid,
      beforeSnapshot: { hasGoldenTick: u.hasGoldenTick },
      afterSnapshot: { hasGoldenTick: newState },
      isDestructive: !newState,
      onConfirm: async (reason) => {
        await toggleUserGoldTick(u.uid, newState, reason);
        setModalConfig(null);
      },
    });
  };

  const handleForceLogout = async (u: UserProfile) => {
    setModalConfig({
      isOpen: true,
      title: 'Force Revocation of Active Sessions',
      actionType: 'FORCE_LOGOUT_REVOKE_SESSIONS',
      targetLabel: u.displayName,
      targetId: u.uid,
      isDestructive: true,
      onConfirm: async (reason) => {
        await forceUserLogout(u.uid, reason);
        setModalConfig(null);
      },
    });
  };

  const isProtectedOperator = (u: UserProfile) => {
    const r = String(u.role || '').trim().toLowerCase();
    return r === 'godfather' || r === 'godfather_owner';
  };

  const handleDeleteUser = (u: UserProfile) => {
    setDeleteError(null);
    setModalConfig({
      isOpen: true,
      title: 'Permanently Delete User From Records',
      actionType: 'GODFATHER_USER_DELETED',
      targetLabel: `${u.displayName} (${u.email})`,
      targetId: u.uid,
      beforeSnapshot: { uid: u.uid, email: u.email, role: u.role },
      afterSnapshot: null,
      isDestructive: true,
      onConfirm: async (reason) => {
        const res = await deleteUserRecord(u.uid, reason);
        if (!res.success) {
          setDeleteError(res.error || 'Failed to delete user.');
        } else {
          setSelectedUids((prev) => prev.filter((id) => id !== u.uid));
        }
        setModalConfig(null);
      },
    });
  };

  const handleBulkDeleteSelected = () => {
    if (selectedUids.length === 0) return;
    setDeleteError(null);
    const targets = users.filter((u) => selectedUids.includes(u.uid) && !isProtectedOperator(u));
    if (targets.length === 0) return;

    setModalConfig({
      isOpen: true,
      title: `Permanently Delete ${targets.length} Selected User(s)`,
      actionType: 'GODFATHER_BULK_USER_DELETED',
      targetLabel: targets.map((t) => t.email).join(', '),
      targetId: targets.map((t) => t.uid).join(','),
      isDestructive: true,
      onConfirm: async (reason) => {
        for (const t of targets) {
          const res = await deleteUserRecord(t.uid, reason);
          if (!res.success) {
            setDeleteError(res.error || `Failed to delete ${t.email}.`);
          }
        }
        setSelectedUids([]);
        setModalConfig(null);
      },
    });
  };

  const handleOpenEdit = (u: UserProfile) => {
    setSelectedUser(u);
    setEditFormData({
      firstName: u.firstName,
      lastName: u.lastName,
      designation: u.designation,
      company: u.company,
      city: u.city,
      gstn: u.gstn || '',
      pan: u.pan || '',
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    const updatedDisplayName =
      `${editFormData.firstName || ''} ${editFormData.lastName || ''}`.trim() ||
      selectedUser.displayName;
    const payload = {
      ...editFormData,
      displayName: updatedDisplayName,
    };

    setModalConfig({
      isOpen: true,
      title: 'Commit Audited Profile Corrections',
      actionType: 'USER_PROFILE_CORRECTED',
      targetLabel: updatedDisplayName,
      targetId: selectedUser.uid,
      beforeSnapshot: selectedUser,
      afterSnapshot: { ...selectedUser, ...payload },
      onConfirm: async (reason) => {
        await updateUserProfileAudited(selectedUser.uid, payload, reason);
        setIsEditModalOpen(false);
        setModalConfig(null);
      },
    });
  };

  const handleOpenBlockModal = (u: UserProfile) => {
    setBlockUserTarget(u);
    setBlockReasonText('');
    setIsBlockModalOpen(true);
  };

  const handleCommitBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockUserTarget) return;

    // High risk action: requires Step-up verification
    const verified = await requestStepUpVerification(`Apply Member Scoped Block on ${blockUserTarget.displayName}`);
    if (!verified) return;

    await blockUserScoped({
      uid: blockUserTarget.uid,
      name: blockUserTarget.displayName,
      email: blockUserTarget.email,
      scopes: selectedScopes,
      reasonCode: blockReasonCode,
      reasonText: blockReasonText,
    });

    setIsBlockModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="gf-page-header">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="gf-badge gf-badge-blue text-[11px] font-bold">OPERATIONS</span>
            <span className="gf-badge gf-badge-gray text-[11px]">{users.length} Active Records</span>
          </div>
          <h1 className="gf-page-title">Users & Profiles Governance Workspace</h1>
          <p className="gf-page-subtitle">
            Search, inspect, verify, apply feature blocks, correct profiles, and audit freight member credentials
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={selectedUids.length === 0}
            onClick={handleBulkDeleteSelected}
            className="gf-btn"
            style={{
              background: selectedUids.length > 0 ? '#DC2626' : '#F1F5F9',
              color: selectedUids.length > 0 ? '#FFFFFF' : '#94A3B8',
              border: '1px solid ' + (selectedUids.length > 0 ? '#B91C1C' : '#CBD5E1'),
              cursor: selectedUids.length > 0 ? 'pointer' : 'not-allowed',
            }}
            title="Select one or more users below to permanently remove them from records"
          >
            <Trash2 style={{ width: '14px', height: '14px' }} />
            <span>Delete Selected{selectedUids.length > 0 ? ` (${selectedUids.length})` : ''}</span>
          </button>
        </div>
      </div>

      {deleteError && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '8px',
            background: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {deleteError}
        </div>
      )}

      {/* Member Filter Tabs (All, Active, Verified, Gold, Blocked) */}
      <div className="flex items-center gap-2 flex-wrap pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'active'
              ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/20'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Active Members</span>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${activeTab === 'active' ? 'bg-emerald-700 text-emerald-100' : 'bg-slate-100 text-slate-600'}`}>
            {activeUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'all'
              ? 'bg-sky-600 text-white shadow-sm ring-2 ring-sky-500/20'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>All Registered</span>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${activeTab === 'all' ? 'bg-sky-700 text-sky-100' : 'bg-slate-100 text-slate-600'}`}>
            {users.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('verified')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'verified'
              ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/20'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Verified KYC</span>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${activeTab === 'verified' ? 'bg-blue-700 text-blue-100' : 'bg-slate-100 text-slate-600'}`}>
            {verifiedUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gold')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'gold'
              ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/20'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Gold Verified</span>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${activeTab === 'gold' ? 'bg-amber-700 text-amber-100' : 'bg-slate-100 text-slate-600'}`}>
            {goldUsers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('blocked')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'blocked'
              ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-500/20'
              : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Blocked / Suspended</span>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${activeTab === 'blocked' ? 'bg-rose-700 text-rose-100' : 'bg-slate-100 text-slate-600'}`}>
            {blockedUsers.length}
          </span>
        </button>
      </div>

      {/* Excel-like Users & Profiles Table */}
      <EnterpriseDataTable
        title="Operator & Member Directory"
        subtitle={`Showing ${activeTab.toUpperCase()} view across ${users.length} total Supabase records`}
        data={displayedUsers}
        getRowId={(u) => u.uid}
        selectable
        isRowSelectable={(u) => !isProtectedOperator(u)}
        selectedIds={selectedUids}
        onSelectionChange={setSelectedUids}
        bulkActions={[
          {
            label: 'Delete Selected',
            variant: 'danger',
            icon: <Trash2 style={{ width: '13px', height: '13px' }} />,
            onClick: () => handleBulkDeleteSelected(),
          },
        ]}
        searchPlaceholder="Search operators by name, email, company, GSTN, role..."
        searchAccessor={(u) =>
          `${u.displayName || ''} ${u.email || ''} ${u.company || ''} ${u.gstn || ''} ${u.role || ''} ${u.city || ''}`
        }
        exportFilename="FR8X_Users_Directory"
        storageKey="gf_users_directory"
        renderExpandedRow={(u) => (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', fontSize: '11.5px' }}>
            <div><strong>UID:</strong> <span style={{ fontFamily: 'monospace' }}>{u.uid}</span></div>
            <div><strong>Email:</strong> {u.email}</div>
            <div><strong>Mobile:</strong> {u.mobile || u.phone || '—'}</div>
            <div><strong>Company ID:</strong> {u.companyId || '—'}</div>
            <div><strong>GSTIN:</strong> {u.gstn || '—'}</div>
            <div><strong>PAN:</strong> {u.pan || '—'}</div>
            <div><strong>Created:</strong> {u.createdAt ? new Date(u.createdAt).toLocaleString('en-IN') : '—'}</div>
          </div>
        )}
        columns={[
          {
            key: 'displayName',
            label: 'OPERATOR & IDENTITY',
            sortable: true,
            exportValue: (u) => `${u.displayName || ''} (${u.email || ''})`,
            render: (u) => (
              <div>
                <div style={{ fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span>{u.displayName}</span>
                  {u.hasGoldenTick && <span style={{ color: '#F59E0B' }} title="Premium Gold Tick Verified">★</span>}
                  {isUserBlocked(u.uid) ? (
                    <span className="gf-badge" style={{ background: '#FFE4E6', color: '#BE123C', borderColor: '#FECDD3' }}>BLOCKED</span>
                  ) : u.isPlanExpired ? (
                    <span className="gf-badge" style={{ background: '#FEF3C7', color: '#92400E', borderColor: '#FDE68A' }}>EXPIRED</span>
                  ) : (
                    <span className="gf-badge gf-badge-green">ACTIVE</span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#475569' }}>{u.email}</div>
              </div>
            ),
          },
          {
            key: 'company',
            label: 'COMPANY & TAX IDS',
            sortable: true,
            exportValue: (u) => `${u.company || ''} ${u.gstn || ''}`,
            render: (u) => (
              <div>
                <div style={{ fontWeight: 600, color: '#1E293B' }}>{u.company || '—'}</div>
                <div style={{ fontSize: '11px', color: '#64748B', fontFamily: 'monospace' }}>
                  {u.gstn || u.pan || 'No Tax ID'}
                </div>
              </div>
            ),
          },
          {
            key: 'location',
            label: 'LOCATION',
            sortable: true,
            exportValue: (u) => u.location || u.city || 'India',
            render: (u) => (
              <span style={{ fontSize: '11.5px', color: '#334155' }}>
                {u.location || [u.city, u.country].filter(Boolean).join(', ') || '—'}
              </span>
            ),
          },
          {
            key: 'plan',
            label: 'PLAN & KYC',
            align: 'center',
            sortable: true,
            exportValue: (u) => `${u.plan || 'trial'} (${u.isVerified ? 'Verified' : 'Pending'})`,
            render: (u) => (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
                <span className="gf-badge gf-badge-blue" style={{ textTransform: 'uppercase' }}>{u.plan || 'trial'}</span>
                <span className={`gf-badge ${u.isVerified ? 'gf-badge-green' : 'gf-badge-gray'}`}>
                  {u.isVerified ? 'Verified' : 'Pending'}
                </span>
              </div>
            ),
          },
          {
            key: 'role',
            label: 'PRIVILEGES',
            align: 'center',
            sortable: true,
            render: (u) => (
              <span className="gf-badge gf-badge-gray" style={{ fontFamily: 'monospace' }}>
                {u.role}
              </span>
            ),
          },
        ] as EnterpriseColumn<UserProfile>[]}
        renderRowActions={(u) => (
          <>
            <button
              type="button"
              onClick={() => {
                setTrialUserTarget(u);
                setTrialReason('100% Fee-Waiver Promotional Access authorized by Godfather Super Admin');
                setIsTrialModalOpen(true);
              }}
              className="gf-btn"
              style={{
                fontSize: '11px',
                padding: '3px 7px',
                height: '26px',
                background: 'rgba(16, 185, 129, 0.1)',
                color: '#059669',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                fontWeight: 700,
              }}
              title="Grant 100% Free Promotional Period"
            >
              Promo
            </button>
            <button
              type="button"
              onClick={() => handleOpenEdit(u)}
              className="gf-btn gf-btn-secondary"
              style={{ fontSize: '11px', padding: '3px 7px', height: '26px' }}
              title="Edit Profile"
            >
              <Edit style={{ width: '13px', height: '13px' }} />
            </button>
            <button
              type="button"
              onClick={() => handleToggleVerification(u)}
              className={`gf-btn ${u.isVerified ? 'gf-btn-secondary' : 'gf-btn-primary'}`}
              style={{ fontSize: '11px', padding: '3px 8px', height: '26px' }}
              title={u.isVerified ? 'Revoke Verification' : 'Verify Member'}
            >
              {u.isVerified ? 'Unverify' : 'Verify'}
            </button>
            <button
              type="button"
              onClick={() => handleToggleGoldTick(u)}
              className="gf-btn gf-btn-secondary"
              style={{ fontSize: '11px', padding: '3px 7px', height: '26px', color: u.hasGoldenTick ? '#B45309' : '#64748B' }}
              title="Toggle Premium Gold Tick"
            >
              ★
            </button>
            <button
              type="button"
              onClick={() => handleOpenBlockModal(u)}
              className="gf-btn gf-btn-secondary"
              style={{ fontSize: '11px', padding: '3px 7px', height: '26px', color: '#DC2626' }}
              title="Apply Feature / Login Block"
            >
              <Lock style={{ width: '13px', height: '13px' }} />
            </button>
            <button
              type="button"
              onClick={() => handleForceLogout(u)}
              className="gf-btn gf-btn-secondary"
              style={{ fontSize: '11px', padding: '3px 7px', height: '26px' }}
              title="Force Session Revocation"
            >
              <LogOut style={{ width: '13px', height: '13px' }} />
            </button>
            {!isProtectedOperator(u) && (
              <button
                type="button"
                onClick={() => handleDeleteUser(u)}
                className="gf-btn"
                style={{
                  fontSize: '11px',
                  padding: '3px 7px',
                  height: '26px',
                  background: '#FEF2F2',
                  color: '#DC2626',
                  border: '1px solid #FECACA',
                }}
                title="Permanently Delete User From Records"
              >
                <Trash2 style={{ width: '13px', height: '13px' }} />
              </button>
            )}
          </>
        )}
      />

      {/* Edit Profile Modal */}
      {isEditModalOpen && selectedUser && (
        <div className="gf-modal-overlay">
          <div className="gf-modal-card">
            <div className="gf-modal-header">
              <div>
                <h3 className="gf-modal-title">Audited Profile Correction</h3>
                <p className="gf-modal-subtitle">{selectedUser.displayName} ({selectedUser.uid})</p>
              </div>
              <button onClick={() => setIsEditModalOpen(false)} className="gf-modal-close-btn">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="gf-modal-body space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="gf-form-group">
                  <label className="gf-form-label">First Name</label>
                  <input
                    type="text"
                    value={editFormData.firstName || ''}
                    onChange={(e) => setEditFormData({ ...editFormData, firstName: e.target.value })}
                    className="gf-input w-full text-xs"
                  />
                </div>
                <div className="gf-form-group">
                  <label className="gf-form-label">Last Name</label>
                  <input
                    type="text"
                    value={editFormData.lastName || ''}
                    onChange={(e) => setEditFormData({ ...editFormData, lastName: e.target.value })}
                    className="gf-input w-full text-xs"
                  />
                </div>
              </div>

              <div className="gf-form-group">
                <label className="gf-form-label">Company Legal Name</label>
                <input
                  type="text"
                  value={editFormData.company || ''}
                  onChange={(e) => setEditFormData({ ...editFormData, company: e.target.value })}
                  className="gf-input w-full text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="gf-form-group">
                  <label className="gf-form-label">GST Identification (GSTN)</label>
                  <input
                    type="text"
                    value={editFormData.gstn || ''}
                    onChange={(e) => setEditFormData({ ...editFormData, gstn: e.target.value })}
                    className="gf-input w-full text-xs font-mono"
                  />
                </div>
                <div className="gf-form-group">
                  <label className="gf-form-label">PAN Number</label>
                  <input
                    type="text"
                    value={editFormData.pan || ''}
                    onChange={(e) => setEditFormData({ ...editFormData, pan: e.target.value })}
                    className="gf-input w-full text-xs font-mono"
                  />
                </div>
              </div>

              <div className="gf-modal-footer flex items-center justify-end gap-2 pt-3">
                <button type="button" onClick={() => setIsEditModalOpen(false)} className="gf-btn gf-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="gf-btn gf-btn-primary">
                  Review & Commit Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Scoped Block Modal */}
      {isBlockModalOpen && blockUserTarget && (
        <div className="gf-modal-overlay">
          <div className="gf-modal-card gf-action-modal">
            <div className="gf-modal-header">
              <div>
                <h3 className="gf-modal-title">Apply Scoped Platform Restriction / Block</h3>
                <p className="gf-modal-subtitle">Member: {blockUserTarget.displayName} ({blockUserTarget.email})</p>
              </div>
              <button onClick={() => setIsBlockModalOpen(false)} className="gf-modal-close-btn">
                ✕
              </button>
            </div>

            <form onSubmit={handleCommitBlock} className="gf-modal-body space-y-4">
              <div className="gf-callout gf-callout-amber text-xs">
                Select granular feature restrictions. The user will be barred only from the selected scopes rather than an unlogged hard block.
              </div>

              <div className="gf-form-group">
                <label className="gf-form-label font-bold">Restriction Scopes</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {[
                    { id: 'login', label: 'Total Login Block' },
                    { id: 'feed_post', label: 'Feed & Post Publishing' },
                    { id: 'chat', label: 'Trade Chat Messaging' },
                    { id: 'nexus', label: 'Nexus & Reviews Posting' },
                    { id: 'auction_bid', label: 'Submitting Auction Bids' },
                    { id: 'auction_create', label: 'Creating New Auctions' },
                    { id: 'rate_pub', label: 'Publishing Freight Rates' },
                    { id: 'job_pub', label: 'Posting Logistics Jobs' },
                  ].map((scope) => {
                    const isChecked = selectedScopes.includes(scope.id as BlockScope);
                    return (
                      <label
                        key={scope.id}
                        className={`flex items-center gap-2 p-2 rounded border text-xs cursor-pointer transition-colors ${
                          isChecked ? 'bg-slate-800 border-red-700 text-red-300 font-semibold' : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedScopes([...selectedScopes, scope.id as BlockScope]);
                            } else {
                              setSelectedScopes(selectedScopes.filter((s) => s !== scope.id));
                            }
                          }}
                        />
                        <span>{scope.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="gf-form-group">
                  <label className="gf-form-label font-bold">Reason Code</label>
                  <select
                    value={blockReasonCode}
                    onChange={(e) => setBlockReasonCode(e.target.value as any)}
                    className="gf-select w-full text-xs"
                  >
                    <option value="fraud_risk">Fraud / Payment Risk</option>
                    <option value="abuse">Harassment / Platform Abuse</option>
                    <option value="policy_violation">Terms of Service Violation</option>
                    <option value="non_payment">Unresolved Commercial Claim</option>
                    <option value="document_issue">Unverified Legal Documents</option>
                    <option value="spam">Commercial Solicitation / Spam</option>
                  </select>
                </div>

                <div className="gf-form-group">
                  <label className="gf-form-label font-bold">Expiry Window</label>
                  <select className="gf-select w-full text-xs">
                    <option value="30d">30 Days</option>
                    <option value="90d">90 Days</option>
                    <option value="indefinite">Indefinite (Compliance Review)</option>
                  </select>
                </div>
              </div>

              <div className="gf-form-group">
                <label className="gf-form-label font-bold">Mandatory Operational Rationale</label>
                <textarea
                  required
                  rows={2}
                  value={blockReasonText}
                  onChange={(e) => setBlockReasonText(e.target.value)}
                  placeholder="Detail the exact compliance or fraud findings..."
                  className="gf-textarea w-full text-xs"
                />
              </div>

              <div className="gf-modal-footer flex items-center justify-end gap-2 pt-3">
                <button type="button" onClick={() => setIsBlockModalOpen(false)} className="gf-btn gf-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="gf-btn gf-btn-danger">
                  Execute Step-Up & Apply Block
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Free Trial Modal */}
      {isTrialModalOpen && trialUserTarget && (
        <div className="gf-modal-overlay">
          <div className="gf-modal-card" style={{ maxWidth: '600px' }}>
            <div className="gf-modal-header">
              <div>
                <h3 className="gf-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#065f46' }}>
                  <span>🎁</span> Grant 100% Fee-Waiver Promotional Access
                </h3>
                <p className="gf-modal-subtitle">
                  Member: {trialUserTarget.displayName} · {trialUserTarget.company} ({trialUserTarget.email})
                </p>
              </div>
              <button onClick={() => setIsTrialModalOpen(false)} className="gf-modal-close-btn">
                ✕
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await grantFreeTrial(trialUserTarget.uid, trialDuration, trialReason);
                setIsTrialModalOpen(false);
              }}
              className="gf-modal-body"
              style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div style={{ padding: '10px 12px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#059669', fontSize: '12px', lineHeight: '1.5' }}>
                <strong style={{ display: 'block', fontWeight: 800, marginBottom: '2px', color: '#064e3b' }}>
                  Internal Sovereign Exemption & Privilege Details:
                </strong>
                Authorizing this promotional grant immediately unlocks <strong>Premium Enterprise Privileges</strong> with <strong>₹0 Platform & Auction Bidding Fees</strong> for the selected promotional duration. Grants the <strong>Gold Verification Tick</strong> and logs an immutable audit event in the cryptographic ledger.
                <div style={{ marginTop: '4px', fontSize: '11px', color: '#047857', fontWeight: 700 }}>
                  ℹ️ Note: The user-facing app displays this as an active Premium Enterprise Plan (no &ldquo;free&rdquo; label is exposed to the public user).
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="gf-form-group">
                  <label className="gf-form-label" style={{ fontWeight: 800 }}>Promotional Duration</label>
                  <select
                    value={trialDuration}
                    onChange={(e) => setTrialDuration(Number(e.target.value))}
                    className="gf-select"
                    style={{ fontWeight: 700 }}
                  >
                    <option value={30}>30 Days (1 Full Month - Standard)</option>
                    <option value={60}>60 Days (2 Months - Extended)</option>
                    <option value={90}>90 Days (Quarterly Waiver)</option>
                    <option value={180}>180 Days (Semi-Annual Access)</option>
                    <option value={365}>365 Days (1-Year Strategic Onboarding)</option>
                    <option value={9999}>Unlimited / Lifetime Strategic Waiver</option>
                  </select>
                </div>

                <div className="gf-form-group">
                  <label className="gf-form-label" style={{ fontWeight: 800 }}>Provisioned Plan Tier</label>
                  <input
                    type="text"
                    disabled
                    value="Premium Gold Enterprise"
                    className="gf-input"
                    style={{ fontWeight: 800, background: 'var(--surface-secondary, #F9FAFB)', color: 'var(--text-primary, #1F2937)' }}
                  />
                </div>
              </div>

              <div className="gf-form-group">
                <label className="gf-form-label" style={{ fontWeight: 800 }}>Godfather Approval Rationale (Immutable Audit Log)</label>
                <textarea
                  required
                  rows={2}
                  value={trialReason}
                  onChange={(e) => setTrialReason(e.target.value)}
                  className="gf-textarea"
                />
              </div>

              <div className="gf-modal-footer" style={{ padding: '12px 0 0', borderTop: '1px solid var(--border-subtle, #E5E7EB)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setIsTrialModalOpen(false)} className="gf-btn gf-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="gf-btn gf-btn-success" style={{ fontWeight: 800 }}>
                  Authorize & Apply Promotional Waiver
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standard Action Confirmation Modal */}
      {modalConfig && (
        <ActionConfirmModal
          isOpen={modalConfig.isOpen}
          title={modalConfig.title}
          actionType={modalConfig.actionType}
          targetLabel={modalConfig.targetLabel}
          targetId={modalConfig.targetId}
          beforeSnapshot={modalConfig.beforeSnapshot}
          afterSnapshot={modalConfig.afterSnapshot}
          isDestructive={modalConfig.isDestructive}
          onConfirm={modalConfig.onConfirm}
          onCancel={() => setModalConfig(null)}
        />
      )}
    </div>
  );
}
