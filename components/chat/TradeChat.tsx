'use client';

import React, { useState, useRef, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useChat } from '@/lib/context/ChatContext';
import { GoldenTick } from '@/components/ui/GoldenTick';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { ProfilePreviewModal } from '@/components/ui/ProfilePreviewModal';
import { OrbLoader } from '@/components/ui/LoadingSystem';
import {
  MessagesSquare,
  X,
  Minus,
  Maximize2,
  Trash2,
  Send,
  Search,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

function isRawUUIDOrId(val?: string): boolean {
  if (!val) return false;
  const s = val.trim().toLowerCase();
  return (
    s.startsWith('usr_') ||
    s.startsWith('u-') ||
    s.startsWith('comp_') ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ||
    /^[0-9a-f]{20,}$/i.test(s) ||
    (s.length > 20 && /^[a-z0-9_-]+$/i.test(s))
  );
}

interface SingleChatBoxProps {
  contactId: string;
  isMinimized: boolean;
  onMinimize: () => void;
  onClose: () => void;
  onOpenProfile: (contactName: string) => void;
}

const PresenceDot = ({ status }: { status?: 'active' | 'idle' | 'away' | 'offline' | boolean }) => {
  let color = '#ef4444'; // away
  let title = 'Away / Offline';
  if (status === 'active' || status === true) {
    color = '#10b981'; // active
    title = 'Active Now';
  } else if (status === 'idle') {
    color = '#f59e0b'; // idle
    title = 'Idle (Tab Inactive)';
  } else if (status === 'offline') {
    color = '#94a3b8'; // offline
    title = 'Offline';
  }
  return (
    <span
      title={title}
      style={{
        display: 'inline-block',
        width: '7px',
        height: '7px',
        borderRadius: '50%',
        backgroundColor: color,
        marginRight: '4px',
        verticalAlign: 'middle',
      }}
    />
  );
};

function SingleChatBox({
  contactId,
  isMinimized,
  onMinimize,
  onClose,
  onOpenProfile,
}: SingleChatBoxProps) {
  const {
    getContact,
    getMessagesFor,
    sendMessageTo,
    retryMessage,
    setTyping,
    loadingHistoryByContact,
    typingByContact,
    clearHistoryFor,
  } = useChat();
  const [inputText, setInputText] = useState('');
  const [isMaximized, setIsMaximized] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [clearHistoryError, setClearHistoryError] = useState('');
  const cancelClearButtonRef = useRef<HTMLButtonElement>(null);
  const chatBodyRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!confirmClearHistory) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isClearingHistory) setConfirmClearHistory(false);
    };
    window.addEventListener('keydown', handleEscape);
    const focusTimer = window.setTimeout(() => cancelClearButtonRef.current?.focus(), 0);
    return () => {
      window.removeEventListener('keydown', handleEscape);
      window.clearTimeout(focusTimer);
    };
  }, [confirmClearHistory, isClearingHistory]);

  const cleanKey = contactId.replace(/^c-/, '').toLowerCase();
  const isLoadingHistory = Boolean(loadingHistoryByContact[cleanKey]);
  const isPeerTyping = Boolean(typingByContact[cleanKey]);

  const contact = getContact(contactId);
  const messages = getMessagesFor(contactId);
  const latestOutgoingMessageId = [...messages].reverse().find((message) => message.me)?.id;

  const cleanName =
    contact?.name && !isRawUUIDOrId(contact.name)
      ? contact.name
      : 'Verified Freight Partner';
  const cleanCompany =
    contact?.company && !isRawUUIDOrId(contact.company)
      ? contact.company
      : '';

  useEffect(() => {
    if (!isMinimized && chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [messages, isMinimized]);

  const handleSend = () => {
    if (!inputText.trim()) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    setTyping(contactId, false);
    sendMessageTo(contactId, inputText);
    setInputText('');
  };

  const handleQuick = (txt: string) => {
    sendMessageTo(contactId, txt);
  };

  const handleClearHistory = async () => {
    setIsClearingHistory(true);
    setClearHistoryError('');
    try {
      const cleared = await clearHistoryFor(contactId);
      if (!cleared) {
        setClearHistoryError('Chat history could not be cleared. Please try again.');
        return;
      }
      setConfirmClearHistory(false);
    } finally {
      setIsClearingHistory(false);
    }
  };

  const initials = cleanName
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .join('')
    .substring(0, 2)
    .toUpperCase();

  if (isMinimized) {
    return (
      <div
        className="minichattab"
        onClick={onMinimize}
        title={`Restore chat with ${cleanName}`}
      >
        <div className="avatar" style={{ width: '22px', height: '22px', padding: 0, overflow: 'hidden' }}>
          {(contact as any)?.avatarUrl ? (
            <img src={(contact as any).avatarUrl} alt={cleanName} className="profile-img-avatar" style={{ width: '100%', height: '100%' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--accent-primary, #26313A)', color: '#F8FAFC', fontSize: 'var(--fr8x-font-size, 14px)', fontWeight: 700 }}>
              {initials}
            </div>
          )}
        </div>
        <span className="name" style={{ color: 'var(--fr8x-text, #1e293b)', fontWeight: 700 }}>{cleanName}</span>
        {contact?.hasGoldenTick && <GoldenTick />}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="closebtn close-red-box"
          title="Close chat"
        >
          <X size={13} />
        </button>
      </div>
    );
  }

  return (
    <div className={`singlechatwindow ${isMaximized ? 'maximized' : ''}`}>
      {/* Header */}
      <div className="chathead" style={{ padding: '10px 14px', minHeight: '48px' }}>
        <div
          className="userinfo"
          onClick={() => onOpenProfile(cleanName)}
          style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}
          title="View profile"
        >
          <UserAvatar
            name={cleanName}
            avatarUrl={(contact as any)?.avatarUrl}
            companyLogoUrl={(contact as any)?.companyLogoUrl}
            companyName={contact?.company}
            size={28}
          />
          <div style={{ overflow: 'hidden', minWidth: 0, flex: 1 }}>
            <b style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--fr8x-text, #1e293b)', fontWeight: 800, textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <span style={{ color: 'var(--fr8x-text, #1e293b)', fontWeight: 800 }}>{cleanName}</span>
              {contact?.hasGoldenTick && <GoldenTick />}
            </b>
            <small style={{ display: 'flex', alignItems: 'center', fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--fr8x-muted, #475569)', fontWeight: 500, textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <PresenceDot status={contact?.presenceStatus ?? (contact?.online ? 'active' : 'away')} />
              <span>
                {contact?.presenceStatus
                  ? contact.presenceStatus === 'active'
                    ? 'Active'
                    : contact.presenceStatus === 'idle'
                    ? 'Idle'
                    : contact.presenceStatus === 'offline'
                    ? 'Offline'
                    : 'Away'
                  : contact?.online
                  ? 'Active'
                  : 'Away'}{' '}
                · {cleanCompany}
              </span>
            </small>
          </div>
        </div>

        <div className="ha" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            onClick={onMinimize}
            title="Minimize chat"
            className="actionicon"
            style={{
              width: '26px',
              height: '26px',
              minWidth: '26px',
              minHeight: '26px',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--surface-secondary, #F8FAFC)',
              border: '1px solid var(--border-interactive, #D1D5DB)',
              color: 'var(--text-primary, #1F2937)',
              borderRadius: '5px',
              cursor: 'pointer',
            }}
          >
            <Minus size={14} style={{ stroke: 'currentColor', display: 'block' }} />
          </button>
          <button
            type="button"
            onClick={() => setIsMaximized(!isMaximized)}
            title={isMaximized ? 'Restore normal window' : 'Maximize window'}
            className="actionicon"
            style={{
              width: '26px',
              height: '26px',
              minWidth: '26px',
              minHeight: '26px',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--surface-secondary, #F8FAFC)',
              border: '1px solid var(--border-interactive, #D1D5DB)',
              color: 'var(--text-primary, #1F2937)',
              borderRadius: '5px',
              cursor: 'pointer',
            }}
          >
            <Maximize2 size={14} style={{ stroke: 'currentColor', display: 'block' }} />
          </button>
          <button
            type="button"
            onClick={() => { setClearHistoryError(''); setConfirmClearHistory(true); }}
            title="Clear chat history"
            aria-label="Clear chat history"
            className="actionicon"
            style={{
              width: '26px',
              height: '26px',
              minWidth: '26px',
              minHeight: '26px',
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--surface-secondary, #F8FAFC)',
              border: '1px solid var(--border-interactive, #D1D5DB)',
              color: 'var(--text-primary, #1F2937)',
              borderRadius: '5px',
              cursor: 'pointer',
            }}
          >
            <Trash2 size={14} style={{ stroke: 'currentColor', display: 'block' }} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close chat"
            className="close-red-box"
            style={{ padding: 0 }}
          >
            <X size={14} style={{ stroke: 'currentColor', display: 'block' }} />
          </button>
        </div>
      </div>

      {confirmClearHistory && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isClearingHistory) setConfirmClearHistory(false);
          }}
          style={{ position: 'fixed', inset: 0, zIndex: 12000, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(15, 23, 42, 0.48)' }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-chat-title"
            aria-describedby="clear-chat-description"
            style={{ width: 'min(100%, 360px)', borderRadius: 12, padding: 20, background: 'var(--surface-primary, #fff)', boxShadow: 'none' }}
          >
            <h2 id="clear-chat-title" style={{ margin: 0, fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--text-primary, #1f2937)' }}>Clear chat history?</h2>
            <p id="clear-chat-description" style={{ margin: '10px 0 18px', fontSize: 'var(--fr8x-font-size, 14px)', lineHeight: 1.5, color: 'var(--text-secondary, #64748b)' }}>
              This removes the conversation from your account. The other participant will keep their chat history.
            </p>
            {clearHistoryError && <p role="alert" style={{ color: '#b91c1c', fontSize: 'var(--fr8x-font-size, 14px)' }}>{clearHistoryError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button ref={cancelClearButtonRef} type="button" disabled={isClearingHistory} onClick={() => setConfirmClearHistory(false)} style={{ minHeight: 40, padding: '0 14px', borderRadius: 8, border: '1px solid var(--border-interactive, #cbd5e1)', background: 'transparent', cursor: 'pointer' }}>Cancel</button>
              <button type="button" disabled={isClearingHistory} onClick={handleClearHistory} style={{ minHeight: 40, padding: '0 14px', borderRadius: 8, border: 0, background: '#b91c1c', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{isClearingHistory ? 'Clearing…' : 'Clear history'}</button>
            </div>
          </section>
        </div>
      )}

      {/* Linked Freight Record Context Bar */}
      {contact?.contextRecord && (
        <div className="freightcontextbar">
          <span style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--text-primary, #1F2937)' }}>
            <ShieldCheck size={12} color="var(--accent-primary, #006B68)" />
            <span>Trade Context</span>
          </span>
          <span className="conttitle" style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 'min(240px, 55vw)', fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--text-secondary, #64748B)' }}>
            {contact.contextRecord.title || 'Direct Freight Discussion'}
          </span>
        </div>
      )}

      {/* Messages Scroll Area */}
      <div className="chatbody messages" ref={chatBodyRef}>
        {isLoadingHistory && messages.length === 0 ? (
          <OrbLoader variant="section" message="Loading conversation history…" delayMs={180} />
        ) : messages.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '20px 10px', color: 'var(--text-secondary, #64748B)', fontSize: 'var(--fr8x-font-size, 14px)' }}>
            No messages yet. Send a trade message to start negotiation.
          </div>
        ) : (
          <>
            {messages.map((m) => (
              <React.Fragment key={m.id}>
                <div className={`msg ${m.me ? 'me' : ''}`}>
                  <div style={{ color: 'var(--text-primary, #1F2937)', fontWeight: 500 }}>{m.text}</div>
                  <small style={{ color: m.status === 'failed' ? '#B91C1C' : 'var(--text-secondary, #64748B)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span>
                      {m.time}
                    </span>
                    {m.me && m.id === latestOutgoingMessageId && m.status === 'sending' && <span aria-label="Sending">…</span>}
                    {m.me && m.status === 'failed' && <span title={m.error || 'Message failed to send.'}>Failed</span>}
                    {m.me && m.status === 'failed' && (
                      <button
                        type="button"
                        title={m.error ? `Retry (${m.error})` : 'Retry sending message'}
                        onClick={() => retryMessage(contactId, m.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          border: 'none',
                          background: 'transparent',
                          color: '#B91C1C',
                          fontWeight: 700,
                          fontSize: 'var(--fr8x-font-size, 14px)',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        <RefreshCw size={11} /> Retry
                      </button>
                    )}
                  </small>
                </div>
                {m.me && m.id === latestOutgoingMessageId && m.status !== 'sending' && m.status !== 'failed' && (
                  <div
                    style={{
                      alignSelf: 'flex-end',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      marginTop: '-1px',
                      marginBottom: '2px',
                      paddingRight: '1px',
                      lineHeight: 0,
                    }}
                    title={m.status === 'read' ? 'Read' : 'Sent'}
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-label={m.status === 'read' ? 'Message read' : 'Message sent'}
                      style={{
                        display: 'block',
                        color: m.status === 'read' ? '#16A34A' : '#929292',
                        transition: 'color 0.2s ease',
                      }}
                    >
                      <path
                        d="M2.5 8.5L6.2 12.2L13.5 4.2"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                )}
              </React.Fragment>
            ))}
            {isPeerTyping && (
              <div style={{ fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--text-secondary, #64748B)', fontStyle: 'italic', padding: '2px 4px' }}>
                {cleanName} is typing…
              </div>
            )}
          </>
        )}
      </div>

      {/* Quick Freight Responses */}
      <div className="quick">
        <button onClick={() => handleQuick('Can you share your latest spot rate?')}>
          Spot rate?
        </button>
        <button onClick={() => handleQuick('Please confirm container cargo-ready date.')}>
          Cargo ready
        </button>
        <button onClick={() => handleQuick('Can you confirm free time days?')}>
          Free time
        </button>
        <button onClick={() => handleQuick('Please share vessel sailing schedule.')}>
          Sailing date
        </button>
      </div>

      {/* Text Compose Area - NO ATTACHMENTS ALLOWED */}
      <div className="compose">
        <textarea
          placeholder="Type trade message (Enter to send)…"
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            setTyping(contactId, Boolean(e.target.value.trim()));
            if (e.target.value.trim()) {
              typingTimerRef.current = setTimeout(() => setTyping(contactId, false), 4000);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <button type="button" onClick={handleSend} disabled={!inputText.trim()} title="Send message" className="sendbtn" style={{ padding: 0, opacity: inputText.trim() ? 1 : 0.6 }}>
          <Send size={15} style={{ stroke: 'currentColor', display: 'block' }} />
        </button>
      </div>
    </div>
  );
}

export function TradeChat() {
  const {
    isLauncherOpen,
    toggleLauncher,
    setIsLauncherOpen,
    activeWindows,
    contacts,
    totalUnreadCount,
    connectionState,
    openChatWith,
    closeChatWindow,
    toggleMinimizeWindow,
  } = useChat();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProfileName, setSelectedProfileName] = useState<string | null>(null);

  const pathname = usePathname();
  const prevPathRef = useRef(pathname);

  // Route change listener: Auto-minimize open active windows and close launcher on navigation
  useEffect(() => {
    if (prevPathRef.current && prevPathRef.current !== pathname) {
      if (isLauncherOpen) {
        setIsLauncherOpen(false);
      }
      activeWindows.forEach((win) => {
        if (!win.isMinimized) {
          toggleMinimizeWindow(win.contactId);
        }
      });
    }
    prevPathRef.current = pathname;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const filteredContacts = contacts.filter((c) => {
    const cleanName = c.name && !isRawUUIDOrId(c.name) ? c.name : 'Verified Freight Partner';
    const cleanRole = c.role && !isRawUUIDOrId(c.role) ? c.role : 'Forwarding Specialist';
    const cleanCompany = c.company && !isRawUUIDOrId(c.company) ? c.company : '';
    return (cleanName + ' ' + cleanRole + ' ' + cleanCompany).toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <>
      {/* Profile Modal when profile icon is clicked */}
      <ProfilePreviewModal
        isOpen={Boolean(selectedProfileName)}
        onClose={() => setSelectedProfileName(null)}
        personName={selectedProfileName || ''}
      />

      {/* Multi-Window Chat Tray (Docked Bottom Right on desktop; single full-screen window on mobile) */}
      <div
        className="multichattray"
        style={{
          right: isLauncherOpen ? '425px' : '76px',
          transition: 'right 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {activeWindows.map((win) => (
          <SingleChatBox
            key={win.contactId}
            contactId={win.contactId}
            isMinimized={win.isMinimized}
            onMinimize={() => toggleMinimizeWindow(win.contactId)}
            onClose={() => closeChatWindow(win.contactId)}
            onOpenProfile={(name) => setSelectedProfileName(name)}
          />
        ))}
      </div>

      {/* Contacts List Launcher Popup */}
      {isLauncherOpen && (
        <section className="chatlauncherpanel" aria-label="Nexus Communication">
          <div className="chathead" style={{ padding: '12px 14px' }}>
            <MessagesSquare size={18} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b style={{ color: 'var(--fr8x-text, #1e293b)', fontSize: 'var(--fr8x-font-size, 14px)', fontWeight: 800 }}>Nexus Direct Chat</b>
              <small style={{ display: 'block', fontSize: 'var(--fr8x-font-size, 14px)', color: 'var(--fr8x-muted, #475569)', fontWeight: 500 }}>
                {connectionState === 'CONNECTED'
                  ? 'WebSocket Realtime Connected'
                  : connectionState === 'CONNECTING'
                  ? 'Connecting to Realtime…'
                  : connectionState === 'RECONNECTING'
                  ? 'Reconnecting Realtime…'
                  : connectionState === 'AUTHENTICATION_ERROR'
                  ? 'Chat Auth Pending Configuration'
                  : 'Direct verified participant communication'}
              </small>
            </div>
            <button
              onClick={toggleLauncher}
              title="Close directory"
              className="actionicon"
              style={{
                width: '28px',
                height: '28px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--surface-secondary, #F8FAFC)',
                border: '1px solid var(--border-subtle, #E5E7EB)',
                color: 'var(--text-secondary, #64748B)',
                borderRadius: '6px',
              }}
            >
              <X size={16} />
            </button>
          </div>

          <div className="chatsearch">
            <div style={{ position: 'relative' }}>
              <input
                placeholder="Search contacts, company, role…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="chatbody" style={{ maxHeight: '320px', overflowY: 'auto' }}>
            {filteredContacts.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--mut)', fontSize: 'var(--fr8x-font-size, 14px)' }}>
                No matching verified contacts.
              </div>
            ) : (
              filteredContacts.map((c) => {
                const displayName = c.name && !isRawUUIDOrId(c.name) ? c.name : 'Verified Freight Partner';
                const displayRole = c.role && !isRawUUIDOrId(c.role) ? c.role : 'Forwarding Specialist';
                const displayCompany = c.company && !isRawUUIDOrId(c.company) ? c.company : '';
                const initials = displayName.split(' ').map((p) => p[0]).filter(Boolean).join('').substring(0, 2).toUpperCase();

                return (
                  <div
                    key={c.id}
                    className="chatcontact"
                    onClick={() => {
                      openChatWith(c.id);
                      setIsLauncherOpen(false);
                    }}
                  >
                    <UserAvatar
                      name={displayName}
                      avatarUrl={(c as any).avatarUrl}
                      companyLogoUrl={(c as any).companyLogoUrl}
                      companyName={c?.company}
                      size={28}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {displayName}
                        </span>
                        {c.hasGoldenTick && <GoldenTick />}
                      </b>
                      <small style={{ display: 'flex', alignItems: 'center' }}>
                        <PresenceDot status={c.presenceStatus ?? (c.online ? 'active' : 'away')} />
                        <span>
                          {c.presenceStatus
                            ? c.presenceStatus === 'active'
                              ? 'Active'
                              : c.presenceStatus === 'idle'
                              ? 'Idle'
                              : c.presenceStatus === 'offline'
                              ? 'Offline'
                              : 'Away'
                            : c.online
                            ? 'Active'
                            : 'Away'}{' '}
                          · {displayRole} ({displayCompany})
                        </span>
                      </small>
                      {c.contextRecord && (
                        <span
                          style={{
                            display: 'inline-block',
                            fontSize: 'var(--fr8x-font-size, 14px)',
                            color: 'var(--accent-primary, #006B68)',
                            background: 'var(--surface-secondary, #F8FAFC)',
                            border: '1px solid var(--border-subtle, #E5E7EB)',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            marginTop: '3px',
                          }}
                        >
                          {c.contextRecord.title ? c.contextRecord.title.substring(0, 32) : 'Active Freight Context'}
                        </span>
                      )}
                    </div>
                    {c.unreadCount > 0 && <span className="badge blue">{c.unreadCount}</span>}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Floating Bottom-Right Launcher Action Button (hidden on /rates where chat opens from navbar) */}
      {!pathname?.startsWith('/rates') && (
        <button
          className="chatfab"
          onClick={toggleLauncher}
          title="Open Nexus"
          aria-label="Open Nexus"
        >
          <MessagesSquare size={20} />
          {totalUnreadCount > 0 && <span className="n">{totalUnreadCount}</span>}
        </button>
      )}
    </>
  );
}
