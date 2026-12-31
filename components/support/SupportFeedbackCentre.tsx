'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Clock3, FileText, Loader2, MessageCircle, Paperclip, Send, ShieldCheck, X } from 'lucide-react';
import type { UserProfile } from '@/lib/types';

type Ticket = {
  id: string; ticket_number: string; request_type: 'complaint' | 'suggestion'; subject: string | null;
  category: string | null; status: string; created_at: string; updated_at: string;
  resolution_due_at: string; revised_resolution_due_at?: string | null; resolved_at: string | null; closed_at?: string | null;
  assigned_to?: string | null; resolution_summary: string | null;
};
type TicketDetail = {
  ticket: Ticket & { description: string; requester_name?: string; email_acknowledgement_status: string };
  messages: { id: string; sender_user_id: string; sender_role: string; message_content: string; created_at: string }[];
  attachments: { id: string; original_file_name: string; file_type: string; file_size: number }[];
  history: { id: string; previous_status: string | null; new_status: string; change_reason: string | null; changed_at: string }[];
};

const categories: Record<'complaint' | 'suggestion', string[]> = {
  complaint: ['Login & Authentication','Technical Issues','Freight Rates & Rate Matrix','Nexus Trade Intelligence','Reverse Auctions & Bidding','Jobs Board','Company Registration','Profile & KYC','Billing & Subscription','User Interface & Experience','Data Visibility & Synchronization','Security & Privacy','General Complaint','Other'],
  suggestion: ['Product Improvement Suggestion','User Interface & Experience','Freight Rates & Rate Matrix','Nexus Trade Intelligence','Reverse Auctions & Bidding','Jobs Board','Data Visibility & Synchronization','Other'],
};

const statusTone: Record<string, string> = {
  submitted: '#1769AA', acknowledged: '#1769AA', assigned: '#1769AA', reopened: '#1769AA',
  under_review: '#B7791F', in_progress: '#B7791F', awaiting_user: '#7C3AED', resolved: '#15803D', closed: '#64748B',
};

function displayDate(value?: string | null) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
function readableStatus(value: string) { return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()); }

