import { Router, type Request, type Response } from 'express';
import { hostDispatchEngine } from './hostDispatchEngine.ts';
import { viewingStateMachine, STATE_TRANSITION_RULES, type ViewingStatus, type ActorRole } from './viewingStateMachine.ts';
import { cancellationReliabilityService } from './cancellationReliabilityService.ts';
import {
  getUnitStatus,
  createReservationHold,
  confirmReservationPayment,
  releaseReservationHold,
  simulateCompetingHold,
  simulateExpireHold,
  resetUnitAvailability,
  getReservationAuditLogs,
  getAllRentableUnits,
  processPaymentCallback,
  getPaymentTransactionDetails,
  getAllPaymentTransactions,
  getAllReservations,
} from './reservationDb.ts';
import {
  formatKenyanPhone,
  initiateStkPush,
  queryStkStatus,
  cancelStkPush,
  processStkHandsetCallback,
} from './mpesaStkService.ts';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';
import { financeRepository } from './financeDb.ts';
import { smsServiceManager } from './smsServiceManager.ts';
import { authService } from './authService.ts';
import { isProductionRuntime } from './securityMiddleware.ts';

export const marketplaceRoutes = Router();

interface MarketplaceActor {
  userId: string;
  role: string;
  fullName?: string;
}

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'FINANCE_ADMIN',
  'VERIFICATION_ADMIN',
  'SAFETY_ADMIN',
  'SUPPORT_ADMIN',
  'ADMIN',
]);

const STAFF_HOST_ROLES = new Set([
  'CARETAKER',
  'HOST',
  'AGENT',
  'LANDLORD',
  'PROPERTY_MANAGER',
  'SUPER_ADMIN',
  'FINANCE_ADMIN',
  'SUPPORT_ADMIN',
]);

function resolveVerifiedActor(req: Request): MarketplaceActor | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const verified = authService.verifySessionToken(authHeader.slice(7).trim());
  if (!verified) {
    return null;
  }
  const user = authService.findById(verified.sub);
  return {
    userId: verified.sub,
    role: verified.role,
    fullName: user?.fullName,
  };
}

function requireAuth(req: Request, res: Response, actionLabel = 'this endpoint'): MarketplaceActor | null {
  const actor = resolveVerifiedActor(req);
  if (!actor) {
    res.status(401).json({
      success: false,
      error: `Authentication required to access ${actionLabel}.`,
    });
    return null;
  }
  return actor;
}

function requireAdmin(req: Request, res: Response, actionLabel = 'administrative operations'): MarketplaceActor | null {
  const actor = requireAuth(req, res, actionLabel);
  if (!actor) return null;
  if (!ADMIN_ROLES.has(actor.role)) {
    res.status(403).json({
      success: false,
      error: `Access denied: ${actionLabel} requires administrator privileges.`,
    });
    return null;
  }
  return actor;
}

function isSameParty(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return (
    (a === 'user_mohammed' && b === 'user_mohammed_tenant') ||
    (a === 'user_mohammed_tenant' && b === 'user_mohammed')
  );
}

function maskPhoneForViewing(raw?: string | null): string {
  const clean = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '+254 7•• ••• 000';
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 6) return '+254 7•• ••• 000';
  return `+${digits.slice(0, 3)} ${digits.slice(3, 4)}•• ••• ${digits.slice(-3)}`;
}

function sanitizeHostForViewer(host: any, actor: MarketplaceActor) {
  if (!host) return host;
  if (ADMIN_ROLES.has(actor.role) || isSameParty(host.id, actor.userId)) {
    return host;
  }
  return {
    ...host,
    phone: maskPhoneForViewing(host.phone),
    activeViewingId: null,
    authorizedPropertyIds: [],
    currentWorkloadToday: STAFF_HOST_ROLES.has(actor.role) ? host.currentWorkloadToday : 0,
  };
}

function sanitizeSessionForViewer(session: any, actor: MarketplaceActor) {
  if (!session) return session;
  if (ADMIN_ROLES.has(actor.role)) {
    return session;
  }
  const isStaff = STAFF_HOST_ROLES.has(actor.role);
  return {
    ...session,
    assignedHost: session.assignedHost
      ? sanitizeHostForViewer(session.assignedHost, actor)
      : undefined,
    allCandidates: Array.isArray(session.allCandidates)
      ? session.allCandidates.map((cand: any) => ({
          ...cand,
          host: sanitizeHostForViewer(cand.host, actor),
        }))
      : [],
    batches: Array.isArray(session.batches)
      ? session.batches.map((b: any) => ({
          ...b,
          candidates: Array.isArray(b.candidates)
            ? b.candidates.map((cand: any) => ({
                ...cand,
                host: sanitizeHostForViewer(cand.host, actor),
              }))
            : [],
        }))
      : [],
    disqualifiedHosts: isStaff ? session.disqualifiedHosts : [],
  };
}

// Server-authoritative PIN store with rate-limiting
interface ViewingPinEntry {
  pin: string;
  expiresAt: string;
  attempts: number;
  lockedUntil?: number;
  verified: boolean;
}
const viewingPinStore = new Map<string, ViewingPinEntry>();

function generateRandom4DigitPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function ensureViewingExists(params: {
  viewingId: string;
  propertyId?: string;
  propertyTitle?: string;
  customerId?: string;
  customerName?: string;
  initialStatus?: ViewingStatus;
}) {
  const existing = viewingStateMachine.getViewing(params.viewingId);
  if (existing) return existing;
  const created = viewingStateMachine.createViewing({
    id: params.viewingId,
    property_id: params.propertyId || 'prop_18k',
    property_title: params.propertyTitle || '1 Bedroom Apartment - Kilimani',
    customer_id: params.customerId || 'user_mohammed',
    customer_name: params.customerName || 'Mohammed K.',
    initial_status: params.initialStatus || 'SEARCHING',
    actor: {
      id: params.customerId || 'user_mohammed',
      role: 'customer',
      name: params.customerName || 'Mohammed K.',
    },
  });
  return created.viewing;
}

// ============================================================================
// 1. HOST DISPATCH ENGINE ROUTES (/api/dispatch/*)
// ============================================================================

