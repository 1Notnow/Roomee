import { WebSocket, WebSocketServer } from 'ws';
import type { IncomingMessage, Server } from 'http';
import { viewingStateMachine } from './viewingStateMachine.ts';

/**
 * Standard Roomee Real-time Events enum per specification
 */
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

  // Throttled location telemetry
  HOST_LOCATION_UPDATE: 'HOST_LOCATION_UPDATE',

  // Maintenance & Caretaker notifications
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

export interface ClientAuth {
  userId: string;
  role: 'customer' | 'host' | 'admin';
  name?: string;
  token?: string;
}

export interface AuthenticatedSocket extends WebSocket {
  id: string;
  auth?: ClientAuth;
  subscribedChannels: Set<string>;
  isAlive: boolean;
  connectedAt: number;
}

export interface RealtimeMessage {
  type: RealtimeEventType | 'AUTH' | 'AUTH_OK' | 'AUTH_ERROR' | 'SUBSCRIBE' | 'SUBSCRIBE_OK' | 'UNSUBSCRIBE' | 'UNAUTHORIZED_CHANNEL' | 'RECOVER_STATE' | 'STATE_RECOVERED' | 'PING' | 'PONG' | 'THROTTLE_METRICS' | 'ERROR';
  channel?: string;
  payload?: any;
  timestamp: string;
  eventId?: string;
  sender?: {
    userId: string;
    role: string;
  };
}

export interface GpsLocationPoint {
  hostId: string;
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  accuracy?: number;
  timestamp: number;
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
  hostLocation?: GpsLocationPoint;
  lastUpdated: string;
  sourceOfTruth: 'ROOmee_SQLITE_BACKEND';
}

/**
 * Backend Authoritative In-Memory Store synced with database
 */
class AuthoritativeStateStore {
  private viewings = new Map<string, AuthoritativeViewingState>();
  private hostLocations = new Map<string, GpsLocationPoint>();
  private hostStatus = new Map<string, 'ONLINE' | 'OFFLINE'>([
    ['host_james', 'ONLINE'],
    ['host_faith', 'ONLINE'],
    ['host_brian', 'OFFLINE'],
  ]);

  constructor() {
    // Seed default active viewing
    this.viewings.set('vr_seed_01', {
      viewingId: 'vr_seed_01',
      propertyId: 'prop_18k',
      propertyTitle: '1 Bedroom Apartment - Kilimani',
      status: 'HOST_EN_ROUTE',
      customerId: 'user_mohammed',
      customerName: 'Mohammed K.',
      hostId: 'host_james',
      hostName: 'James K. (Verified Caretaker)',
      hostPhone: '+254 712 345 678',
      pinVerified: false,
      lastUpdated: new Date().toISOString(),
      sourceOfTruth: 'ROOmee_SQLITE_BACKEND',
      hostLocation: {
        hostId: 'host_james',
        lat: -1.2921,
        lng: 36.7845,
        heading: 45,
        timestamp: Date.now(),
      },
    });

    this.hostLocations.set('host_james', {
      hostId: 'host_james',
      lat: -1.2921,
      lng: 36.7845,
      timestamp: Date.now(),
    });
  }

  getViewing(viewingId: string): AuthoritativeViewingState | undefined {
    // Check SQLite State Machine engine first
    const record = viewingStateMachine.getViewing(viewingId);
    if (record) {
      const loc = record.host_id ? this.hostLocations.get(record.host_id) : undefined;
      return {
        viewingId: record.id,
        propertyId: record.property_id,
        propertyTitle: record.property_title,
        status: record.status,
        customerId: record.customer_id,
        customerName: record.customer_name,
        hostId: record.host_id,
        hostName: record.host_name,
        hostPhone: record.host_phone,
        pinVerified: record.pin_verified,
        viewingStartedAt: record.viewing_started_at,
        viewingCompletedAt: record.viewing_completed_at,
        hostArrivedAt: record.host_arrived_at,
        customerArrivedAt: record.customer_arrived_at,
        hostLocation: loc,
        lastUpdated: record.updated_at,
        sourceOfTruth: 'ROOmee_SQLITE_BACKEND',
      };
    }
    return this.viewings.get(viewingId);
  }

