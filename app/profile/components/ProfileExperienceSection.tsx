'use client';

import React from 'react';
import { Briefcase, Clock, Edit2, GraduationCap, Plus, Trash2 } from 'lucide-react';
import type { ProfileEducation, ProfileExperience } from '@/lib/types';

interface ProfileExperienceSectionProps {
  experiences: ProfileExperience[];
  educations: ProfileEducation[];
  onOpenExpModal: (exp?: ProfileExperience) => void;
  onRemoveExperience: (id: string) => void;
  onOpenEduModal: (edu?: ProfileEducation) => void;
  onRemoveEducation: (id: string) => void;
}

export function ProfileExperienceSection({
  experiences,
  educations,
  onOpenExpModal,
  onRemoveExperience,
  onOpenEduModal,
  onRemoveEducation,
}: ProfileExperienceSectionProps) {
  return (
    <div className="profile-section-stack">
      {/* SECTION 1: Professional Work Experience */}
      <div className="card profile-section-card">
        <div className="profile-section-header">
          <div className="profile-section-heading-group">
            <div className="profile-section-icon">
              <Briefcase size={16} />
            </div>
            <div>
              <b className="profile-section-title">1. Work Experience</b>
              <span className="profile-section-subtitle">
                Forwarding career milestones, freight volume managed, and liner contract leadership.
              </span>
            </div>
          </div>
          <button type="button" className="btn primary sm" onClick={() => onOpenExpModal()}>
            <Plus size={13} /> Add Experience
          </button>
        </div>

        <div className="profile-record-grid">
          {experiences.length === 0 ? (
            <div className="profile-record-empty">
              No experience records added yet. Click &quot;+ Add Experience&quot; to showcase your career.
            </div>
          ) : (
            experiences.map((exp) => {
              const rawSkills = exp.skills as unknown;
              const skillsList: string[] = Array.isArray(rawSkills)
                ? rawSkills.map((s) => String(s).trim()).filter(Boolean)
                : typeof rawSkills === 'string' && rawSkills.trim()
                  ? rawSkills.split(',').map((s) => s.trim()).filter(Boolean)
                  : [];

              return (
                <div key={exp.id} className="profile-record-card">
                  <div>
                    <div className="profile-record-top">
                      <div>
                        <b className="profile-record-title">
                          {exp.designation || (exp as any).title || 'Designation'}
                        </b>
                        <div className="profile-record-org">
                          {exp.company} · <span className="profile-record-muted">{exp.location}</span>
                        </div>
                      </div>
                      <span className="badge profile-record-badge">
                        {exp.employmentType || (exp as any).type || 'Full-time'}
                      </span>
                    </div>

                    <div className="profile-record-period">
                      <Clock size={11} />
                      {exp.startDate
                        ? `${exp.startDate} – ${exp.isCurrent ? 'Present' : exp.endDate || 'Present'}`
                        : (exp as any).period || 'Present'}
                    </div>

                    {exp.description && <p className="profile-record-desc">{exp.description}</p>}
                  </div>

                  <div>
                    {skillsList.length > 0 && (
                      <div className="profile-skill-list">
                        {skillsList.map((s, idx) => (
                          <span key={idx} className="profile-skill-chip">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="profile-record-actions">
                      <button
                        type="button"
                        className="btn secondary sm profile-record-btn"
                        onClick={() => onOpenExpModal(exp)}
                      >
                        <Edit2 size={11} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn secondary sm profile-record-btn is-danger"
                        onClick={() => onRemoveExperience(exp.id)}
                      >
                        <Trash2 size={11} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* SECTION 2: Academic & Maritime Education */}
      <div className="card profile-section-card">
        <div className="profile-section-header">
          <div className="profile-section-heading-group">
            <div className="profile-section-icon">
              <GraduationCap size={16} />
            </div>
            <div>
              <b className="profile-section-title">2. Education</b>
              <span className="profile-section-subtitle">
                University degrees, supply chain specializations, and maritime research credentials.
              </span>
            </div>
          </div>
          <button type="button" className="btn primary sm" onClick={() => onOpenEduModal()}>
            <Plus size={13} /> Add Education
          </button>
        </div>

        <div className="profile-record-grid">
          {educations.length === 0 ? (
            <div className="profile-record-empty">
              No education records added yet. Click &quot;+ Add Education&quot; to add degree credentials.
            </div>
          ) : (
            educations.map((edu) => (
              <div key={edu.id} className="profile-record-card">
                <div>
                  <b className="profile-record-title">
                    {edu.qualification} in {edu.fieldOfStudy}
                  </b>
                  <div className="profile-record-org">{edu.institution}</div>
                  <span className="profile-record-period">
                    {edu.startYear} – {edu.endYear} {edu.grade && `· Grade: ${edu.grade}`}
                  </span>

                  {edu.description && <p className="profile-record-desc">{edu.description}</p>}
                </div>

                <div className="profile-record-actions">
                  <button
                    type="button"
                    className="btn secondary sm profile-record-btn"
                    onClick={() => onOpenEduModal(edu)}
                  >
                    <Edit2 size={11} /> Edit
                  </button>
                  <button
                    type="button"
                    className="btn secondary sm profile-record-btn is-danger"
                    onClick={() => onRemoveEducation(edu.id)}
                  >
                    <Trash2 size={11} /> Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
