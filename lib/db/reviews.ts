/**
 * lib/db/reviews.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase PostgreSQL Database Module for Company Ratings & Reviews.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getDbClient } from '@/lib/supabase/server';
import { CompanyReview } from '@/lib/types';
import { ReviewRow } from '@/lib/supabase/types';

export async function getReviews(companyId?: string, limit = 50): Promise<ReviewRow[]> {
  const supabase = getDbClient();
  let query = supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(Math.trunc(limit), 1), 100));
  if (companyId) query = query.eq('target_company_id', companyId);
  const { data, error } = await query;

  if (error) {
    console.error('[lib/db/reviews] getReviews error:', error.message);
    throw new Error(`Failed to get reviews: ${error.message}`);
  }
  return data || [];
}

export async function mapReviewRowsToCompanyDirectory(rows: ReviewRow[]): Promise<CompanyReview[]> {
  if (rows.length === 0) return [];
  const supabase = getDbClient();
  const companyIds = Array.from(new Set(rows.map((row) => row.target_company_id).filter(Boolean)));
  const { data: companies, error } = companyIds.length
    ? await supabase.from('companies').select('id,name,legal_name,city,country').in('id', companyIds.slice(0, 100)).limit(100)
    : { data: [], error: null };
  if (error) throw new Error(`Failed to resolve review companies: ${error.message}`);

  type ReviewCompany = { id: string; name: string | null; legal_name: string | null; city: string | null; country: string | null };
  const companyById = new Map<string, ReviewCompany>();
  for (const company of companies || []) companyById.set(company.id, company);
  const grouped = new Map<string, ReviewRow[]>();
  for (const row of rows) {
    const rowAny = row as any;
    const key = row.target_company_id || rowAny.company_name || rowAny.metadata?.companyName || row.id || 'unknown-company';
    const bucket = grouped.get(key) || [];
    bucket.push(row);
    grouped.set(key, bucket);
  }

  return Array.from(grouped.entries()).map(([groupKey, companyRows]) => {
    const firstRow = companyRows[0] as any;
    const company = firstRow.target_company_id ? companyById.get(firstRow.target_company_id) : undefined;
    const ratings = companyRows.map((row) => Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 0))));
    const totalReviews = ratings.length;
    const ratingAverage = totalReviews ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / totalReviews).toFixed(1)) : 0;
    const starDistribution = [5, 4, 3, 2, 1].map((star) => ratings.filter((rating) => rating === star).length) as [number, number, number, number, number];
    const companyName = company?.name || company?.legal_name || firstRow.company_name || firstRow.metadata?.companyName || groupKey;
    const location = [company?.city, company?.country].filter(Boolean).join(', ') || firstRow.location || firstRow.metadata?.location || 'Global';
    return {
      id: firstRow.target_company_id || firstRow.metadata?.companyDocId || groupKey,
      companyName,
      location,
      ratingAverage,
      totalReviews,
      starDistribution,
      recentReviews: companyRows.map((row) => ({
        id: row.id,
        author: row.reviewer_name || row.reviewer_company || 'FR8X Member',
        authorUid: row.reviewer_id || undefined,
        rating: Number(row.rating) || 0,
        text: row.comment || '',
        date: row.created_at,
        verified: false,
      })),
    };
  });
}

export async function getReviewById(id: string): Promise<ReviewRow | null> {
  const supabase = getDbClient();
  const { data, error } = await supabase.from('reviews').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Failed to get review by id: ${error.message}`);
  return data;
}

export async function saveReview(review: any): Promise<ReviewRow> {
  const supabase = getDbClient();
  const latestRemark = Array.isArray(review.recentReviews) && review.recentReviews.length > 0
    ? review.recentReviews[0]
    : null;

  const rawTargetCompanyId = review.targetCompanyId || review.target_company_id || null;
  let validTargetCompanyId: string | null = null;
  if (rawTargetCompanyId) {
    const { data: comp } = await supabase
      .from('companies')
      .select('id')
      .eq('id', String(rawTargetCompanyId))
      .maybeSingle();
    if (comp?.id) validTargetCompanyId = comp.id;
  }

  const companyName = review.companyName || review.company_name || null;
  const location = review.location || null;
  const recordId = latestRemark?.id || review.id || `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ratingVal = Number(latestRemark?.rating ?? review.rating);
  const clampedRating = Number.isFinite(ratingVal) ? Math.max(1, Math.min(5, Math.round(ratingVal))) : 5;
  const commentText = latestRemark?.text ?? review.comment ?? '';

  const payload: Record<string, any> = {
    id: String(recordId),
    target_company_id: validTargetCompanyId,
    reviewer_id: latestRemark?.authorUid || review.reviewerUid || review.reviewer_uid || review.reviewerId || review.reviewer_id || null,
    reviewer_name: latestRemark?.author || review.reviewerName || review.reviewer_name || 'FR8X Member',
    reviewer_company: review.reviewerCompany || review.reviewer_company || null,
    rating: clampedRating,
    comment: commentText,
    company_name: companyName,
    location,
    metadata: {
      companyName,
      location,
      companyDocId: review.id || null,
    },
  };

  let { data, error } = await supabase
    .from('reviews')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error && (error.message?.includes('company_name') || error.message?.includes('location') || error.message?.includes('metadata'))) {
    const { company_name: _cn, location: _loc, metadata: _meta, ...basePayload } = payload;
    const fallback = await supabase
      .from('reviews')
      .upsert(basePayload, { onConflict: 'id' })
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('[lib/db/reviews] saveReview error:', error.message);
    throw new Error(`Failed to save review: ${error.message}`);
  }
  return data;
}