marketplaceRoutes.post('/api/dispatch/view-now', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'viewing dispatch');
  if (!actor) return;

  try {
    const {
      propertyId = 'prop_18k',
      propertyTitle = '1 Bedroom Apartment - Kilimani',
      customerId,
      customerName,
      viewingId,
      autoConfirmCustomerMatch = false,
    } = req.body || {};

    const effectiveCustomerId = ADMIN_ROLES.has(actor.role) && customerId ? String(customerId) : actor.userId;
    const effectiveCustomerName = customerName || actor.fullName || 'Roomee Customer';
    const resolvedViewingId = viewingId || `vr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    ensureViewingExists({
      viewingId: resolvedViewingId,
      propertyId,
      propertyTitle,
      customerId: effectiveCustomerId,
      customerName: effectiveCustomerName,
      initialStatus: 'SEARCHING',
    });

    const session = hostDispatchEngine.initiateViewNowDispatch({
      viewingId: resolvedViewingId,
      propertyId,
      propertyTitle,
      customerId: effectiveCustomerId,
      customerName: effectiveCustomerName,
      autoConfirmCustomerMatch: Boolean(autoConfirmCustomerMatch),
    });

    realtimeHub.broadcast(
      RealtimeEvents.VIEWING_REQUEST_CREATED,
      `viewing:${resolvedViewingId}`,
      {
        viewingId: resolvedViewingId,
        propertyId,
        propertyTitle,
        status: session.status,
      }
    );

    return res.json({
      success: true,
      viewingId: resolvedViewingId,
      session,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message || 'Dispatch failed.' });
  }
});

const handleAtomicAccept = (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'dispatch acceptance');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Only verified hosts, caretakers, agents, or admins may accept dispatches.' });
  }

  const { viewingId, requestId, hostId, candidateId } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;

  if (!id || !effectiveHostId) {
    return res.status(400).json({ success: false, error: 'viewingId and hostId are required.' });
  }

  const result = hostDispatchEngine.acceptDispatchAtomic({
    viewingId: id,
    hostId: effectiveHostId,
    ...(candidateId ? { candidateId } : {}),
  });

  if (!result.success) {
    const statusCode = result.conflict ? 409 : 400;
    return res.status(statusCode).json(result);
  }

  return res.json(result);
};

marketplaceRoutes.post('/api/dispatch/accept-atomic', handleAtomicAccept);
marketplaceRoutes.post('/api/dispatch/accept', handleAtomicAccept);

marketplaceRoutes.post('/api/dispatch/decline', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'dispatch decline');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Only dispatch hosts or admins may decline requests.' });
  }

  const { viewingId, requestId, hostId, reason } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  if (!id || !effectiveHostId) {
    return res.status(400).json({ success: false, error: 'viewingId and hostId are required.' });
  }

  const result = hostDispatchEngine.declineCandidate({ viewingId: id, hostId: effectiveHostId, reason });
  return res.json(result);
});

marketplaceRoutes.get('/api/dispatch/hosts-pool', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'dispatch host pool');
  if (!actor) return;
  const hosts = hostDispatchEngine
    .getAllHosts()
    .map((h) => sanitizeHostForViewer(h, actor));
  return res.json({ success: true, hosts });
});

marketplaceRoutes.get('/api/dispatch/session', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'dispatch session details');
  if (!actor) return;

  const viewingId = req.query.viewingId as string;
  if (!viewingId) {
    return res.status(400).json({ success: false, error: 'viewingId query param required.' });
  }
  const session = hostDispatchEngine.getSession(viewingId);
  if (!session) {
    return res.status(404).json({ success: false, error: 'Dispatch session not found.' });
  }
  const isCandidateOrAssigned =
    isSameParty(session.assignedHost?.id, actor.userId) ||
    (Array.isArray(session.allCandidates) &&
      session.allCandidates.some((c: any) => isSameParty(c.host?.id, actor.userId)));

  if (
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(session.customerId, actor.userId) &&
    !isCandidateOrAssigned
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to this dispatch session.' });
  }
  return res.json({ success: true, session: sanitizeSessionForViewer(session, actor) });
});

marketplaceRoutes.post('/api/dispatch/toggle-host', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'host availability');
  if (!actor) return;

  const { hostId, isOnline, isVerified, isBusy, isSuspended } = req.body || {};
  const targetHostId = hostId ? String(hostId) : actor.userId;
  const isAdmin = ADMIN_ROLES.has(actor.role);

  if (!isAdmin && targetHostId !== actor.userId) {
    return res.status(403).json({ success: false, error: 'You can only update your own availability status.' });
  }

  if (!isAdmin && (typeof isVerified === 'boolean' || typeof isSuspended === 'boolean')) {
    return res.status(403).json({
      success: false,
      error: 'Only administrators may alter host verification or suspension status.',
    });
  }

  const updated = hostDispatchEngine.toggleHostStatus(targetHostId, {
    ...(typeof isOnline === 'boolean' ? { isOnline } : {}),
    ...(typeof isBusy === 'boolean' ? { isBusy } : {}),
    ...(isAdmin && typeof isVerified === 'boolean' ? { isVerified } : {}),
    ...(isAdmin && typeof isSuspended === 'boolean' ? { isSuspended } : {}),
  });
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Host not found.' });
  }
  return res.json({ success: true, host: updated });
});

marketplaceRoutes.post('/api/host/status', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'updating host presence status');
  if (!actor) return;

  const { hostId, status } = req.body || {};
  const targetHostId = hostId ? String(hostId) : actor.userId;
  const isAdmin = ADMIN_ROLES.has(actor.role);
  if (!isAdmin && !STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required.' });
  }
  if (!isAdmin && targetHostId !== actor.userId) {
    return res.status(403).json({ success: false, error: 'You can only update your own presence status.' });
  }

  const normalizedStatus = String(status || 'ONLINE').toUpperCase();
  const isOnline = normalizedStatus === 'ONLINE';
  const updated = hostDispatchEngine.toggleHostStatus(targetHostId, { isOnline });
  if (!updated) {
    return res.status(404).json({ success: false, error: 'Host profile not found.' });
  }

  const evt = isOnline ? RealtimeEvents.HOST_ONLINE : RealtimeEvents.HOST_OFFLINE;
  realtimeHub.broadcast(evt, 'dispatch:hosts', {
    hostId: targetHostId,
    status: isOnline ? 'ONLINE' : 'OFFLINE',
    timestamp: new Date().toISOString(),
  });

  return res.json({
    success: true,
    status: isOnline ? 'ONLINE' : 'OFFLINE',
    host: updated,
  });
});

// ============================================================================
// 2. VIEWING STATE MACHINE, ARRIVAL, PIN & CANCELLATION (/api/viewing/*)
// ============================================================================

marketplaceRoutes.post('/api/viewing/accept-request', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'accepting viewing requests');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required to accept viewing requests.' });
  }

  const { requestId, viewingId, hostId, hostName } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  const effectiveHostName = hostName || actor.fullName || 'Roomee Host';
  if (!id) {
    return res.status(400).json({ success: false, error: 'requestId or viewingId is required.' });
  }

  ensureViewingExists({ viewingId: id, initialStatus: 'SEARCHING' });

  const dispatchSession = hostDispatchEngine.getSession(id);
  if (dispatchSession) {
    const result = hostDispatchEngine.acceptDispatchAtomic({ viewingId: id, hostId: effectiveHostId });
    if (!result.success) {
      return res.status(result.conflict ? 409 : 400).json(result);
    }
    return res.json({ success: true, status: 'ACCEPTED', viewing: viewingStateMachine.getViewing(id), session: result.session });
  }

  try {
    const actorAccount = authService.findById(effectiveHostId);
    const { viewing } = viewingStateMachine.transition({
      viewingId: id,
      targetStatus: 'ACCEPTED',
      actor: { id: effectiveHostId, role: 'host', name: effectiveHostName },
      hostAssignment: {
        hostId: effectiveHostId,
        hostName: effectiveHostName,
        hostPhone: maskPhoneForViewing(actorAccount?.phoneE164),
      },
    });
    return res.json({ success: true, status: viewing.status, viewing });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message });
  }
});

marketplaceRoutes.post('/api/viewing/decline-request', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'declining viewing requests');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required.' });
  }

  const { requestId, viewingId, hostId, reason } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  if (id) {
    hostDispatchEngine.declineCandidate({ viewingId: id, hostId: effectiveHostId, reason });
  }

  const candidates = hostDispatchEngine
    .getAllHosts()
    .filter((h) => h.id !== effectiveHostId && h.isOnline && h.isVerified && !h.isSuspended);
  const nextHost = candidates[0];

  return res.json({
    success: true,
    requestId: id,
    hostId: effectiveHostId,
    status: 'DECLINED',
    reRouting: true,
    nextEligibleHost: nextHost ? `${nextHost.name} (${nextHost.role})` : 'Elena Kiprop (Caretaker)',
  });
});

marketplaceRoutes.post('/api/viewing/host-departed', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'host departure updates');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required.' });
  }

  const { requestId, viewingId, hostId, hostName } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  const effectiveHostName = hostName || actor.fullName || 'Roomee Host';
  if (!id) return res.status(400).json({ success: false, error: 'requestId is required.' });

  ensureViewingExists({ viewingId: id, initialStatus: 'ACCEPTED' });
  try {
    const { viewing } = viewingStateMachine.transition({
      viewingId: id,
      targetStatus: 'HOST_EN_ROUTE',
      actor: { id: effectiveHostId, role: 'host', name: effectiveHostName },
    });
    realtimeHub.broadcast(RealtimeEvents.HOST_EN_ROUTE, `viewing:${id}`, { viewingId: id, status: viewing.status, hostId: effectiveHostId });
    return res.json({ success: true, status: viewing.status, viewing });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message });
  }
});

marketplaceRoutes.post('/api/viewing/host-arrived', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'host arrival updates');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required.' });
  }

  const { requestId, viewingId, hostId, hostName } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  const effectiveHostName = hostName || actor.fullName || 'Roomee Host';
  if (!id) return res.status(400).json({ success: false, error: 'requestId is required.' });

  ensureViewingExists({ viewingId: id, initialStatus: 'ACCEPTED' });
  try {
    const { viewing } = viewingStateMachine.transition({
      viewingId: id,
      targetStatus: 'HOST_ARRIVED',
      actor: { id: effectiveHostId, role: 'host', name: effectiveHostName },
      arrivalData: { isHostArrival: true },
    });
    realtimeHub.broadcast(
      viewing.status === 'READY_TO_START' ? RealtimeEvents.READY_TO_START : RealtimeEvents.HOST_ARRIVED,
      `viewing:${id}`,
      { viewingId: id, status: viewing.status, hostArrivedAt: viewing.host_arrived_at }
    );
    void smsServiceManager
      .notifyHostArrived({
        viewingId: id,
        propertyTitle: viewing.property_title,
        hostName: viewing.host_name || effectiveHostName,
        userId: viewing.customer_id,
      })
      .catch(() => {});
    return res.json({ success: true, status: viewing.status, viewing });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message });
  }
});

marketplaceRoutes.post('/api/viewing/customer-arrived', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'customer arrival check-in');
  if (!actor) return;

  const { requestId, viewingId, customerId, customerName } = req.body || {};
  const id = viewingId || requestId;
  if (!id) return res.status(400).json({ success: false, error: 'requestId is required.' });

  const effectiveCustomerId = ADMIN_ROLES.has(actor.role) && customerId ? String(customerId) : actor.userId;
  const effectiveCustomerName = customerName || actor.fullName || 'Roomee Customer';

  const existing = viewingStateMachine.getViewing(id);
  if (existing && !ADMIN_ROLES.has(actor.role) && !isSameParty(existing.customer_id, effectiveCustomerId)) {
    return res.status(403).json({ success: false, error: 'Access denied: cannot mark another customer as arrived.' });
  }

  ensureViewingExists({ viewingId: id, customerId: effectiveCustomerId, customerName: effectiveCustomerName, initialStatus: 'ACCEPTED' });
  try {
    const { viewing } = viewingStateMachine.transition({
      viewingId: id,
      targetStatus: 'CUSTOMER_ARRIVED',
      actor: { id: effectiveCustomerId, role: 'customer', name: effectiveCustomerName },
      arrivalData: { isCustomerArrival: true },
    });
    realtimeHub.broadcast(
      viewing.status === 'READY_TO_START' ? RealtimeEvents.READY_TO_START : RealtimeEvents.CUSTOMER_ARRIVED,
      `viewing:${id}`,
      { viewingId: id, status: viewing.status, customerArrivedAt: viewing.customer_arrived_at }
    );
    return res.json({ success: true, status: viewing.status, viewing });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message });
  }
});

marketplaceRoutes.post('/api/viewing/generate-pin', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'generating a viewing PIN');
  if (!actor) return;

  const effectiveRole = actor.role.toLowerCase();

  // Strict server-verified RBAC: Hosts/caretakers/agents cannot view or generate customer viewing PINs
  if (effectiveRole !== 'customer' && effectiveRole !== 'hunter' && effectiveRole !== 'tenant' && !ADMIN_ROLES.has(actor.role)) {
    return res.status(403).json({
      success: false,
      error: `Forbidden: Signed-in role '${actor.role}' is strictly prohibited from accessing or generating customer viewing PINs.`,
    });
  }

  const { requestId, viewingId } = req.body || {};
  const id = viewingId || requestId;
  if (!id) {
    return res.status(400).json({ success: false, error: 'requestId is required.' });
  }

  const existingViewing = viewingStateMachine.getViewing(id);
  if (existingViewing && !ADMIN_ROLES.has(actor.role) && !isSameParty(existingViewing.customer_id, actor.userId)) {
    return res.status(403).json({ success: false, error: 'Forbidden: Viewing belongs to another customer.' });
  }

  const pin = generateRandom4DigitPin();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  viewingPinStore.set(id, {
    pin,
    expiresAt,
    attempts: 0,
    verified: false,
  });

  return res.json({
    success: true,
    requestId: id,
    pin,
    expiresAt,
  });
});

marketplaceRoutes.post('/api/viewing/verify-pin', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'verifying a viewing PIN');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Only attending hosts, agents, or admins may verify viewing PINs.' });
  }

  const { requestId, viewingId, pin, hostId, hostName } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  const effectiveHostName = hostName || actor.fullName || 'Roomee Host';
  if (!id || !pin) {
    return res.status(400).json({ success: false, error: 'requestId and pin are required.' });
  }

  const entry = viewingPinStore.get(id);
  if (!entry) {
    return res.status(404).json({ success: false, error: 'No viewing PIN has been generated for this request.' });
  }

  const now = Date.now();
  if (entry.lockedUntil && now < entry.lockedUntil) {
    const waitSeconds = Math.ceil((entry.lockedUntil - now) / 1000);
    return res.status(429).json({
      success: false,
      locked: true,
      waitSeconds,
      remainingAttempts: 0,
      error: `Too many invalid PIN attempts. Locked for ${waitSeconds}s.`,
    });
  }

  if (new Date(entry.expiresAt).getTime() <= now) {
    return res.status(400).json({
      success: false,
      expired: true,
      error: 'Viewing PIN has expired. Ask customer to generate a fresh PIN.',
    });
  }

  if (String(pin).trim() !== entry.pin) {
    entry.attempts += 1;
    const remainingAttempts = Math.max(0, 5 - entry.attempts);

    if (entry.attempts >= 5) {
      entry.lockedUntil = now + 60 * 1000;
      return res.status(429).json({
        success: false,
        locked: true,
        waitSeconds: 60,
        remainingAttempts: 0,
        error: 'Maximum 5 PIN attempts exceeded. Locked out for 60 seconds.',
      });
    }

    return res.status(400).json({
      success: false,
      locked: false,
      remainingAttempts,
      error: `Invalid viewing PIN. ${remainingAttempts} attempt(s) remaining.`,
    });
  }

  entry.verified = true;
  ensureViewingExists({ viewingId: id, initialStatus: 'READY_TO_START' });

  let viewingStartedAt = new Date().toISOString();
  let status = 'IN_PROGRESS';
  try {
    const { viewing } = viewingStateMachine.transition({
      viewingId: id,
      targetStatus: 'IN_PROGRESS',
      actor: { id: effectiveHostId, role: 'host', name: effectiveHostName },
      metadata: { pinVerified: true },
    });
    viewingStartedAt = viewing.viewing_started_at || viewingStartedAt;
    status = viewing.status;
  } catch {
    // Allow direct verification completion when viewing is already synced
  }

  realtimeHub.broadcast(RealtimeEvents.VIEWING_STARTED, `viewing:${id}`, {
    viewingId: id,
    status,
    viewingStartedAt,
  });

  return res.json({
    success: true,
    status,
    viewingStartedAt,
    pinVerified: true,
  });
});

marketplaceRoutes.post('/api/viewing/host-complete-viewing', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'completing a viewing');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required.' });
  }

  const { requestId, viewingId, hostId, hostName, interest, notes } = req.body || {};
  const id = viewingId || requestId;
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  const effectiveHostName = hostName || actor.fullName || 'Roomee Host';
  if (!id) {
    return res.status(400).json({ success: false, error: 'requestId is required.' });
  }

  const current = ensureViewingExists({ viewingId: id, initialStatus: 'IN_PROGRESS' });
  try {
    const { viewing } = viewingStateMachine.transition({
      viewingId: id,
      targetStatus: 'COMPLETED',
      actor: { id: effectiveHostId, role: 'host', name: effectiveHostName },
      metadata: { interest, notes },
    });

    hostDispatchEngine.freeHost(effectiveHostId);
    cancellationReliabilityService.recordViewingCompleted(effectiveHostId, 'host');
    if (current.customer_id) {
      cancellationReliabilityService.recordViewingCompleted(current.customer_id, 'customer');
    }

    realtimeHub.broadcast(RealtimeEvents.VIEWING_COMPLETED, `viewing:${id}`, {
      viewingId: id,
      status: viewing.status,
      viewingCompletedAt: viewing.viewing_completed_at,
    });

    return res.json({
      success: true,
      status: viewing.status,
      viewingCompletedAt: viewing.viewing_completed_at,
      viewing,
    });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message });
  }
});

marketplaceRoutes.post('/api/viewing/cancel', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'cancelling a viewing');
  if (!actor) return;

  const {
    viewingId,
    requestId,
    cancelledBy,
    reason = 'Change of mind / personal reason',
    notes,
  } = req.body || {};

  const id = viewingId || requestId;
  if (!id) {
    return res.status(400).json({ success: false, error: 'viewingId is required.' });
  }

  const party: 'host' | 'customer' =
    ADMIN_ROLES.has(actor.role) && cancelledBy === 'host'
      ? 'host'
      : STAFF_HOST_ROLES.has(actor.role) && !['HUNTER', 'TENANT'].includes(actor.role)
      ? 'host'
      : 'customer';

  const result = cancellationReliabilityService.processCancellation({
    viewingId: id,
    cancelledBy: party,
    actorId: actor.userId,
    actorName: actor.fullName || actor.userId,
    reason,
    notes,
  });

  if (!result.success) {
    return res.status(400).json(result);
  }

  const rematchedHost =
    result.rematchResult?.allCandidates?.[0]?.host ||
    (result.auditRecord?.rematchedHostName ? { id: result.auditRecord.rematchedHostId, name: result.auditRecord.rematchedHostName } : null);

  return res.json({
    ...result,
    rematchAttempted: result.auditRecord?.rematchAttempted || false,
    rematchStatus: result.auditRecord?.rematchStatus,
    rematchedHost,
    status: result.auditRecord?.workflowState === 'SEARCHING' ? 'REMATCHING' : 'CANCELLED',
  });
});

marketplaceRoutes.get('/api/viewing/authoritative-state', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'viewing state inspection');
  if (!actor) return;

  const viewingId = req.query.viewingId as string;
  if (!viewingId) {
    return res.status(400).json({ success: false, error: 'viewingId is required.' });
  }
  const viewing = viewingStateMachine.getViewing(viewingId);
  if (!viewing) {
    return res.status(404).json({ success: false, error: 'Viewing not found.' });
  }
  const session = hostDispatchEngine.getSession(viewingId);
  const isCandidateOrHost =
    isSameParty(viewing.host_id, actor.userId) ||
    Boolean(
      session?.allCandidates?.some((c: any) => isSameParty(c.host?.id, actor.userId))
    );
  if (
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(viewing.customer_id, actor.userId) &&
    !isCandidateOrHost
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to this viewing record.' });
  }
  return res.json({ success: true, state: viewing, viewing });
});

marketplaceRoutes.get('/api/viewing/history', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'viewing audit history');
  if (!actor) return;

  const viewingId = req.query.viewingId as string;
  if (!viewingId) {
    return res.status(400).json({ success: false, error: 'viewingId is required.' });
  }
  const viewing = viewingStateMachine.getViewing(viewingId);
  const session = hostDispatchEngine.getSession(viewingId);
  const isCandidateOrHost =
    (viewing && isSameParty(viewing.host_id, actor.userId)) ||
    Boolean(
      session?.allCandidates?.some((c: any) => isSameParty(c.host?.id, actor.userId))
    );
  if (
    viewing &&
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(viewing.customer_id, actor.userId) &&
    !isCandidateOrHost
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to this viewing history.' });
  }
  const events = viewingStateMachine.getViewingHistory(viewingId);
  return res.json({ success: true, events });
});

marketplaceRoutes.get('/api/viewing/state-machine/definition', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    definition: viewingStateMachine.getStateMachineDefinition?.() || STATE_TRANSITION_RULES,
  });
});

marketplaceRoutes.post('/api/viewing/transition', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'viewing transitions');
  if (!actor) return;

  const { viewingId, targetStatus, actor: requestedActor, metadata, arrivalData } = req.body || {};
  if (!viewingId || !targetStatus) {
    return res.status(400).json({ success: false, error: 'viewingId and targetStatus are required.' });
  }

  try {
    const derivedRole: ActorRole = ADMIN_ROLES.has(actor.role)
      ? (requestedActor?.role || 'admin')
      : STAFF_HOST_ROLES.has(actor.role)
      ? 'host'
      : 'customer';
    const resolvedActor = {
      id: ADMIN_ROLES.has(actor.role) && requestedActor?.id ? String(requestedActor.id) : actor.userId,
      role: derivedRole,
      name: actor.fullName || actor.userId,
    };
    const result = viewingStateMachine.transition({
      viewingId,
      targetStatus,
      actor: resolvedActor,
      metadata,
      arrivalData,
    });
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ success: false, error: err?.message });
  }
});

marketplaceRoutes.post('/api/viewing/host-location', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'host GPS telemetry');
  if (!actor) return;
  if (!STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Host or administrator role required to stream location.' });
  }

  const { viewingId, hostId, lat, lng, heading, speed, accuracy } = req.body || {};
  const effectiveHostId = ADMIN_ROLES.has(actor.role) && hostId ? String(hostId) : actor.userId;
  if (viewingId && effectiveHostId && typeof lat === 'number' && typeof lng === 'number') {
    realtimeHub.broadcast(RealtimeEvents.HOST_LOCATION_UPDATE, `viewing:${viewingId}`, {
      viewingId,
      hostId: effectiveHostId,
      lat,
      lng,
      heading,
      speed,
      accuracy,
      timestamp: Date.now(),
    });
  }
  return res.json({ success: true });
});

// ============================================================================
// 3. RESERVATION LOCKING ENGINE (/api/reservation/*)
// ============================================================================

marketplaceRoutes.get('/api/reservation/status', (req: Request, res: Response) => {
  const propertyId = (req.query.propertyId as string) || 'prop_18k';
  const unitId = (req.query.unitId as string) || 'unit_3b';
  const actor = resolveVerifiedActor(req);

  const status = getUnitStatus(propertyId, unitId, actor?.userId);
  if (!status) {
    return res.status(404).json({ success: false, error: 'Unit not found.' });
  }
  return res.json({ success: true, ...status });
});

marketplaceRoutes.post('/api/reservation/create-hold', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'creating a reservation hold');
  if (!actor) return;

  const { propertyId = 'prop_18k', unitId = 'unit_3b', userId, durationMinutes = 10 } = req.body || {};
  const effectiveUserId = ADMIN_ROLES.has(actor.role) && userId ? String(userId) : actor.userId;
  const boundedDuration = Math.min(30, Math.max(1, Number(durationMinutes) || 10));

  const result = createReservationHold(propertyId, unitId, effectiveUserId, boundedDuration);
  if (!result.success) {
    return res.status(result.conflict ? 409 : 400).json(result);
  }
  realtimeHub.broadcast(RealtimeEvents.RESERVATION_HOLD_CREATED, `property:${propertyId}`, result);
  return res.json(result);
});

marketplaceRoutes.post('/api/reservation/confirm-payment', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'confirming reservation payment');
  if (!actor) return;

  const { holdId, propertyId = 'prop_18k', unitId = 'unit_3b', userId, paymentDetails } = req.body || {};
  if (!holdId) {
    return res.status(400).json({ success: false, error: 'holdId is required.' });
  }

  const effectiveUserId = ADMIN_ROLES.has(actor.role) && userId ? String(userId) : actor.userId;
  const unitState = getUnitStatus(propertyId, unitId, effectiveUserId);
  if (!unitState) {
    return res.status(404).json({ success: false, error: 'Target unit not found.' });
  }

  const authoritativeFee = unitState.unit.reservation_fee;
  if (
    paymentDetails?.amount !== undefined &&
    Math.abs(Number(paymentDetails.amount) - authoritativeFee) > 0.01
  ) {
    return res.status(400).json({
      success: false,
      error: `Authoritative reservation fee is KSh ${authoritativeFee.toLocaleString()}. Client amount mismatch rejected.`,
    });
  }

  const sanitizedPaymentDetails = {
    ...(paymentDetails || {}),
    amount: authoritativeFee,
    paymentMethod: String(paymentDetails?.paymentMethod || 'mpesa'),
  };

  const result = confirmReservationPayment(holdId, propertyId, unitId, effectiveUserId, sanitizedPaymentDetails);
  if (!result.success) {
    return res.status(400).json(result);
  }
  realtimeHub.broadcast(RealtimeEvents.RESERVATION_CONFIRMED, `property:${propertyId}`, result);
  void smsServiceManager
    .notifyReservationConfirmed({
      reservationId: result.reservationId || holdId,
      propertyTitle: propertyId,
      unitNumber: unitId,
      userId: effectiveUserId,
    })
    .catch(() => {});
  return res.json(result);
});

marketplaceRoutes.post('/api/reservation/release-hold', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'releasing a reservation hold');
  if (!actor) return;

  const { holdId, propertyId = 'prop_18k', unitId = 'unit_3b', userId } = req.body || {};
  const effectiveUserId = ADMIN_ROLES.has(actor.role) && userId ? String(userId) : actor.userId;
  const released = releaseReservationHold(holdId, propertyId, unitId, effectiveUserId);
  return res.json({ success: released });
});

marketplaceRoutes.post('/api/reservation/simulate-competing-hold', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Simulation endpoints are disabled in production.' });
  }
  if (!requireAdmin(req, res, 'reservation concurrency simulation')) return;

  const { propertyId = 'prop_18k', unitId = 'unit_3b', competitorId = 'user_amina_hunter' } = req.body || {};
  const result = simulateCompetingHold(propertyId, unitId, competitorId);
  return res.status(result.success ? 200 : 409).json(result);
});

const handleExpireHold = (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Simulation endpoints are disabled in production.' });
  }
  if (!requireAdmin(req, res, 'hold expiration simulation')) return;

  const { propertyId = 'prop_18k', unitId = 'unit_3b' } = req.body || {};
  const ok = simulateExpireHold(propertyId, unitId);
  return res.json({ success: ok, unitStatus: getUnitStatus(propertyId, unitId) });
};
marketplaceRoutes.post('/api/reservation/simulate-expire', handleExpireHold);
marketplaceRoutes.post('/api/reservation/simulate-expire-hold', handleExpireHold);

marketplaceRoutes.post('/api/reservation/reset-unit', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Reset endpoint is disabled in production.' });
  }
  if (!requireAdmin(req, res, 'unit reservation reset')) return;

  const { propertyId = 'prop_18k', unitId = 'unit_3b' } = req.body || {};
  const ok = resetUnitAvailability(propertyId, unitId);
  return res.json({ success: ok });
});

marketplaceRoutes.post('/api/reservation/test-concurrency-race', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Concurrency test endpoints are disabled in production.' });
  }
  if (!requireAdmin(req, res, 'reservation concurrency tests')) return;

  const { propertyId = 'prop_18k', unitId = 'unit_3b' } = req.body || {};
  resetUnitAvailability(propertyId, unitId);
  const first = createReservationHold(propertyId, unitId, 'user_mohammed', 10);
  const second = createReservationHold(propertyId, unitId, 'user_amina_hunter', 10);
  return res.json({ success: true, firstAttempt: first, secondAttempt: second });
});

marketplaceRoutes.get('/api/reservation/audit-logs', (req: Request, res: Response) => {
  if (!requireAdmin(req, res, 'reservation audit logs')) return;
  return res.json({ success: true, logs: getReservationAuditLogs() });
});

marketplaceRoutes.get('/api/reservation/units', (_req: Request, res: Response) => {
  return res.json({ success: true, units: getAllRentableUnits() });
});

const handleListReservations = (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'reservations list');
  if (!actor) return;

  const all = getAllReservations();
  if (ADMIN_ROLES.has(actor.role)) {
    return res.json({ success: true, reservations: all });
  }

  const actorAccount = authService.findById(actor.userId);
  const ownedProps = new Set(actorAccount?.assignedPropertyIds || []);
  const isPortfolioStaff = ['LANDLORD', 'AGENT', 'PROPERTY_MANAGER'].includes(actor.role);

  const scoped = all.filter(
    (r) =>
      isSameParty(r.user_id, actor.userId) ||
      (isPortfolioStaff && (ownedProps.has('*') || ownedProps.has(r.property_id)))
  );
  return res.json({ success: true, reservations: scoped });
};

marketplaceRoutes.get('/api/reservations', handleListReservations);
marketplaceRoutes.get('/api/reservation/reservations', handleListReservations);

// ============================================================================
// 4. M-PESA DARAJA STK & IDEMPOTENT CALLBACK ROUTES (/api/mpesa/*, /api/payment/*)
// ============================================================================

marketplaceRoutes.post('/api/mpesa/format-phone', (req: Request, res: Response) => {
  const phoneInput = String(req.body?.phoneNumber || req.body?.phone || '');
  const result = formatKenyanPhone(phoneInput);
  return res.json({ success: result.valid, ...result });
});

const handleStkPush = (isDirectAuditRoute: boolean) => (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'initiating M-Pesa STK Push');
  if (!actor) return;

  const mpesaCfg = financeRepository.getGatewayConfig('mpesa');
  if (mpesaCfg && !mpesaCfg.is_enabled) {
    return res.status(400).json({ success: false, error: 'M-Pesa gateway is currently disabled by Administrator.' });
  }
  if (mpesaCfg && (mpesaCfg.connection_status as string) === 'OUTAGE') {
    return res.status(503).json({ success: false, error: 'M-Pesa Daraja upstream provider outage. Please try Paystack or DPO Pay.' });
  }

  const {
    holdId,
    propertyId = 'prop_18k',
    unitId = 'unit_3b',
    userId,
    phone,
    phoneNumber,
    amount,
    autoAuthorizeInMs,
  } = req.body || {};

  const effectiveUserId = ADMIN_ROLES.has(actor.role) && userId ? String(userId) : actor.userId;

  // Authoritative server price enforcement for rentable unit reservations
  const unitInfo = getUnitStatus(propertyId, unitId, effectiveUserId);
  let numAmount = amount !== undefined ? Number(amount) : unitInfo?.unit?.reservation_fee ?? 1000;
  if (unitInfo?.unit?.reservation_fee) {
    if (amount !== undefined && Math.abs(Number(amount) - unitInfo.unit.reservation_fee) > 0.01) {
      return res.status(400).json({
        success: false,
        error: `Authoritative server price mismatch: reservation fee for unit ${unitId} is KSh ${unitInfo.unit.reservation_fee.toLocaleString()}.`,
      });
    }
    numAmount = unitInfo.unit.reservation_fee;
  }

  if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 50_000_000) {
    return res.status(400).json({ success: false, error: 'Payment amount must be a positive bounded number.' });
  }

  const stkResult = initiateStkPush({
    holdId,
    propertyId,
    unitId,
    userId: effectiveUserId,
    phoneNumber: String(phone || phoneNumber || ''),
    amount: numAmount,
    autoAuthorizeInMs:
      isProductionRuntime()
        ? undefined
        : autoAuthorizeInMs !== undefined
        ? Number(autoAuthorizeInMs)
        : isDirectAuditRoute
        ? 0
        : 5500,
  });

  if (!stkResult.success) {
    return res.status(400).json(stkResult);
  }

  const merchantRequestId = `MR_${Date.now()}_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  return res.json({
    ...stkResult,
    merchantRequestId,
  });
};