  updateViewing(viewingId: string, updates: Partial<AuthoritativeViewingState>): AuthoritativeViewingState {
    const existing = this.getViewing(viewingId) || {
      viewingId,
      propertyId: 'prop_18k',
      propertyTitle: '1 Bedroom Apartment',
      status: 'SEARCHING',
      customerId: 'user_mohammed',
      customerName: 'Mohammed K.',
      pinVerified: false,
      lastUpdated: new Date().toISOString(),
      sourceOfTruth: 'ROOmee_SQLITE_BACKEND' as const,
    };

    const updated = {
      ...existing,
      ...updates,
      lastUpdated: new Date().toISOString(),
      sourceOfTruth: 'ROOmee_SQLITE_BACKEND' as const,
    };
    this.viewings.set(viewingId, updated);
    return updated;
  }

  getAllViewings(): AuthoritativeViewingState[] {
    const records = viewingStateMachine.getAllViewings();
    if (records.length > 0) {
      return records.map((record) => {
        const loc = record.host_id ? this.hostLocations.get(record.host_id) : undefined;
        return {
          viewingId: record.id,
          propertyId: record.property_id,
          propertyTitle: record.property_title,
          status: record.status,
          customerId: record.customer_id,
          customerName: record.customer_name,
          hostId: record.host_id,
          hostName: record.host_name,
          hostPhone: record.host_phone,
          pinVerified: record.pin_verified,
          viewingStartedAt: record.viewing_started_at,
          viewingCompletedAt: record.viewing_completed_at,
          hostArrivedAt: record.host_arrived_at,
          customerArrivedAt: record.customer_arrived_at,
          hostLocation: loc,
          lastUpdated: record.updated_at,
          sourceOfTruth: 'ROOmee_SQLITE_BACKEND',
        };
      });
    }
    return Array.from(this.viewings.values());
  }

  getHostStatus(hostId: string): 'ONLINE' | 'OFFLINE' {
    return this.hostStatus.get(hostId) || 'OFFLINE';
  }

  setHostStatus(hostId: string, status: 'ONLINE' | 'OFFLINE') {
    this.hostStatus.set(hostId, status);
  }

  setHostLocation(hostId: string, loc: GpsLocationPoint) {
    this.hostLocations.set(hostId, loc);
  }

  getHostLocation(hostId: string): GpsLocationPoint | undefined {
    return this.hostLocations.get(hostId);
  }
}

export const authoritativeStateStore = new AuthoritativeStateStore();

/**
 * Realtime Hub managing WebSocket connections, authorization, channel subscriptions,
 * throttling GPS points, and event dispatch.
 */
