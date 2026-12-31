'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CalendarClock, Check, ChevronRight, Clock3, LifeBuoy, MessageSquare, Plus, RefreshCw, Search, Send, Settings2, ShieldCheck, X } from 'lucide-react';

type Ticket = {
  id: string; ticket_number: string; requester_name: string; requester_email: string; company_name?: string | null;
  request_type: 'complaint' | 'suggestion'; category?: string | null; subject?: string | null; description: string;
  status: string; assigned_to?: string | null; created_at: string; resolution_due_at: string; revised_resolution_due_at?: string | null;
  delay_reason?: string | null; resolution_summary?: string | null;
};
type Detail = { ticket: Ticket; messages: { id: string; sender_role: string; message_visibility: string; message_content: string; created_at: string }[];
  attachments: { id: string; original_file_name: string; file_size: number }[]; history: { id: string; previous_status: string | null; new_status: string; changed_by: string; change_reason?: string; changed_at: string }[];
  emails: { id: string; email_type: string; recipient_email: string; delivery_status: string; retry_count: number; last_error?: string; created_at: string; sent_at?: string | null }[] };
type Calendar = { timezone: string; working_days: number[]; work_start: string; work_end: string; holidays: string[] };

const statuses = ['submitted','acknowledged','assigned','under_review','awaiting_user','in_progress','resolved','closed','reopened'];
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString() : '—';
const card: React.CSSProperties = { background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, boxShadow: 'none' };

