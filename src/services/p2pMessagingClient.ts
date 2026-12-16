import { authClient } from './authClient.ts';
import { realtimeService, RealtimeEvents, type ConnectionStatus } from './realtimeService.ts';
import type {
  ConversationThread,
  MessageItem,
  P2PPeerContact,
  PropertyContextData,
  ViewingContextData,
  AbuseReportSubmission,
  UserRoleType,
} from '../types/messaging.ts';

export interface P2PStoreSnapshot {
  threads: ConversationThread[];
  directory: P2PPeerContact[];
  currentUserId: string | null;
  isAuthenticated: boolean;
  connectionStatus: ConnectionStatus;
  isSyncing: boolean;
}

class P2PMessagingClient {
  private threads: ConversationThread[] = [];
  private directory: P2PPeerContact[] = [];
  private currentUserId: string | null = null;
  private connectionStatus: ConnectionStatus = realtimeService.getStatus();
  private isSyncing = false;
  private listeners = new Set<() => void>();
  private initialized = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private activeSubscribersCount = 0;

  private init() {
    if (this.initialized) return;
    this.initialized = true;

    const current = authClient.getStoredUser();
    this.currentUserId = this.normalizeUserId(current?.id);

    realtimeService.on(RealtimeEvents.CHAT_THREAD_CREATED, (evt) => {
      const newThread = evt.payload?.thread as ConversationThread | undefined;
      if (!newThread) return;
      this.upsertThread(newThread);
      realtimeService.subscribe(`chat:${newThread.id}`);
      this.notify();
    });

    realtimeService.on(RealtimeEvents.CHAT_MESSAGE_CREATED, (evt) => {
      const convId = evt.payload?.conversationId as string | undefined;
      const incoming = evt.payload?.message as MessageItem | undefined;
      if (!convId || !incoming) return;

      const idx = this.threads.findIndex((t) => t.id === convId);
      if (idx === -1) {
        // Unknown thread for this client yet — sync from server
        void this.refreshThreads();
        return;
      }

      const existing = this.threads[idx];
      if (existing.messages.some((m) => m.id === incoming.id)) {
        return; // Idempotent deduplication
      }

      const viewerId = this.currentUserId;
      const isFromSelf =
        viewerId && this.isSameUser(incoming.senderId, viewerId);

      const updatedThread: ConversationThread = {
        ...existing,
        messages: [...existing.messages, incoming],
        lastMessage: evt.payload?.lastMessage || incoming.text,
        lastMessageTimestamp: evt.payload?.lastMessageTimestamp || incoming.timeFormatted,
        lastMessageStatus: evt.payload?.lastMessageStatus || incoming.status,
        unreadCount:
          incoming.type !== 'system' && !isFromSelf
            ? (existing.unreadCount || 0) + 1
            : existing.unreadCount,
      };

      const next = [...this.threads];
      next[idx] = updatedThread;
      this.threads = this.sortThreads(next);
      this.notify();
    });

    realtimeService.on(RealtimeEvents.CHAT_MESSAGES_READ, (evt) => {
      const convId = evt.payload?.conversationId as string | undefined;
      const messageIds = evt.payload?.messageIds as string[] | undefined;
      const readAt = evt.payload?.readAt as string | undefined;
      if (!convId || !Array.isArray(messageIds) || messageIds.length === 0) return;

      const idx = this.threads.findIndex((t) => t.id === convId);
      if (idx === -1) return;

      const existing = this.threads[idx];
      const idSet = new Set(messageIds);
      const updatedMessages = existing.messages.map((m) =>
        idSet.has(m.id)
          ? {
              ...m,
              status: 'read' as const,
              deliveredAt: m.deliveredAt || readAt,
              readAt: readAt || m.readAt,
            }
          : m
      );
      const last = updatedMessages[updatedMessages.length - 1];
      const next = [...this.threads];
      next[idx] = {
        ...existing,
        messages: updatedMessages,
        lastMessageStatus: last?.status || existing.lastMessageStatus,
      };
      this.threads = next;
      this.notify();
    });

    realtimeService.onStatusChange((status) => {
      this.connectionStatus = status;
      this.notify();
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('roomee:auth-changed', () => {
        const user = authClient.getStoredUser();
        this.currentUserId = this.normalizeUserId(user?.id);
        if (user && authClient.getStoredToken()) {
          realtimeService.syncFromAuthSession(user, authClient.getStoredToken());
          realtimeService.connect();
          void this.refreshThreads();
          void this.fetchDirectory();
        } else {
          this.threads = [];
          this.directory = [];
          this.notify();
        }
      });
    }
  }

  private normalizeUserId(raw?: string | null): string | null {
    if (!raw) return null;
    if (raw === 'usr_mohammed') return 'user_mohammed';
    if (raw === 'ct_james') return 'host_james';
    return raw;
  }

  private isSameUser(a?: string | null, b?: string | null): boolean {
    if (!a || !b) return false;
    const na = this.normalizeUserId(a);
    const nb = this.normalizeUserId(b);
    if (na === nb) return true;
    return (
      (na === 'user_mohammed' && nb === 'user_mohammed_tenant') ||
      (na === 'user_mohammed_tenant' && nb === 'user_mohammed')
    );
  }

  private sortThreads(list: ConversationThread[]): ConversationThread[] {
    return [...list].sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1]?.timestamp || '';
      const bLast = b.messages[b.messages.length - 1]?.timestamp || '';
      return bLast.localeCompare(aLast);
    });
  }

  private upsertThread(thread: ConversationThread) {
    const idx = this.threads.findIndex((t) => t.id === thread.id);
    if (idx === -1) {
      this.threads = this.sortThreads([thread, ...this.threads]);
    } else {
      const next = [...this.threads];
      next[idx] = thread;
      this.threads = this.sortThreads(next);
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getSnapshot(): P2PStoreSnapshot {
    this.init();
    const user = authClient.getStoredUser();
    const token = authClient.getStoredToken();
    return {
      threads: this.threads,
      directory: this.directory,
      currentUserId: this.normalizeUserId(user?.id) || this.currentUserId,
      isAuthenticated: Boolean(user && token),
      connectionStatus: this.connectionStatus,
      isSyncing: this.isSyncing,
    };
  }

  public subscribe(listener: () => void): () => void {
    this.init();
    this.listeners.add(listener);
    this.activeSubscribersCount++;

    if (authClient.getStoredToken()) {
      realtimeService.connect();
    }

    if (!this.pollTimer) {
      // Lightweight fallback sync when WebSocket is disconnected/restricted in sandboxed browsers
      this.pollTimer = setInterval(() => {
        if (this.activeSubscribersCount <= 0) return;
        if (!authClient.getStoredToken()) return;
        if (realtimeService.isConnected()) return;
        void this.refreshThreads();
      }, 4500);
    }

    return () => {
      this.listeners.delete(listener);
      this.activeSubscribersCount = Math.max(0, this.activeSubscribersCount - 1);
      if (this.activeSubscribersCount === 0 && this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    };
  }

  public async refreshThreads(): Promise<ConversationThread[]> {
    this.init();
    if (!authClient.getStoredToken()) return [];

    this.isSyncing = true;
    this.notify();

    try {
      const res = await authClient.authFetch('/api/p2p-chats/threads');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.threads)) {
        this.currentUserId = data.currentUserId || this.currentUserId;
        this.threads = this.sortThreads(data.threads);
        this.threads.forEach((t) => realtimeService.subscribe(`chat:${t.id}`));
        return this.threads;
      }
    } catch (err) {
      console.warn('[P2PMessagingClient] Failed to fetch threads:', err);
    } finally {
      this.isSyncing = false;
      this.notify();
    }
    return this.threads;
  }

  public async fetchDirectory(): Promise<P2PPeerContact[]> {
    this.init();
    if (!authClient.getStoredToken()) return [];

    try {
      const res = await authClient.authFetch('/api/p2p-chats/directory');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.peers)) {
        this.directory = data.peers;
        this.notify();
        return this.directory;
      }
    } catch (err) {
      console.warn('[P2PMessagingClient] Failed to fetch directory:', err);
    }
    return this.directory;
  }

  public async openDirectThread(params: {
    targetUserId?: string;
    targetName?: string;
    targetRole?: UserRoleType;
    property?: PropertyContextData;
    viewing?: ViewingContextData;
    contextType?: 'property' | 'viewing' | 'reservation';
  }): Promise<ConversationThread | null> {
    this.init();
    if (!authClient.getStoredToken()) return null;

    try {
      const res = await authClient.authFetch('/api/p2p-chats/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.thread) {
        this.upsertThread(data.thread);
        realtimeService.subscribe(`chat:${data.thread.id}`);
        this.notify();
        return data.thread as ConversationThread;
      }
    } catch (err) {
      console.warn('[P2PMessagingClient] Failed to open direct thread:', err);
    }
    return null;
  }

  public async sendMessage(
    conversationId: string,
    payload: {
      text: string;
      type?: 'text' | 'property_card' | 'viewing_info' | 'image' | 'document';
      propertyCard?: PropertyContextData;
      viewingInfo?: ViewingContextData;
      attachment?: MessageItem['attachment'];
    }
  ): Promise<{ thread: ConversationThread; message: MessageItem } | null> {
    this.init();
    if (!authClient.getStoredToken()) return null;

    const res = await authClient.authFetch(
      `/api/p2p-chats/threads/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to send peer-to-peer message.');
    }

    if (data.thread) {
      this.upsertThread(data.thread);
      this.notify();
    }
    return {
      thread: data.thread as ConversationThread,
      message: data.message as MessageItem,
    };
  }

  public async markThreadRead(conversationId: string): Promise<ConversationThread | null> {
    this.init();
    if (!authClient.getStoredToken()) return null;

    try {
      const res = await authClient.authFetch(
        `/api/p2p-chats/threads/${encodeURIComponent(conversationId)}/read`,
        { method: 'POST' }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.thread) {
        this.upsertThread(data.thread);
        this.notify();
        return data.thread as ConversationThread;
      }
    } catch (err) {
      console.warn('[P2PMessagingClient] Failed to mark thread read:', err);
    }
    return null;
  }

  public async toggleBlock(conversationId: string): Promise<ConversationThread | null> {
    this.init();
    if (!authClient.getStoredToken()) return null;

    const res = await authClient.authFetch(
      `/api/p2p-chats/threads/${encodeURIComponent(conversationId)}/block`,
      { method: 'POST' }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to toggle block state.');
    }
    if (data.thread) {
      this.upsertThread(data.thread);
      this.notify();
      return data.thread as ConversationThread;
    }
    return null;
  }

  public async reportThread(
    submission: AbuseReportSubmission
  ): Promise<ConversationThread | null> {
    this.init();
    if (!authClient.getStoredToken()) return null;

    const res = await authClient.authFetch(
      `/api/p2p-chats/threads/${encodeURIComponent(submission.conversationId)}/report`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to submit safety report.');
    }
    if (data.thread) {
      this.upsertThread(data.thread);
      this.notify();
      return data.thread as ConversationThread;
    }
    return null;
  }
}

export const p2pMessagingClient = new P2PMessagingClient();