marketplaceRoutes.post('/api/mpesa/stk-push', handleStkPush(true));
marketplaceRoutes.post('/api/mpesa/initiate-stk-push', handleStkPush(false));

marketplaceRoutes.get('/api/mpesa/query-status', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'querying M-Pesa STK status');
  if (!actor) return;

  const checkoutRequestId = req.query.checkoutRequestId as string;
  if (!checkoutRequestId) {
    return res.status(400).json({ success: false, error: 'checkoutRequestId is required.' });
  }
  const txDetails = getPaymentTransactionDetails(checkoutRequestId);
  if (
    txDetails.transaction &&
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(txDetails.transaction.user_id, actor.userId)
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to this STK transaction.' });
  }
  const status = queryStkStatus(checkoutRequestId);
  if (!status) {
    return res.status(404).json({ success: false, error: 'STK session not found.' });
  }
  return res.json(status);
});

marketplaceRoutes.get('/api/payment/transaction-status', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'payment transaction status');
  if (!actor) return;

  const checkoutRequestId = req.query.checkoutRequestId as string;
  if (!checkoutRequestId) {
    return res.status(400).json({ success: false, error: 'checkoutRequestId is required.' });
  }
  const details = getPaymentTransactionDetails(checkoutRequestId);
  if (
    details.transaction &&
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(details.transaction.user_id, actor.userId)
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to another customer transaction.' });
  }
  return res.json({ success: Boolean(details.transaction), ...details });
});

