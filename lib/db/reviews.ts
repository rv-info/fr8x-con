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
    const key = row.target_company_id || 'unknown-company';
    const bucket = grouped.get(key) || [];
    bucket.push(row);
    grouped.set(key, bucket);
  }

  return Array.from(grouped.entries()).map(([companyId, companyRows]) => {
    const company = companyById.get(companyId);
    const ratings = companyRows.map((row) => Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 0))));
    const totalReviews = ratings.length;
    const ratingAverage = totalReviews ? ratings.reduce((sum, rating) => sum + rating, 0) / totalReviews : 0;
    const starDistribution = [5, 4, 3, 2, 1].map((star) => ratings.filter((rating) => rating === star).length) as [number, number, number, number, number];
    return {
      id: companyId,
      companyName: company?.name || company?.legal_name || companyId,
      location: [company?.city, company?.country].filter(Boolean).join(', '),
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
  const payload = {
    id: review.id || `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    target_company_id: review.targetCompanyId || review.target_company_id,
    reviewer_id: review.reviewerUid || review.reviewer_uid || review.reviewerId || review.reviewer_id || null,
    reviewer_name: review.reviewerName || review.reviewer_name || 'Anonymous',
    reviewer_company: review.reviewerCompany || review.reviewer_company || null,
    rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
    comment: review.comment || '',
  };

  const { data, error } = await supabase
    .from('reviews')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('[lib/db/reviews] saveReview error:', error.message);
    throw new Error(`Failed to save review: ${error.message}`);
  }
  return data;
}
