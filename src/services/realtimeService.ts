/**
 * Roomee Authenticated Real-Time Client Service
 * 
 * Implements:
 * - WebSocket connection with authenticated handshake
 * - Channel-based subscriptions with permission validation
 * - Automatic reconnection with exponential backoff
 * - Authoritative state recovery from backend database upon reconnect
 * - GPS location throttling to prevent high-frequency points
 * - Support for all 19 real-time lifecycle events
 */

import { authClient, type AuthSessionUser } from './authClient.ts';

export const RealtimeEvents = {
  // Host presence
  HOST_ONLINE: 'HOST_ONLINE',
  HOST_OFFLINE: 'HOST_OFFLINE',

  // Viewing dispatch & matching
  VIEWING_REQUEST_CREATED: 'VIEWING_REQUEST_CREATED',
  HOST_CANDIDATE_NOTIFIED: 'HOST_CANDIDATE_NOTIFIED',
  HOST_ACCEPTED: 'HOST_ACCEPTED',
  HOST_DECLINED: 'HOST_DECLINED',

  // Viewing journey
  HOST_EN_ROUTE: 'HOST_EN_ROUTE',
  HOST_ARRIVED: 'HOST_ARRIVED',
  CUSTOMER_ARRIVED: 'CUSTOMER_ARRIVED',
  READY_TO_START: 'READY_TO_START',

  // Viewing lifecycle
  VIEWING_STARTED: 'VIEWING_STARTED',
  VIEWING_COMPLETED: 'VIEWING_COMPLETED',
  VIEWING_CANCELLED: 'VIEWING_CANCELLED',
  HOST_UNAVAILABLE_REMATCHING: 'HOST_UNAVAILABLE_REMATCHING',
  NO_HOST_AVAILABLE: 'NO_HOST_AVAILABLE',
  RELIABILITY_UPDATED: 'RELIABILITY_UPDATED',

  // Reservation hold lifecycle
  RESERVATION_HOLD_CREATED: 'RESERVATION_HOLD_CREATED',
  RESERVATION_CONFIRMED: 'RESERVATION_CONFIRMED',

  // Payment states
  PAYMENT_PENDING: 'PAYMENT_PENDING',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  PAYMENT_FAILED: 'PAYMENT_FAILED',

  // Property availability
  PROPERTY_AVAILABLE: 'PROPERTY_AVAILABLE',
  PROPERTY_RESERVED: 'PROPERTY_RESERVED',
  PROPERTY_RENTED: 'PROPERTY_RENTED',

  // Telemetry
  HOST_LOCATION_UPDATE: 'HOST_LOCATION_UPDATE',

  // Maintenance, Caretaker & Emergency SOS
  MAINTENANCE_REPORTED: 'MAINTENANCE_REPORTED',
  CARETAKER_ALERT: 'CARETAKER_ALERT',
  CARETAKER_SHIFT_UPDATED: 'CARETAKER_SHIFT_UPDATED',
  EMERGENCY_ON_CALL_DISPATCHED: 'EMERGENCY_ON_CALL_DISPATCHED',
  TENANT_EMERGENCY_SOS: 'TENANT_EMERGENCY_SOS',
  TENANT_EMERGENCY_SOS_UPDATED: 'TENANT_EMERGENCY_SOS_UPDATED',
  VISITOR_PARKING_UPDATED: 'VISITOR_PARKING_UPDATED',
  TENANT_REFERRAL_CREDITED: 'TENANT_REFERRAL_CREDITED',
  TENANT_AUTOPAY_UPDATED: 'TENANT_AUTOPAY_UPDATED',

  // Peer-to-peer real-time messaging
  CHAT_THREAD_CREATED: 'CHAT_THREAD_CREATED',
  CHAT_MESSAGE_CREATED: 'CHAT_MESSAGE_CREATED',
  CHAT_MESSAGES_READ: 'CHAT_MESSAGES_READ',
} as const;

export type RealtimeEventType = (typeof RealtimeEvents)[keyof typeof RealtimeEvents];

export type ConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING' | 'RECOVERING_STATE';

