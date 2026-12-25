'use client';

import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback, ReactNode } from 'react';
import { ChatContact, ChatMessage, ActiveChatWindow } from '@/lib/types';
import { useAuth } from './AuthContext';
import { ChatConnectionState, NhostChatRealtimeClient } from '@/lib/nhost/chatClient';
import {
  MUTATION_INSERT_MESSAGE,
  MUTATION_CLEAR_CONVERSATION_HISTORY,
  MUTATION_MARK_MESSAGES_READ,
  MUTATION_UPSERT_CONVERSATION,
  MUTATION_UPSERT_PRESENCE,
  QUERY_CONVERSATION_BY_DIRECT_KEY,
  QUERY_CONVERSATION_MEMBER,
  QUERY_CONVERSATION_MESSAGES,
  QUERY_MISSED_MESSAGES,
  SUB_CHAT_CONVERSATIONS,
  SUB_CHAT_MESSAGES,
  SUB_CHAT_PRESENCE,
} from '@/lib/nhost/chatQueries';

const INITIAL_CONTACTS: ChatContact[] = [];
const INITIAL_MESSAGES: Record<string, ChatMessage[]> = {};
const CHAT_CONTACTS_KEY = 'fr8x_chat_contacts';
const CHAT_MESSAGES_KEY = 'fr8x_chat_messages';
const CHAT_CLEARED_AT_KEY = 'fr8x_chat_cleared_at';
const scopedKey = (base: string, uid?: string) => (uid && uid !== 'guest' ? `${base}_${uid}` : base);

interface ChatContextType {
  isLauncherOpen: boolean;
  setIsLauncherOpen: (open: boolean) => void;
  toggleLauncher: () => void;
  activeWindows: ActiveChatWindow[];
  contacts: ChatContact[];
  allMessages: Record<string, ChatMessage[]>;
  totalUnreadCount: number;
  connectionState: ChatConnectionState;
  loadingHistoryByContact: Record<string, boolean>;
  typingByContact: Record<string, boolean>;
  openChatWith: (contactId: string, context?: ChatContact['contextRecord'], contactDetails?: Partial<ChatContact>) => void;
  closeChatWindow: (contactId: string) => void;
  toggleMinimizeWindow: (contactId: string) => void;
  sendMessageTo: (contactId: string, text: string) => void;
  retryMessage: (contactId: string, messageId: string) => void;
  clearHistoryFor: (contactId: string) => Promise<boolean>;
  setTyping: (contactId: string, isTyping: boolean) => void;
  getContact: (contactId: string) => ChatContact | undefined;
  getMessagesFor: (contactId: string) => ChatMessage[];
}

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

function resolveCleanIdentity(
  _contactId: string,
  context?: ChatContact['contextRecord'],
  providedDetails?: Partial<ChatContact>
): { name: string; company: string; role: string; avatarUrl?: string } {
  let name = providedDetails?.name && !isRawUUIDOrId(providedDetails.name) ? providedDetails.name : '';
  const company = providedDetails?.company && !isRawUUIDOrId(providedDetails.company) ? providedDetails.company : '';
  const role = providedDetails?.role && !isRawUUIDOrId(providedDetails.role) ? providedDetails.role : 'Forwarding Specialist';

  if (!name && context?.title) {
    const match = context.title.match(/Chat with\s+([^·|\n]+)/i);
    if (match && match[1] && !isRawUUIDOrId(match[1])) {
      name = match[1].trim();
    } else if (!isRawUUIDOrId(context.title)) {
      name = context.title.split('·')[0].trim();
    }
  }

  if (!name || isRawUUIDOrId(name)) {
    name = 'Verified Freight Partner';
  }

  return { name, company, role, avatarUrl: providedDetails?.avatarUrl };
}

function buildDirectKey(uidA: string, uidB: string): string {
  const a = uidA.trim().toLowerCase().replace(/^c-/, '');
  const b = uidB.trim().toLowerCase().replace(/^c-/, '');
  return a <= b ? `${a}:${b}` : `${b}:${a}`;
}

