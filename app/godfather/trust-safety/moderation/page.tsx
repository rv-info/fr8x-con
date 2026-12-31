'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { EyeOff, Eye, Trash2, RefreshCw } from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { ActionConfirmModal } from '@/components/godfather/ActionConfirmModal';
import {
  EnterpriseDataTable,
  EnterpriseColumn,
  formatEnterpriseDate,
} from '@/components/godfather/EnterpriseDataTable';

export default function ContentModerationPage() {
  const { resolveReport } = useGodfatherData();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/feed', { credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data?.posts)) {
        setPosts(data.posts);
      } else {
        setPosts([]);
      }
    } catch (e: any) {
      setError(e?.message || 'Unable to load moderation feed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    actionType: string;
    targetLabel: string;
    targetId: string;
    isDestructive?: boolean;
    onConfirm: (reason: string) => void;
  } | null>(null);

  const handleAction = (post: any, action: 'hide_content' | 'restore') => {
    setModalConfig({
      isOpen: true,
      title: `Moderation Action: ${action === 'hide_content' ? 'Hide Content' : 'Restore Content'}`,
      actionType: `MODERATION_${action.toUpperCase()}`,
      targetLabel: `${post.id} (${post.author || post.authorName || 'Author'})`,
      targetId: post.id,
      isDestructive: action === 'hide_content',
      onConfirm: async (reason) => {
        await resolveReport(post.id, action as any, reason);
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, status: action === 'hide_content' ? 'hidden' : 'active' } : p))
        );
        setModalConfig(null);
      },
    });
  };

  const handleDeletePost = (post: any) => {
    setModalConfig({
      isOpen: true,
      title: 'Permanently Delete Feed Post',
      actionType: 'GODFATHER_POST_DELETED',
      targetLabel: `${post.id} (${post.author || post.authorName || 'Author'})`,
      targetId: post.id,
      isDestructive: true,
      onConfirm: async (reason) => {
        const res = await fetch('/api/godfather/records', {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ table: 'posts', id: post.id, reason }),
        });
        if (res.ok) {
          setPosts((prev) => prev.filter((p) => p.id !== post.id));
        }
        setModalConfig(null);
      },
    });
  };

  const columns: EnterpriseColumn<any>[] = [
    {
      key: 'id',
      label: 'POST ID',
      sortable: true,
      render: (p) => <span style={{ fontFamily: 'monospace', fontSize: 'var(--fr8x-font-size, 13px)' }}>{String(p.id).slice(0, 12)}</span>,
    },
    {
      key: 'author',
      label: 'AUTHOR & COMPANY',
      sortable: true,
      render: (p) => (
        <div>
          <div style={{ fontWeight: 700 }}>{p.author || p.authorName || 'Member'}</div>
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748B' }}>{p.authorCompany || '—'}</div>
        </div>
      ),
    },
    {
      key: 'content',
      label: 'CONTENT PREVIEW',
      render: (p) => (
        <span style={{ maxWidth: '340px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {p.content || p.title || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'STATUS',
      align: 'center',
      sortable: true,
      render: (p) => (
        <span className={`gf-badge ${p.status === 'hidden' ? 'gf-badge-gray' : 'gf-badge-green'}`}>
          {String(p.status || 'active').toUpperCase()}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'CREATED',
      sortable: true,
      render: (p) => formatEnterpriseDate(p.createdAt || p.created_at),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="gf-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className="gf-badge gf-badge-blue">TRUST &amp; SAFETY</span>
            <span className="gf-badge gf-badge-gray">
              {posts.filter((p) => p.status === 'hidden').length} Hidden Items
            </span>
          </div>
          <h1 className="gf-page-title">Content Moderation &amp; Thread Governance</h1>
          <p className="gf-page-subtitle">
            Moderate feed posts, threaded comments, spam solicitations, and preserve compliance evidence.
          </p>
        </div>

        <button type="button" onClick={loadPosts} className="gf-btn gf-btn-primary">
          <RefreshCw size={13} /> Refresh Feed
        </button>
      </div>

      <EnterpriseDataTable
        data={posts}
        columns={columns}
        getRowId={(p) => String(p.id)}
        searchPlaceholder="Search posts by ID, author, company, or content..."
        filterOptions={[
          { label: 'Active Posts', value: 'active', predicate: (p) => p.status !== 'hidden' },
          { label: 'Hidden Posts', value: 'hidden', predicate: (p) => p.status === 'hidden' },
        ]}
        exportFilename="FR8X_Content_Moderation"
        storageKey="gf_moderation_posts"
        loading={loading}
        error={error}
        emptyMessage="No feed posts or flagged content items in moderation queue."
        renderExpandedRow={(p) => (
          <div style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#1E293B', whiteSpace: 'pre-wrap' }}>
            {p.content || JSON.stringify(p, null, 2)}
          </div>
        )}
        renderRowActions={(p) => (
          <>
            {p.status !== 'hidden' ? (
              <button
                type="button"
                onClick={() => handleAction(p, 'hide_content')}
                className="gf-btn gf-btn-secondary"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
              >
                <EyeOff size={12} /> Hide
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleAction(p, 'restore')}
                className="gf-btn gf-btn-primary"
                style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px' }}
              >
                <Eye size={12} /> Restore
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDeletePost(p)}
              className="gf-btn"
              style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 7px', background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' }}
              title="Permanently Delete Post"
            >
              <Trash2 size={12} />
            </button>
          </>
        )}
      />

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