export default function SupportDeskPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<Detail | null>(null);
  const [activeTab, setActiveTab] = useState<'queue'|'settings'>('queue');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [requestTypeFilter, setRequestTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [submittedFrom, setSubmittedFrom] = useState('');
  const [submittedTo, setSubmittedTo] = useState('');
  const [deadlineFrom, setDeadlineFrom] = useState('');
  const [deadlineTo, setDeadlineTo] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const nextOffset = useRef(0);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [categories, setCategories] = useState<{id:string;request_type:string;label:string;sort_order:number;is_active:boolean}[]>([]);
  const [calendar, setCalendar] = useState<Calendar>({ timezone: 'Asia/Kolkata', working_days: [1,2,3,4,5], work_start: '09:00:00', work_end: '18:00:00', holidays: [] });
  const [categoryDraft, setCategoryDraft] = useState({ requestType: 'complaint', label: '' });
  const [saving, setSaving] = useState(false);
  const [reply, setReply] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [delayReason, setDelayReason] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [assignment, setAssignment] = useState('');
  const [operatorUid, setOperatorUid] = useState('');
  const [nextStatus, setNextStatus] = useState('');

  const loadTickets = useCallback(async (append = false) => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ limit: '50', offset: String(append ? nextOffset.current : 0) });
      if (query.trim()) params.set('q', query.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (requestTypeFilter) params.set('requestType', requestTypeFilter);
      if (categoryFilter.trim()) params.set('category', categoryFilter.trim());
      if (assignedFilter.trim()) params.set('assignedTo', assignedFilter.trim());
      if (overdueOnly) params.set('overdue', 'true');
      if (unassignedOnly) params.set('unassigned', 'true');
      if (submittedFrom) params.set('from', submittedFrom);
      if (submittedTo) params.set('to', submittedTo);
      if (deadlineFrom) params.set('dueFrom', deadlineFrom);
      if (deadlineTo) params.set('dueTo', deadlineTo);
      const response = await fetch(`/api/godfather/support/tickets?${params}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error || 'Unable to load the support queue.');
      setTickets((current) => append ? [...current,...(body.tickets || [])] : (body.tickets || []));
      nextOffset.current = body.nextOffset || 0; setHasMore(Boolean(body.hasMore)); setSummary(body.summary || {});
      setOperatorUid(body.operator?.uid || '');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load support tickets.'); }
    finally { setLoading(false); }
  }, [query, statusFilter, requestTypeFilter, categoryFilter, assignedFilter, overdueOnly, unassignedOnly, submittedFrom, submittedTo, deadlineFrom, deadlineTo]);

  const loadSettings = useCallback(async () => {
    const [calendarResponse, categoriesResponse] = await Promise.all([
      fetch('/api/godfather/support/calendar', { cache: 'no-store' }),
      fetch('/api/godfather/support/categories', { cache: 'no-store' }),
    ]);
    const calendarBody = await calendarResponse.json(); const categoriesBody = await categoriesResponse.json();
    if (!calendarResponse.ok || !calendarBody.success) throw new Error(calendarBody.error || 'Could not load calendar settings.');
    if (!categoriesResponse.ok || !categoriesBody.success) throw new Error(categoriesBody.error || 'Could not load ticket categories.');
    setCalendar({ ...calendarBody.calendar, holidays: calendarBody.calendar.holidays || [] });
    setCategories(categoriesBody.categories || []);
  }, []);

  const openTicket = async (id: string) => {
    setError(''); setSelected(null);
    try {
      const response = await fetch(`/api/godfather/support/tickets/${id}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error || 'Unable to load this ticket.');
      setSelected(body); setAssignment(body.ticket.assigned_to || ''); setOperatorUid(body.operator?.uid || ''); setNextStatus(body.ticket.status);
      setDelayReason(body.ticket.delay_reason || ''); setResolutionSummary(body.ticket.resolution_summary || '');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load ticket details.'); }
  };

  const openAttachment = async (ticketId: string, attachmentId: string) => {
    try {
      const response = await fetch(`/api/support/tickets/${ticketId}/attachments/${attachmentId}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok || !body.success || !body.url) throw new Error(body.error || 'Attachment is unavailable.');
      window.open(body.url, '_blank', 'noopener,noreferrer');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Attachment is unavailable.'); }
  };

  useEffect(() => { void loadTickets(); }, [loadTickets]);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(searchDraft), 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);
  useEffect(() => { if (activeTab === 'settings') void loadSettings().catch((cause) => setError(cause instanceof Error ? cause.message : 'Settings unavailable.')); }, [activeTab, loadSettings]);

  const saveUpdate = async (mode: 'status'|'assignment'|'reply'|'note', assignmentOverride?: string) => {
    if (!selected) return;
    setSaving(true); setError(''); setNotice('');
    const payload: Record<string, unknown> = { idempotencyKey: crypto.randomUUID() };
    if (mode === 'status') { payload.status = nextStatus; payload.changeReason = changeReason.trim() || undefined; payload.delayReason = delayReason.trim() || undefined; payload.resolutionSummary = resolutionSummary.trim() || undefined; }
    if (mode === 'assignment') { payload.assignedTo = (assignmentOverride ?? assignment).trim() || null; }
    if (mode === 'reply') payload.publicMessage = reply.trim();
    if (mode === 'note') payload.internalNote = internalNote.trim();
    if ((mode === 'reply' && !reply.trim()) || (mode === 'note' && !internalNote.trim())) { setSaving(false); return; }
    try {
      const response = await fetch(`/api/godfather/support/tickets/${selected.ticket.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error || 'Ticket update was not saved.');
      setNotice(body.warnings?.[0] || 'Ticket update saved.'); setReply(''); setInternalNote(''); setChangeReason('');
      await Promise.all([openTicket(selected.ticket.id), loadTickets()]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Ticket update failed.'); }
    finally { setSaving(false); }
  };

  const saveCalendar = async () => {
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/godfather/support/calendar', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(calendar) });
      const body = await response.json(); if (!response.ok || !body.success) throw new Error(body.error || 'Working hours not saved.');
      setCalendar({ ...body.calendar, holidays: body.calendar.holidays || [] }); setNotice('Support working hours saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save working hours.'); }
    finally { setSaving(false); }
  };

  const saveCategory = async (requestType: string, label: string, action?: string) => {
    setSaving(true); setError('');
    try {
      const response = await fetch('/api/godfather/support/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestType, label, action }) });
      const body = await response.json(); if (!response.ok || !body.success) throw new Error(body.error || 'Category update failed.');
      setCategoryDraft({ requestType: 'complaint', label: '' }); await loadSettings(); setNotice(action === 'archive' ? 'Category archived.' : 'Category saved.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Category update failed.'); }
    finally { setSaving(false); }
  };

  return <div style={{ padding: '24px clamp(14px, 3vw, 32px)', color: '#0f172a', maxWidth: 1600, margin: '0 auto' }}>
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
      <div><div style={{ display: 'flex', gap: 8, alignItems: 'center', color: '#1769aa', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase' }}><LifeBuoy size={16}/> Member Support Operations</div>
        <h1 style={{ fontSize: 'var(--fr8x-font-size, 13px)', margin: '8px 0 4px' }}>Complaints, suggestions & support</h1><p style={{ color: '#64748b', margin: 0, fontSize: 'var(--fr8x-font-size, 13px)' }}>Private member tickets, response history, SLA tracking and delivery status.</p></div>
      <button onClick={() => { void loadTickets(); if (activeTab === 'settings') void loadSettings(); }} style={buttonStyle}><RefreshCw size={15}/> Refresh</button>
    </header>
    {error && <div role="alert" style={{ ...card, padding: 12, marginBottom: 14, color: '#b91c1c', display: 'flex', alignItems: 'center', gap: 8 }}><AlertTriangle size={16}/>{error}</div>}
    {notice && <div role="status" style={{ ...card, padding: 12, marginBottom: 14, color: '#047857', display: 'flex', alignItems: 'center', gap: 8 }}><Check size={16}/>{notice}<button aria-label="Dismiss" onClick={() => setNotice('')} style={{ marginLeft: 'auto', border: 0, background: 'transparent', cursor: 'pointer' }}><X size={15}/></button></div>}
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(105px,1fr))', gap: 7, marginBottom: 12 }}>
      {[['All tickets',summary.total],['New complaints',summary.complaints],['New suggestions',summary.suggestions],['Open',summary.open],['In review',summary.underReview],['Awaiting member',summary.awaitingUser],['Due today',summary.dueToday],['Overdue',summary.overdue],['Unassigned',summary.unassigned],['Resolved',summary.resolved],['Avg. hours',summary.averageResolutionHours]].map(([label,value]) => <div key={label} style={{ ...card, padding: '8px 10px', minHeight: 50 }}><div style={{ color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'uppercase', letterSpacing: '.03em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div><strong style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.2, marginTop: 4, color: (label === 'Overdue' || label === 'Unassigned') && Number(value) ? '#dc2626' : '#12385c' }}>{value == null ? '—' : value}</strong></div>)}
    </div>
    <nav style={{ display: 'flex', gap: 8, borderBottom: '1px solid #dbe3ec', marginBottom: 16 }}>
      {([{id:'queue',label:'Ticket queue',Icon:MessageSquare},{id:'settings',label:'Categories & SLA hours',Icon:Settings2}] as const).map(({id,label,Icon}) => <button key={id} onClick={() => setActiveTab(id)} style={{ ...tabStyle, color: activeTab === id ? '#1769aa' : '#64748b', borderBottom: activeTab === id ? '2px solid #1769aa' : '2px solid transparent' }}><Icon size={15}/>{label}</button>)}
    </nav>
    {activeTab === 'queue' ? <div style={{ display: 'grid', gridTemplateColumns: selected ? 'repeat(auto-fit,minmax(min(100%,420px),1fr))' : '1fr', gap: 12, alignItems: 'start' }}>
      <section style={{ ...card, overflow: 'hidden' }}>
        <div style={{ display: 'flex', padding: 12, gap: 8, flexWrap: 'wrap', borderBottom: '1px solid #e2e8f0' }}>
          <label style={{ ...inputWrap, flex: 1, minWidth: 180 }}><Search size={15}/><input aria-label="Search support requests" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)} placeholder="Ticket, member, company, subject" style={searchInput}/></label>
          <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} style={inputStyle}><option value="">All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select>
          <select aria-label="Filter by request type" value={requestTypeFilter} onChange={(event) => setRequestTypeFilter(event.target.value)} style={inputStyle}><option value="">All request types</option><option value="complaint">Complaints</option><option value="suggestion">Suggestions</option></select>
          <input aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} placeholder="Category" style={{ ...inputStyle, width: 145 }}/>
          <input aria-label="Filter by assigned administrator" value={assignedFilter} onChange={(event) => setAssignedFilter(event.target.value)} placeholder="Assigned to" style={{ ...inputStyle, width: 145 }}/>
          <label style={{ display: 'inline-flex', gap: 5, alignItems: 'center', color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)' }}><input type="checkbox" checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)}/> Overdue</label>
          <label style={{ display: 'inline-flex', gap: 5, alignItems: 'center', color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)' }}><input type="checkbox" checked={unassignedOnly} onChange={(event) => setUnassignedOnly(event.target.checked)}/> Unassigned</label>
          <label style={dateFilterLabel}>Submitted from<input type="date" value={submittedFrom} onChange={(event) => setSubmittedFrom(event.target.value)} style={dateFilterInput}/></label>
          <label style={dateFilterLabel}>Submitted to<input type="date" value={submittedTo} onChange={(event) => setSubmittedTo(event.target.value)} style={dateFilterInput}/></label>
          <label style={dateFilterLabel}>Deadline from<input type="date" value={deadlineFrom} onChange={(event) => setDeadlineFrom(event.target.value)} style={dateFilterInput}/></label>
          <label style={dateFilterLabel}>Deadline to<input type="date" value={deadlineTo} onChange={(event) => setDeadlineTo(event.target.value)} style={dateFilterInput}/></label>
        </div>
        {loading ? <p style={{ padding: 18, color: '#64748b' }}>Loading tickets…</p> : tickets.length ? <div style={{ maxHeight: '72vh', overflow: 'auto' }}>
          <div style={{ overflowX: 'auto' }}><div style={{ minWidth: 700 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '95px minmax(170px,1.5fr) minmax(150px,1.1fr) 90px 115px 118px', gap: 8, padding: '8px 11px', background: '#f8fafc', color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, textTransform: 'uppercase', position: 'sticky', top: 0, zIndex: 1, borderBottom: '1px solid #e2e8f0' }}><span>Ticket</span><span>Request</span><span>Member / company</span><span>Type</span><span>Status</span><span>Target</span></div>
          {tickets.map((ticket) => <button key={ticket.id} onClick={() => void openTicket(ticket.id)} style={{ width: '100%', display: 'grid', gridTemplateColumns: '95px minmax(170px,1.5fr) minmax(150px,1.1fr) 90px 115px 118px', gap: 8, alignItems: 'center', textAlign: 'left', padding: '9px 11px', border: 0, borderBottom: '1px solid #eef2f7', background: selected?.ticket.id === ticket.id ? '#f0f7ff' : '#fff', cursor: 'pointer', color: '#334155', fontSize: 'var(--fr8x-font-size, 13px)' }}>
            <strong style={{ color: '#1769aa', fontSize: 'var(--fr8x-font-size, 13px)', whiteSpace: 'nowrap' }}>{ticket.ticket_number}</strong>
            <span style={{ minWidth: 0 }}><strong style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 13px)', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', color: '#1e293b' }}>{ticket.subject || ticket.category || (ticket.request_type === 'complaint' ? 'Member complaint' : 'Product suggestion')}</strong><small style={{ display: 'block', color: '#64748b', marginTop: 3, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{ticket.category || 'Uncategorised'}</small></span>
            <span style={{ minWidth: 0 }}><strong style={{ display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', fontWeight: 600 }}>{ticket.requester_name}</strong><small style={{ display: 'block', color: '#64748b', marginTop: 3, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{ticket.company_name || ticket.requester_email}</small></span>
            <span style={{ textTransform: 'capitalize' }}>{ticket.request_type}</span><span style={statusPill}>{ticket.status.replaceAll('_',' ')}</span><span style={{ color: '#64748b', whiteSpace: 'nowrap' }}>{dateTime(ticket.revised_resolution_due_at || ticket.resolution_due_at)}</span>
          </button>)}
          </div></div>
          {hasMore && <div style={{ padding: 12, textAlign: 'center' }}><button onClick={() => void loadTickets(true)} disabled={loading} style={buttonStyle}>{loading ? 'Loading…' : 'Load 50 more'}</button></div>}
        </div> : <div style={{ padding: 35, textAlign: 'center', color: '#64748b' }}>No support tickets match this view.</div>}
      </section>
      {selected && <section style={{ ...card, overflow: 'hidden' }}>
        <header style={{ padding: 16, borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><div><div style={{ color: '#1769aa', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700 }}>{selected.ticket.ticket_number} · {selected.ticket.request_type.toUpperCase()}</div><h2 style={{ fontSize: 'var(--fr8x-font-size, 13px)', margin: '5px 0' }}>{selected.ticket.subject || selected.ticket.category || 'Support request'}</h2></div><button onClick={() => setSelected(null)} aria-label="Close ticket details" style={iconButton}><X size={17}/></button></div>
          <div style={{ color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)' }}>{selected.ticket.requester_name} · {selected.ticket.requester_email} · {selected.ticket.company_name || 'No company'}<br/>Received {dateTime(selected.ticket.created_at)} · Target {dateTime(selected.ticket.revised_resolution_due_at || selected.ticket.resolution_due_at)}</div></header>
        <div style={{ padding: 15, maxHeight: '68vh', overflow: 'auto' }}>
          <div style={{ ...card, padding: 10, marginBottom: 10, fontSize: 'var(--fr8x-font-size, 13px)', color: '#475569' }}><strong>Email delivery history</strong>{selected.emails.length ? selected.emails.map((email) => <div key={email.id} style={{ marginTop: 5 }}>{email.email_type.replaceAll('_',' ')} → {email.recipient_email} · {email.delivery_status} · attempts {email.retry_count}{email.sent_at ? ` · accepted ${dateTime(email.sent_at)}` : ''}{email.last_error ? ` · ${email.last_error}` : ''}</div>) : <div style={{ marginTop: 5 }}>No notification events yet.</div>}</div>
          <div style={{ ...card, background: '#f8fafc', padding: 12, whiteSpace: 'pre-wrap', fontSize: 'var(--fr8x-font-size, 13px)', lineHeight: 1.5 }}>{selected.ticket.description}</div>
          {selected.attachments.length > 0 && <div style={{ margin: '10px 0', fontSize: 'var(--fr8x-font-size, 13px)' }}><strong>Attachments:</strong> {selected.attachments.map((file) => <button key={file.id} onClick={() => void openAttachment(selected.ticket.id,file.id)} style={{ ...quietButton, marginLeft: 8, color: '#1769aa', borderColor: '#bfdbfe' }}>{file.original_file_name} ({Math.ceil(file.file_size / 1024)} KB)</button>)}</div>}
          <h3 style={subhead}>Conversation & internal notes</h3>
          <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>{selected.messages.map((message) => <article key={message.id} style={{ border: '1px solid #e2e8f0', borderLeft: `3px solid ${message.message_visibility === 'internal' ? '#f59e0b' : message.sender_role === 'support' ? '#1769aa' : '#94a3b8'}`, borderRadius: 8, padding: 10, background: message.message_visibility === 'internal' ? '#fffbeb' : '#fff' }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748b' }}><span>{message.sender_role === 'support' ? 'Support team' : selected.ticket.requester_name}{message.message_visibility === 'internal' ? ' · INTERNAL' : ''}</span><time>{dateTime(message.created_at)}</time></div><p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap', fontSize: 'var(--fr8x-font-size, 13px)' }}>{message.message_content}</p></article>)}</div>
          <h3 style={subhead}>Ticket status & ownership</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))', gap: 8 }}><label style={fieldLabel}>Status<select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)} style={inputStyle}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label><label style={fieldLabel}>Assigned authorized operator<input readOnly value={assignment || 'Unassigned'} placeholder="Unassigned" style={{ ...inputStyle, background: '#f8fafc' }}/></label></div>
          {nextStatus === 'resolved' && <label style={{ ...fieldLabel, marginTop: 9 }}>Resolution summary<textarea value={resolutionSummary} onChange={(event) => setResolutionSummary(event.target.value)} style={textAreaStyle}/></label>}
          {nextStatus !== selected.ticket.status && <label style={{ ...fieldLabel, marginTop: 9 }}>Status change reason<input value={changeReason} onChange={(event) => setChangeReason(event.target.value)} placeholder="Optional audit note" style={inputStyle}/></label>}
          {new Date(selected.ticket.resolution_due_at) < new Date() && !['resolved','closed'].includes(selected.ticket.status) && <label style={{ ...fieldLabel, marginTop: 9 }}>Reason for the SLA delay<textarea value={delayReason} onChange={(event) => setDelayReason(event.target.value)} placeholder="The member receives this explanation when the SLA is overdue." style={textAreaStyle}/></label>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}><button disabled={saving || !operatorUid || assignment === operatorUid} onClick={() => { setAssignment(operatorUid); void saveUpdate('assignment',operatorUid); }} style={buttonStyle}>Assign to me</button><button disabled={saving || !assignment} onClick={() => { setAssignment(''); void saveUpdate('assignment',''); }} style={buttonStyle}>Unassign</button><button disabled={saving} onClick={() => void saveUpdate('status')} style={primaryButton}>{saving ? 'Saving…' : 'Save status'}</button></div>
          <h3 style={subhead}>Respond to member</h3><textarea value={reply} onChange={(event) => setReply(event.target.value)} maxLength={10000} placeholder="Public reply. The member can see this in their private support inbox." style={textAreaStyle}/><button disabled={saving || !reply.trim()} onClick={() => void saveUpdate('reply')} style={{ ...primaryButton, marginTop: 7 }}><Send size={14}/> Send public reply</button>
          <h3 style={subhead}>Staff only</h3><textarea value={internalNote} onChange={(event) => setInternalNote(event.target.value)} maxLength={10000} placeholder="Internal note. Visible only to authorized support staff." style={{ ...textAreaStyle, background: '#fffbeb' }}/><button disabled={saving || !internalNote.trim()} onClick={() => void saveUpdate('note')} style={{ ...buttonStyle, marginTop: 7 }}>Add internal note</button>
          <h3 style={subhead}>Ticket history</h3><div style={{ display: 'grid', gap: 7 }}>{selected.history.map((event) => <div key={event.id} style={{ fontSize: 'var(--fr8x-font-size, 13px)', color: '#64748b' }}><Clock3 size={12} style={{ verticalAlign: 'middle', marginRight: 5 }}/>{dateTime(event.changed_at)} · {event.previous_status ? `${event.previous_status} → ` : ''}{event.new_status} · {event.changed_by}{event.change_reason ? ` · ${event.change_reason}` : ''}</div>)}</div>
        </div>
      </section>}
    </div> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,400px),1fr))', gap: 14 }}>
      <section style={{ ...card, padding: 18 }}><div style={sectionTitle}><CalendarClock size={17}/> Resolution SLA calendar</div><p style={{ color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)' }}>The default response target is two working days, calculated using these hours and holidays.</p>
        <label style={fieldLabel}>Time zone<input value={calendar.timezone} onChange={(event) => setCalendar({ ...calendar, timezone: event.target.value })} style={inputStyle}/></label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '12px 0' }}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,index) => <label key={day} style={{ border: '1px solid #dbe3ec', borderRadius: 8, padding: '6px 9px', fontSize: 'var(--fr8x-font-size, 13px)' }}><input type="checkbox" checked={calendar.working_days.includes(index)} onChange={(event) => setCalendar({ ...calendar, working_days: event.target.checked ? [...calendar.working_days,index].sort() : calendar.working_days.filter((item) => item !== index) })}/> {day}</label>)}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}><label style={fieldLabel}>Workday starts<input type="time" value={calendar.work_start.slice(0,5)} onChange={(event) => setCalendar({ ...calendar, work_start: event.target.value })} style={inputStyle}/></label><label style={fieldLabel}>Workday ends<input type="time" value={calendar.work_end.slice(0,5)} onChange={(event) => setCalendar({ ...calendar, work_end: event.target.value })} style={inputStyle}/></label></div>
        <label style={{ ...fieldLabel, marginTop: 10 }}>Public holidays (one YYYY-MM-DD per line)<textarea value={calendar.holidays.join('\n')} onChange={(event) => setCalendar({ ...calendar, holidays: event.target.value.split(/\r?\n/).map((date) => date.trim()).filter(Boolean) })} style={textAreaStyle}/></label>
        <button onClick={() => void saveCalendar()} disabled={saving} style={{ ...primaryButton, marginTop: 12 }}><Check size={14}/> Save SLA calendar</button>
      </section>
      <section style={{ ...card, padding: 18 }}><div style={sectionTitle}><ShieldCheck size={17}/> Request categories</div><p style={{ color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)' }}>Members see active categories when submitting complaints and suggestions.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr auto', gap: 8, marginBottom: 12 }}><select value={categoryDraft.requestType} onChange={(event) => setCategoryDraft({ ...categoryDraft, requestType: event.target.value })} style={inputStyle}><option value="complaint">Complaint</option><option value="suggestion">Suggestion</option></select><input value={categoryDraft.label} onChange={(event) => setCategoryDraft({ ...categoryDraft, label: event.target.value })} placeholder="New category" style={inputStyle}/><button disabled={saving || !categoryDraft.label.trim()} onClick={() => void saveCategory(categoryDraft.requestType,categoryDraft.label.trim())} style={buttonStyle}><Plus size={14}/> Add</button></div>
        <div style={{ maxHeight: 450, overflow: 'auto' }}>{categories.map((category) => <div key={category.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: '1px solid #eef2f7', fontSize: 'var(--fr8x-font-size, 13px)', opacity: category.is_active ? 1 : .5 }}><span><b style={{ textTransform: 'capitalize' }}>{category.request_type}</b> · {category.label}</span>{category.is_active ? <button onClick={() => void saveCategory(category.request_type,category.label,'archive')} style={quietButton}>Archive</button> : <span>Archived</span>}</div>)}</div>
      </section>
    </div>}
    <footer style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)', marginTop: 18 }}><ChevronRight size={13}/> Each ticket is private to its requester and authorized support staff; internal notes are excluded from member views.</footer>
  </div>;
}

const buttonStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 11px', color: '#334155', background: '#fff', cursor: 'pointer', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 600 };
const primaryButton: React.CSSProperties = { ...buttonStyle, borderColor: '#1769aa', background: '#1769aa', color: '#fff' };
const iconButton: React.CSSProperties = { ...buttonStyle, padding: 6 };
const quietButton: React.CSSProperties = { ...buttonStyle, padding: '5px 8px', color: '#b91c1c', borderColor: '#fecaca', fontSize: 'var(--fr8x-font-size, 13px)' };
const tabStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 7, background: 'transparent', border: 0, padding: '10px 12px', cursor: 'pointer', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 650 };
const inputStyle: React.CSSProperties = { width: '100%', border: '1px solid #cbd5e1', borderRadius: 7, padding: '8px 9px', outlineColor: '#1769aa', background: '#fff', color: '#0f172a', fontSize: 'var(--fr8x-font-size, 13px)', boxSizing: 'border-box' };
const textAreaStyle: React.CSSProperties = { ...inputStyle, display: 'block', minHeight: 82, resize: 'vertical', lineHeight: 1.45 };
const searchInput: React.CSSProperties = { border: 0, outline: 0, width: '100%', color: '#0f172a', fontSize: 'var(--fr8x-font-size, 13px)', background: 'transparent' };
const inputWrap: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 7, border: '1px solid #cbd5e1', borderRadius: 7, padding: '7px 9px', color: '#64748b' };
const dateFilterLabel: React.CSSProperties = { display: 'grid', gap: 3, color: '#64748b', fontSize: 'var(--fr8x-font-size, 13px)', minWidth: 122 };
const dateFilterInput: React.CSSProperties = { ...inputStyle, padding: '5px 6px', fontSize: 'var(--fr8x-font-size, 13px)' };
const fieldLabel: React.CSSProperties = { display: 'grid', gap: 5, color: '#475569', fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 650 };
const statusPill: React.CSSProperties = { borderRadius: 99, background: '#eff6ff', color: '#1d4ed8', padding: '3px 7px', fontSize: 'var(--fr8x-font-size, 13px)', textTransform: 'capitalize', whiteSpace: 'nowrap' };
const subhead: React.CSSProperties = { fontSize: 'var(--fr8x-font-size, 13px)', margin: '18px 0 8px', color: '#334155' };
const sectionTitle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--fr8x-font-size, 13px)', fontWeight: 700, color: '#12385c' };