function formatMessageTime(iso?: string): string {
  if (!iso) return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isChatForegroundVisible(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus();
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

function safeSaveLocalStorage(key: string, data: any, uid?: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(scopedKey(key, uid), JSON.stringify(data));
  } catch (err: any) {
    if (err.name === 'QuotaExceededError') {
      console.warn(`[ChatContext] LocalStorage quota exceeded writing ${key}. Pruning old records.`);
    }
  }
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [isLauncherOpen, setIsLauncherOpen] = useState(false);
  const [activeWindows, setActiveWindows] = useState<ActiveChatWindow[]>([]);
  const activeWindowsRef = useRef<ActiveChatWindow[]>([]);
  useEffect(() => {
    activeWindowsRef.current = activeWindows;
  }, [activeWindows]);

  useEffect(() => {
    if (!user?.uid || user.uid === 'guest') return;
    const markActuallyVisibleConversationsRead = () => {
      if (!isChatForegroundVisible()) return;
      const client = clientRef.current;
      if (!client) return;
      const visiblePeerIds = activeWindowsRef.current
        .filter((window) => !window.isMinimized)
        .map((window) => window.contactId.replace(/^c-/, '').toLowerCase());
      for (const peerId of visiblePeerIds) {
        const conversationId = conversationIdByPeerRef.current.get(peerId);
        if (!conversationId) continue;
        void client.executeGraphQL(MUTATION_MARK_MESSAGES_READ, {
          conversationId,
          recipientId: user.uid,
          readAt: new Date().toISOString(),
        });
      }
      if (visiblePeerIds.length > 0) {
        setContacts((previous) => {
          const visiblePeers = new Set(visiblePeerIds);
          const next = previous.map((contact) =>
            visiblePeers.has(contact.id.replace(/^c-/, '').toLowerCase())
              ? { ...contact, unreadCount: 0 }
              : contact
          );
          safeSaveLocalStorage(CHAT_CONTACTS_KEY, next, user.uid);
          return next;
        });
      }
    };
    window.addEventListener('focus', markActuallyVisibleConversationsRead);
    document.addEventListener('visibilitychange', markActuallyVisibleConversationsRead);
    return () => {
      window.removeEventListener('focus', markActuallyVisibleConversationsRead);
      document.removeEventListener('visibilitychange', markActuallyVisibleConversationsRead);
    };
  }, [user?.uid]);

  // SSR Hydration Safe: Initialize to empty on both server & client initial render
  const [contacts, setContacts] = useState<ChatContact[]>(INITIAL_CONTACTS);
  const [allMessages, setAllMessages] = useState<Record<string, ChatMessage[]>>(INITIAL_MESSAGES);
  const [connectionState, setConnectionState] = useState<ChatConnectionState>('DISCONNECTED');
  const [loadingHistoryByContact, setLoadingHistoryByContact] = useState<Record<string, boolean>>({});
  const [typingByContact, setTypingByContact] = useState<Record<string, boolean>>({});

  const clientRef = useRef<NhostChatRealtimeClient | null>(null);
  const contactsRef = useRef<ChatContact[]>(INITIAL_CONTACTS);
  const conversationIdByPeerRef = useRef<Map<string, string>>(new Map());
  const clearedAtByPeerRef = useRef<Map<string, string>>(new Map());
  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);
  const lastSyncedAtRef = useRef<string>(new Date(Date.now() - 5 * 60_000).toISOString());
  const sessionIdRef = useRef<string>(
    typeof window !== 'undefined' ? `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` : 'sess_ssr'
  );

  // Helper to merge authoritative server rows with deduplication by `id` and `clientMessageId`
  const mergeServerMessages = useCallback(
    (rows: any[], currentUid: string, currentEmail: string, myDisplayName: string) => {
      if (!Array.isArray(rows) || rows.length === 0) return;

      const newUnreadByPeer = new Map<string, number>();

      setAllMessages((prev) => {
        let changed = false;
        const nextMap = { ...prev };

        for (const row of rows) {
          if (!row || row.deleted_at) continue;
          const senderClean = String(row.sender_id || '').toLowerCase().replace(/^c-/, '');
          const recipientClean = String(row.recipient_id || '').toLowerCase().replace(/^c-/, '');
          const isMe =
            senderClean === currentUid.toLowerCase() ||
            (Boolean(currentEmail) && senderClean === currentEmail.toLowerCase());
          const peerKey = isMe ? recipientClean : senderClean;
          if (!peerKey) continue;

          const clearedAt = clearedAtByPeerRef.current.get(peerKey);
          if (clearedAt && row.created_at && new Date(row.created_at).getTime() <= new Date(clearedAt).getTime()) continue;

          if (row.conversation_id) {
            conversationIdByPeerRef.current.set(peerKey, row.conversation_id);
          }
          if (row.created_at && row.created_at > lastSyncedAtRef.current) {
            lastSyncedAtRef.current = row.created_at;
          }

          const formatted: ChatMessage = {
            id: row.id,
            clientMessageId: row.client_message_id || undefined,
            conversationId: row.conversation_id,
            senderUid: row.sender_id,
            senderName: isMe ? myDisplayName : 'Verified Partner',
            me: isMe,
            text: row.content,
            time: formatMessageTime(row.created_at),
            createdAt: row.created_at,
            status: row.read_at ? 'read' : 'sent',
            error: undefined,
          };

          const existingList = nextMap[peerKey] || [];
          const matchIdx = existingList.findIndex(
            (m) =>
              m.id === row.id ||
              (row.client_message_id && m.clientMessageId === row.client_message_id)
          );

          if (matchIdx >= 0) {
            const cur = existingList[matchIdx];
            if (cur.id !== formatted.id || cur.status !== formatted.status || cur.text !== formatted.text) {
              const updatedList = [...existingList];
              updatedList[matchIdx] = { ...cur, ...formatted };
              nextMap[peerKey] = updatedList;
              changed = true;
            }
          } else {
            const updatedList = [...existingList, formatted].sort((a, b) =>
              (a.createdAt || '').localeCompare(b.createdAt || '')
            );
            nextMap[peerKey] = updatedList;
            changed = true;

            if (!isMe && !row.read_at) {
              const isOpenAndVisible = activeWindowsRef.current.some(
                (w) => w.contactId.replace(/^c-/, '').toLowerCase() === peerKey && !w.isMinimized
              );
              if (!isOpenAndVisible || !isChatForegroundVisible()) {
                newUnreadByPeer.set(peerKey, (newUnreadByPeer.get(peerKey) || 0) + 1);
              } else if (row.conversation_id && clientRef.current) {
                void clientRef.current.executeGraphQL(MUTATION_MARK_MESSAGES_READ, {
                  conversationId: row.conversation_id,
                  recipientId: currentUid,
                  readAt: new Date().toISOString(),
                });
              }
            }
          }
        }

        if (changed) {
          safeSaveLocalStorage(CHAT_MESSAGES_KEY, nextMap, currentUid);
          return nextMap;
        }
        return prev;
      });

      if (newUnreadByPeer.size > 0) {
        setContacts((prev) => {
          const updated = prev.map((c) => {
            const cleanCid = c.id.replace(/^c-/, '').toLowerCase();
            const inc = newUnreadByPeer.get(cleanCid) || 0;
            return inc > 0 ? { ...c, unreadCount: (c.unreadCount || 0) + inc } : c;
          });
          safeSaveLocalStorage(CHAT_CONTACTS_KEY, updated, currentUid);
          return updated;
        });
      }
    },
    []
  );

  // Client hydration from localStorage after mount & remote directory integration
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!user?.uid || user.uid === 'guest') {
      setContacts(INITIAL_CONTACTS);
      setAllMessages(INITIAL_MESSAGES);
      setActiveWindows([]);
      setIsLauncherOpen(false);
      conversationIdByPeerRef.current.clear();
      clearedAtByPeerRef.current.clear();
      return;
    }

    const cKey = scopedKey(CHAT_CONTACTS_KEY, user.uid);
    const mKey = scopedKey(CHAT_MESSAGES_KEY, user.uid);

    try {
      const savedClearCutoffs = localStorage.getItem(scopedKey(CHAT_CLEARED_AT_KEY, user.uid));
      clearedAtByPeerRef.current = new Map(
        savedClearCutoffs ? Object.entries(JSON.parse(savedClearCutoffs) as Record<string, string>) : []
      );
      const savedContacts = localStorage.getItem(cKey);
      if (savedContacts) {
        const parsed = JSON.parse(savedContacts);
        if (Array.isArray(parsed)) {
          const dummyIds = new Set(['sarah', 'kiran', 'ravi', 'priya']);
          const sanitized = parsed
            .filter((c: any) => !dummyIds.has(c.id))
            .map((c: any) => {
              if (isRawUUIDOrId(c.name) || !c.name) {
                const clean = resolveCleanIdentity(c.id, c.contextRecord, c);
                return { ...c, name: clean.name, company: clean.company, role: clean.role };
              }
              return c;
            });
          setContacts(sanitized);
        }
      } else {
        setContacts(INITIAL_CONTACTS);
      }

      const savedMessages = localStorage.getItem(mKey);
      if (savedMessages) {
        const parsed = JSON.parse(savedMessages);
        if (parsed && typeof parsed === 'object') {
          const dummyIds = new Set(['sarah', 'kiran', 'ravi', 'priya']);
          const clean: Record<string, ChatMessage[]> = {};
          Object.keys(parsed).forEach((k) => {
            if (!dummyIds.has(k)) {
              const cutoff = clearedAtByPeerRef.current.get(k);
              clean[k] = cutoff
                ? (parsed[k] as ChatMessage[]).filter((message) => !message.createdAt || new Date(message.createdAt).getTime() > new Date(cutoff).getTime())
                : parsed[k];
            }
          });
          setAllMessages(clean);
        }
      } else {
        setAllMessages(INITIAL_MESSAGES);
      }
    } catch {}

    const loadRemoteContactsAndMembers = async () => {
      try {
        const [contactsRes, membersRes] = await Promise.allSettled([
          fetch('/api/contacts').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/members').then((r) => (r.ok ? r.json() : null)),
        ]);

        const remoteContacts: any[] =
          contactsRes.status === 'fulfilled' && contactsRes.value?.data ? contactsRes.value.data : [];
        const remoteMembers: any[] =
          membersRes.status === 'fulfilled' && membersRes.value?.members ? membersRes.value.members : [];

        setContacts((prev) => {
          const map = new Map<string, ChatContact>();
          for (const c of prev) {
            if (c.id) map.set(c.id.toLowerCase().replace(/^c-/, ''), c);
          }

          for (const m of remoteMembers) {
            if (!m.uid || (user?.uid && m.uid === user.uid)) continue;
            const key = m.uid.toLowerCase().replace(/^c-/, '');
            const existing = map.get(key);
            const isOnline = Boolean(m.isOnline || m.status === 'active' || m.status === 'online');
            const cleanName =
              m.displayName || `${m.firstName || ''} ${m.lastName || ''}`.trim() || 'Verified Partner';
            map.set(key, {
              id: m.uid,
              name: cleanName,
              company: m.company || '',
              role: m.designation || 'Freight Specialist',
              avatarUrl: m.avatarUrl || existing?.avatarUrl,
              location: m.location || m.city || 'Global',
              timezone: m.timezone || 'Asia/Kolkata',
              online: existing?.online ?? isOnline,
              presenceStatus: existing?.presenceStatus ?? (isOnline ? 'active' : 'away'),
              unreadCount: existing?.unreadCount || 0,
              hasGoldenTick: Boolean(m.hasGoldenTick),
              contextRecord: existing?.contextRecord,
            });
          }

          for (const c of remoteContacts) {
            const rawId = c.contact_profile_id || c.uid || c.id;
            if (!rawId || (user?.uid && rawId === user.uid)) continue;
            const key = String(rawId).toLowerCase().replace(/^c-/, '');
            const existing = map.get(key);
            const isOnline = c.status === 'live' || c.status === 'online' || existing?.online;
            map.set(key, {
              id: rawId,
              name: c.name || existing?.name || 'Verified Partner',
              company: c.company || existing?.company || '',
              role: c.designation || existing?.role || 'Freight Specialist',
              avatarUrl: c.avatar_url || existing?.avatarUrl,
              location: c.location || existing?.location || 'Global',
              timezone: c.timezone || existing?.timezone || 'Asia/Kolkata',
              online: Boolean(isOnline),
              presenceStatus: isOnline ? 'active' : existing?.presenceStatus || 'away',
              unreadCount: existing?.unreadCount || 0,
              hasGoldenTick: Boolean(c.is_favorite || existing?.hasGoldenTick),
              contextRecord: existing?.contextRecord,
            });
          }

          const merged = Array.from(map.values());
          safeSaveLocalStorage(CHAT_CONTACTS_KEY, merged, user?.uid);
          return merged;
        });
      } catch (err) {
        console.warn('[ChatContext] loadRemoteContactsAndMembers error:', err);
      }
    };

    if (!user?.uid || user.uid === 'guest') return;
    loadRemoteContactsAndMembers();
  }, [user?.uid]);

  // WebSocket-first Nhost GraphQL Realtime lifecycle (replaces 3s polling & N-contact presence polling)
  useEffect(() => {
    if (typeof window === 'undefined' || !user?.uid || user.uid === 'guest') return;

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    const client = new NhostChatRealtimeClient({
      onStateChange: (nextState) => {
        if (!cancelled) setConnectionState(nextState);
      },
      onReconnected: async () => {
        if (cancelled) return;
        const missed = await client.executeGraphQL<{ chat_messages: any[] }>(QUERY_MISSED_MESSAGES, {
          since: lastSyncedAtRef.current,
          limit: 50,
        });
        if (missed.data?.chat_messages) {
          mergeServerMessages(missed.data.chat_messages, user.uid, user.email || '', user.displayName || 'Me');
        }
      },
    });
    clientRef.current = client;

    (async () => {
      const token = await client.getValidToken();
      if (!token || cancelled) return;

      // 1. Live messages subscription (incoming, outgoing confirmation, edits, read_at)
      unsubs.push(
        client.subscribe<{ chat_messages: any[] }>(
          SUB_CHAT_MESSAGES,
          { limit: 50 },
          {
            next: (data) => {
              if (data.chat_messages) {
                mergeServerMessages(data.chat_messages, user.uid, user.email || '', user.displayName || 'Me');
              }
            },
          }
        )
      );

      // 2. Live conversations subscription (direct_key <-> conversation_id mapping & context)
      unsubs.push(
        client.subscribe<{ chat_conversations: any[] }>(
          SUB_CHAT_CONVERSATIONS,
          { limit: 50 },
          {
            next: (data) => {
              if (!data.chat_conversations) return;
              for (const conv of data.chat_conversations) {
                if (conv.direct_key && conv.id) {
                  const parts = String(conv.direct_key).split(':');
                  const myClean = user.uid.toLowerCase().replace(/^c-/, '');
                  const peer = parts.find((p) => p !== myClean);
                  if (peer) conversationIdByPeerRef.current.set(peer, conv.id);
                }
              }
            },
          }
        )
      );

      // 3. Single batched presence & typing subscription (replaces N per-contact requests)
      const cutoff = new Date(Date.now() - 5 * 60_000).toISOString();
      unsubs.push(
        client.subscribe<{ chat_presence_sessions: any[] }>(
          SUB_CHAT_PRESENCE,
          { cutoff, limit: 100 },
          {
            next: (data) => {
              if (!data.chat_presence_sessions) return;
              const nowMs = Date.now();
              const statusByUser = new Map<string, 'active' | 'idle' | 'away' | 'offline'>();
              const typingMap: Record<string, boolean> = {};

              for (const p of data.chat_presence_sessions) {
                const uidKey = String(p.user_id || '').toLowerCase().replace(/^c-/, '');
                if (!uidKey) continue;
                if (!statusByUser.has(uidKey)) {
                  const st = p.status === 'active' || p.status === 'idle' || p.status === 'away' ? p.status : 'offline';
                  statusByUser.set(uidKey, st);
                }
                const expectedConvId = conversationIdByPeerRef.current.get(uidKey);
                if (
                  expectedConvId &&
                  p.typing_conversation_id === expectedConvId &&
                  p.typing_expires_at &&
                  new Date(p.typing_expires_at).getTime() > nowMs
                ) {
                  typingMap[uidKey] = true;
                }
              }

              setTypingByContact(typingMap);
              setContacts((prev) =>
                prev.map((c) => {
                  const key = c.id.toLowerCase().replace(/^c-/, '');
                  const st = statusByUser.get(key) || 'offline';
                  const online = st === 'active' || st === 'idle';
                  if (c.presenceStatus === st && c.online === online) return c;
                  return { ...c, presenceStatus: st, online };
                })
              );
            },
          }
        )
      );

      // Publish own initial presence session + 60s heartbeat
      const publishPresence = (status: 'active' | 'idle' | 'away') =>
        client.executeGraphQL(MUTATION_UPSERT_PRESENCE, {
          sessionId: sessionIdRef.current,
          status,
          lastSeenAt: new Date().toISOString(),
          typingConversationId: null,
          typingExpiresAt: null,
        });

      await publishPresence('active');
      const heartbeatTimer = setInterval(() => {
        if (!cancelled && document.visibilityState === 'visible') {
          void publishPresence('active');
        }
      }, 60_000);
      const onVisibility = () => {
        if (!cancelled) {
          void publishPresence(document.visibilityState === 'visible' ? 'active' : 'idle');
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      unsubs.push(() => {
        clearInterval(heartbeatTimer);
        document.removeEventListener('visibilitychange', onVisibility);
      });
    })();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => {
        try {
          u();
        } catch {}
      });
      client.dispose();
      clientRef.current = null;
    };
  }, [user?.uid, user?.email, user?.displayName, mergeServerMessages]);

  const totalUnreadCount = contacts.reduce((sum, c) => sum + c.unreadCount, 0);

  const toggleLauncher = () => {
    setIsLauncherOpen((prev) => !prev);
  };

  const getContact = (contactId: string) => {
    const clean = contactId.replace(/^c-/, '');
    return contacts.find(
      (c) =>
        c.id === contactId ||
        c.id === clean ||
        c.id === `c-${clean}` ||
        c.id.toLowerCase() === clean.toLowerCase()
    );
  };

  const getMessagesFor = (contactId: string) => {
    const clean = contactId.replace(/^c-/, '').toLowerCase();
    return allMessages[contactId] || allMessages[clean] || [];
  };

  const openChatWith = async (
    contactId: string,
    context?: ChatContact['contextRecord'],
    contactDetails?: Partial<ChatContact>
  ) => {
    const cleanId = contactId.replace(/^c-/, '').toLowerCase();
    const target = contacts.find(
      (c) => c.id === contactId || c.id.toLowerCase().replace(/^c-/, '') === cleanId
    );
    let nextContacts: ChatContact[];

    const sanitizedContext = context
      ? {
          ...context,
          id: isRawUUIDOrId(context.id)
            ? context.type
              ? `${context.type.toUpperCase()}`
              : 'TRADE-REF'
            : context.id,
        }
      : undefined;

    if (!target) {
      const clean = resolveCleanIdentity(contactId, sanitizedContext, contactDetails);
      const newContact: ChatContact = {
        id: contactId,
        name: clean.name,
        role: clean.role,
        company: clean.company,
        avatarUrl: clean.avatarUrl,
        location: 'Global',
        timezone: 'Asia/Kolkata',
        online: true,
        unreadCount: 0,
        contextRecord: sanitizedContext,
      };
      nextContacts = [newContact, ...contacts];
    } else {
      nextContacts = contacts.map((c) => {
        if (c.id !== contactId && c.id.toLowerCase().replace(/^c-/, '') !== cleanId) return c;
        const clean = resolveCleanIdentity(contactId, sanitizedContext || c.contextRecord, {
          name: c.name,
          company: c.company,
          role: c.role,
          avatarUrl: c.avatarUrl,
          ...contactDetails,
        });
        return {
          ...c,
          name: clean.name,
          company: clean.company,
          role: clean.role,
          avatarUrl: clean.avatarUrl || c.avatarUrl,
          unreadCount: 0,
          contextRecord: sanitizedContext || c.contextRecord,
        };
      });
    }

    setContacts(nextContacts);
    safeSaveLocalStorage(CHAT_CONTACTS_KEY, nextContacts, user?.uid);

    // Open or restore window immediately
    setActiveWindows((prev) => {
      const existing = prev.find((w) => w.contactId === contactId || w.contactId.toLowerCase().replace(/^c-/, '') === cleanId);
      if (existing) {
        return prev.map((w) =>
          w.contactId === contactId || w.contactId.toLowerCase().replace(/^c-/, '') === cleanId
            ? { ...w, isMinimized: false }
            : w
        );
      }
      const currentList = prev.length >= 4 ? prev.slice(1) : prev;
      return [...currentList, { contactId, isMinimized: false }];
    });

    // Fetch bounded initial conversation history via HTTPS GraphQL & mark unread messages read
    const client = clientRef.current;
    if (client && user?.uid && user.uid !== 'guest') {
      setLoadingHistoryByContact((prev) => ({ ...prev, [cleanId]: true }));
      try {
        let convId = conversationIdByPeerRef.current.get(cleanId);
        if (!convId) {
          const directKey = buildDirectKey(user.uid, cleanId);
          const convRes = await client.executeGraphQL<{ chat_conversations: any[] }>(
            QUERY_CONVERSATION_BY_DIRECT_KEY,
            { directKey }
          );
          convId = convRes.data?.chat_conversations?.[0]?.id;
          if (convId) conversationIdByPeerRef.current.set(cleanId, convId);
        }

        if (convId) {
          const memberRes = await client.executeGraphQL<{ chat_conversation_members: Array<{ cleared_at: string | null }> }>(
            QUERY_CONVERSATION_MEMBER,
            { conversationId: convId, userId: user.uid }
          );
          const serverCutoff = memberRes.data?.chat_conversation_members?.[0]?.cleared_at;
          const localCutoff = clearedAtByPeerRef.current.get(cleanId);
          const clearedAt = serverCutoff && (!localCutoff || new Date(serverCutoff).getTime() > new Date(localCutoff).getTime())
            ? serverCutoff
            : localCutoff || '1970-01-01T00:00:00.000Z';
          if (serverCutoff && serverCutoff !== localCutoff) {
            clearedAtByPeerRef.current.set(cleanId, serverCutoff);
            safeSaveLocalStorage(CHAT_CLEARED_AT_KEY, Object.fromEntries(clearedAtByPeerRef.current), user.uid);
            setAllMessages((prev) => {
              const filtered = (prev[cleanId] || []).filter((message) => !message.createdAt || new Date(message.createdAt).getTime() > new Date(serverCutoff).getTime());
              const next = { ...prev, [cleanId]: filtered };
              safeSaveLocalStorage(CHAT_MESSAGES_KEY, next, user.uid);
              return next;
            });
          }
          const msgRes = await client.executeGraphQL<{ chat_messages: any[] }>(
            QUERY_CONVERSATION_MESSAGES,
            { conversationId: convId, clearedAt, limit: 50 }
          );
          if (msgRes.data?.chat_messages) {
            mergeServerMessages(msgRes.data.chat_messages, user.uid, user.email || '', user.displayName || 'Me');
          }
          if (isChatForegroundVisible()) {
            await client.executeGraphQL(MUTATION_MARK_MESSAGES_READ, {
              conversationId: convId,
              recipientId: user.uid,
              readAt: new Date().toISOString(),
            });
          }
        }
      } catch {
        // Handled cleanly; UI exits loading state
      } finally {
        setLoadingHistoryByContact((prev) => ({ ...prev, [cleanId]: false }));
      }
    }
  };

  const closeChatWindow = (contactId: string) => {
    const cleanId = contactId.replace(/^c-/, '').toLowerCase();
    setActiveWindows((prev) =>
      prev.filter((w) => w.contactId !== contactId && w.contactId.toLowerCase().replace(/^c-/, '') !== cleanId)
    );
  };

  const toggleMinimizeWindow = (contactId: string) => {
    const cleanId = contactId.replace(/^c-/, '').toLowerCase();
    const currentWin = activeWindows.find(
      (w) => w.contactId === contactId || w.contactId.toLowerCase().replace(/^c-/, '') === cleanId
    );
    const willRestore = Boolean(currentWin?.isMinimized);

    setActiveWindows((prev) =>
      prev.map((w) =>
        w.contactId === contactId || w.contactId.toLowerCase().replace(/^c-/, '') === cleanId
          ? { ...w, isMinimized: !w.isMinimized }
          : w
      )
    );

    if (willRestore && user?.uid && user.uid !== 'guest') {
      setContacts((prev) => {
        const updated = prev.map((c) =>
          c.id === contactId || c.id.toLowerCase().replace(/^c-/, '') === cleanId
            ? { ...c, unreadCount: 0 }
            : c
        );
        safeSaveLocalStorage(CHAT_CONTACTS_KEY, updated, user.uid);
        return updated;
      });
      const convId = conversationIdByPeerRef.current.get(cleanId);
      if (convId && clientRef.current && isChatForegroundVisible()) {
        void clientRef.current.executeGraphQL(MUTATION_MARK_MESSAGES_READ, {
          conversationId: convId,
          recipientId: user.uid,
          readAt: new Date().toISOString(),
        });
      }
    }
  };

  const persistMessageToNhost = useCallback(
    async (cleanPeerId: string, canonicalPeerId: string, tempId: string, clientMessageId: string, text: string) => {
      const client = clientRef.current;
      if (!client || !user?.uid) {
        const reason = !user?.uid ? 'Active user session unavailable' : 'Chat client not initialized';
        console.error('[FR8X chat] Message send failed:', reason);
        setAllMessages((prev) => {
          const list = prev[cleanPeerId] || [];
          const updated = list.map((m) => (m.id === tempId ? { ...m, status: 'failed' as const, error: reason } : m));
          safeSaveLocalStorage(CHAT_MESSAGES_KEY, { ...prev, [cleanPeerId]: updated }, user?.uid);
          return { ...prev, [cleanPeerId]: updated };
        });
        return;
      }

      try {
        let convId = conversationIdByPeerRef.current.get(cleanPeerId);
        if (!convId) {
          const directKey = buildDirectKey(user.uid, canonicalPeerId);
          // Check existing conversation first so we do not trigger nested member on_conflict
          // update_permissions checks on the peer row for already-existing threads.
          const existingRes = await client.executeGraphQL<{ chat_conversations: Array<{ id: string }> }>(
            QUERY_CONVERSATION_BY_DIRECT_KEY,
            { directKey }
          );
          convId = existingRes.data?.chat_conversations?.[0]?.id;
          if (convId) conversationIdByPeerRef.current.set(cleanPeerId, convId);
        }

        if (!convId) {
          const directKey = buildDirectKey(user.uid, canonicalPeerId);
          const contact = contactsRef.current.find(
            (c) =>
              c.id === canonicalPeerId ||
              c.id.replace(/^c-/, '').toLowerCase() === cleanPeerId
          );
          const convRes = await client.executeGraphQL<{ insert_chat_conversations_one: { id: string } }>(
            MUTATION_UPSERT_CONVERSATION,
            {
              directKey,
              contextType: contact?.contextRecord?.type || null,
              contextId: contact?.contextRecord?.id || null,
              contextTitle: contact?.contextRecord?.title || null,
              members: [{ user_id: user.uid }, { user_id: canonicalPeerId }],
            }
          );
          convId = convRes.data?.insert_chat_conversations_one?.id;
          if (convId) conversationIdByPeerRef.current.set(cleanPeerId, convId);
          if (!convId) throw new Error(convRes.errors?.[0]?.message || 'Unable to resolve conversation');
        }

        if (!convId) throw new Error('Unable to resolve conversation'); 

        const insertRes = await client.executeGraphQL<{ insert_chat_messages_one: any }>(
          MUTATION_INSERT_MESSAGE,
          {
            conversationId: convId,
            recipientId: canonicalPeerId,
            clientMessageId,
            content: text,
            messageType: 'text',
          }
        );

        const saved = insertRes.data?.insert_chat_messages_one;
        if (!saved?.id) throw new Error(insertRes.errors?.[0]?.message || 'Message insert failed');

        mergeServerMessages([saved], user.uid, user.email || '', user.displayName || 'Me');
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        try {
          const res = await fetch('/api/contacts/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targetId: canonicalPeerId, content: text }) });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.success) {
            setAllMessages((prev) => { const list = prev[cleanPeerId] || []; const updated = list.map((m) => (m.id === tempId ? { ...m, status: 'sent' as const, error: undefined } : m)); safeSaveLocalStorage(CHAT_MESSAGES_KEY, { ...prev, [cleanPeerId]: updated }, user?.uid); return { ...prev, [cleanPeerId]: updated }; });
            return;
          }
          console.error('[FR8X chat] Backend fallback failed:', res.status, data?.error || '');
        } catch (fallbackErr) { console.error('[FR8X chat] Backend fallback error:', fallbackErr); }
        console.error('[FR8X chat] Message send failed:', errMsg);
        setAllMessages((prev) => {
          const list = prev[cleanPeerId] || [];
          const updated = list.map((m) => (m.id === tempId ? { ...m, status: 'failed' as const, error: errMsg } : m));
          safeSaveLocalStorage(CHAT_MESSAGES_KEY, { ...prev, [cleanPeerId]: updated }, user?.uid);
          return { ...prev, [cleanPeerId]: updated };
        });
      }
    },
    [user?.uid, user?.email, user?.displayName, mergeServerMessages]
  );

  const sendMessageTo = async (contactId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !contactId || !user?.uid || user.uid === 'guest') return;

    const contact = getContact(contactId);
    const canonicalPeerId = (contact?.id || contactId).replace(/^c-/, '').trim();
    const cleanPeerId = canonicalPeerId.toLowerCase();
    const tempId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const clientMessageId = `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const nowIso = new Date().toISOString();

    const optimistic: ChatMessage = {
      id: tempId,
      clientMessageId,
      senderUid: user.uid,
      senderName: user.displayName,
      me: true,
      text: trimmed,
      time: formatMessageTime(nowIso),
      createdAt: nowIso,
      status: 'sending',
    };

    setAllMessages((prev) => {
      const existing = prev[cleanPeerId] || [];
      const updatedList = [...existing, optimistic];
      const nextMap = { ...prev, [cleanPeerId]: updatedList };
      safeSaveLocalStorage(CHAT_MESSAGES_KEY, nextMap, user.uid);
      return nextMap;
    });

    await persistMessageToNhost(cleanPeerId, canonicalPeerId, tempId, clientMessageId, trimmed);
  };

  const retryMessage = async (contactId: string, messageId: string) => {
    const contact = getContact(contactId);
    const canonicalPeerId = (contact?.id || contactId).replace(/^c-/, '').trim();
    const cleanPeerId = canonicalPeerId.toLowerCase();
    const storageKey = allMessages[cleanPeerId]?.some((m) => m.id === messageId)
      ? cleanPeerId
      : allMessages[contactId]?.some((m) => m.id === messageId)
      ? contactId
      : cleanPeerId;
    const list = allMessages[storageKey] || [];
    const target = list.find((m) => m.id === messageId && m.status === 'failed');
    if (!target) return;

    const clientMessageId = target.clientMessageId || `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setAllMessages((prev) => {
      const source = prev[storageKey] || prev[cleanPeerId] || [];
      const updated = source.map((m) =>
        m.id === messageId ? { ...m, status: 'sending' as const, error: undefined, clientMessageId } : m
      );
      const next = { ...prev, [cleanPeerId]: updated };
      if (storageKey !== cleanPeerId) delete next[storageKey];
      safeSaveLocalStorage(CHAT_MESSAGES_KEY, next, user?.uid);
      return next;
    });

    await persistMessageToNhost(cleanPeerId, canonicalPeerId, messageId, clientMessageId, target.text);
  };

  const clearHistoryFor = useCallback(async (contactId: string): Promise<boolean> => {
    const currentUserId = user?.uid;
    if (!currentUserId || currentUserId === 'guest') return false;
    const cleanPeerId = contactId.replace(/^c-/, '').toLowerCase();
    const client = clientRef.current;
    if (!client) {
      console.error('[FR8X chat] Clear history failed: chat client not initialized');
      return false;
    }
    let convId = conversationIdByPeerRef.current.get(cleanPeerId);

    try {
      if (!convId) {
        const directKey = buildDirectKey(currentUserId, cleanPeerId);
        const conversationRes = await client.executeGraphQL<{ chat_conversations: Array<{ id: string }> }>(
          QUERY_CONVERSATION_BY_DIRECT_KEY,
          { directKey }
        );
        if (conversationRes.errors?.length) {
          console.error('[FR8X chat] Clear history lookup failed:', conversationRes.errors.map((e) => e.message).join('; '));
          return false;
        }
        convId = conversationRes.data?.chat_conversations?.[0]?.id;
        if (convId) conversationIdByPeerRef.current.set(cleanPeerId, convId);
      }

      const clearedAt = new Date().toISOString();
      if (convId) {
        const result = await client.executeGraphQL<{ update_chat_conversation_members: { affected_rows: number } }>(
          MUTATION_CLEAR_CONVERSATION_HISTORY,
          { conversationId: convId, userId: currentUserId, clearedAt }
        );
        if (result.errors?.length) {
          console.error('[FR8X chat] Clear history mutation failed:', result.errors.map((e) => e.message).join('; '));
          return false;
        }
        const affected = result.data?.update_chat_conversation_members?.affected_rows ?? 0;
        if (affected < 1) {
          console.error('[FR8X chat] Clear history mutation updated 0 rows for conversation', convId);
          return false;
        }
      }

      clearedAtByPeerRef.current.set(cleanPeerId, clearedAt);
      safeSaveLocalStorage(CHAT_CLEARED_AT_KEY, Object.fromEntries(clearedAtByPeerRef.current), currentUserId);
      setAllMessages((prev) => {
        const next = { ...prev, [cleanPeerId]: [] };
        safeSaveLocalStorage(CHAT_MESSAGES_KEY, next, currentUserId);
        return next;
      });
      setContacts((prev) => {
        const next = prev.map((contact) =>
          contact.id.replace(/^c-/, '').toLowerCase() === cleanPeerId
            ? { ...contact, unreadCount: 0 }
            : contact
        );
        safeSaveLocalStorage(CHAT_CONTACTS_KEY, next, currentUserId);
        return next;
      });
      return true;
    } catch {
      return false;
    }
  }, [user?.uid]);

  const setTyping = (contactId: string, isTyping: boolean) => {
    const client = clientRef.current;
    if (!client || !user?.uid) return;
    const cleanPeerId = contactId.replace(/^c-/, '').toLowerCase();
    const convId = conversationIdByPeerRef.current.get(cleanPeerId) || null;
    if (!convId && isTyping) return;

    client
      .executeGraphQL(MUTATION_UPSERT_PRESENCE, {
        sessionId: sessionIdRef.current,
        status: 'active',
        lastSeenAt: new Date().toISOString(),
        typingConversationId: isTyping ? convId : null,
        typingExpiresAt: isTyping ? new Date(Date.now() + 6000).toISOString() : null,
      })
      .catch(() => {});
  };

  const contextValue = useMemo<ChatContextType>(
    () => ({
      isLauncherOpen,
      setIsLauncherOpen,
      toggleLauncher,
      activeWindows,
      contacts,
      allMessages,
      totalUnreadCount,
      connectionState,
      loadingHistoryByContact,
      typingByContact,
      openChatWith,
      closeChatWindow,
      toggleMinimizeWindow,
      sendMessageTo,
      retryMessage,
      clearHistoryFor,
      setTyping,
      getContact,
      getMessagesFor,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isLauncherOpen,
      activeWindows,
      contacts,
      allMessages,
      totalUnreadCount,
      connectionState,
      loadingHistoryByContact,
      typingByContact,
      clearHistoryFor,
    ]
  );

  return <ChatContext.Provider value={contextValue}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}
