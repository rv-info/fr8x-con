'use client';

import React, { useState } from 'react';
import { Unlock, ShieldAlert } from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { BlacklistCase } from '@/lib/types';
import { BlockAction } from '@/lib/godfather/types';
import { ActionConfirmModal } from '@/components/godfather/ActionConfirmModal';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
} from '@/components/godfather/EnterpriseDataTable';

export default function BlacklistManagementPage() {
  const { blocks, blacklist, unblockUser, publishBlacklistEntry, revokeBlacklistEntry } = useGodfatherData();
  const { requestStepUpVerification } = useGodfatherAuth();

  const [activeTab, setActiveTab] = useState<'blacklist' | 'blocks'>('blacklist');

  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    actionType: string;
    targetLabel: string;
    targetId: string;
    isDestructive?: boolean;
    onConfirm: (reason: string) => void;
  } | null>(null);

  const handlePublishBlacklist = async (item: BlacklistCase) => {
    const verified = await requestStepUpVerification(`Publish Public Blacklist record for ${item.companyName}`);
    if (!verified) return;

    setModalConfig({
      isOpen: true,
      title: 'Publish Company to Official Public Blacklist Registry',
      actionType: 'BLACKLIST_ENTRY_PUBLICLY_PUBLISHED',
      targetLabel: item.companyName,
      targetId: item.id,
      isDestructive: true,
      onConfirm: async (reason) => {
        await publishBlacklistEntry(item.id, reason);
        setModalConfig(null);
      },
    });
  };

  const handleRevokeBlacklist = async (item: BlacklistCase) => {
    const verified = await requestStepUpVerification(`Revoke Blacklist record for ${item.companyName}`);
    if (!verified) return;

    setModalConfig({
      isOpen: true,
      title: 'Revoke Blacklist & Restore Entity Standing',
      actionType: 'BLACKLIST_ENTRY_REVOKED',
      targetLabel: item.companyName,
      targetId: item.id,
      onConfirm: async (reason) => {
        await revokeBlacklistEntry(item.id, reason);
        setModalConfig(null);
      },
    });
  };

  const handleLiftBlock = async (block: BlockAction) => {
    setModalConfig({
      isOpen: true,
      title: 'Lift Member Scoped Feature Block',
      actionType: 'MEMBER_BLOCK_LIFTED',
      targetLabel: block.subjectName,
      targetId: block.blockId,
      onConfirm: async (reason) => {
        await unblockUser(block.blockId, reason);
        setModalConfig(null);
      },
    });
  };

  const blacklistColumns: EnterpriseColumn<BlacklistCase>[] = [
    {
      key: 'id',
      label: 'CASE ID',
      sortable: true,
      render: (b) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{b.id}</span>,
    },
    {
      key: 'companyName',
      label: 'COMPANY / ENTITY',
      sortable: true,
      render: (b) => <strong>{b.companyName}</strong>,
    },
    {
      key: 'reason',
      label: 'DISPUTE / CLAIM SUMMARY',
      render: (b) => b.reason || '—',
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      sortable: true,
      render: (b) => (
        <span className={`gf-badge ${b.status === 'active' ? 'gf-badge-blue' : 'gf-badge-gray'}`}>
          {String(b.status || 'pending').toUpperCase()}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'FILED ON',
      sortable: true,
      render: (b) => formatEnterpriseDate((b as any).createdAt || (b as any).submittedAt),
    },
  ];

  const blockColumns: EnterpriseColumn<BlockAction>[] = [
    {
      key: 'blockId',
      label: 'BLOCK ID',
      sortable: true,
      render: (b) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{b.blockId}</span>,
    },
    {
      key: 'subjectName',
      label: 'MEMBER',
      sortable: true,
      render: (b) => (
        <div>
          <div style={{ fontWeight: 700 }}>{b.subjectName}</div>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B' }}>{b.subjectEmail}</div>
        </div>
      ),
    },
    {
      key: 'scopes',
      label: 'RESTRICTED SCOPES',
      render: (b) => (b.scopes || []).join(', ') || '—',
    },
    {
      key: 'reasonCode',
      label: 'REASON',
      render: (b) => b.reasonText || b.reasonCode,
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      sortable: true,
      render: (b) => (
        <span className={`gf-badge ${b.status === 'active' ? 'gf-badge-blue' : 'gf-badge-green'}`}>
          {String(b.status).toUpperCase()}
        </span>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className="gf-badge gf-badge-blue">TRUST &amp; SAFETY</span>
            <span className="gf-badge gf-badge-gray">
              {blacklist.length} Blacklist Cases · {blocks.filter((b) => b.status === 'active').length} Active Member Blocks
            </span>
          </div>
          <h1 className="gf-page-title">Blacklist &amp; Member Block Enforcement</h1>
          <p className="gf-page-subtitle">
            Govern public blacklists, commercial fraud claims, dispute appeals, and granular feature restriction scopes.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('blacklist')}
            className={activeTab === 'blacklist' ? 'gf-btn gf-btn-primary' : 'gf-btn gf-btn-secondary'}
          >
            Company Blacklist Registry ({blacklist.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('blocks')}
            className={activeTab === 'blocks' ? 'gf-btn gf-btn-primary' : 'gf-btn gf-btn-secondary'}
          >
            Scoped Member Blocks ({blocks.length})
          </button>
        </div>
      </div>

      {activeTab === 'blacklist' ? (
        <EnterpriseDataTable
          data={blacklist}
          columns={blacklistColumns}
          getRowId={(b) => b.id}
          searchPlaceholder="Search blacklisted companies, case IDs, reasons..."
          exportFilename="FR8X_Company_Blacklist"
          storageKey="gf_blacklist_registry"
          emptyMessage="No company blacklist cases currently on record."
          renderRowActions={(item) => (
            <>
              {item.status !== 'active' ? (
                <button
                  type="button"
                  onClick={() => handlePublishBlacklist(item)}
                  className="gf-btn gf-btn-primary"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
                >
                  <ShieldAlert size={12} /> Publish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRevokeBlacklist(item)}
                  className="gf-btn gf-btn-secondary"
                  style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
                >
                  <Unlock size={12} /> Revoke
                </button>
              )}
            </>
          )}
        />
      ) : (
        <EnterpriseDataTable
          data={blocks}
          columns={blockColumns}
          getRowId={(b) => b.blockId}
          searchPlaceholder="Search blocked members, emails, scopes..."
          exportFilename="FR8X_Member_Blocks"
          storageKey="gf_member_blocks"
          emptyMessage="No scoped member blocks currently active."
          renderRowActions={(block) =>
            block.status === 'active' ? (
              <button
                type="button"
                onClick={() => handleLiftBlock(block)}
                className="gf-btn gf-btn-primary"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
              >
                <Unlock size={12} /> Lift Block
              </button>
            ) : null
          }
        />
      )}

      {modalConfig && (
        <ActionConfirmModal
          isOpen={modalConfig.isOpen}
          title={modalConfig.title}
          actionType={modalConfig.actionType}
          targetLabel={modalConfig.targetLabel}
          targetId={modalConfig.targetId}
          isDestructive={modalConfig.isDestructive}
          onConfirm={modalConfig.onConfirm}
          onCancel={() => setModalConfig(null)}
        />
      )}
    </div>
  );
}
