/**
 * lib/db/posts.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase PostgreSQL Database Module for Social Feed & Discussions.
 * Handles logistics insights, freight demand posts, comments, and engagement.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getDbClient } from '@/lib/supabase/server';
import { FeedPost, NexusTopic } from '@/lib/types';
import { PostRow } from '@/lib/supabase/types';

export async function getPosts(options?: { limit?: number; cursor?: string; tag?: string; viewerUid?: string; isOperator?: boolean }): Promise<PostRow[]> {
  const supabase = getDbClient();
  const buildQuery = (withPublishedFilter: boolean, withVisibilityFilter: boolean, cursorAt?: string) => {
    let q = supabase.from('posts').select('*');
    if (withPublishedFilter) q = q.eq('is_published', true);
    if (withVisibilityFilter && !options?.isOperator) {
      const viewerUid = options?.viewerUid && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(options.viewerUid)
        ? options.viewerUid
        : null;
      q = viewerUid
        ? q.or(`visibility.eq.public,visibility.is.null,author_uid.eq.${viewerUid},and(visibility.eq.restricted,visible_to.cs.{${viewerUid}})`)
        : q.or('visibility.eq.public,visibility.is.null');
    }
    if (options?.tag) q = q.contains('tags', [options.tag]);
    q = q.order('created_at', { ascending: false });
    if (cursorAt) q = q.lt('created_at', cursorAt);
    q = q.limit(options?.limit || 50);
    return q;
  };

  let cursorCreatedAt = options?.cursor;
  if (options?.cursor && !/^\d{4}-\d\d-\d\dT/.test(options.cursor)) {
    const { data: cursorRow } = await supabase.from('posts').select('created_at').eq('id', options.cursor).maybeSingle();
    cursorCreatedAt = cursorRow?.created_at || undefined;
  }
  let withPublished = true;
  let withVisibility = true;
  let { data, error } = await buildQuery(withPublished, withVisibility, cursorCreatedAt);

  if (error && (error.message?.includes('is_published') || error.message?.includes('visibility') || error.message?.includes('visible_to'))) {
    if (error.message?.includes('is_published')) withPublished = false;
    if (error.message?.includes('visibility') || error.message?.includes('visible_to')) withVisibility = false;
    console.warn('[lib/db/posts] compatibility fallback on posts query:', error.message);
    const fallback = await buildQuery(withPublished, withVisibility, cursorCreatedAt);
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('[lib/db/posts] getPosts error:', error.message);
    throw new Error(`Failed to get posts: ${error.message}`);
  }
  return data || [];
}

export function mapPostRowToFeedPost(row: PostRow, viewerUid?: string): FeedPost {
  const authorUid = row.author_uid || row.author_id || undefined;
  const isHidden = row.is_published === false;
  return {
    id: String(row.id),
    authorUid,
    author: row.author_name || row.author_company || 'FR8X Member',
    authorRole: 'FR8X Member',
    authorCompany: row.author_company || undefined,
    authorPhotoUrl: row.author_avatar || undefined,
    time: row.created_at,
    text: row.content || '',
    likes: Number(row.likes_count) || 0,
    dis: 0,
    comments: [],
    tags: row.tags || [],
    isOwner: Boolean(viewerUid && authorUid === viewerUid),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    status: isHidden ? 'hidden' : 'active',
    isHidden,
    visibility: row.visibility || 'public',
    visibleTo: row.visible_to || [],
    source: 'shared-feed',
  };
}

export function mapPostRowToNexusTopic(row: PostRow): NexusTopic {
  const content = row.content || '';
  const inferredTitle = content.split(/\r?\n/, 1)[0]?.trim() || 'Trade discussion';
  return {
    id: String(row.id),
    title: row.title?.trim() || inferredTitle,
    author: row.author_name || row.author_company || 'FR8X Member',
    authorUid: row.author_uid || row.author_id || undefined,
    authorCompany: row.author_company || undefined,
    category: (row.tags || []).find((tag) => tag !== 'topic') || 'General Trade',
    text: content,
    likes: Number(row.likes_count) || 0,
    dis: 0,
    commentsCount: Number(row.comments_count) || 0,
    createdAt: row.created_at,
    replies: [],
    visibility: row.visibility || 'public',
    visibleTo: row.visible_to || [],
  };
}

export async function getPostById(id: string): Promise<PostRow | null> {
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[lib/db/posts] getPostById error:', error.message);
    throw new Error(`Failed to get post by id: ${error.message}`);
  }
  return data;
}

export async function savePost(post: any): Promise<PostRow> {
  const supabase = getDbClient();
  const authorUid = post.authorUid || post.author_uid || post.authorId || post.author_id || 'u-system';
  const payload = {
    id: String(post.id || `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    author_uid: authorUid,                            // FK → auth.users (required)
    author_id: authorUid,                             // Legacy alias column
    author_name: post.authorName || post.author_name || post.author || 'FR8X Member',
    author_company: post.authorCompany || post.author_company || post.company || 'Enterprise',
    title: post.title || null,
    author_avatar: post.authorAvatar || post.author_avatar || null,
    content: post.content || post.text || '',
    media_url: post.mediaUrl || post.media_url || null,
    media_type: post.mediaType || post.media_type || null,
    tags: Array.isArray(post.tags) ? post.tags : [],
    likes_count: Number(post.likesCount || post.likes_count || post.likes) || 0,
    comments_count: Number(post.commentsCount || post.comments_count || post.comments) || 0,
    is_published: post.isPublished !== false && post.status !== 'hidden' && post.isHidden !== true,
    visibility: ['private', 'restricted'].includes(String(post.visibility || '').toLowerCase()) ? String(post.visibility).toLowerCase() : 'public',
    visible_to: String(post.visibility || '').toLowerCase() === 'restricted' && Array.isArray(post.visibleTo ?? post.visible_to)
      ? (post.visibleTo ?? post.visible_to).filter((uid: unknown): uid is string => typeof uid === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uid))
      : [],
    updated_at: new Date().toISOString(),
  };

  let payloadToSave: Record<string, unknown> = payload;
  let { data, error } = await supabase
    .from('posts')
    .upsert(payloadToSave, { onConflict: 'id' })
    .select()
    .single();

  if (
    error &&
    (error.message?.includes('is_published') ||
      error.message?.includes('title') ||
      error.message?.includes('visibility') ||
      error.message?.includes('visible_to'))
  ) {
    const {
      is_published: _published,
      title: _title,
      visibility: _visibility,
      visible_to: _visibleTo,
      ...payloadWithoutCompatibilityColumns
    } = payload;
    payloadToSave = payloadWithoutCompatibilityColumns;
    const fallback = await supabase
      .from('posts')
      .upsert(payloadToSave, { onConflict: 'id' })
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('[lib/db/posts] savePost error:', error.message);
    throw new Error(`Failed to save post: ${error.message}`);
  }
  return data;
}

export async function deletePost(id: string | number): Promise<boolean> {
  const supabase = getDbClient();
  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', String(id));

  if (error) {
    console.error('[lib/db/posts] deletePost error:', error.message);
    throw new Error(`Failed to delete post: ${error.message}`);
  }
  return true;
}
