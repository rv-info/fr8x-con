/**
 * lib/db/jobs.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Authoritative Supabase PostgreSQL Database Module for Logistics Jobs.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getDbClient } from '@/lib/supabase/server';
import { JobRow } from '@/lib/supabase/types';
import { normalizeCompanyName } from '@/lib/company-identity';

export interface ContactEmailItem {
  email: string;
  label?: string;
  isPrimary?: boolean;
}

export function packJobDescription(job: any): string {
  const envelope = {
    text: job.description || '',
    category: job.category || '',
    vacancies: job.vacancies || 1,
    contactPerson: job.contactPerson || '',
    contactDesignation: job.contactDesignation || '',
    companyWebsite: job.companyWebsite || '',
    whatsappNumber: job.whatsappNumber || '',
    posterEmail: job.posterEmail || '',
    contactEmails: job.contactEmails || [],
    contactPhone: job.contactPhone || '',
    hasWhatsApp: Boolean(job.hasWhatsApp),
    applicationInstructions: job.applicationInstructions || '',
    applicationMethod: job.applicationMethod || 'both',
    experience: job.experience || '',
    skills: job.skills || [],
    closingDate: job.closingDate || '',
    packageDetails: job.packageDetails || job.salaryRange || job.salary_range || '',
    responsibilities: job.responsibilities || '',
    qualifications: job.qualifications || '',
    tariffDuration: job.tariffDuration || 2,
    isAutoRenew: Boolean(job.isAutoRenew),
    postedBy: job.postedBy || '',
    postedByUid: job.postedByUid || job.posterUid || '',
    postedDate: job.postedDate || '',
    paymentStatus: job.paymentStatus || 'unpaid',
    paidAmount: job.paidAmount || 0,
  };
  return JSON.stringify(envelope);
}

export function unpackJobData(row: any): any {
  if (!row) return row;
  let parsedDesc = row.description;
  let extraMeta: any = {};
  if (row.description && typeof row.description === 'string' && row.description.trim().startsWith('{')) {
    try {
      extraMeta = JSON.parse(row.description);
      parsedDesc = extraMeta.text || '';
    } catch {}
  }

  return {
    ...row,
    ...extraMeta,
    id: row.id,
    title: row.title,
    company: normalizeCompanyName(row.company_name, extraMeta.company),
    companyId: row.company_id || extraMeta.companyId || null,
    location: row.location || 'Pan-India',
    employmentType: row.job_type || extraMeta.employmentType || 'Full-time',
    category: extraMeta.category || 'Ocean Freight & Logistics',
    vacancies: extraMeta.vacancies || 1,
    contactPerson: extraMeta.contactPerson || '',
    contactDesignation: extraMeta.contactDesignation || '',
    companyWebsite: extraMeta.companyWebsite || '',
    whatsappNumber: extraMeta.whatsappNumber || extraMeta.contactPhone || '',
    description: parsedDesc || '',
    requirements: row.requirements || extraMeta.requirements || '',
    packageDetails: row.salary_range || extraMeta.packageDetails || '',
    status: row.status || 'active',
    posterEmail: extraMeta.posterEmail || '',
    contactEmails: extraMeta.contactEmails || (extraMeta.posterEmail ? [{ email: extraMeta.posterEmail, label: 'Primary Recruiter', isPrimary: true }] : []),
    contactPhone: extraMeta.contactPhone || '',
    hasWhatsApp: Boolean(extraMeta.hasWhatsApp),
    applicationInstructions: extraMeta.applicationInstructions || '',
    applicationMethod: extraMeta.applicationMethod || 'both',
    experience: extraMeta.experience || '',
    skills: extraMeta.skills || [],
    closingDate: extraMeta.closingDate || '',
    responsibilities: extraMeta.responsibilities || '',
    qualifications: extraMeta.qualifications || '',
    postedBy: extraMeta.postedBy || row.company_name || 'Enterprise Recruiter',
    postedByUid: extraMeta.postedByUid || null,
    postedDate: extraMeta.postedDate || (row.created_at ? new Date(row.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''),
    paymentStatus: extraMeta.paymentStatus || (row.status === 'active' ? 'paid' : 'unpaid'),
    paidAmount: extraMeta.paidAmount || 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function getJobs(): Promise<any[]> {
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('[lib/db/jobs] getJobs error:', error.message);
    throw new Error(`Failed to get jobs: ${error.message}`);
  }
  return (data || []).map(unpackJobData);
}

export async function getJobById(id: string): Promise<any | null> {
  const supabase = getDbClient();
  const { data, error } = await supabase.from('jobs').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Failed to get job: ${error.message}`);
  return data ? unpackJobData(data) : null;
}

export async function saveJob(job: any): Promise<any> {
  const supabase = getDbClient();
  const packedDescription = packJobDescription(job);
  const rawCompanyId = job.companyId || job.company_id || null;
  let validCompanyId: string | null = null;
  if (rawCompanyId) {
    const { data: comp } = await supabase
      .from('companies')
      .select('id')
      .eq('id', String(rawCompanyId))
      .maybeSingle();
    if (comp?.id) validCompanyId = comp.id;
  }

  const rawPostedByUid = job.postedByUid || job.posterUid || job.posted_by_uid || null;
  const validPostedByUid = typeof rawPostedByUid === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawPostedByUid)
    ? rawPostedByUid
    : null;

  const payload: Record<string, any> = {
    id: job.id || `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: job.title || 'Logistics Opportunity',
    company_id: validCompanyId,
    company_name: normalizeCompanyName(job.companyName, job.company_name, job.company),
    location: job.location || null,
    job_type: job.jobType || job.job_type || job.employmentType || 'Full-time',
    description: packedDescription,
    requirements: job.requirements || null,
    salary_range: job.salaryRange || job.salary_range || job.packageDetails || null,
    status: job.status || 'active',
    posted_by_uid: validPostedByUid,
    updated_at: new Date().toISOString(),
  };

  let { data, error } = await supabase
    .from('jobs')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error && error.message?.includes('posted_by_uid')) {
    const { posted_by_uid: _pbu, ...fallbackPayload } = payload;
    const fallback = await supabase
      .from('jobs')
      .upsert(fallbackPayload, { onConflict: 'id' })
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    console.error('[lib/db/jobs] saveJob error:', error.message);
    throw new Error(`Failed to save job: ${error.message}`);
  }
  return unpackJobData(data);
}

export async function deleteJob(id: string): Promise<boolean> {
  const supabase = getDbClient();
  const { error } = await supabase
    .from('jobs')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[lib/db/jobs] deleteJob error:', error.message);
    throw new Error(`Failed to delete job: ${error.message}`);
  }
  return true;
}

export async function getJobApplications(filter: { jobId?: string; applicantUid?: string; ownerUid?: string } = {}): Promise<any[]> {
  const supabase = getDbClient();
  let query = supabase
    .from('job_applications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (filter.jobId) {
    query = query.eq('job_id', filter.jobId);
  }
  if (filter.applicantUid) {
    query = query.eq('applicant_uid', filter.applicantUid);
  }

  const { data, error } = await query;
  if (error) {
    console.error('[lib/db/jobs] getJobApplications error:', error.message);
    throw new Error(`Failed to get job applications: ${error.message}`);
  }

  return (data || []).map((row: any) => ({
    id: row.id,
    jobId: row.job_id,
    candidateUid: row.applicant_uid || undefined,
    candidateName: row.candidate_name || 'Applicant',
    candidateEmail: row.candidate_email || '',
    candidatePhone: row.candidate_phone || '',
    experience: row.experience || '',
    currentRole: row.current_role || '',
    resumeUrl: row.resume_url || undefined,
    coverNote: row.cover_note || '',
    status: row.status || 'Under Review',
    appliedAt: row.applied_at
      ? new Date(row.applied_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : '',
  }));
}

export async function saveJobApplication(app: any): Promise<any> {
  const supabase = getDbClient();
  const rawApplicantUid = app.candidateUid || app.applicantUid || app.applicant_uid || null;
  const validApplicantUid = typeof rawApplicantUid === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawApplicantUid)
    ? rawApplicantUid
    : null;

  const payload = {
    id: String(app.id || `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
    job_id: String(app.jobId || app.job_id),
    applicant_uid: validApplicantUid,
    candidate_name: app.candidateName || app.candidate_name || null,
    candidate_email: app.candidateEmail || app.candidate_email || null,
    candidate_phone: app.candidatePhone || app.candidate_phone || null,
    experience: app.experience || null,
    current_role: app.currentRole || app.current_role || null,
    resume_url: app.resumeUrl || app.resume_url || null,
    cover_note: app.coverNote || app.cover_note || null,
    status: app.status || 'Under Review',
    applied_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('job_applications')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();

  if (error) {
    console.error('[lib/db/jobs] saveJobApplication error:', error.message);
    throw new Error(`Failed to save job application: ${error.message}`);
  }
  return {
    id: data.id,
    jobId: data.job_id,
    candidateUid: data.applicant_uid || undefined,
    candidateName: data.candidate_name || 'Applicant',
    candidateEmail: data.candidate_email || '',
    candidatePhone: data.candidate_phone || '',
    experience: data.experience || '',
    currentRole: data.current_role || '',
    resumeUrl: data.resume_url || undefined,
    coverNote: data.cover_note || '',
    status: data.status || 'Under Review',
    appliedAt: data.applied_at
      ? new Date(data.applied_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : '',
  };
}

export async function updateJobApplicationStatus(appId: string, status: string): Promise<any> {
  const supabase = getDbClient();
  const { data, error } = await supabase
    .from('job_applications')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', appId)
    .select()
    .single();

  if (error) {
    console.error('[lib/db/jobs] updateJobApplicationStatus error:', error.message);
    throw new Error(`Failed to update application status: ${error.message}`);
  }
  return data;
}
