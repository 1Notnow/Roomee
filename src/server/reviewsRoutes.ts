import { Router, type Request, type Response } from 'express';
import { authService } from './authService.ts';
import { reviewsService, type VerifiedReviewActor } from './reviewsService.ts';

export const reviewsRoutes = Router();

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'FINANCE_ADMIN',
  'VERIFICATION_ADMIN',
  'SAFETY_ADMIN',
  'SUPPORT_ADMIN',
  'ADMIN',
]);

function resolveActor(req: Request): VerifiedReviewActor | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const verified = authService.verifySessionToken(authHeader.slice(7).trim());
  if (!verified) {
    return null;
  }
  const account = authService.findById(verified.sub);
  return {
    userId: verified.sub,
    fullName: account?.fullName || 'Roomee Member',
    role: verified.role,
    email: account?.email,
    phoneE164: account?.phoneE164,
    isAdmin: ADMIN_ROLES.has(String(verified.role || '').toUpperCase()),
  };
}

function requireActor(req: Request, res: Response, actionLabel: string): VerifiedReviewActor | null {
  const actor = resolveActor(req);
  if (!actor) {
    res.status(401).json({
      success: false,
      requiresAuth: true,
      error: `Please sign in to your Roomee account to ${actionLabel}.`,
    });
    return null;
  }
  return actor;
}

function handleRouteError(res: Response, err: any, fallback: string) {
  return res.status(err?.statusCode || 400).json({
    success: false,
    error: err?.message || fallback,
  });
}

// Public read (includes hidden/removed only if admin requests includeAll=true)
reviewsRoutes.get('/api/reviews', (req: Request, res: Response) => {
  const actor = resolveActor(req);
  const wantsAll = req.query.includeAll === 'true' || req.query.includeAll === '1';
  const includeHidden = Boolean(actor?.isAdmin && wantsAll);
  const reviews = reviewsService.listReviews(includeHidden);
  return res.json({
    success: true,
    reviews,
    count: reviews.length,
  });
});

// Authenticated check for whether signed-in user has earned Verified Viewing / Verified Stay badge
reviewsRoutes.get('/api/reviews/eligibility', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'check review verification status');
  if (!actor) return;

  const eligibility = reviewsService.checkEligibility(actor, {
    targetId: req.query.targetId ? String(req.query.targetId) : undefined,
    category: req.query.category ? (String(req.query.category) as any) : undefined,
    stayBookingId: req.query.stayBookingId ? String(req.query.stayBookingId) : undefined,
    viewingRecordVerified: req.query.viewingVerified === 'true',
  });

  return res.json({
    success: true,
    ...eligibility,
  });
});

// Publish a new review as the authenticated signed-in user
reviewsRoutes.post('/api/reviews', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'publish a review');
  if (!actor) return;

  try {
    const review = reviewsService.addReview(actor, req.body || {});
    return res.status(201).json({
      success: true,
      review,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to publish review.');
  }
});

// Toggle 1-like-per-user helpful vote (never auto-likes or double-counts)
reviewsRoutes.post('/api/reviews/:id/helpful', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'like or mark reviews as helpful');
  if (!actor) return;

  try {
    const result = reviewsService.toggleHelpful(req.params.id, actor);
    return res.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to update helpful vote.');
  }
});

// Add a real-user follow-up question or community reply
reviewsRoutes.post('/api/reviews/:id/comments', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'reply to a review');
  if (!actor) return;

  try {
    const result = reviewsService.addComment(req.params.id, actor, req.body?.text || '');
    return res.status(201).json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to post reply.');
  }
});

// Delete own comment (or admin delete)
reviewsRoutes.delete('/api/reviews/:id/comments/:commentId', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'delete your reply');
  if (!actor) return;

  try {
    const review = reviewsService.deleteComment(req.params.id, req.params.commentId, actor);
    return res.json({
      success: true,
      review,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to delete reply.');
  }
});

// Official Host / Landlord / Agent response using real account identity
reviewsRoutes.post('/api/reviews/:id/host-response', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'post an official host response');
  if (!actor) return;

  try {
    const review = reviewsService.addHostResponse(req.params.id, actor, req.body?.text || '');
    return res.json({
      success: true,
      review,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to post official response.');
  }
});

// Report a review (authenticated & deduplicated per user)
reviewsRoutes.post('/api/reviews/:id/report', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'report a review');
  if (!actor) return;

  try {
    const review = reviewsService.reportReview(req.params.id, actor, req.body || {});
    return res.json({
      success: true,
      review,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to submit review report.');
  }
});

// Admin moderation endpoint
reviewsRoutes.post('/api/admin/reviews/:id/moderate', (req: Request, res: Response) => {
  const actor = requireActor(req, res, 'moderate reviews');
  if (!actor) return;

  try {
    const review = reviewsService.moderateReview(
      req.params.id,
      actor,
      req.body?.action,
      req.body?.reason
    );
    return res.json({
      success: true,
      review,
    });
  } catch (err: any) {
    return handleRouteError(res, err, 'Unable to moderate review.');
  }
});
