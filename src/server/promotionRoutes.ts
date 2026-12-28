import { Router, type Request, type Response } from 'express';
import { authService } from './authService.ts';
import { promotionService, PromotionError } from './promotionService.ts';
import type {
  PromotionEventType,
  PromotionListingPurpose,
  PromotionPlacementSurface,
} from '../types/promotion.ts';

export const promotionRoutes = Router();

const PRIVILEGE_RANK: Record<string, number> = {
  HUNTER: 1,
  TENANT: 1,
  CARETAKER: 2,
  HOST: 2,
  AGENT: 2,
  LANDLORD: 2,
  PROPERTY_MANAGER: 3,
  FINANCE_ADMIN: 9,
  SUPER_ADMIN: 10,
};

function resolveActor(req: Request): {
  userId: string;
  role: string;
  name: string;
  email?: string;
  phone?: string;
} | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const verified = authService.verifySessionToken(authHeader.slice(7).trim());
  if (!verified) return null;

  const user = authService.findById(verified.sub);
  let effectiveRole: string = verified.role;
  const simHeader = req.headers['x-roomee-role'];
  const simRole = simHeader ? String(Array.isArray(simHeader) ? simHeader[0] : simHeader).toUpperCase() : null;
  if (
    simRole &&
    (verified.role === 'SUPER_ADMIN' || verified.role === 'FINANCE_ADMIN') &&
    (PRIVILEGE_RANK[simRole] ?? 0) < (PRIVILEGE_RANK[verified.role] ?? 0)
  ) {
    effectiveRole = simRole;
  }

  return {
    userId: verified.sub,
    role: effectiveRole,
    name: user?.fullName || user?.email || verified.phone || verified.sub,
    email: user?.email,
    phone: user?.phoneE164 || verified.phone,
  };
}

function requireActor(req: Request, res: Response, actionLabel: string) {
  const actor = resolveActor(req);
  if (!actor) {
    res.status(401).json({
      success: false,
      error: `Authentication required before ${actionLabel}.`,
    });
    return null;
  }
  return actor;
}

function requireAdmin(req: Request, res: Response, actionLabel: string) {
  const actor = requireActor(req, res, actionLabel);
  if (!actor) return null;
  const allowed = ['SUPER_ADMIN', 'FINANCE_ADMIN', 'VERIFICATION_ADMIN', 'SUPPORT_ADMIN', 'SAFETY_ADMIN'];
  if (!allowed.includes(actor.role.toUpperCase())) {
    res.status(403).json({
      success: false,
      error: `Access denied: ${actionLabel} requires administrator privileges (signed in as ${actor.role}).`,
    });
    return null;
  }
  return actor;
}

function handlePromotionError(res: Response, err: unknown) {
  if (err instanceof PromotionError) {
    return res.status(err.statusCode).json({ success: false, error: err.message });
  }
  const msg = err instanceof Error ? err.message : 'Unexpected promotion service error.';
  return res.status(400).json({ success: false, error: msg });
}

// ============================================================================
// A. PUBLIC DISCOVERY & ANALYTICS ENDPOINTS
// ============================================================================

promotionRoutes.get('/api/promotions/packages', (_req: Request, res: Response) => {
  const packages = promotionService.getPackages(false);
  const settings = promotionService.getSettings();
  return res.json({
    success: true,
    packages,
    termsText: settings.promotionTermsText,
    refundPolicySummary: settings.refundPolicySummary,
    disclosure: settings.antiManipulationDisclosure,
  });
});

