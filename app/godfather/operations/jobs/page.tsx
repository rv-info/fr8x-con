'use client';

import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Search,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Shield,
  MapPin,
  DollarSign,
  Plus,
  X,
  Building,
  Mail,
  Calendar,
  Clock,
  Trash2,
  ExternalLink,
  Filter,
} from 'lucide-react';
import { useGodfatherData } from '@/lib/godfather/context/GodfatherDataContext';
import { useGodfatherAuth } from '@/lib/godfather/context/GodfatherAuthContext';
import { ActionConfirmModal } from '@/components/godfather/ActionConfirmModal';
import { useData } from '@/lib/context/DataContext';
import { useToast } from '@/lib/context/ToastContext';
import { EnterpriseDataTable, EnterpriseColumn } from '@/components/godfather/EnterpriseDataTable';

interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  packageDetails: string;
  status: 'active' | 'pending' | 'suspended' | 'closed';
  postedBy: string;
  posterEmail: string;
  posterKyc: boolean;
  postedDate: string;
  employmentType: 'Full-time' | 'Contract' | 'Remote';
  experience: string;
  department: string;
  description: string;
  requirements: string[];
  skills: string[];
  contactEmail: string;
  paymentStatus: 'paid' | 'pending_verification' | 'pending_payment' | 'waived_promotional' | 'unpaid';
}

const INITIAL_JOBS: JobListing[] = [];