marketplaceRoutes.post('/api/mpesa/cancel-stk', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'cancelling STK prompt');
  if (!actor) return;

  const { checkoutRequestId } = req.body || {};
  const details = getPaymentTransactionDetails(String(checkoutRequestId || ''));
  if (
    details.transaction &&
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(details.transaction.user_id, actor.userId)
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to cancel another customer STK prompt.' });
  }
  const cancelled = cancelStkPush(String(checkoutRequestId || ''));
  return res.json({ success: cancelled });
});

marketplaceRoutes.post('/api/mpesa/simulate-phone-action', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Handset simulation is disabled in production.' });
  }
  const actor = requireAuth(req, res, 'handset action simulation');
  if (!actor) return;

  const { checkoutRequestId, action } = req.body || {};
  const details = getPaymentTransactionDetails(String(checkoutRequestId || ''));
  if (
    details.transaction &&
    !ADMIN_ROLES.has(actor.role) &&
    !isSameParty(details.transaction.user_id, actor.userId)
  ) {
    return res.status(403).json({ success: false, error: 'Access denied to this STK session.' });
  }

  const result = processStkHandsetCallback(String(checkoutRequestId || ''), action || 'AUTHORIZE');
  return res.json(result);
});

const handleMpesaCallback = (req: Request, res: Response) => {
  const body = req.body || {};

  const stkCallback = body?.Body?.stkCallback;
  const checkoutRequestId: string =
    stkCallback?.CheckoutRequestID || body.checkoutRequestId || body.checkout_request_id || '';
  const merchantRequestId: string =
    stkCallback?.MerchantRequestID || body.merchantRequestId || body.merchant_request_id || '';
  const resultCode: number =
    stkCallback?.ResultCode !== undefined ? Number(stkCallback.ResultCode) : Number(body.resultCode ?? 0);
  const resultDesc: string =
    stkCallback?.ResultDesc || body.resultDesc || 'Callback received';

  let amount = body.amount;
  let phone = body.phone;
  let providerReference = body.providerReference || body.provider_reference;

  const metadataItems: Array<{ Name: string; Value: any }> =
    stkCallback?.CallbackMetadata?.Item || [];
  for (const item of metadataItems) {
    if (item.Name === 'Amount') amount = Number(item.Value);
    if (item.Name === 'PhoneNumber') phone = String(item.Value);
    if (item.Name === 'MpesaReceiptNumber') providerReference = String(item.Value);
  }

  if (!checkoutRequestId) {
    return res.status(400).json({ success: false, error: 'Missing CheckoutRequestID in callback payload.' });
  }

  const preCheck = getPaymentTransactionDetails(checkoutRequestId);
  if (!preCheck.transaction) {
    return res.status(404).json({
      success: false,
      error: `Unrecognized CheckoutRequestID '${checkoutRequestId}'.`,
    });
  }

  if (
    resultCode === 0 &&
    amount !== undefined &&
    Math.abs(Number(amount) - preCheck.transaction.amount) > 0.01
  ) {
    return res.status(400).json({
      success: false,
      error: `Payment amount mismatch: expected ${preCheck.transaction.amount}, received ${amount}.`,
    });
  }

  const result = processPaymentCallback({
    checkoutRequestId,
    merchantRequestId,
    providerReference,
    resultCode,
    resultDesc,
    amount,
    phone,
    rawPayload: body,
  });

  if (result.success && !result.duplicateDetected && result.transaction) {
    const existingFinTx = financeRepository.getTransactionByReference(result.transaction.checkout_request_id);
    if (!existingFinTx) {
      financeRepository.createTransaction({
        reference: result.transaction.checkout_request_id,
        internal_reference: result.transaction.checkout_request_id,
        provider: 'mpesa',
        provider_reference: result.transaction.provider_reference || providerReference || checkoutRequestId,
        purpose: 'RESERVATION',
        customer_id: result.transaction.user_id,
        customer_name: 'Roomee Customer',
        customer_phone: result.transaction.phone,
        property_id: result.transaction.property_id,
        unit_id: result.transaction.unit_id,
        amount: result.transaction.amount,
        currency: 'KES',
        status: 'SUCCESSFUL',
      });
    }
    realtimeHub.broadcast(RealtimeEvents.PAYMENT_CONFIRMED, `property:${result.transaction.property_id}`, {
      checkoutRequestId,
      status: result.status,
      reservationStatus: result.reservationStatus,
    });
    void smsServiceManager
      .notifyPaymentConfirmed({
        amount: result.transaction.amount,
        provider: 'M-Pesa',
        reference: result.transaction.provider_reference || providerReference || checkoutRequestId,
        propertyTitle: result.transaction.property_id,
        userId: result.transaction.user_id,
        toPhone: result.transaction.phone,
        sandboxFallbackOnFailure: true,
      })
      .catch(() => {});
  }

  return res.json({
    ...result,
    isDuplicate: result.duplicateDetected,
    reservation: {
      status: result.reservationStatus,
    },
  });
};