export interface RealtimeEventPayload {
  type: RealtimeEventType | string;
  channel?: string;
  payload?: any;
  timestamp: string;
  eventId?: string;
}

export interface ClientUserAuth {
  userId: string;
  role: 'customer' | 'host' | 'admin';
  name: string;
  token?: string;
}

export interface AuthoritativeViewingState {
  viewingId: string;
  propertyId: string;
  propertyTitle: string;
  status: string;
  customerId: string;
  customerName: string;
  hostId?: string;
  hostName?: string;
  hostPhone?: string;
  pinVerified: boolean;
  viewingStartedAt?: string;
  viewingCompletedAt?: string;
  hostArrivedAt?: string;
  customerArrivedAt?: string;
  hostLocation?: {
    lat: number;
    lng: number;
    heading?: number;
    speed?: number;
    timestamp: number;
  };
  lastUpdated: string;
  sourceOfTruth: 'ROOmee_SQLITE_BACKEND';
}

type EventCallback = (event: RealtimeEventPayload) => void;
type StatusCallback = (status: ConnectionStatus) => void;
type StateRecoveredCallback = (state: AuthoritativeViewingState) => void;
type ErrorCallback = (err: { message: string; channel?: string }) => void;

class RealtimeService {
  private socket: WebSocket | null = null;
  private currentStatus: ConnectionStatus = 'DISCONNECTED';
  private authUser: ClientUserAuth = {
    userId: 'user_mohammed',
    role: 'customer',
    name: 'Mohammed K.',
  };

  private subscribedChannels = new Set<string>();
  private eventListeners = new Map<string, Set<EventCallback>>();
  private anyEventListeners = new Set<EventCallback>();
  private statusListeners = new Set<StatusCallback>();
  private stateRecoveredListeners = new Set<StateRecoveredCallback>();
  private errorListeners = new Set<ErrorCallback>();

  // Reconnection properties
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 20;
  private reconnectTimer: any = null;
  private manualDisconnect = false;
  private lastActiveViewingId: string = 'vr_seed_01';

  // Client-side Location Throttling
  private lastLocationSentTime = 0;
  private readonly THROTTLE_INTERVAL_MS = 3000; // 3 seconds min between GPS transmissions
  private clientLocationThrottledCount = 0;
  private clientLocationSentCount = 0;

  // In-memory event log for inspection
  private eventLog: RealtimeEventPayload[] = [];

  constructor() {
    // Default channels
    this.subscribedChannels.add('property:prop_18k');
    this.syncFromAuthSession(authClient.getStoredUser(), authClient.getStoredToken());

    if (typeof window !== 'undefined') {
      window.addEventListener('roomee:auth-changed', (ev: Event) => {
        const detail = (ev as CustomEvent<{ user?: AuthSessionUser | null; token?: string | null }>).detail;
        this.syncFromAuthSession(detail?.user || null, detail?.token || null);
      });
    }
  }

  private mapRoleToRealtimeRole(role?: string): 'customer' | 'host' | 'admin' {
    const upper = String(role || '').toUpperCase();
    if (upper === 'CARETAKER' || upper === 'HOST' || upper === 'PROPERTY_MANAGER') return 'host';
    if (upper.includes('ADMIN')) return 'admin';
    return 'customer';
  }

  public syncFromAuthSession(user: AuthSessionUser | null, token: string | null) {
    if (!user) return;
    const mapped: ClientUserAuth = {
      userId: user.id,
      role: this.mapRoleToRealtimeRole(user.role),
      name: user.fullName || 'Roomee Member',
      token: token || undefined,
    };
    this.setAuthUser(mapped);
  }

  public setAuthUser(user: ClientUserAuth) {
    const previousUserId = this.authUser?.userId;
    if (previousUserId && previousUserId !== user.userId) {
      this.unsubscribe(`user:${previousUserId}`);
    }
    this.authUser = user;
    this.subscribedChannels.add(`user:${user.userId}`);
    if (this.isConnected()) {
      this.sendAuth();
      this.sendSubscribe(`user:${user.userId}`);
    }
  }

  public getAuthUser(): ClientUserAuth {
    return this.authUser;
  }