promotionRoutes.get('/api/promotions/placements', (req: Request, res: Response) => {
  try {
    const surface = req.query.surface as PromotionPlacementSurface | undefined;
    const purpose = req.query.purpose as PromotionListingPurpose | 'ALL' | undefined;
    const county = req.query.county as string | undefined;
    const neighborhood = req.query.neighborhood as string | undefined;
    const propertyType = req.query.propertyType as string | undefined;
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const query = req.query.query as string | undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;

    const placements = promotionService.getActivePlacements({
      surface,
      purpose,
      county,
      neighborhood,
      propertyType,
      minPrice,
      maxPrice,
      query,
      limit,
    });
    return res.json({
      success: true,
      total: placements.length,
      placements,
    });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/promotions/analytics/event', (req: Request, res: Response) => {
  try {
    const actor = resolveActor(req);
    const { campaignId, listingId, eventType, surface, sessionKey } = req.body || {};
    if (!listingId || !eventType) {
      return res.status(400).json({
        success: false,
        error: 'listingId and eventType are required.',
      });
    }
    const validEvents = new Set<PromotionEventType>([
      'IMPRESSION',
      'LISTING_VIEW',
      'ENQUIRY',
      'VIEW_NOW_REQUEST',
      'VIEWING_BOOKING',
      'FAVORITE_SAVE',
    ]);
    if (!validEvents.has(eventType)) {
      return res.status(400).json({ success: false, error: `Invalid analytics eventType '${eventType}'.` });
    }

    const clientKey =
      String(sessionKey || '').trim() ||
      `${req.ip || 'anon'}:${String(req.headers['user-agent'] || '').slice(0, 48)}`;

    const result = promotionService.recordAnalyticsEvent({
      campaignId: campaignId ? String(campaignId) : undefined,
      listingId: String(listingId),
      eventType,
      surface: surface || 'DIRECT',
      sessionKey: clientKey,
      userId: actor?.userId || null,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

// ============================================================================
// B. LANDLORD / AGENT PROMOTER ENDPOINTS
// ============================================================================

promotionRoutes.get('/api/promotions/promoter/listings', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'fetching promotable listings');
  if (!actor) return;
  try {
    const listings = promotionService.getPromoterListings({ userId: actor.userId, role: actor.role });
    return res.json({ success: true, listings });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/promotions/promoter/listings/register', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'registering listing for promotions');
  if (!actor) return;
  try {
    const body = req.body || {};
    if (!body.listingId || !body.title) {
      return res.status(400).json({ success: false, error: 'listingId and title are required.' });
    }
    const listing = promotionService.registerOrSyncListing(body, actor);
    return res.json({ success: true, listing });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.get('/api/promotions/promoter/campaigns', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'fetching your promotion campaigns');
  if (!actor) return;
  try {
    promotionService.assertPromoterRole(actor.role);
    const campaigns = promotionService.getPromoterCampaigns(actor.userId);
    const payments = promotionService.getPromoterPayments(actor.userId);
    return res.json({ success: true, campaigns, payments });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.get('/api/promotions/promoter/payments', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'fetching promotion payments');
  if (!actor) return;
  try {
    promotionService.assertPromoterRole(actor.role);
    const payments = promotionService.getPromoterPayments(actor.userId);
    return res.json({ success: true, payments });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.get('/api/promotions/promoter/notifications', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'fetching promotion notifications');
  if (!actor) return;
  const notifications = promotionService.getUserNotifications(actor.userId);
  return res.json({ success: true, notifications });
});

promotionRoutes.post('/api/promotions/promoter/notifications/read', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'updating notification read status');
  if (!actor) return;
  const { notificationId } = req.body || {};
  const notifications = promotionService.markNotificationsRead(actor.userId, notificationId);
  return res.json({ success: true, notifications });
});

promotionRoutes.post('/api/promotions/checkout', async (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'checking out listing promotion');
  if (!actor) return;
  try {
    const {
      listingId,
      packageId,
      provider,
      scheduledStartAt,
      acceptedTerms,
      idempotencyKey,
      customerPhone,
      customerEmail,
      expectedPriceKsh,
      targeting,
    } = req.body || {};

    if (!listingId || !packageId || !provider) {
      return res.status(400).json({
        success: false,
        error: 'listingId, packageId, and provider are required.',
      });
    }

    const result = await promotionService.initiateCheckout({
      actor,
      listingId: String(listingId),
      packageId: String(packageId),
      provider,
      scheduledStartAt: scheduledStartAt || null,
      acceptedTerms: Boolean(acceptedTerms),
      idempotencyKey,
      customerPhone,
      customerEmail,
      expectedPriceKsh: expectedPriceKsh !== undefined ? Number(expectedPriceKsh) : undefined,
      targeting,
    });
    return res.json(result);
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.get('/api/promotions/verify/:campaignIdOrRef', async (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'verifying promotion payment');
  if (!actor) return;
  try {
    const result = await promotionService.verifyCampaignPayment(req.params.campaignIdOrRef, actor);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.get('/api/promotions/campaigns/:campaignId/invoice', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'fetching promotion invoice');
  if (!actor) return;
  try {
    const invoice = promotionService.getCampaignInvoice(req.params.campaignId, actor);
    return res.json({ success: true, invoice });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/promotions/campaigns/:campaignId/pause', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'pausing promotion campaign');
  if (!actor) return;
  try {
    const campaign = promotionService.pauseCampaign(req.params.campaignId, actor, req.body?.reason);
    return res.json({ success: true, campaign });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/promotions/campaigns/:campaignId/resume', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'resuming promotion campaign');
  if (!actor) return;
  try {
    const campaign = promotionService.resumeCampaign(req.params.campaignId, actor);
    return res.json({ success: true, campaign });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/promotions/campaigns/:campaignId/cancel', async (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'cancelling promotion campaign');
  if (!actor) return;
  try {
    const result = await promotionService.cancelCampaign(req.params.campaignId, actor, req.body?.reason);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

// ============================================================================
// C. ADMIN PROMOTION MANAGEMENT ENDPOINTS
// ============================================================================

promotionRoutes.get('/api/admin/promotions/overview', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'viewing Paid Listing Promotions overview');
  if (!actor) return;
  const overview = promotionService.getAdminOverview({
    status: req.query.status as string | undefined,
    search: req.query.search as string | undefined,
  });
  return res.json({ success: true, ...overview });
});

promotionRoutes.post('/api/admin/promotions/packages', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'creating or updating promotion package');
  if (!actor) return;
  try {
    const pkg = promotionService.upsertPackage(req.body || {}, actor);
    return res.json({ success: true, package: pkg });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.put('/api/admin/promotions/packages/:packageId', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'updating promotion package');
  if (!actor) return;
  try {
    const pkg = promotionService.upsertPackage({ ...(req.body || {}), id: req.params.packageId }, actor);
    return res.json({ success: true, package: pkg });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.put('/api/admin/promotions/settings', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'updating global promotion rules');
  if (!actor) return;
  try {
    const settings = promotionService.updateSettings(req.body || {}, actor);
    return res.json({ success: true, settings });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/admin/promotions/campaigns/:campaignId/moderate', async (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'moderating promotion campaign');
  if (!actor) return;
  try {
    const { decision, reason, issueRefundOnReject } = req.body || {};
    if (!decision) {
      return res.status(400).json({ success: false, error: 'Moderation decision is required.' });
    }
    const result = await promotionService.moderateCampaign(
      req.params.campaignId,
      decision,
      actor,
      reason,
      Boolean(issueRefundOnReject)
    );
    return res.json({ success: true, ...result });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/admin/promotions/refunds', async (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'processing promotion refund');
  if (!actor) return;
  try {
    const { campaignId, refundAmount, reason } = req.body || {};
    if (!campaignId) {
      return res.status(400).json({ success: false, error: 'campaignId is required.' });
    }
    const refund = await promotionService.processCampaignRefund({
      campaignId: String(campaignId),
      refundAmount: refundAmount !== undefined ? Number(refundAmount) : undefined,
      reason: reason || 'Admin approved refund dispute',
      actor,
    });
    return res.json({ success: true, refund });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/admin/promotions/listings/:listingId/moderation', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'updating listing eligibility state');
  if (!actor) return;
  try {
    const result = promotionService.setListingModerationState(req.params.listingId, req.body || {}, actor);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handlePromotionError(res, err);
  }
});

promotionRoutes.post('/api/admin/promotions/scheduler/tick', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'triggering campaign lifecycle scheduler');
  if (!actor) return;
  const nowMs = req.body?.simulatedNowIso ? new Date(req.body.simulatedNowIso).getTime() : Date.now();
  const result = promotionService.runSchedulerTick(Number.isFinite(nowMs) ? nowMs : Date.now());
  return res.json({ success: true, ...result });
});

promotionRoutes.get('/api/admin/promotions/ledger/export', (req: Request, res: Response) => {
  const actor = requireAdmin(req, res, 'exporting promotion financial ledger');
  if (!actor) return;
  const csv = promotionService.exportFinancialLedgerCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="roomee-listing-promotions-ledger.csv"');
  return res.send(csv);
});