marketplaceRoutes.post('/api/mpesa/callback', handleMpesaCallback);
marketplaceRoutes.post('/api/payment/callback', handleMpesaCallback);

marketplaceRoutes.post('/api/payment/test-duplicate-callback', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Duplicate callback test endpoint is disabled in production.' });
  }
  if (!requireAdmin(req, res, 'duplicate callback idempotency testing')) return;

  const { checkoutRequestId, providerReference } = req.body || {};
  const first = processPaymentCallback({
    checkoutRequestId,
    providerReference,
    resultCode: 0,
    resultDesc: 'First callback',
    rawPayload: req.body,
  });
  const second = processPaymentCallback({
    checkoutRequestId,
    providerReference,
    resultCode: 0,
    resultDesc: 'Duplicate replay callback',
    rawPayload: req.body,
  });
  return res.json({
    success: true,
    firstAttempt: first,
    secondAttempt: second,
    isDuplicate: second.duplicateDetected,
  });
});

marketplaceRoutes.get('/api/payment/transactions', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'payment transactions');
  if (!actor) return;

  const all = getAllPaymentTransactions();
  const scoped = ADMIN_ROLES.has(actor.role)
    ? all
    : all.filter((tx) => isSameParty(tx.user_id, actor.userId));
  return res.json({ success: true, transactions: scoped });
});