  public getStatus(): ConnectionStatus {
    return this.currentStatus;
  }

  public getSubscribedChannels(): string[] {
    return Array.from(this.subscribedChannels);
  }

  public getEventLog(): RealtimeEventPayload[] {
    return [...this.eventLog];
  }

  public connect() {
    this.manualDisconnect = false;
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setStatus(this.reconnectAttempts > 0 ? 'RECONNECTING' : 'CONNECTING');

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      this.socket = new WebSocket(wsUrl);

      this.socket.onopen = () => {
        console.log('[RealtimeService] WebSocket connected successfully');
        this.reconnectAttempts = 0;
        this.setStatus('CONNECTED');
        this.sendAuth();

        // Resubscribe to channels
        this.subscribedChannels.forEach((ch) => {
          this.sendSubscribe(ch);
        });

        // Trigger authoritative state recovery from backend database
        this.recoverViewingState(this.lastActiveViewingId);
      };

      this.socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.handleIncomingMessage(msg);
        } catch (e) {
          console.error('[RealtimeService] Error parsing incoming WS message:', e);
        }
      };

      this.socket.onclose = (event) => {
        console.warn(`[RealtimeService] WebSocket closed (code: ${event.code}, reason: ${event.reason})`);
        this.socket = null;
        if (!this.manualDisconnect) {
          this.scheduleReconnect();
        } else {
          this.setStatus('DISCONNECTED');
        }
      };

      this.socket.onerror = (err) => {
        // In some sandboxed iframe or proxy environments, WebSockets might fail or be restricted.
        // Fall back gracefully to HTTP long-polling and authoritative state recovery.
        console.warn('[RealtimeService] WebSocket connection error or restricted in this environment. Falling back to HTTP polling channel.');
        this.startHttpPollingFallback();
      };
    } catch (err) {
      console.warn('[RealtimeService] WebSocket initialization exception. Falling back to HTTP polling:', err);
      this.startHttpPollingFallback();
      this.scheduleReconnect();
    }
  }

  private httpPollingTimer: any = null;
  private lastPolledTimestamp = new Date(Date.now() - 60000).toISOString();

  private startHttpPollingFallback() {
    if (this.httpPollingTimer) return;
    // Immediately recover state via HTTP
    this.recoverViewingState(this.lastActiveViewingId);

    // Poll for metrics and event logs periodically
    this.httpPollingTimer = setInterval(async () => {
      // If WebSocket successfully connected in the meantime, stop polling
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        clearInterval(this.httpPollingTimer);
        this.httpPollingTimer = null;
        return;
      }

      try {
        const { authClient } = await import('./authClient.ts');
        if (!authClient.getStoredToken()) return;
        const res = await authClient.authFetch('/api/realtime/metrics');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.recentEvents && Array.isArray(data.recentEvents)) {
            // Ingest new events
            data.recentEvents.forEach((evt: any) => {
              if (evt.timestamp > this.lastPolledTimestamp) {
                this.lastPolledTimestamp = evt.timestamp;
                this.handleIncomingMessage({
                  type: evt.type,
                  channel: evt.channel,
                  payload: evt.payload,
                  timestamp: evt.timestamp,
                  eventId: evt.id,
                });
              }
            });
          }
        }
      } catch (e) {
        // Non-blocking background poll
      }
    }, 4000);
  }

  public disconnect() {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.setStatus('DISCONNECTED');
  }

  public isConnected(): boolean {
    return this.currentStatus === 'CONNECTED' && this.socket?.readyState === WebSocket.OPEN;
  }

  private sendAuth() {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify({
        type: 'AUTH',
        timestamp: new Date().toISOString(),
        payload: {
          userId: this.authUser.userId,
          role: this.authUser.role,
          name: this.authUser.name,
          token: this.authUser.token || 'mock_jwt_session',
        },
      })
    );
  }

  public subscribe(channel: string, callback?: EventCallback): () => void {
    this.subscribedChannels.add(channel);
    if (this.isConnected()) {
      this.sendSubscribe(channel);
    }

    let unlisten: (() => void) | null = null;
    if (callback) {
      unlisten = this.onAny((evt) => {
        if (!evt.channel || evt.channel === channel) {
          callback(evt);
        }
      });
    }

    return () => {
      if (unlisten) unlisten();
      this.unsubscribe(channel);
    };
  }

  private sendSubscribe(channel: string) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify({
        type: 'SUBSCRIBE',
        channel,
        timestamp: new Date().toISOString(),
      })
    );
  }

  public unsubscribe(channel: string) {
    this.subscribedChannels.delete(channel);
    if (this.isConnected()) {
      this.socket?.send(
        JSON.stringify({
          type: 'UNSUBSCRIBE',
          channel,
          timestamp: new Date().toISOString(),
        })
      );
    }
  }

  /**
   * Authoritative State Recovery
   * "If WebSocket connection drops: Recover current viewing state from backend.
   * The database/backend is the source of truth, not the mobile UI."
   */
  public async recoverViewingState(viewingId: string = 'vr_seed_01') {
    this.lastActiveViewingId = viewingId;
    this.setStatus('RECOVERING_STATE');

    try {
      // 1. Fetch authoritative state from SQLite backend via HTTP
      const res = await fetch(`/api/viewing/authoritative-state?viewingId=${encodeURIComponent(viewingId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.state) {
          console.log('[RealtimeService] Authoritative state successfully recovered from backend database:', data.state);
          this.notifyStateRecovered(data.state);
        }
      }
    } catch (err) {
      console.warn('[RealtimeService] HTTP State recovery query error, requesting via WebSocket fallback:', err);
    }

    // 2. Also send WebSocket RECOVER_STATE message to confirm
    if (this.isConnected()) {
      this.socket?.send(
        JSON.stringify({
          type: 'RECOVER_STATE',
          timestamp: new Date().toISOString(),
          payload: { viewingId },
        })
      );
    }

    this.setStatus('CONNECTED');
  }

  /**
   * Location Throttling
   * "Throttle location updates. Do not write GPS points unnecessarily at extremely high frequency."
   */
  public sendThrottledLocation(hostId: string, lat: number, lng: number, viewingId?: string) {
    const now = Date.now();
    const timeDelta = now - this.lastLocationSentTime;

    if (timeDelta < this.THROTTLE_INTERVAL_MS) {
      this.clientLocationThrottledCount++;
      return {
        sent: false,
        throttled: true,
        reason: `Client throttled: ${timeDelta}ms elapsed (< ${this.THROTTLE_INTERVAL_MS}ms threshold). Point dropped to preserve battery and prevent high-frequency DB writes.`,
        throttledCount: this.clientLocationThrottledCount,
      };
    }

    this.lastLocationSentTime = now;
    this.clientLocationSentCount++;

    if (this.isConnected()) {
      this.socket?.send(
        JSON.stringify({
          type: RealtimeEvents.HOST_LOCATION_UPDATE,
          timestamp: new Date().toISOString(),
          payload: {
            hostId,
            lat,
            lng,
            viewingId,
            heading: 45,
            accuracy: 10,
          },
        })
      );
    } else {
      // Fallback to HTTP endpoint
      fetch('/api/viewing/host-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostId, lat, lng, viewingId }),
      }).catch((e) => console.error('HTTP location fallback failed:', e));
    }

    return {
      sent: true,
      throttled: false,
      timestamp: now,
      sentCount: this.clientLocationSentCount,
    };
  }

  public getThrottleStats() {
    return {
      throttleIntervalMs: this.THROTTLE_INTERVAL_MS,
      clientSentCount: this.clientLocationSentCount,
      clientThrottledCount: this.clientLocationThrottledCount,
      lastSentTime: this.lastLocationSentTime ? new Date(this.lastLocationSentTime).toISOString() : null,
    };
  }

  /**
   * Event registration
   */
  public on(eventType: RealtimeEventType | string, callback: EventCallback): () => void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType)!.add(callback);
    return () => {
      this.eventListeners.get(eventType)?.delete(callback);
    };
  }

  public onAny(callback: EventCallback): () => void {
    this.anyEventListeners.add(callback);
    return () => {
      this.anyEventListeners.delete(callback);
    };
  }

  public onStatusChange(callback: StatusCallback): () => void {
    this.statusListeners.add(callback);
    callback(this.currentStatus);
    return () => {
      this.statusListeners.delete(callback);
    };
  }

  public onStateRecovered(callback: StateRecoveredCallback): () => void {
    this.stateRecoveredListeners.add(callback);
    return () => {
      this.stateRecoveredListeners.delete(callback);
    };
  }

  public onError(callback: ErrorCallback): () => void {
    this.errorListeners.add(callback);
    return () => {
      this.errorListeners.delete(callback);
    };
  }

  private handleIncomingMessage(msg: any) {
    if (msg.type === 'PING') {
      this.socket?.send(JSON.stringify({ type: 'PONG', timestamp: new Date().toISOString() }));
      return;
    }

    if (msg.type === 'PONG') {
      return;
    }

    if (msg.type === 'UNAUTHORIZED_CHANNEL') {
      console.warn(`[RealtimeService] Channel authorization rejected: ${msg.channel}. Error:`, msg.payload?.error);
      this.errorListeners.forEach((fn) =>
        fn({ message: msg.payload?.error || 'Unauthorized channel subscription', channel: msg.channel })
      );
      return;
    }

    if (msg.type === 'STATE_RECOVERED') {
      if (msg.payload?.authoritativeState) {
        this.notifyStateRecovered(msg.payload.authoritativeState);
      }
      return;
    }

    // Record in local log
    const eventObj: RealtimeEventPayload = {
      type: msg.type,
      channel: msg.channel,
      payload: msg.payload,
      timestamp: msg.timestamp || new Date().toISOString(),
      eventId: msg.eventId,
    };

    this.eventLog.unshift(eventObj);
    if (this.eventLog.length > 100) {
      this.eventLog.pop();
    }

    // Dispatch to specific listeners
    const listeners = this.eventListeners.get(msg.type);
    if (listeners) {
      listeners.forEach((fn) => fn(eventObj));
    }

    // Dispatch to wildcard listeners
    this.anyEventListeners.forEach((fn) => fn(eventObj));
  }

  private setStatus(status: ConnectionStatus) {
    if (this.currentStatus !== status) {
      this.currentStatus = status;
      this.statusListeners.forEach((fn) => fn(status));
    }
  }

  private notifyStateRecovered(state: AuthoritativeViewingState) {
    this.stateRecoveredListeners.forEach((fn) => fn(state));
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectAttempts++;
    this.setStatus('RECONNECTING');

    // Exponential backoff: 1s, 2s, 4s, up to 10s
    const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts - 1), 10000);
    console.log(`[RealtimeService] Reconnecting in ${delay}ms (Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  /**
   * Fetch immutable viewing event history from SQLite backend
   */
  public async fetchViewingHistory(viewingId: string = 'vr_seed_01') {
    try {
      const res = await fetch(`/api/viewing/history?viewingId=${encodeURIComponent(viewingId)}`);
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message, events: [] };
    }
  }

  /**
   * Fetch backend state machine graph definition & transition rules
   */
  public async fetchStateMachineDefinition() {
    try {
      const res = await fetch('/api/viewing/state-machine/definition');
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Authoritative backend state transition
   */
  public async transitionViewing(
    viewingId: string,
    targetStatus: string,
    actor: { id: string; role: 'customer' | 'host' | 'system' | 'admin'; name?: string },
    metadata: Record<string, any> = {}
  ) {
    try {
      const res = await fetch('/api/viewing/transition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewingId,
          targetStatus,
          actor,
          metadata,
        }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Deliberately test an illegal state transition against backend
   * (e.g. attempting COMPLETED -> SEARCHING) to verify rejection
   */
  public async testIllegalTransition(viewingId: string = 'vr_seed_01', targetStatus: string = 'SEARCHING') {
    return this.transitionViewing(
      viewingId,
      targetStatus,
      {
        id: this.authUser.userId,
        role: this.authUser.role,
        name: this.authUser.name,
      },
      { test: true, note: 'Intentionally testing state machine rejection' }
    );
  }
}

export const realtimeService = new RealtimeService();
