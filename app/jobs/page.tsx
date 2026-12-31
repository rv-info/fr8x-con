'use client';

import React, { useState } from 'react';
import { useData } from '@/lib/context/DataContext';
import { useAuth } from '@/lib/context/AuthContext';
import { useToast } from '@/lib/context/ToastContext';
import { Modal } from '@/components/ui/Modal';
import { SkeletonScreen } from '@/components/ui/SkeletonScreen';
import { EmptyState } from '@/components/ui/EmptyState';
import { GoldenTick } from '@/components/ui/GoldenTick';
import { LocalTimeBadge } from '@/components/ui/LocalTimeBadge';
import { JobCreateModal } from '@/components/jobs/JobCreateModal';
import { JobDetailsModal } from '@/components/jobs/JobDetailsModal';
import { JobPost } from '@/lib/types';
import {
  Briefcase,
  Plus,
  Search,
  MapPin,
  Clock,
  Building2,
  ChevronRight,
  X,
  Mail,
  Filter,
  DollarSign,
  Users,
  Calendar,
  Tag,
  Trash2,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Send,
  FileText,
  Phone,
  UserCheck,
  Eye,
  Check,
} from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { PaymentCheckoutModal } from '@/components/ui/PaymentCheckoutModal';
import { getStoredPlatformConfig, isFeatureFreeForUser } from '@/lib/platform-config';

export interface JobApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  candidateUid: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  experience: string;
  currentRole?: string;
  resumeUrl?: string;
  coverNote?: string;
  status: 'Under Review' | 'Shortlisted' | 'Interview Scheduled' | 'Rejected' | 'Hired';
  appliedAt: string;
}