export function SupportFeedbackCentre({ isOpen, onClose, user }: { isOpen: boolean; onClose: () => void; user: UserProfile }) {
  const [view, setView] = useState<'home' | 'confirm' | 'ticket'>('home');
  const [requestType, setRequestType] = useState<'complaint' | 'suggestion'>('complaint');
  const [categoryOptions, setCategoryOptions] = useState(categories);
  const [category, setCategory] = useState('');
  const [subject, setSubject] = useState('');
  const [relatedModule, setRelatedModule] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [unreadReplies, setUnreadReplies] = useState(0);
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [activeId, setActiveId] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [receipt, setReceipt] = useState<{ ticketNumber: string; emailAccepted: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const submissionKey = useRef<{ signature: string; key: string } | null>(null);

  const loadTickets = async () => {
    const response = await fetch('/api/support/tickets?limit=30&offset=0', { credentials: 'include', cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error(data.error || 'Could not load your support requests.');
    setTickets(data.tickets || []);
    setUnreadReplies(Number(data.unreadReplies || 0));
  };

  const loadDetail = async (id: string) => {
    setActiveId(id);
    setView('ticket');
    setError('');
    try {
      const response = await fetch(`/api/support/tickets/${encodeURIComponent(id)}`, { credentials: 'include', cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not load this ticket.');
      setDetail(data);
      await loadTickets();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load this ticket.');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setView('home');
    setReceipt(null);
    setError('');
    setNotice('');
    setDetail(null);
    loadTickets().catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load support requests.'));
    fetch('/api/support/categories', { credentials: 'include', cache: 'no-store' }).then((response) => response.json())
      .then((data) => {
        if (!data?.success || !Array.isArray(data.categories)) return;
        const next = { complaint: [] as string[], suggestion: [] as string[] };
        for (const item of data.categories) if (item.request_type in next && typeof item.label === 'string') next[item.request_type as keyof typeof next].push(item.label);
        if (next.complaint.length && next.suggestion.length) setCategoryOptions(next);
      }).catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) { onClose(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const items = dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, busy, onClose]);

  const memberName = useMemo(() => user.displayName || [user.firstName, user.lastName].filter(Boolean).join(' ') || 'FR8X Member', [user]);
  if (!isOpen) return null;

  const submitTicket = async () => {
    setBusy(true); setError(''); setNotice('');
    const signature = JSON.stringify([requestType,category,subject,relatedModule,description,attachment?.name,attachment?.size,attachment?.lastModified]);
    if (submissionKey.current?.signature !== signature) submissionKey.current = { signature, key: crypto.randomUUID() };
    const idempotencyKey = submissionKey.current.key;
    const payload = new FormData();
    payload.set('requestType', requestType);
    payload.set('category', category);
    payload.set('subject', subject);
    payload.set('relatedModule', relatedModule);
    payload.set('description', description);
    payload.set('idempotencyKey', idempotencyKey);
    if (attachment) payload.set('attachment', attachment);
    try {
      const response = await fetch('/api/support/tickets', { method: 'POST', credentials: 'include', body: payload });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Your request could not be submitted.');
      setReceipt({ ticketNumber: data.ticket.ticketNumber, emailAccepted: Boolean(data.ticket.emailAccepted) });
      submissionKey.current = null;
      setNotice((data.warnings || []).join(' '));
      setDescription(''); setSubject(''); setCategory(''); setRelatedModule(''); setAttachment(null);
      setView('home');
      await loadTickets();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your request could not be submitted.');
      setView('home');
    } finally { setBusy(false); }
  };

  const sendReply = async () => {
    if (!detail || reply.trim().length < 2) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/support/tickets/${encodeURIComponent(detail.ticket.id)}/messages`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: reply.trim(), idempotencyKey: crypto.randomUUID() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Your reply could not be sent.');
      setReply(''); setNotice(data.emailQueued ? 'Your reply is saved and support has been notified.' : 'Your reply is saved; email notification will retry.');
      await loadDetail(detail.ticket.id);
      await loadTickets();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your reply could not be sent.'); }
    finally { setBusy(false); }
  };

  const openAttachment = async (id: string) => {
    try {
      const response = await fetch(`/api/support/tickets/${encodeURIComponent(activeId)}/attachments/${encodeURIComponent(id)}`, { credentials: 'include' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Attachment unavailable.');
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Attachment unavailable.'); }
  };

  return (
    <div className="support-centre-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section ref={dialogRef} className="support-centre" role="dialog" aria-modal="true" aria-labelledby="support-centre-title" tabIndex={-1}>
        <header className="support-centre-head">
          <div className="support-centre-mark"><MessageCircle size={18} /></div>
          <div className="support-centre-heading">
            <h2 id="support-centre-title">FR8X Support &amp; Feedback Centre</h2>
            <p>Every request is privately tracked until resolution. Our target response time is two working days.</p>
          </div>
          <button type="button" className="support-centre-close" onClick={onClose} aria-label="Close support centre"><X size={18} /></button>
        </header>

        <div className="support-centre-body">
          <div className="support-centre-main">
            {error && <div className="support-centre-alert support-centre-error" role="alert"><AlertCircle size={16} />{error}</div>}
            {notice && <div className="support-centre-alert support-centre-notice" role="status"><CheckCircle2 size={16} />{notice}</div>}
            {receipt && <div className="support-ticket-receipt" role="status">
              <CheckCircle2 size={18} />
              <div><strong>Ticket {receipt.ticketNumber} registered</strong><span>{receipt.emailAccepted ? 'Email acknowledgement accepted by the mail service.' : 'Your ticket is saved. Email acknowledgement is queued for retry.'}</span></div>
              <button type="button" onClick={() => { setReceipt(null); setNotice(''); setError(''); setView('home'); }}>Submit another</button>
            </div>}

            {view === 'home' && (
              <>
                <div className="support-member-card">
                  <div><strong>{memberName}</strong><span>{user.email} · {user.company || 'Company not listed'}</span></div>
                  <span><ShieldCheck size={14} /> Private to you and authorized support staff</span>
                </div>
                <div className="support-request-tabs" role="tablist" aria-label="Support request type">
                  <button className={requestType === 'complaint' ? 'active' : ''} onClick={() => { setRequestType('complaint'); setCategory(''); }} type="button" role="tab" aria-selected={requestType === 'complaint'}>Raise a Complaint</button>
                  <button className={requestType === 'suggestion' ? 'active' : ''} onClick={() => { setRequestType('suggestion'); setCategory(''); }} type="button" role="tab" aria-selected={requestType === 'suggestion'}>Submit a Suggestion</button>
                </div>
                {!receipt && (
                  <form className="support-request-form" onSubmit={(event) => { event.preventDefault(); setError(''); if (description.trim().length < 5) { setError('Please add at least a short description.'); return; } setView('confirm'); }}>
                    <div className="support-form-grid">
                      <label>Category <span>(optional)</span>
                        <select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">Choose a category</option>{categoryOptions[requestType].map((item) => <option key={item}>{item}</option>)}</select>
                      </label>
                      <label>Related module <span>(optional)</span><input value={relatedModule} onChange={(event) => setRelatedModule(event.target.value)} placeholder="e.g. Rates, Nexus, Auctions" maxLength={100} /></label>
                    </div>
                    <label>Subject <span>(optional)</span><input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="A short summary" maxLength={200} /></label>
                    <label>Description <span>(required)</span><textarea value={description} onChange={(event) => { setDescription(event.target.value); if (error) setError(''); }} placeholder={requestType === 'complaint' ? 'Describe what happened and what you need help with…' : 'Describe the improvement you would like to see…'} rows={5} maxLength={10000} required /></label>
                    <div className="support-form-bottom">
                      <label className="support-attachment"><Paperclip size={15} /><span>{attachment ? attachment.name : 'Attach PDF, JPG or PNG (optional)'}</span><input type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" onChange={(event) => setAttachment(event.target.files?.[0] || null)} /></label>
                      <span>{description.length}/10,000</span>
                    </div>
                    <button className="support-primary-button" type="submit">Review request <Send size={15} /></button>
                  </form>
                )}
              </>
            )}

            {view === 'confirm' && !receipt && (
                  <div className="support-confirm-card">
                    <h3>Confirm submission</h3>
                    <p>Your {requestType} will be saved privately to your support history and shared only with authorized FR8X support staff.</p>
                    <div><b>{subject || 'No subject provided'}</b><span>{description}</span></div>
                    {attachment && <small>Attachment: {attachment.name}</small>}
                    <div className="support-confirm-actions"><button type="button" onClick={() => setView('home')}>Back to form</button><button type="button" className="support-primary-button" onClick={submitTicket} disabled={busy}>{busy ? <><Loader2 size={15} className="support-spin" /> Saving…</> : 'Submit request'}</button></div>
                  </div>
                )}

            {view === 'ticket' && (
              <div className="support-ticket-detail">
                <button type="button" className="support-back-button" onClick={() => { setView('home'); setDetail(null); setError(''); setNotice(''); }}><ArrowLeft size={15} /> All requests</button>
                {detail ? <>
                  <div className="support-ticket-title-row"><div><span>{detail.ticket.ticket_number}</span><h3>{detail.ticket.subject || readableStatus(detail.ticket.request_type)}</h3></div><span className="support-status-pill" style={{ color: statusTone[detail.ticket.status] || '#64748B' }}>{readableStatus(detail.ticket.status)}</span></div>
                  <div className="support-ticket-meta"><span><Clock3 size={14} /> Submitted {displayDate(detail.ticket.created_at)}</span><span><Clock3 size={14} /> Target {displayDate(detail.ticket.revised_resolution_due_at || detail.ticket.resolution_due_at)}</span><span><Clock3 size={14} /> Resolved {displayDate(detail.ticket.resolved_at)}</span></div>
                  <article className="support-original-message"><strong>Your original request</strong><p>{detail.ticket.description}</p></article>
                  {detail.ticket.resolution_summary && <article className="support-resolution"><strong>Resolution summary</strong><p>{detail.ticket.resolution_summary}</p></article>}
                  {!!detail.attachments.length && <div className="support-attachments"><strong>Attachments</strong>{detail.attachments.map((file) => <button type="button" key={file.id} onClick={() => openAttachment(file.id)}><FileText size={14} />{file.original_file_name}</button>)}</div>}
                  <div className="support-conversation"><strong>Conversation</strong>
                    {detail.messages.map((message) => <div key={message.id} className={`support-message ${message.sender_role === 'requester' ? 'own' : ''}`}><span>{message.sender_role === 'requester' ? 'You' : 'FR8X Support'} · {displayDate(message.created_at)}</span><p>{message.message_content}</p></div>)}
                    {detail.messages.length === 0 && <p className="support-empty-message">No replies yet. Updates will appear here.</p>}
                  </div>
                  {detail.ticket.status !== 'closed' || (detail.ticket.closed_at && Date.now() - Date.parse(detail.ticket.closed_at) <= 30 * 86400000) ? <div className="support-reply-box"><textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} placeholder={['resolved','closed'].includes(detail.ticket.status) ? 'Tell us why this request needs more attention…' : 'Reply to the support team…'} maxLength={10000} /><button type="button" onClick={sendReply} disabled={busy || reply.trim().length < 2}>{busy ? <Loader2 size={15} className="support-spin" /> : <Send size={15} />} {['resolved','closed'].includes(detail.ticket.status) ? 'Request reopening' : 'Send reply'}</button></div> : <p className="support-empty-message">This ticket was closed more than 30 days ago. Contact support@fr8x.in if you need help with it.</p>}
                  <div className="support-timeline"><strong>Ticket timeline</strong>{detail.history.map((event) => <div key={event.id}><i /><span><b>{readableStatus(event.new_status)}</b>{event.change_reason && ` · ${event.change_reason}`}<small>{displayDate(event.changed_at)}</small></span></div>)}</div>
                </> : !error && <div className="support-loading"><Loader2 className="support-spin" />Loading request…</div>}
              </div>
            )}
          </div>

          <aside className="support-ticket-list">
            <div className="support-ticket-list-head"><strong>My Complaints &amp; Suggestions {unreadReplies > 0 && <i className="support-unread-count">{unreadReplies} new</i>}</strong><button type="button" onClick={() => loadTickets().catch((cause) => setError(cause.message))} aria-label="Refresh support requests"><Loader2 size={14} /></button></div>
            {tickets.length ? tickets.map((ticket) => <button key={ticket.id} type="button" className={`support-ticket-list-row ${activeId === ticket.id ? 'selected' : ''}`} onClick={() => loadDetail(ticket.id)}>
              <span><b>{ticket.ticket_number}</b><i style={{ color: statusTone[ticket.status] || '#64748B' }}>{readableStatus(ticket.status)}</i></span>
              <strong>{ticket.subject || readableStatus(ticket.request_type)}</strong>
              <small>{readableStatus(ticket.request_type)} · Updated {displayDate(ticket.updated_at)}</small>
              <small>Target {displayDate(ticket.revised_resolution_due_at || ticket.resolution_due_at)}{ticket.assigned_to ? ` · Assigned to ${ticket.assigned_to}` : ' · Support team'}</small>
            </button>) : <div className="support-ticket-list-empty">Your submitted requests will appear here.</div>}
          </aside>
        </div>
      </section>
      <style>{`
        .support-centre-backdrop{position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,.42);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:20px}
        .support-centre{width:min(960px,100%);height:min(760px,calc(100dvh - 40px));background:#fff;border:1px solid #dce5ef;border-radius:16px;box-shadow:none;display:flex;flex-direction:column;overflow:hidden;color:#172b45}
        .support-centre-head{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #e3eaf2;background:linear-gradient(110deg,#f7fbff,#fff)}
        .support-centre-mark{width:38px;height:38px;border-radius:11px;display:grid;place-items:center;background:#eaf3fb;color:#1769aa;flex:none}
        .support-centre-heading{min-width:0;flex:1}.support-centre-heading h2{margin:0;font-size:var(--fr8x-font-size, 13px);line-height:1.25}.support-centre-heading p{margin:4px 0 0;color:#61748d;font-size:var(--fr8x-font-size, 13px);line-height:1.4}
        .support-centre-close{border:0;background:transparent;color:#64748b;display:grid;place-items:center;width:34px;height:34px;border-radius:8px;cursor:pointer}.support-centre-close:hover{background:#edf2f7}
        .support-centre-body{display:grid;grid-template-columns:minmax(0,1fr) 275px;min-height:0;flex:1}.support-centre-main{padding:18px 20px;overflow:auto}.support-ticket-list{border-left:1px solid #e3eaf2;background:#f8fafc;overflow:auto;padding:12px}
        .support-ticket-list-head{display:flex;align-items:center;justify-content:space-between;font-size:var(--fr8x-font-size, 13px);margin:0 2px 10px}.support-ticket-list-head button{border:0;background:transparent;color:#64748b;cursor:pointer;width:28px;height:28px;border-radius:6px}.support-unread-count{font-style:normal;font-size:var(--fr8x-font-size, 13px);background:#e7f3fc;color:#1769aa;border-radius:10px;padding:3px 6px;margin-left:5px}.support-ticket-list-row{width:100%;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:5px;padding:10px;border:1px solid #e2e8f0;background:#fff;border-radius:9px;margin:0 0 8px;cursor:pointer;color:#172b45}.support-ticket-list-row:hover,.support-ticket-list-row.selected{border-color:#7db6e3;background:#f0f8ff}.support-ticket-list-row>span{display:flex;justify-content:space-between;width:100%;gap:6px;font-size:10px}.support-ticket-list-row>span i{font-style:normal}.support-ticket-list-row>strong{font-size:11px}.support-ticket-list-row small{font-size:var(--fr8x-font-size, 13px);color:#718198}.support-ticket-list-empty{font-size:var(--fr8x-font-size, 13px);color:#718198;line-height:1.5;padding:10px}
        .support-centre-alert{display:flex;align-items:flex-start;gap:8px;border-radius:8px;padding:10px 12px;margin:0 0 12px;font-size:var(--fr8x-font-size, 13px);line-height:1.4}.support-centre-error{background:#fff4f2;border:1px solid #ffd5ce;color:#a83222}.support-centre-notice{background:#f0fdf4;border:1px solid #bbebc9;color:#166534}.support-ticket-receipt{display:flex;gap:10px;align-items:flex-start;padding:12px;background:#effaf3;border:1px solid #c8ecd3;border-radius:10px;color:#17633b;margin-bottom:14px}.support-ticket-receipt div{display:flex;flex-direction:column;gap:3px;flex:1}.support-ticket-receipt strong{font-size:12px}.support-ticket-receipt span{font-size:var(--fr8x-font-size, 13px);color:#4b6f58}.support-ticket-receipt button{border:1px solid #acdabc;background:#fff;color:#17633b;border-radius:7px;padding:6px 8px;font-size:var(--fr8x-font-size, 13px);white-space:nowrap;cursor:pointer}
        .support-member-card{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:9px;background:rgba(248,250,252,.86);margin-bottom:13px}.support-member-card>div{display:flex;flex-direction:column;gap:3px;min-width:0}.support-member-card strong{font-size:11px}.support-member-card span{font-size:var(--fr8x-font-size, 13px);color:#64748b}.support-member-card>span{display:flex;align-items:center;gap:5px;color:#347254;white-space:nowrap}
        .support-request-tabs{display:flex;gap:6px;margin-bottom:14px}.support-request-tabs button{flex:1;padding:9px;border:1px solid #d8e1eb;background:#fff;color:#486078;border-radius:8px;font-size:var(--fr8x-font-size, 13px);font-weight:700;cursor:pointer}.support-request-tabs button.active{background:#1769aa;border-color:#1769aa;color:#fff}
        .support-request-form{display:flex;flex-direction:column;gap:11px}.support-request-form>label,.support-form-grid label{display:flex;flex-direction:column;gap:5px;font-size:var(--fr8x-font-size, 13px);font-weight:700;color:#2f435c}.support-request-form label>span,.support-form-grid label>span{font-weight:400;color:#718198}.support-request-form input:not([type=file]),.support-request-form select,.support-request-form textarea,.support-reply-box textarea{width:100%;box-sizing:border-box;border:1px solid #d8e1eb;border-radius:8px;padding:9px 10px;background:#fff;color:#1d2f45;font:inherit;font-size:var(--fr8x-font-size, 13px);outline:none}.support-request-form input:focus,.support-request-form select:focus,.support-request-form textarea:focus,.support-reply-box textarea:focus{border-color:#4d9bd1;box-shadow:none}.support-request-form textarea{resize:vertical;min-height:110px;line-height:1.5}.support-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        .support-form-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#74849a;font-size:10px}.support-attachment{display:flex!important;align-items:center;flex-direction:row!important;gap:7px!important;border:1px dashed #cbd6e2;border-radius:8px;padding:8px 10px;color:#52677f!important;cursor:pointer;min-width:0}.support-attachment span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.support-attachment input{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}.support-primary-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 14px;background:#1769aa;color:#fff;border:0;border-radius:8px;font-size:var(--fr8x-font-size, 13px);font-weight:700;cursor:pointer}.support-primary-button:disabled{opacity:.55;cursor:wait}.support-request-form>.support-primary-button{align-self:flex-end}
        .support-confirm-card{border:1px solid #dae4ef;background:#f8fbff;border-radius:10px;padding:16px}.support-confirm-card h3{font-size:var(--fr8x-font-size, 13px);margin:0 0 6px}.support-confirm-card>p{font-size:var(--fr8x-font-size, 13px);line-height:1.5;color:#62748b}.support-confirm-card>div:not(.support-confirm-actions){display:flex;flex-direction:column;gap:5px;background:#fff;border:1px solid #e3e9f0;border-radius:8px;padding:10px;font-size:11px}.support-confirm-card>div>span{max-height:150px;overflow:auto;white-space:pre-wrap;color:#52677e;line-height:1.5}.support-confirm-card small{display:block;margin-top:8px;color:#64748b}.support-confirm-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}.support-confirm-actions>button:first-child{border:1px solid #d5dfeb;background:#fff;border-radius:8px;padding:9px 12px;color:#40566f;font-size:11px}
        .support-ticket-detail{font-size:11px}.support-back-button{display:flex;align-items:center;gap:6px;border:0;background:transparent;color:#1769aa;font-weight:700;padding:0;margin:0 0 12px;cursor:pointer}.support-ticket-title-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}.support-ticket-title-row>div>span{font-family:ui-monospace,monospace;color:#1769aa;font-size:var(--fr8x-font-size, 13px);font-weight:700}.support-ticket-title-row h3{margin:4px 0 0;font-size:15px}.support-status-pill{font-size:var(--fr8x-font-size, 13px);font-weight:700;background:#f5f8fb;padding:5px 8px;border-radius:14px;white-space:nowrap}.support-ticket-meta{display:flex;flex-wrap:wrap;gap:14px;margin:10px 0;color:#718198;font-size:10px}.support-ticket-meta span{display:flex;align-items:center;gap:5px}.support-original-message,.support-resolution{padding:11px;border:1px solid #e1e8f0;border-radius:9px;margin:10px 0;background:#fafcff}.support-resolution{background:#f0fdf4;border-color:#c8ecd3}.support-original-message strong,.support-resolution strong{font-size:11px}.support-original-message p,.support-resolution p{white-space:pre-wrap;line-height:1.55;color:#52677e;margin:6px 0 0}.support-attachments,.support-conversation,.support-timeline{margin-top:14px}.support-attachments>strong,.support-conversation>strong,.support-timeline>strong{display:block;font-size:var(--fr8x-font-size, 13px);margin-bottom:8px}.support-attachments button{display:inline-flex;align-items:center;gap:6px;margin-right:6px;border:1px solid #d8e2ed;background:#fff;padding:6px 8px;border-radius:7px;color:#1769aa;font-size:var(--fr8x-font-size, 13px);cursor:pointer}.support-conversation{border-top:1px solid #e4eaf1;padding-top:12px}.support-message{max-width:88%;background:#f3f7fb;border:1px solid #e1e8f0;border-radius:9px;padding:8px 10px;margin:7px 0}.support-message.own{margin-left:auto;background:#edf6ff;border-color:#c8e0f5}.support-message span{font-size:var(--fr8x-font-size, 13px);color:#74849a}.support-message p{white-space:pre-wrap;font-size:var(--fr8x-font-size, 13px);line-height:1.5;margin:5px 0 0;color:#2f435b}.support-empty-message{color:#718198;font-size:10px}.support-reply-box{display:flex;gap:8px;align-items:flex-end;margin-top:10px}.support-reply-box textarea{resize:vertical;min-height:56px}.support-reply-box button{display:flex;align-items:center;justify-content:center;gap:5px;border:0;background:#1769aa;color:#fff;border-radius:8px;padding:9px 11px;font-size:var(--fr8x-font-size, 13px);font-weight:700;white-space:nowrap;cursor:pointer}.support-reply-box button:disabled{opacity:.5}.support-timeline{border-top:1px solid #e4eaf1;padding-top:12px}.support-timeline>div{display:flex;gap:8px;margin:8px 0}.support-timeline i{width:7px;height:7px;border:2px solid #4e9acb;background:#fff;border-radius:50%;margin:2px 0 0 2px;flex:none}.support-timeline>div>span{display:flex;flex-direction:column;gap:2px;color:#4d6078}.support-timeline small{font-size:var(--fr8x-font-size, 13px);color:#8795a7}.support-loading{display:flex;justify-content:center;align-items:center;gap:8px;padding:40px;color:#718198}.support-spin{animation:support-spin 1s linear infinite}@keyframes support-spin{to{transform:rotate(360deg)}}
        @media(max-width:720px){.support-centre-backdrop{padding:0;align-items:flex-end}.support-centre{width:100%;height:min(92dvh,900px);border-radius:16px 16px 0 0}.support-centre-body{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) 190px}.support-ticket-list{border-left:0;border-top:1px solid #e3eaf2;display:flex;gap:7px;overflow:auto;padding:9px}.support-ticket-list-head{position:absolute;align-self:flex-start;background:#f8fafc;margin:0;padding:9px 10px;z-index:1}.support-ticket-list-row{min-width:190px;margin-top:29px;height:fit-content}.support-centre-main{padding:14px}.support-centre-head{padding:13px 14px}.support-member-card{align-items:flex-start;flex-direction:column}.support-member-card>span{white-space:normal}}
        @media(max-width:420px){.support-form-grid{grid-template-columns:1fr}.support-centre-head{gap:8px}.support-centre-mark{width:32px;height:32px}.support-centre-heading h2{font-size:14px}.support-ticket-meta{gap:7px}.support-reply-box{flex-direction:column;align-items:stretch}.support-reply-box button{align-self:flex-end}}
      `}</style>
    </div>
  );
}