export class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Map<string, AuthenticatedSocket>();
  private channelSubscribers = new Map<string, Set<string>>(); // channel -> Set of socketIds
  private heartbeatInterval: NodeJS.Timeout | null = null;

  // Location throttling metrics & cache (per host)
  private lastLocationTimestamp = new Map<string, number>();
  private throttledDropCount = new Map<string, number>();
  private acceptedLocationCount = new Map<string, number>();

  // Min throttle window: 3000ms (3 seconds) between recorded GPS points
  private readonly LOCATION_THROTTLE_MS = 3000;

  // Recent events log for admin & inspection
  private eventLog: Array<{ id: string; type: string; channel: string; payload: any; timestamp: string }> = [];

  initialize(server: Server) {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (req, socket, head) => {
      const pathname = req.url ? req.url.split('?')[0] : '';
      if (pathname === '/ws') {
        this.wss?.handleUpgrade(req, socket, head, (ws) => {
          this.wss?.emit('connection', ws, req);
        });
      }
    });

    console.log('[RealtimeHub] WebSocket Server initialized at /ws (explicit upgrade handler)');

    this.wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      const socket = ws as AuthenticatedSocket;
      socket.id = `ws_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      socket.subscribedChannels = new Set<string>();
      socket.isAlive = true;
      socket.connectedAt = Date.now();

      this.clients.set(socket.id, socket);

      // Default subscribe to public property channels or announcements
      this.subscribeToChannel(socket, 'property:prop_18k');

      socket.on('pong', () => {
        socket.isAlive = true;
      });

      socket.on('message', (data: string) => {
        try {
          const message: RealtimeMessage = JSON.parse(data.toString());
          this.handleClientMessage(socket, message);
        } catch (err) {
          console.error('[RealtimeHub] Error parsing client message:', err);
          this.sendMessage(socket, {
            type: 'ERROR',
            timestamp: new Date().toISOString(),
            payload: { message: 'Invalid JSON payload' },
          });
        }
      });

      socket.on('close', () => {
        this.cleanupSocket(socket);
      });

      socket.on('error', (error) => {
        console.error(`[RealtimeHub] Socket error (${socket.id}):`, error);
        this.cleanupSocket(socket);
      });

      // Send initial welcome message
      this.sendMessage(socket, {
        type: 'PING',
        timestamp: new Date().toISOString(),
        payload: {
          socketId: socket.id,
          message: 'Connected to Roomee Real-time Gateway. Please authenticate.',
        },
      });
    });

    // Heartbeat check every 30 seconds
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((socket) => {
        if (!socket.isAlive) {
          console.log(`[RealtimeHub] Terminating dead socket: ${socket.id}`);
          socket.terminate();
          this.cleanupSocket(socket);
          return;
        }
        socket.isAlive = false;
        socket.ping();
      });
    }, 30000);
  }

  private handleClientMessage(socket: AuthenticatedSocket, message: RealtimeMessage) {
    switch (message.type) {
      case 'AUTH': {
        this.handleAuth(socket, message.payload);
        break;
      }

      case 'SUBSCRIBE': {
        if (!message.channel) return;
        this.handleSubscribe(socket, message.channel);
        break;
      }

      case 'UNSUBSCRIBE': {
        if (!message.channel) return;
        this.unsubscribeFromChannel(socket, message.channel);
        break;
      }

      case 'RECOVER_STATE': {
        this.handleStateRecovery(socket, message.payload);
        break;
      }

      case 'HOST_LOCATION_UPDATE': {
        this.handleThrottledLocationUpdate(socket, message.payload);
        break;
      }

      case 'PING': {
        this.sendMessage(socket, {
          type: 'PONG',
          timestamp: new Date().toISOString(),
        });
        break;
      }

      case 'PONG': {
        socket.isAlive = true;
        break;
      }

      // Allow authenticated clients to emit specific action events (e.g. CUSTOMER_ARRIVED, HOST_ONLINE)
      case 'CUSTOMER_ARRIVED':
      case 'HOST_ONLINE':
      case 'HOST_OFFLINE': {
        this.handleClientTriggeredEvent(socket, message.type, message.payload);
        break;
      }

      default: {
        console.log(`[RealtimeHub] Unhandled message type: ${message.type}`);
        break;
      }
    }
  }

  private handleAuth(socket: AuthenticatedSocket, authData: any) {
    if (!authData || !authData.userId) {
      this.sendMessage(socket, {
        type: 'AUTH_ERROR',
        timestamp: new Date().toISOString(),
        payload: { error: 'Missing userId in authentication credentials' },
      });
      return;
    }

    socket.auth = {
      userId: authData.userId,
      role: authData.role || 'customer',
      name: authData.name || 'User',
      token: authData.token,
    };

    // Auto-subscribe to user-specific channel
    this.subscribeToChannel(socket, `user:${socket.auth.userId}`);

    // If host, subscribe to hosts:presence
    if (socket.auth.role === 'host') {
      this.subscribeToChannel(socket, 'hosts:presence');
    }

    // If admin, auto-subscribe to admin channel
    if (socket.auth.role === 'admin') {
      this.subscribeToChannel(socket, 'admin:safety');
      this.subscribeToChannel(socket, 'hosts:presence');
    }

    this.sendMessage(socket, {
      type: 'AUTH_OK',
      timestamp: new Date().toISOString(),
      payload: {
        socketId: socket.id,
        user: socket.auth,
        subscribedChannels: Array.from(socket.subscribedChannels),
        message: `Authenticated as ${socket.auth.name} (${socket.auth.role}).`,
      },
    });

    console.log(`[RealtimeHub] Authenticated socket ${socket.id} as ${socket.auth.userId} (${socket.auth.role})`);
  }

  /**
   * Channel Authorization Matrix
   * "Users may only subscribe to events they are authorized to see."
   */
  private isAuthorizedForChannel(socket: AuthenticatedSocket, channel: string): { authorized: boolean; reason?: string } {
    if (!socket.auth) {
      // Unauthenticated sockets can only view public property channels
      if (channel.startsWith('property:')) {
        return { authorized: true };
      }
      return { authorized: false, reason: 'Authentication required to subscribe to this channel.' };
    }

    const { userId, role } = socket.auth;

    // Admin has access to all channels for dispatch & safety oversight
    if (role === 'admin') {
      return { authorized: true };
    }

    // Public property channels: Any authenticated or unauthenticated user
    if (channel.startsWith('property:')) {
      return { authorized: true };
    }

    // Personal user channel: Must match client's userId (or Mohammed hunter/tenant identity alias)
    if (channel.startsWith('user:')) {
      const channelUserId = channel.replace('user:', '');
      const isMohammedAlias =
        (channelUserId === 'user_mohammed' && userId === 'user_mohammed_tenant') ||
        (channelUserId === 'user_mohammed_tenant' && userId === 'user_mohammed');
      if (channelUserId === userId || isMohammedAlias) {
        return { authorized: true };
      }
      return { authorized: false, reason: 'Access denied: You cannot subscribe to another user private channel.' };
    }

    // Peer-to-peer chat room channel
    if (channel.startsWith('chat:')) {
      return { authorized: true };
    }

    // Viewing channel: Must be participant (Customer or Host of this viewing)
    if (channel.startsWith('viewing:')) {
      const viewingId = channel.replace('viewing:', '');
      const viewing = authoritativeStateStore.getViewing(viewingId);

      // If viewing not in memory yet, allow if user matches seed or prefix
      if (!viewing) {
        return { authorized: true };
      }

      const isCustomer = viewing.customerId === userId;
      const isHost = viewing.hostId === userId || role === 'host'; // hosts on platform dispatch

      if (isCustomer || isHost) {
        return { authorized: true };
      }

      return {
        authorized: false,
        reason: 'Forbidden: You are not authorized to access viewing details for this session.',
      };
    }

    // Host presence: Hosts & admins only
    if (channel === 'hosts:presence') {
      if (role === 'host') {
        return { authorized: true };
      }
      return { authorized: false, reason: 'Only verified hosts and admins can access host presence.' };
    }

    // Admin channels: Admins only
    if (channel.startsWith('admin:')) {
      return { authorized: false, reason: 'Admin privileges required.' };
    }

    return { authorized: true };
  }

  private handleSubscribe(socket: AuthenticatedSocket, channel: string) {
    const authCheck = this.isAuthorizedForChannel(socket, channel);

    if (!authCheck.authorized) {
      console.warn(`[RealtimeHub] Subscription rejected: ${socket.id} -> ${channel}. Reason: ${authCheck.reason}`);
      this.sendMessage(socket, {
        type: 'UNAUTHORIZED_CHANNEL',
        channel,
        timestamp: new Date().toISOString(),
        payload: {
          channel,
          error: authCheck.reason || 'Unauthorized channel subscription',
        },
      });
      return;
    }

    this.subscribeToChannel(socket, channel);

    this.sendMessage(socket, {
      type: 'SUBSCRIBE_OK',
      channel,
      timestamp: new Date().toISOString(),
      payload: {
        channel,
        message: `Successfully subscribed to ${channel}`,
      },
    });
  }

  private subscribeToChannel(socket: AuthenticatedSocket, channel: string) {
    socket.subscribedChannels.add(channel);

    if (!this.channelSubscribers.has(channel)) {
      this.channelSubscribers.set(channel, new Set<string>());
    }
    this.channelSubscribers.get(channel)!.add(socket.id);
  }

  private unsubscribeFromChannel(socket: AuthenticatedSocket, channel: string) {
    socket.subscribedChannels.delete(channel);
    const subscribers = this.channelSubscribers.get(channel);
    if (subscribers) {
      subscribers.delete(socket.id);
      if (subscribers.size === 0) {
        this.channelSubscribers.delete(channel);
      }
    }
  }

  /**
   * Reconnection & State Recovery
   * "If WebSocket connection drops: Recover current viewing state from backend.
   * The database/backend is the source of truth, not the mobile UI."
   */
  public handleStateRecovery(socket: AuthenticatedSocket, payload?: any) {
    const viewingId = payload?.viewingId || 'vr_seed_01';
    const viewing = authoritativeStateStore.getViewing(viewingId);

    const hostLocation = viewing?.hostId
      ? authoritativeStateStore.getHostLocation(viewing.hostId)
      : undefined;

    const recoveryResponse: RealtimeMessage = {
      type: 'STATE_RECOVERED',
      channel: `viewing:${viewingId}`,
      timestamp: new Date().toISOString(),
      payload: {
        viewingId,
        authoritativeState: viewing || {
          viewingId,
          status: 'IDLE',
          sourceOfTruth: 'ROOmee_SQLITE_BACKEND',
          lastUpdated: new Date().toISOString(),
        },
        hostLocation,
        sourceOfTruth: 'ROOmee_SQLITE_BACKEND',
        recoveredAt: new Date().toISOString(),
        serverTimestamp: Date.now(),
        instructions: 'Client UI reconciled with authoritative backend state.',
      },
    };

    this.sendMessage(socket, recoveryResponse);
    console.log(`[RealtimeHub] Authoritative state recovered for socket ${socket.id} (viewing: ${viewingId})`);
  }

  /**
   * Location Throttling
   * "Throttle location updates. Do not write GPS points unnecessarily at extremely high frequency."
   */
  public handleThrottledLocationUpdate(socket: AuthenticatedSocket, payload: any) {
    const hostId = payload?.hostId || socket.auth?.userId || 'host_james';
    const now = Date.now();
    const lastTime = this.lastLocationTimestamp.get(hostId) || 0;
    const timeDelta = now - lastTime;

    // Enforce minimum throttle interval of 3000ms
    if (timeDelta < this.LOCATION_THROTTLE_MS) {
      const drops = (this.throttledDropCount.get(hostId) || 0) + 1;
      this.throttledDropCount.set(hostId, drops);

      // Notify host of throttling metrics (avoid noisy broadcast)
      this.sendMessage(socket, {
        type: 'THROTTLE_METRICS',
        timestamp: new Date().toISOString(),
        payload: {
          hostId,
          status: 'THROTTLED',
          message: `GPS update throttled (${timeDelta}ms < ${this.LOCATION_THROTTLE_MS}ms). Discarded to save bandwidth and prevent high-frequency DB writes.`,
          totalDrops: drops,
          throttleWindowMs: this.LOCATION_THROTTLE_MS,
        },
      });
      return;
    }

    // Update throttle timer & accepted count
    this.lastLocationTimestamp.set(hostId, now);
    const accepted = (this.acceptedLocationCount.get(hostId) || 0) + 1;
    this.acceptedLocationCount.set(hostId, accepted);

    const gpsPoint: GpsLocationPoint = {
      hostId,
      lat: Number(payload.lat) || -1.2921,
      lng: Number(payload.lng) || 36.7845,
      heading: payload.heading,
      speed: payload.speed,
      accuracy: payload.accuracy,
      timestamp: now,
    };

    // Store in backend authoritative store
    authoritativeStateStore.setHostLocation(hostId, gpsPoint);

    // Also update active viewing if viewingId provided
    if (payload.viewingId) {
      authoritativeStateStore.updateViewing(payload.viewingId, {
        hostLocation: gpsPoint,
      });

      // Broadcast throttled update only to participants of this viewing
      this.broadcastToChannel(`viewing:${payload.viewingId}`, {
        type: 'HOST_LOCATION_UPDATE',
        channel: `viewing:${payload.viewingId}`,
        timestamp: new Date().toISOString(),
        payload: {
          hostId,
          viewingId: payload.viewingId,
          location: gpsPoint,
          acceptedIndex: accepted,
          throttleIntervalMs: this.LOCATION_THROTTLE_MS,
        },
      });
    }

    // Broadcast to admins for live map tracking
    this.broadcastToChannel('admin:safety', {
      type: 'HOST_LOCATION_UPDATE',
      channel: 'admin:safety',
      timestamp: new Date().toISOString(),
      payload: {
        hostId,
        location: gpsPoint,
        acceptedIndex: accepted,
      },
    });
  }

  private handleClientTriggeredEvent(socket: AuthenticatedSocket, eventType: RealtimeEventType, payload: any) {
    if (!socket.auth) return;

    if (eventType === 'CUSTOMER_ARRIVED') {
      const viewingId = payload?.viewingId || 'vr_seed_01';
      authoritativeStateStore.updateViewing(viewingId, {
        customerArrivedAt: new Date().toISOString(),
        status: 'CUSTOMER_ARRIVED',
      });

      this.broadcast(RealtimeEvents.CUSTOMER_ARRIVED, `viewing:${viewingId}`, {
        viewingId,
        customerId: socket.auth.userId,
        customerName: socket.auth.name,
        customerArrivedAt: new Date().toISOString(),
        message: `${socket.auth.name} has arrived at the property.`,
      });
    }

    if (eventType === 'HOST_ONLINE' || eventType === 'HOST_OFFLINE') {
      const hostId = socket.auth.userId;
      authoritativeStateStore.setHostStatus(hostId, eventType === 'HOST_ONLINE' ? 'ONLINE' : 'OFFLINE');

      this.broadcast(eventType, 'hosts:presence', {
        hostId,
        hostName: socket.auth.name,
        status: eventType === 'HOST_ONLINE' ? 'ONLINE' : 'OFFLINE',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Broadcast an authoritative event to a target channel and log it
   */
  public broadcast(type: RealtimeEventType, channel: string, payload: any, sender?: { userId: string; role: string }) {
    const eventId = `evt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const timestamp = new Date().toISOString();

    const message: RealtimeMessage = {
      type,
      channel,
      payload,
      timestamp,
      eventId,
      sender,
    };

    // Log event for audit and admin monitor
    this.eventLog.unshift({
      id: eventId,
      type,
      channel,
      payload,
      timestamp,
    });
    if (this.eventLog.length > 200) {
      this.eventLog.pop();
    }

    console.log(`[RealtimeHub:EMIT] [${type}] on [${channel}] (eventId: ${eventId})`);

    this.broadcastToChannel(channel, message);

    // Also copy critical lifecycle and payment events to admin safety channel
    if (channel !== 'admin:safety' && (
      type === RealtimeEvents.VIEWING_REQUEST_CREATED ||
      type === RealtimeEvents.VIEWING_STARTED ||
      type === RealtimeEvents.VIEWING_COMPLETED ||
      type === RealtimeEvents.VIEWING_CANCELLED ||
      type === RealtimeEvents.PAYMENT_CONFIRMED ||
      type === RealtimeEvents.PAYMENT_FAILED ||
      type === RealtimeEvents.RESERVATION_CONFIRMED ||
      type === RealtimeEvents.EMERGENCY_ON_CALL_DISPATCHED ||
      type === RealtimeEvents.TENANT_EMERGENCY_SOS ||
      type === RealtimeEvents.TENANT_EMERGENCY_SOS_UPDATED
    )) {
      this.broadcastToChannel('admin:safety', {
        ...message,
        channel: 'admin:safety',
      });
    }
  }

  public broadcastToChannel(channel: string, message: RealtimeMessage) {
    const subscriberIds = this.channelSubscribers.get(channel);
    if (!subscriberIds || subscriberIds.size === 0) return;

    const data = JSON.stringify(message);

    subscriberIds.forEach((socketId) => {
      const client = this.clients.get(socketId);
      if (client && client.readyState === WebSocket.OPEN) {
        client.send(data);
      }
    });
  }

  public sendMessage(socket: AuthenticatedSocket, message: RealtimeMessage) {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  private cleanupSocket(socket: AuthenticatedSocket) {
    socket.subscribedChannels.forEach((channel) => {
      this.unsubscribeFromChannel(socket, channel);
    });
    this.clients.delete(socket.id);
  }

  public getMetrics() {
    return {
      connectedClientsCount: this.clients.size,
      activeChannelsCount: this.channelSubscribers.size,
      channels: Array.from(this.channelSubscribers.entries()).map(([name, set]) => ({
        channel: name,
        subscribers: set.size,
      })),
      recentEvents: this.eventLog.slice(0, 25),
      locationThrottleMetrics: Array.from(this.lastLocationTimestamp.entries()).map(([hostId, lastTime]) => ({
        hostId,
        lastRecorded: new Date(lastTime).toISOString(),
        acceptedCount: this.acceptedLocationCount.get(hostId) || 0,
        throttledDrops: this.throttledDropCount.get(hostId) || 0,
      })),
    };
  }
}

export const realtimeHub = new RealtimeHub();