export default function JobsPage() {
  const { jobs, addJob, deleteJob, isHydrated } = useData();
  const { user } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<'all' | 'mine'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterLocation, setFilterLocation] = useState('');

  const [selectedJob, setSelectedJob] = useState<JobPost | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPaymentCheckout, setShowPaymentCheckout] = useState(false);
  const [pendingJobData, setPendingJobData] = useState<any>(null);

  // Application and Recruiter management state
  const [jobApplications, setJobApplications] = useState<JobApplication[]>([]);
  const [applyingJob, setApplyingJob] = useState<JobPost | null>(null);
  const [managingJobApps, setManagingJobApps] = useState<JobPost | null>(null);

  // Application form fields
  const [appName, setAppName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appExp, setAppExp] = useState('3–5 yrs experience');
  const [appRole, setAppRole] = useState('');
  const [appResume, setAppResume] = useState('');
  const [appNote, setAppNote] = useState('');
  const [isSubmittingApp, setIsSubmittingApp] = useState(false);

  // Load applications from authoritative Supabase API on mount
  React.useEffect(() => {
    let active = true;
    const activeUid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
    fetch('/api/jobs/applications', {
      credentials: 'include',
      headers: activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success && Array.isArray(data.applications)) {
          setJobApplications(data.applications);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const openApplyModal = (job: JobPost) => {
    setApplyingJob(job);
    setAppName(user.displayName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || '');
    setAppEmail(user.email || '');
    setAppPhone((user as any).phone || '');
    setAppRole(user.designation || '');
    setAppResume('');
    setAppNote('');
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingJob) return;

    if (!appName.trim() && !appEmail.trim() && !appPhone.trim() && !appNote.trim() && !appResume.trim()) {
      toast('Please enter at least one application detail before submitting.');
      return;
    }

    const missingFields: string[] = [];
    if (!appName.trim()) missingFields.push('Full Name');
    if (!appEmail.trim()) missingFields.push('Email');
    if (!appPhone.trim()) missingFields.push('Phone');
    if (!appResume.trim()) missingFields.push('Resume URL');

    // Duplicate application check
    const isDuplicate = jobApplications.some(
      (a) =>
        a.jobId === applyingJob.id &&
        (a.candidateUid === user.uid ||
          (appEmail.trim() && a.candidateEmail.toLowerCase() === appEmail.trim().toLowerCase()))
    );
    if (isDuplicate) {
      toast('⚠️ You have already submitted an application for this position.');
      return;
    }

    setIsSubmittingApp(true);
    const newApp: JobApplication = {
      id: `app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      jobId: applyingJob.id,
      jobTitle: applyingJob.title,
      companyName: applyingJob.company,
      candidateUid: user.uid,
      candidateName: appName.trim() || user.displayName || 'Applicant',
      candidateEmail: appEmail.trim(),
      candidatePhone: appPhone.trim(),
      experience: appExp.trim(),
      currentRole: appRole.trim(),
      resumeUrl: appResume.trim() || undefined,
      coverNote: appNote.trim(),
      status: 'Under Review',
      appliedAt: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    };

    try {
      const activeUid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      const res = await fetch('/api/jobs/applications', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify(newApp),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast(`Failed to submit application: ${data?.error || 'Database error'}`);
        setIsSubmittingApp(false);
        return;
      }

      const savedApp = { ...newApp, ...(data.application || {}), jobTitle: applyingJob.title, companyName: applyingJob.company };
      setJobApplications((prev) => [savedApp, ...prev]);
      setApplyingJob(null);
      if (missingFields.length > 0) {
        toast(`Application saved with incomplete optional fields: ${missingFields.join(', ')}.`);
      } else {
        toast(`🎉 Application successfully submitted to ${applyingJob.company}!`);
      }
    } catch (err: any) {
      toast(`Failed to submit application: ${err?.message || 'Network error'}`);
    } finally {
      setIsSubmittingApp(false);
    }
  };

  const handleUpdateAppStatus = async (appId: string, newStatus: JobApplication['status']) => {
    const prevApps = jobApplications;
    setJobApplications((prev) => prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a)));
    try {
      const activeUid = user?.uid || (typeof window !== 'undefined' ? localStorage.getItem('fr8x_active_user_uid') : null);
      const res = await fetch('/api/jobs/applications', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(activeUid ? { 'x-fr8x-user-uid': activeUid, 'x-fr8x-session': activeUid } : {}),
        },
        body: JSON.stringify({ id: appId, status: newStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setJobApplications(prevApps);
        toast(`Failed to update status: ${data?.error || 'Database error'}`);
        return;
      }
      toast(`Candidate application status updated to '${newStatus}'.`);
    } catch (err: any) {
      setJobApplications(prevApps);
      toast(`Failed to update status: ${err?.message || 'Network error'}`);
    }
  };

  // Job create form state
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState(user.company);
  const [newLocation, setNewLocation] = useState(`${user.city}, ${user.country} · On-site`);
  const [newType, setNewType] = useState('Full-time');
  const [newExp, setNewExp] = useState('3–5 yrs experience');
  const [newPkg, setNewPkg] = useState('');
  const [newReq, setNewReq] = useState('');
  const [newResp, setNewResp] = useState('');
  const [newQual, setNewQual] = useState('');
  const [newClosing, setNewClosing] = useState('');
  const [newSkills, setNewSkills] = useState('');
  const [jobDurationDays, setJobDurationDays] = useState<number>(2);
  const [autoRenewJob, setAutoRenewJob] = useState<boolean>(true);

  // Job pricing calculation: 2 days = ₹300, each additional day = ₹180
  const calculateJobPostingCost = (days: number) => {
    if (days <= 2) return 300;
    return 300 + (days - 2) * 180;
  };
  const currentJobCost = calculateJobPostingCost(jobDurationDays);

  const jobTypes = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'];
  const locations = [...new Set(jobs.map((j) => j.location.split('·')[0].trim()))].slice(0, 6);

  const filteredJobs = jobs.filter((j) => {
    // Commercial regulation:
    // Only jobs with confirmed payment or promotional waiver are publicly visible.
    // Unverified / pending payment jobs are strictly restricted to the poster himself.
    const isPaidOrWaived = j.paymentStatus === 'paid' || j.paymentStatus === 'waived_promotional' || j.paymentStatus === undefined;
    const isCreator = j.posterUid === user.uid;

    if (!isPaidOrWaived && !isCreator) {
      return false;
    }

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      j.title.toLowerCase().includes(q) ||
      j.company.toLowerCase().includes(q) ||
      j.location.toLowerCase().includes(q) ||
      (j.requirements || '').toLowerCase().includes(q) ||
      (Array.isArray(j.skills) ? j.skills.join(' ') : typeof j.skills === 'string' ? j.skills : '').toLowerCase().includes(q);

    const matchesTab = activeTab === 'all' || j.posterUid === user.uid;
    const matchesType = !filterType || j.employmentType === filterType;
    const matchesLocation = !filterLocation || j.location.toLowerCase().includes(filterLocation.toLowerCase());

    return matchesSearch && matchesTab && matchesType && matchesLocation;
  });

  const resetJobForm = () => {
    setNewTitle('');
    setNewReq('');
    setNewResp('');
    setNewQual('');
    setNewSkills('');
    setNewClosing('');
    setPendingJobData(null);
  };

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() && !newReq.trim() && !newResp.trim() && !newQual.trim() && !newPkg.trim()) {
      toast('Please enter at least one job detail before saving.');
      return;
    }

    const missingFields: string[] = [];
    if (!newTitle.trim()) missingFields.push('Job Title');
    if (!newReq.trim()) missingFields.push('Requirements');
    if (!newPkg.trim()) missingFields.push('Salary / Package');
    if (!newClosing.trim()) missingFields.push('Closing Date');

    const payload = {
      title: newTitle.trim() || 'Logistics Opportunity',
      company: newCompany.trim() || user.company,
      location: newLocation.trim(),
      employmentType: newType as any,
      experience: newExp.trim(),
      packageDetails: newPkg.trim(),
      requirements: newReq.trim(),
      responsibilities: newResp.trim(),
      qualifications: newQual.trim(),
      skills: newSkills.split(',').map((s) => s.trim()).filter(Boolean),
      closingDate: newClosing,
      posterEmail: user.email,
      showEmailPublicly: false,
      posterTimezone: user.timezone,
    };

    const config = getStoredPlatformConfig();
    const isFree = isFeatureFreeForUser(config, 'JOB_POSTING', user.uid);

    if (isFree) {
      addJob({
        ...payload,
        paymentStatus: 'waived_promotional',
        paidAmount: 0,
        status: 'active',
      });
      setShowCreateModal(false);
      resetJobForm();
      if (missingFields.length > 0) {
        toast(`Job saved with incomplete optional fields: ${missingFields.join(', ')}.`);
      }
      return;
    }

    // Require commercial checkout
    setPendingJobData(payload);
    setShowPaymentCheckout(true);
  };

  const myJobs = jobs.filter((j) => j.posterUid === user.uid);

  return (
    <div>
      {/* Job Detail Modal with Phase 2.4 Contact Actions */}
      {selectedJob && (
        <JobDetailsModal
          isOpen={!!selectedJob}
          onClose={() => setSelectedJob(null)}
          job={selectedJob}
          hasApplied={jobApplications.some(
            (a) =>
              a.jobId === selectedJob.id &&
              (a.candidateUid === user.uid ||
                a.candidateEmail.toLowerCase() === (user.email || '').toLowerCase())
          )}
          applicationCount={jobApplications.filter((a) => a.jobId === selectedJob.id).length}
          onManageApplications={(job) => {
            setManagingJobApps(job);
          }}
          onApply={(job) => {
            openApplyModal(job);
          }}
        />
      )}

      {/* Candidate Apply Now Modal */}
      {applyingJob && (
        <Modal
          isOpen={!!applyingJob}
          onClose={() => setApplyingJob(null)}
          title={`Apply for ${applyingJob.title}`}
          maxWidth="560px"
        >
          <form noValidate onSubmit={handleApplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ background: 'var(--surface-secondary, #F9FAFB)', border: '1px solid var(--line)', borderRadius: '8px', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <UserAvatar name={applyingJob.postedBy} companyName={applyingJob.company} size={36} />
              <div>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)', display: 'block' }}>{applyingJob.title}</b>
                <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>{applyingJob.company} · {applyingJob.location}</small>
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Full Name</label>
                <input
                  className="input"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="e.g. Rajat Kumar Rai"
                />
              </div>
              <div className="field">
                <label>Corporate / Contact Email</label>
                <input
                  className="input"
                  type="email"
                  value={appEmail}
                  onChange={(e) => setAppEmail(e.target.value)}
                  placeholder="candidate@company.com"
                />
              </div>
            </div>

            <div className="grid g2">
              <div className="field">
                <label>Contact Phone</label>
                <input
                  className="input"
                  value={appPhone}
                  onChange={(e) => setAppPhone(e.target.value)}
                  placeholder="+91 9876543210"
                />
              </div>
              <div className="field">
                <label>Total Experience</label>
                <input
                  className="input"
                  value={appExp}
                  onChange={(e) => setAppExp(e.target.value)}
                  placeholder="e.g. 5+ years"
                />
              </div>
            </div>

            <div className="field">
              <label>Current Company &amp; Designation</label>
              <input
                className="input"
                value={appRole}
                onChange={(e) => setAppRole(e.target.value)}
                placeholder="e.g. Senior Freight Forwarder at Blue Freight"
              />
            </div>

            <div className="field">
              <label>Resume / CV Link (or Portfolio URL)</label>
              <input
                className="input"
                value={appResume}
                onChange={(e) => setAppResume(e.target.value)}
                placeholder="https://drive.google.com/your-resume or LinkedIn"
              />
            </div>

            <div className="field">
              <label>Cover Note for Recruiter</label>
              <textarea
                className="input"
                rows={3}
                value={appNote}
                onChange={(e) => setAppNote(e.target.value)}
                placeholder="Briefly highlight your logistics experience, trade lanes handled, and why you are a good fit…"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn secondary" onClick={() => setApplyingJob(null)}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={isSubmittingApp}>
                <Send size={13} />
                <span>Submit Application</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Recruiter Applications Management Modal */}
      {managingJobApps && (
        <Modal
          isOpen={!!managingJobApps}
          onClose={() => setManagingJobApps(null)}
          title={`Candidate Applications · ${managingJobApps.title}`}
          maxWidth="680px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--surface-secondary, #F9FAFB)', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--line)' }}>
              <div>
                <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)', display: 'block' }}>{managingJobApps.title}</b>
                <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>Posted by your organization on {managingJobApps.postedDate}</small>
              </div>
              <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>
                {jobApplications.filter((a) => a.jobId === managingJobApps.id).length} Applicants
              </span>
            </div>

            {jobApplications.filter((a) => a.jobId === managingJobApps.id).length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--mut)' }}>
                <Users size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
                <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', margin: 0, fontWeight: 600 }}>No applications submitted yet.</p>
                <small style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>Your job opening is actively broadcast to freight network members.</small>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '420px', overflowY: 'auto' }}>
                {jobApplications.filter((a) => a.jobId === managingJobApps.id).map((app) => (
                  <div
                    key={app.id}
                    style={{
                      border: '1px solid var(--line)',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      background: 'var(--surface-primary, #FFFFFF)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <UserAvatar name={app.candidateName} size={34} />
                        <div>
                          <b style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink)', display: 'block' }}>{app.candidateName}</b>
                          <small style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)' }}>{app.currentRole || 'Logistics Candidate'} · Exp: {app.experience}</small>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <select
                          className="input"
                          style={{ fontSize: 'var(--fr8x-font-size, 13px)', padding: '3px 8px', height: '28px' }}
                          value={app.status}
                          onChange={(e) => handleUpdateAppStatus(app.id, e.target.value as any)}
                        >
                          <option value="Under Review">Under Review</option>
                          <option value="Shortlisted">Shortlisted</option>
                          <option value="Interview Scheduled">Interview Scheduled</option>
                          <option value="Hired">Hired</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </div>
                    </div>

                    {app.coverNote && (
                      <p style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--ink-secondary)', margin: 0, background: 'var(--surface-secondary, #F9FAFB)', padding: '6px 10px', borderRadius: '5px' }}>
                        &ldquo;{app.coverNote}&rdquo;
                      </p>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle, #E5E7EB)', paddingTop: '6px', fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--mut)', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        <a href={`mailto:${app.candidateEmail}`} style={{ color: 'var(--brand)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
                          <Mail size={11} /> {app.candidateEmail}
                        </a>
                        <a href={`tel:${app.candidatePhone}`} style={{ color: 'var(--ink-secondary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <Phone size={11} /> {app.candidatePhone}
                        </a>
                      </div>
                      {app.resumeUrl && (
                        <a
                          href={app.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn secondary sm"
                          style={{ padding: '2px 8px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                        >
                          <FileText size={11} /> View Resume
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Create Job Modal with Mandatory Contact & Application Channels */}
      <JobCreateModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
      />

      {/* Header */}
      <div className="head">
        <div>
          <h1>Jobs Board</h1>
          <p>Professional logistics and freight trade career opportunities across the FR8X network</p>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={14} /> Post a Job
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid g4" style={{ marginBottom: '16px' }}>
        {[
          { label: 'Total Jobs', value: jobs.length, color: '#1168d7' },
          { label: 'Active Listings', value: jobs.filter(j => j.status === 'active').length, color: '#059669' },
          { label: 'My Posted', value: myJobs.length, color: '#7c3aed' },
          { label: 'Companies Hiring', value: new Set(jobs.map(j => j.company)).size, color: '#d97706' },
        ].map((stat) => (
          <div key={stat.label} className="metric">
            <small>{stat.label}</small>
            <b style={{ color: stat.color }}>{stat.value}</b>
          </div>
        ))}
      </div>

      {/* Tabs + Search + Filter Row */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap' }}>
        <div className="tabs">
          <button className={activeTab === 'all' ? 'on' : ''} onClick={() => setActiveTab('all')}>
            All Jobs ({jobs.length})
          </button>
          <button className={activeTab === 'mine' ? 'on' : ''} onClick={() => setActiveTab('mine')}>
            My Posted ({myJobs.length})
          </button>
        </div>

        <div className="jobs-filter-controls" style={{ display: 'flex', gap: '8px', flex: '1 1 280px', minWidth: 0, flexWrap: 'wrap' }}>
          <div className="search-icon-wrap" style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 220px', width: '100%', padding: '0 10px', height: '34px', border: '1px solid var(--border-default, #CBD5E1)', borderRadius: '6px', background: 'var(--surface-primary, #FFFFFF)', boxSizing: 'border-box' }}>
            <Search size={13} style={{ color: 'var(--mut)', flexShrink: 0 }} aria-hidden="true" />
            <input
              className="search-input-field"
              style={{ flex: 1, minWidth: 0, height: '100%', padding: 0, border: 'none', background: 'transparent', outline: 'none' }}
              placeholder="Search jobs, companies, skills…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select className="input" style={{ flex: '1 1 130px', minWidth: 0 }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">All Types</option>
            {jobTypes.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select className="input" style={{ flex: '1 1 150px', minWidth: 0 }} value={filterLocation} onChange={(e) => setFilterLocation(e.target.value)}>
            <option value="">All Locations</option>
            {locations.map((l) => <option key={l}>{l}</option>)}
          </select>
          {(searchQuery || filterType || filterLocation) && (
            <button className="btn secondary sm" onClick={() => { setSearchQuery(''); setFilterType(''); setFilterLocation(''); }}>
              <X size={12} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Jobs Grid with Progressive Skeleton Loading (Principle 1 & 2) */}
      {!isHydrated ? (
        <div style={{ padding: '8px 0' }}>
          <SkeletonScreen type="card" count={3} label="Loading logistics job listings…" />
        </div>
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase size={32} />}
          title={searchQuery ? `No jobs matching "${searchQuery}"` : 'No job postings found'}
          description={searchQuery ? 'Try clearing your search term or selecting another location.' : 'Be the first freight company to post an opening for logistics talent.'}
          actionLabel="Post a Job"
          onAction={() => setShowCreateModal(true)}
        />
      ) : (
        <div className="jobs-grid">
          {filteredJobs.map((job) => (
            <div key={job.id} className="job-card">
              <div className="job-card-head">
                <UserAvatar
                  name={job.postedBy}
                  companyName={job.company}
                  size={42}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b className="job-card-title">{job.title}</b>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: 'var(--brand)', fontWeight: 700 }}>{job.company}</span>
                    <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <ShieldCheck size={9} /> Verified
                    </span>
                    {job.posterUid === user.uid && (
                      <span className="badge blue" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>My Post</span>
                    )}
                    {job.posterUid === user.uid && job.paymentStatus === 'pending_verification' && (
                      <span className="badge amber" style={{ fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Clock size={9} /> Pending Verification {job.paymentReference ? `· ${job.paymentReference}` : ''}
                      </span>
                    )}
                    {job.posterUid === user.uid && job.paymentStatus === 'paid' && (
                      <span className="badge green" style={{ fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <CheckCircle2 size={9} /> Paid &amp; Active (₹{job.paidAmount || 300})
                      </span>
                    )}
                    {job.posterUid === user.uid && job.paymentStatus === 'waived_promotional' && (
                      <span className="badge purple" style={{ fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <Sparkles size={9} /> Promotional Free
                      </span>
                    )}
                    {job.posterUid === user.uid && job.paymentStatus === 'unpaid' && (
                      <span className="badge red" style={{ fontSize: 'var(--fr8x-font-size, 13px)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <AlertTriangle size={9} /> Unpaid · Inactive
                      </span>
                    )}
                  </div>
                </div>
                {job.posterUid === user.uid && (
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteJob(job.id); }}
                    className="btn danger sm icon"
                    title="Remove job posting"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>

              <div className="job-card-meta">
                <span><MapPin size={11} /> {job.location}</span>
                <span><Briefcase size={11} /> {job.employmentType}</span>
                <span><Users size={11} /> {job.experience}</span>
                {job.closingDate && <span><Calendar size={11} /> Closes {job.closingDate}</span>}
              </div>

              {job.packageDetails && (
                <div style={{ color: 'var(--green)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, padding: '4px 0' }}>
                  {job.packageDetails}
                </div>
              )}

              {(() => {
                const sList = Array.isArray(job.skills)
                  ? job.skills
                  : typeof job.skills === 'string'
                    ? (job.skills as string).split(',').map((s) => s.trim()).filter(Boolean)
                    : [];
                if (sList.length === 0) return null;
                return (
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '4px' }}>
                    {sList.slice(0, 4).map((s) => (
                      <span key={s} className="badge grey" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>{s}</span>
                    ))}
                    {sList.length > 4 && (
                      <span className="badge grey" style={{ fontSize: 'var(--fr8x-font-size, 13px)' }}>+{sList.length - 4}</span>
                    )}
                  </div>
                );
              })()}

              <div className="job-card-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--line-light, #edf2f7)', paddingTop: '8px', marginTop: '6px' }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <small style={{ color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 13px)' }}>
                    Posted {job.postedDate}
                  </small>
                  {jobApplications.filter((a) => a.jobId === job.id).length > 0 && (
                    <small style={{ color: 'var(--brand)', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 }}>
                      {jobApplications.filter((a) => a.jobId === job.id).length} applicant{jobApplications.filter((a) => a.jobId === job.id).length === 1 ? '' : 's'}
                    </small>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  {job.posterUid === user.uid && (
                    <button
                      type="button"
                      className="btn secondary sm"
                      style={{ padding: '3px 8px', fontSize: 'var(--fr8x-font-size, 13px)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      onClick={() => setManagingJobApps(job)}
                      title="Manage candidate applications"
                    >
                      <Users size={11} /> Apps ({jobApplications.filter((a) => a.jobId === job.id).length})
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn primary sm"
                    style={{ fontWeight: 700, padding: '4px 12px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: 'var(--fr8x-font-size, 13px)' }}
                    onClick={() => setSelectedJob(job)}
                  >
                    <Eye size={12} /> SHOW JOB
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Commercial Payment Checkout Modal */}
      {showPaymentCheckout && pendingJobData && (
        <PaymentCheckoutModal
          isOpen={showPaymentCheckout}
          onClose={() => setShowPaymentCheckout(false)}
          itemType="job"
          itemTitle={pendingJobData.title}
          amount={currentJobCost}
          onPaymentSuccess={(details) => {
            const isLive = details.paymentStatus === 'paid' || details.paymentStatus === 'waived_promotional';
            addJob({
              ...pendingJobData,
              paymentStatus: details.paymentStatus,
              paidAmount: details.paidAmount,
              paymentMethod: details.paymentMethod,
              paymentReference: details.paymentReference,
              status: isLive ? 'active' : 'pending',
            });
            setShowPaymentCheckout(false);
            setShowCreateModal(false);
            resetJobForm();
          }}
        />
      )}
    </div>
  );
}