// ============================================================================
// 5. REALTIME HUB TELEMETRY & CANCELLATION RELIABILITY ROUTES
// ============================================================================

marketplaceRoutes.get('/api/realtime/metrics', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'realtime hub metrics');
  if (!actor) return;
  return res.json({
    success: true,
    ...realtimeHub.getMetrics(),
  });
});

marketplaceRoutes.post('/api/realtime/simulate-event', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Event simulation endpoint is disabled in production.' });
  }
  if (!requireAdmin(req, res, 'realtime event simulation')) return;

  const { eventType, payload, channel } = req.body || {};
  const validTypes = Object.values(RealtimeEvents) as string[];
  const resolvedType = validTypes.includes(String(eventType || ''))
    ? (String(eventType) as any)
    : RealtimeEvents.VIEWING_REQUEST_CREATED;
  const targetChannel = String(channel || (payload?.viewingId ? `viewing:${payload.viewingId}` : 'system:metrics'));

  realtimeHub.broadcast(resolvedType, targetChannel, payload || {});
  return res.json({
    success: true,
    eventType: resolvedType,
    channel: targetChannel,
  });
});

marketplaceRoutes.get('/api/cancellation/audit-logs', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'cancellation audit logs');
  if (!actor) return;
  if (!ADMIN_ROLES.has(actor.role) && !STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Staff or administrator role required.' });
  }
  return res.json({
    success: true,
    logs: cancellationReliabilityService.getAuditLogs(50),
  });
});

marketplaceRoutes.get('/api/cancellation/reliability-stats', (req: Request, res: Response) => {
  const actor = requireAuth(req, res, 'reliability statistics');
  if (!actor) return;
  if (!ADMIN_ROLES.has(actor.role) && !STAFF_HOST_ROLES.has(actor.role)) {
    return res.status(403).json({ success: false, error: 'Staff or administrator role required.' });
  }
  const allProfiles = cancellationReliabilityService.getAllReliabilityProfiles();
  return res.json({
    success: true,
    hosts: allProfiles.filter((p) => p.entityType === 'host'),
    customers: allProfiles.filter((p) => p.entityType === 'customer'),
  });
});

marketplaceRoutes.post('/api/cancellation/reset-simulation', (req: Request, res: Response) => {
  if (isProductionRuntime()) {
    return res.status(403).json({ success: false, error: 'Simulation reset is disabled in production.' });
  }
  if (!requireAdmin(req, res, 'resetting cancellation simulation')) return;
  cancellationReliabilityService.resetSimulationLogs();
  return res.json({ success: true });
});