export default function JobsModerationPage() {
  const { jobs: dataJobs } = useData();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'pending' | 'suspended'>('all');
  const [jobs, setJobs] = useState<JobListing[]>(INITIAL_JOBS);

  // Sync live user jobs from DataContext
  useEffect(() => {
    const liveMapped: JobListing[] = dataJobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      location: j.location,
      packageDetails: j.packageDetails || '',
      status: j.status === 'active' ? 'active' : j.status === 'pending' ? 'pending' : 'suspended',
      postedBy: j.postedBy || j.posterName || 'Platform User',
      posterEmail: j.posterEmail || '',
      posterKyc: Boolean((j as any).posterKyc),
      postedDate: j.postedDate || '',
      employmentType: (j.employmentType as any) || 'Full-time',
      experience: j.experience || '',
      department: (j as any).department || '',
      description: (j as any).description || j.requirements || '',
      requirements: Array.isArray(j.requirements) ? j.requirements : j.requirements ? [j.requirements] : [],
      skills: j.skills || [],
      contactEmail: j.posterEmail || '',
      paymentStatus: j.paymentStatus || 'unpaid',
    }));
    const liveIds = new Set(liveMapped.map((l) => l.id));
    setJobs([...liveMapped, ...INITIAL_JOBS.filter((ij) => !liveIds.has(ij.id))]);
  }, [dataJobs]);

  // Inspection modal state
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Create Job modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [newJobForm, setNewJobForm] = useState<Partial<JobListing>>({
    title: '',
    company: '',
    location: '',
    packageDetails: '',
    employmentType: 'Full-time',
    experience: '',
    department: '',
    description: '',
    contactEmail: '',
    skills: [],
    requirements: [],
  });

  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    actionType: string;
    targetLabel: string;
    targetId: string;
    isDestructive?: boolean;
    onConfirm: (reason: string) => void;
  } | null>(null);

  const filteredJobs = jobs.filter((job) => {
    const matchesSearch =
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.company.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.id.toLowerCase().includes(searchQuery.toLowerCase());

    if (activeTab === 'all') return matchesSearch;
    return matchesSearch && job.status === activeTab;
  });

  const handleOpenJobDetail = (job: JobListing) => {
    setSelectedJob(job);
    setIsDetailModalOpen(true);
  };

  const handleApproveJob = (job: JobListing) => {
    if (!['paid', 'waived_promotional'].includes(job.paymentStatus)) {
      toast('Payment must be verified in Payments & Reconciliation before this job can go live.');
      return;
    }
    setModalConfig({
      isOpen: true,
      title: 'Approve & Publish Freight Job Listing',
      actionType: 'JOB_LISTING_APPROVED',
      targetLabel: `${job.id} · ${job.title}`,
      targetId: job.id,
      isDestructive: false,
      onConfirm: () => {
        void (async () => {
          try {
            const response = await fetch('/api/jobs', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...job, status: 'active' }),
            });
            const result = await response.json().catch(() => null);
            if (!response.ok || !result?.success) throw new Error(result?.error || 'Could not publish this job.');
            setJobs((prev) => prev.map((item) => item.id === job.id ? { ...item, status: 'active' } : item));
            if (selectedJob?.id === job.id) setSelectedJob({ ...selectedJob, status: 'active' });
            toast('Job saved and published.');
            setModalConfig(null);
          } catch (error) {
            toast(error instanceof Error ? error.message : 'Could not publish this job.');
          }
        })();
      },
    });
  };

  const handleSuspendJob = (job: JobListing) => {
    setModalConfig({
      isOpen: true,
      title: 'Suspend / Flag Job Listing from Public Board',
      actionType: 'JOB_LISTING_SUSPENDED',
      targetLabel: `${job.id} · ${job.title}`,
      targetId: job.id,
      isDestructive: true,
      onConfirm: async () => {
        try {
          const response = await fetch('/api/jobs', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...job, status: 'suspended' }),
          });
          const result = await response.json().catch(() => null);
          if (!response.ok || !result?.success) throw new Error(result?.error || 'Could not suspend this job.');
          setJobs((prev) => prev.map((item) => item.id === job.id ? { ...item, status: 'suspended' } : item));
          if (selectedJob?.id === job.id) setSelectedJob({ ...selectedJob, status: 'suspended' });
          toast('Job suspended from the public board.');
          setModalConfig(null);
        } catch (error) {
          toast(error instanceof Error ? error.message : 'Could not suspend this job.');
        }
      },
    });
  };

  const handleDeleteJob = (job: JobListing) => {
    setModalConfig({
      isOpen: true,
      title: 'Permanently Delete Freight Job Listing',
      actionType: 'JOB_LISTING_DELETED',
      targetLabel: `${job.id} · ${job.title}`,
      targetId: job.id,
      isDestructive: true,
      onConfirm: async () => {
        try {
          const response = await fetch(`/api/jobs?id=${encodeURIComponent(job.id)}`, {
            method: 'DELETE', credentials: 'include',
          });
          const result = await response.json().catch(() => null);
          if (!response.ok || !result?.success) throw new Error(result?.error || 'Could not delete this job.');
          setJobs((prev) => prev.filter((item) => item.id !== job.id));
          setIsDetailModalOpen(false);
          toast('Job deleted from the database.');
          setModalConfig(null);
        } catch (error) {
          toast(error instanceof Error ? error.message : 'Could not delete this job.');
        }
      },
    });
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishing) return;
    setPublishError('');
    setIsPublishing(true);
    const newEntry: JobListing = {
      id: `job_gf_${crypto.randomUUID()}`,
      title: newJobForm.title?.trim() || '',
      company: newJobForm.company?.trim() || '',
      location: newJobForm.location?.trim() || '',
      packageDetails: newJobForm.packageDetails?.trim() || '',
      status: 'active',
      postedBy: 'FR8X Godfather Administration',
      posterEmail: newJobForm.contactEmail?.trim() || '',
      posterKyc: false,
      postedDate: new Date().toISOString().split('T')[0],
      employmentType: newJobForm.employmentType || 'Full-time',
      experience: newJobForm.experience?.trim() || '',
      department: newJobForm.department?.trim() || '',
      description: newJobForm.description?.trim() || '',
      requirements: [],
      skills: [],
      contactEmail: newJobForm.contactEmail?.trim() || '',
      paymentStatus: 'waived_promotional',
    };
    try {
      const response = await fetch('/api/jobs', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newEntry, companyName: newEntry.company, salaryRange: newEntry.packageDetails, jobType: newEntry.employmentType, paymentStatus: 'waived_promotional', status: 'active' }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || !result.job) throw new Error(result?.error || 'Database did not confirm the job posting.');
      const saved = result.job;
      const mapped: JobListing = {
        ...newEntry,
        id: String(saved.id),
        title: saved.title,
        company: saved.company || saved.company_name || newEntry.company,
        location: saved.location || newEntry.location,
        packageDetails: saved.packageDetails || saved.salary_range || newEntry.packageDetails,
        status: saved.status === 'active' ? 'active' : 'pending',
        postedDate: saved.postedDate || newEntry.postedDate,
      };
      setJobs((prev) => [mapped, ...prev.filter((item) => item.id !== mapped.id)]);
      setIsCreateModalOpen(false);
      setNewJobForm({ title: '', company: '', location: '', packageDetails: '', employmentType: 'Full-time', experience: '', department: '', description: '', contactEmail: '' });
      toast('Official job saved to the database and published.');
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : 'The job could not be saved.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="gf-page-header">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="gf-badge gf-badge-blue text-[11px] font-bold">OPERATIONS</span>
            <span className="gf-badge gf-badge-green text-[11px] font-bold">
              {jobs.filter((j) => j.status === 'active').length} Active Jobs
            </span>
            <span className="gf-badge gf-badge-amber text-[11px] font-bold">
              {jobs.filter((j) => j.status === 'pending').length} Pending Review
            </span>
          </div>
          <h1 className="gf-page-title">Verified Freight Jobs & Advertisements Moderation</h1>
          <p className="gf-page-subtitle">
            Inspect detailed freight job postings, verify salary transparency, review poster KYC credentials, and approve or moderate listings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="gf-btn gf-btn-primary text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="lucide w-4 h-4" />
          <span>Post Official Job Listing</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200 w-fit flex-wrap">
        <button
          onClick={() => setActiveTab('all')}
          className={`py-1 px-3 rounded text-xs font-bold transition-all ${
            activeTab === 'all' ? 'bg-white text-sky-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Listings ({jobs.length})
        </button>
        <button
          onClick={() => setActiveTab('active')}
          className={`py-1 px-3 rounded text-xs font-bold transition-all ${
            activeTab === 'active' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Active ({jobs.filter((j) => j.status === 'active').length})
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          className={`py-1 px-3 rounded text-xs font-bold transition-all ${
            activeTab === 'pending' ? 'bg-white text-amber-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pending Moderation ({jobs.filter((j) => j.status === 'pending').length})
        </button>
        <button
          onClick={() => setActiveTab('suspended')}
          className={`py-1 px-3 rounded text-xs font-bold transition-all ${
            activeTab === 'suspended' ? 'bg-white text-rose-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Suspended ({jobs.filter((j) => j.status === 'suspended').length})
        </button>
      </div>

      {/* Excel-like Jobs Table (20px Ultra-Compact) */}
      <EnterpriseDataTable
        title="Freight Jobs & Advertisements Directory"
        subtitle="Click any row or View to inspect full posting; Create opens in modal."
        data={filteredJobs}
        getRowId={(j) => j.id}
        searchPlaceholder="Search by job ID, title, company, location..."
        exportFilename="FR8X_Jobs_Moderation"
        storageKey="gf_jobs_moderation"
        emptyMessage="No job postings found."
        columns={[
          {
            key: 'id',
            label: 'JOB ID',
            sortable: true,
            render: (j) => <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0369A1' }}>{j.id}</span>,
          },
          {
            key: 'title',
            label: 'ROLE TITLE',
            sortable: true,
            render: (j) => <strong style={{ cursor: 'pointer' }} onClick={() => handleOpenJobDetail(j)}>{j.title}</strong>,
          },
          {
            key: 'company',
            label: 'COMPANY',
            sortable: true,
            render: (j) => j.company,
          },
          {
            key: 'location',
            label: 'LOCATION',
            sortable: true,
            render: (j) => j.location,
          },
          {
            key: 'employmentType',
            label: 'TYPE',
            align: 'center',
            sortable: true,
            render: (j) => j.employmentType,
          },
          {
            key: 'packageDetails',
            label: 'PACKAGE',
            align: 'right',
            sortable: true,
            render: (j) => <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#047857' }}>{j.packageDetails}</span>,
          },
          {
            key: 'status',
            label: 'STATUS',
            align: 'center',
            sortable: true,
            render: (j) => (
              <span className={`gf-badge ${j.status === 'active' ? 'gf-badge-green' : 'gf-badge-gray'}`}>
                {String(j.status).toUpperCase()}
              </span>
            ),
          },
        ] as EnterpriseColumn<JobListing>[]}
        renderRowActions={(job) => (
          <>
            <button type="button" onClick={() => handleOpenJobDetail(job)} className="gf-btn gf-btn-secondary">
              View
            </button>
            {job.status !== 'active' ? (
              <button type="button" onClick={() => handleApproveJob(job)} className="gf-btn gf-btn-primary">
                Approve
              </button>
            ) : (
              <button type="button" onClick={() => handleSuspendJob(job)} className="gf-btn gf-btn-secondary">
                Suspend
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDeleteJob(job)}
              className="gf-btn"
              style={{ background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' }}
            >
              Delete
            </button>
          </>
        )}
      />

      {/* DETAILED JOB INSPECTION MODAL */}
      {isDetailModalOpen && selectedJob && (
        <div className="gf-modal-overlay" onClick={() => setIsDetailModalOpen(false)}>
          <div className="gf-modal-card max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="gf-modal-header">
              <div className="flex items-center gap-2">
                <Briefcase className="lucide w-5 h-5 text-sky-600" />
                <div>
                  <h3 className="gf-modal-title">{selectedJob.title}</h3>
                  <p className="gf-modal-subtitle font-mono">
                    {selectedJob.id} · {selectedJob.company} · Posted on {selectedJob.postedDate}
                  </p>
                </div>
              </div>
              <button onClick={() => setIsDetailModalOpen(false)} className="gf-modal-close-btn">
                <X className="lucide w-4 h-4" />
              </button>
            </div>

            <div className="gf-modal-body space-y-4 max-h-[72vh] overflow-y-auto">
              {/* Header Badges Strip */}
              <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <span
                  className={`gf-badge ${
                    selectedJob.status === 'active'
                      ? 'gf-badge-green'
                      : selectedJob.status === 'pending'
                      ? 'gf-badge-amber'
                      : 'gf-badge-red'
                  } text-xs font-bold uppercase`}
                >
                  Status: {selectedJob.status}
                </span>
                <span className="gf-badge gf-badge-blue text-xs font-bold">
                  {selectedJob.employmentType}
                </span>
                <span className="gf-badge gf-badge-gray text-xs font-semibold">
                  Exp: {selectedJob.experience}
                </span>
                <span className="gf-badge gf-badge-gray text-xs font-semibold">
                  Dept: {selectedJob.department}
                </span>
              </div>

              {/* Compensation & Location Card */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <div className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider mb-1">
                    Offered Compensation
                  </div>
                  <div className="text-sm font-black font-mono text-emerald-800">
                    {selectedJob.packageDetails}
                  </div>
                  <div className="text-[10.5px] text-emerald-700 mt-0.5">Transparent verified package</div>
                </div>

                <div className="p-3 bg-sky-50 border border-sky-200 rounded-lg">
                  <div className="text-[11px] font-bold text-sky-900 uppercase tracking-wider mb-1">
                    Work Location
                  </div>
                  <div className="text-xs font-bold text-sky-900 flex items-center gap-1">
                    <MapPin className="lucide w-3.5 h-3.5 text-sky-600" />
                    <span>{selectedJob.location}</span>
                  </div>
                  <div className="text-[10.5px] text-sky-700 mt-0.5">Contact: {selectedJob.contactEmail}</div>
                </div>
              </div>

              {/* Poster Verification Info */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Posted By: <span className="text-sky-800 font-semibold">{selectedJob.postedBy}</span> ({selectedJob.posterEmail})
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Company: {selectedJob.company}
                  </div>
                </div>
                {selectedJob.posterKyc ? (
                  <span className="gf-badge gf-badge-green text-xs font-bold flex items-center gap-1">
                    <CheckCircle2 className="lucide w-3.5 h-3.5" /> KYC Verified Company
                  </span>
                ) : (
                  <span className="gf-badge gf-badge-amber text-xs font-bold flex items-center gap-1">
                    <AlertTriangle className="lucide w-3.5 h-3.5" /> Unverified Poster KYC
                  </span>
                )}
              </div>

              {/* Job Description */}
              <div>
                <label className="text-xs font-bold text-slate-800 block mb-1">Job Description & Responsibilities</label>
                <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-700 font-medium">
                  {selectedJob.description}
                </div>
              </div>

              {/* Key Requirements */}
              {selectedJob.requirements && selectedJob.requirements.length > 0 && (
                <div>
                  <label className="text-xs font-bold text-slate-800 block mb-1">Candidate Requirements</label>
                  <ul className="space-y-1.5 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                    {selectedJob.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-sky-600 font-bold">•</span>
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Skills Tags */}
              {(() => {
                const sList = Array.isArray(selectedJob.skills)
                  ? selectedJob.skills
                  : typeof selectedJob.skills === 'string'
                    ? (selectedJob.skills as string).split(',').map((s) => s.trim()).filter(Boolean)
                    : [];
                if (sList.length === 0) return null;
                return (
                  <div>
                    <label className="text-xs font-bold text-slate-800 block mb-1">Required Skills & Capabilities</label>
                    <div className="flex flex-wrap gap-1.5">
                      {sList.map((skill, idx) => (
                        <span key={idx} className="gf-badge gf-badge-blue text-xs font-mono">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="gf-modal-footer flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleDeleteJob(selectedJob)}
                className="gf-btn gf-btn-secondary text-xs text-rose-700 hover:bg-rose-50 font-bold flex items-center gap-1"
              >
                <Trash2 className="lucide w-3.5 h-3.5" />
                <span>Delete Post</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="gf-btn gf-btn-secondary text-xs"
                >
                  Close
                </button>

                {selectedJob.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => handleSuspendJob(selectedJob)}
                    className="gf-btn gf-btn-danger text-xs font-bold"
                  >
                    Suspend Listing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleApproveJob(selectedJob)}
                    className="gf-btn gf-btn-primary text-xs font-bold"
                  >
                    Approve &amp; Activate Listing
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW JOB MODAL */}
      {isCreateModalOpen && (
        <div className="gf-modal-overlay" onClick={() => setIsCreateModalOpen(false)}>
          <div className="gf-modal-card max-w-2xl" role="dialog" aria-modal="true" aria-labelledby="create-job-title" onClick={(e) => e.stopPropagation()}>
            <div className="gf-modal-header">
              <div className="flex items-center gap-2">
                <Plus className="lucide w-5 h-5 text-sky-600" />
                <h3 id="create-job-title" className="gf-modal-title">Post New Official Freight Job</h3>
              </div>
              <button onClick={() => setIsCreateModalOpen(false)} className="gf-modal-close-btn">
                <X className="lucide w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} aria-busy={isPublishing}>
              <div className="gf-modal-body space-y-3.5 max-h-[72vh] overflow-y-auto">
                {publishError && <div className="gf-alert gf-alert-error" role="alert">{publishError}</div>}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="gf-form-label">Job Title *</label>
                    <input
                      type="text"
                      required
                      value={newJobForm.title}
                      onChange={(e) => setNewJobForm({ ...newJobForm, title: e.target.value })}
                      placeholder="e.g. Line Operations Manager"
                      className="gf-input"
                    />
                  </div>
                  <div>
                    <label className="gf-form-label">Company Name *</label>
                    <input
                      type="text"
                      required
                      value={newJobForm.company}
                      onChange={(e) => setNewJobForm({ ...newJobForm, company: e.target.value })}
                      placeholder="e.g. Pacific Logistics Pvt Ltd"
                      className="gf-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="gf-form-label">Location *</label>
                    <input
                      type="text"
                      required
                      value={newJobForm.location}
                      onChange={(e) => setNewJobForm({ ...newJobForm, location: e.target.value })}
                      placeholder="Mumbai / Remote"
                      className="gf-input"
                    />
                  </div>
                  <div>
                    <label className="gf-form-label">Compensation Package *</label>
                    <input
                      type="text"
                      required
                      value={newJobForm.packageDetails}
                      onChange={(e) => setNewJobForm({ ...newJobForm, packageDetails: e.target.value })}
                      placeholder="₹12 - 16 LPA"
                      className="gf-input font-mono"
                    />
                  </div>
                  <div>
                    <label className="gf-form-label">Employment Type *</label>
                    <select
                      value={newJobForm.employmentType}
                      onChange={(e) =>
                        setNewJobForm({
                          ...newJobForm,
                          employmentType: e.target.value as 'Full-time' | 'Contract' | 'Remote',
                        })
                      }
                      className="gf-select"
                    >
                      <option value="Full-time">Full-time</option>
                      <option value="Contract">Contract</option>
                      <option value="Remote">Remote</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="gf-form-label">Experience Required</label>
                    <input
                      type="text"
                      value={newJobForm.experience}
                      onChange={(e) => setNewJobForm({ ...newJobForm, experience: e.target.value })}
                      placeholder="5 - 8 Years"
                      className="gf-input"
                    />
                  </div>
                  <div>
                    <label className="gf-form-label">Application Contact Email *</label>
                    <input
                      type="email"
                      required
                      value={newJobForm.contactEmail}
                      onChange={(e) => setNewJobForm({ ...newJobForm, contactEmail: e.target.value })}
                      placeholder="careers@company.com"
                      className="gf-input font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="gf-form-label">Job Description & Responsibilities *</label>
                  <textarea
                    rows={4}
                    required
                    value={newJobForm.description}
                    onChange={(e) => setNewJobForm({ ...newJobForm, description: e.target.value })}
                    placeholder="Provide full details of freight operations, carrier coordination, and requirements..."
                    className="gf-textarea"
                  />
                </div>
              </div>

              <div className="gf-modal-footer">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="gf-btn gf-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="gf-btn gf-btn-primary" disabled={isPublishing}>
                  {isPublishing ? 'Saving…' : 'Publish Verified Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Action Modal */}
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
