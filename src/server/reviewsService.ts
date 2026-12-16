import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INITIAL_REVIEWS_SEED } from '../data/initialReviewsSeed.ts';
import type {
  ReviewCategory,
  ReviewComment,
  ReviewItem,
  ReviewReport,
  ReviewResponse,
  ReviewStatus,
} from '../types/reviews.ts';
import { financeRepository } from './financeDb.ts';
import { getAllReservations } from './reservationDb.ts';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';

const STORE_FILE = path.join(os.tmpdir(), 'roomee-reviews-store-v1.json');

export interface VerifiedReviewActor {
  userId: string;
  fullName: string;
  role: string;
  email?: string;
  phoneE164?: string;
  isAdmin: boolean;
}

export interface ReviewEligibilityResult {
  isVerifiedInteraction: boolean;
  badgeType: 'VERIFIED_STAY' | 'VERIFIED_VIEWING' | 'COMMUNITY_MEMBER';
  verificationDetail?: string;
  reason: string;
}

function createServiceError(message: string, statusCode = 400) {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

function formatRelativeTimeAgo(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  return `${diffWeeks}w ago`;
}

function mapRoleToCommentAuthorRole(rawRole: string): ReviewComment['authorRole'] {
  const upper = String(rawRole || '').toUpperCase();
  if (upper.includes('ADMIN')) return 'Admin';
  if (upper === 'LANDLORD') return 'Landlord';
  if (upper === 'AGENT') return 'Agent';
  if (upper === 'HOST' || upper === 'CARETAKER' || upper === 'PROPERTY_MANAGER') return 'Host';
  if (upper === 'TENANT') return 'Tenant';
  return 'Hunter';
}

function mapRoleToReplyRole(rawRole: string): ReviewResponse['role'] {
  const upper = String(rawRole || '').toUpperCase();
  if (upper.includes('ADMIN')) return 'Admin';
  if (upper === 'LANDLORD') return 'Landlord';
  if (upper === 'AGENT') return 'Agent';
  return 'Host';
}

function formatAuthorRoleLabel(rawRole: string, isVerified: boolean): string {
  const upper = String(rawRole || '').toUpperCase();
  if (upper === 'TENANT') return isVerified ? 'Verified Tenant' : 'Roomee Tenant';
  if (upper === 'HOST' || upper === 'CARETAKER' || upper === 'PROPERTY_MANAGER') {
    return 'Accredited Host';
  }
  if (upper === 'LANDLORD') return 'Property Landlord';
  if (upper === 'AGENT') return 'Licensed Agent';
  if (upper.includes('ADMIN')) return 'Roomee Team';
  return isVerified ? 'Verified Renter' : 'Roomee Member';
}

function pickAvatarForName(name: string, role?: string): string {
  const clean = encodeURIComponent((name || 'R').trim().slice(0, 40));
  const bg = String(role || '').toUpperCase() === 'TENANT' ? '0284c7' : '0f766e';
  return `https://ui-avatars.com/api/?name=${clean}&background=${bg}&color=fff&bold=true`;
}

function normalizeReview(raw: ReviewItem): ReviewItem {
  const uniqueLikedIds = Array.from(
    new Set(
      (Array.isArray(raw.likedByUserIds) ? raw.likedByUserIds : [])
        .map((id) => String(id || '').trim())
        .filter((id) => id.length > 0 && id !== raw.authorId)
    )
  );
  const likedNames = Array.isArray(raw.likedByNames)
    ? raw.likedByNames.slice(0, uniqueLikedIds.length)
    : [];

  const normalizedComments: ReviewComment[] = Array.isArray(raw.comments)
    ? raw.comments.map((c) => ({
        ...c,
        timeAgo: formatRelativeTimeAgo(c.createdAt) || c.timeAgo || 'Just now',
      }))
    : [];

  return {
    ...raw,
    timeAgo: formatRelativeTimeAgo(raw.createdAt) || raw.timeAgo || 'Just now',
    likedByUserIds: uniqueLikedIds,
    likedByNames: likedNames,
    helpfulCount: uniqueLikedIds.length,
    comments: normalizedComments,
    reports: Array.isArray(raw.reports) ? raw.reports : [],
  };
}

class ReviewsService {
  private reviews: ReviewItem[] = [];

  constructor() {
    this.reviews = INITIAL_REVIEWS_SEED.map((r) => normalizeReview(r));
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((item: ReviewItem) => item.id));
          const missingSeeds = INITIAL_REVIEWS_SEED.filter((s) => !existingIds.has(s.id));
          this.reviews = [...parsed, ...missingSeeds].map((r) => normalizeReview(r));
          return;
        }
      }
    } catch {
      // ignore disk read issues and use seed state
    }
    this.saveToDisk();
  }

  private saveToDisk() {
    try {
      fs.writeFileSync(STORE_FILE, JSON.stringify(this.reviews, null, 2), 'utf8');
    } catch {
      // ignore temp write issues
    }
  }

  private emitRealtimeUpdate(eventType: string, payload: Record<string, unknown>) {
    try {
      realtimeHub.broadcastToChannel('reviews:public', {
        type: RealtimeEvents.RELIABILITY_UPDATED,
        channel: 'reviews:public',
        payload: {
          eventType,
          ...payload,
        },
        timestamp: new Date().toISOString(),
      });
    } catch {
      // non-fatal
    }
  }

  public listReviews(includeHiddenOrRemoved = false): ReviewItem[] {
    const list = includeHiddenOrRemoved
      ? this.reviews
      : this.reviews.filter((r) => r.status === 'PUBLISHED' || r.status === 'REPORTED');
    return list.map((r) => normalizeReview(r));
  }

  public checkEligibility(
    actor: VerifiedReviewActor,
    params: {
      targetId?: string;
      category?: ReviewCategory;
      stayBookingId?: string;
      viewingRecordVerified?: boolean;
    }
  ): ReviewEligibilityResult {
    const targetId = String(params.targetId || '').trim();
    const category = params.category || 'PROPERTY';

    // 1. Confirmed BNB Stay booking ID
    if (params.stayBookingId && params.stayBookingId.trim().length >= 4) {
      return {
        isVerifiedInteraction: true,
        badgeType: 'VERIFIED_STAY',
        verificationDetail: `Verified BNB Stay · Booking ${params.stayBookingId.trim()}`,
        reason: 'Confirmed BNB stay reservation linked to your account.',
      };
    }

    // 2. Active lease, escrow reservation, or settled transaction linked to this user
    const leases = financeRepository.getLeasesByTenant(actor.userId);
    const matchingLease = leases.find(
      (l) => !targetId || l.property_id === targetId || l.landlord_id === targetId
    );
    if (matchingLease) {
      return {
        isVerifiedInteraction: true,
        badgeType: category === 'BNB STAY' ? 'VERIFIED_STAY' : 'VERIFIED_VIEWING',
        verificationDetail: `Verified Tenant Lease · ${matchingLease.property_title}`,
        reason: 'Active digital tenancy record confirmed on your account.',
      };
    }

    const reservations = getAllReservations();
    const matchingReservation = reservations.find(
      (res: any) =>
        (res.hunterId === actor.userId || res.userId === actor.userId) &&
        res.status !== 'CANCELLED' &&
        res.status !== 'EXPIRED' &&
        (!targetId || res.propertyId === targetId)
    );
    if (matchingReservation) {
      return {
        isVerifiedInteraction: true,
        badgeType: category === 'BNB STAY' ? 'VERIFIED_STAY' : 'VERIFIED_VIEWING',
        verificationDetail: 'Verified Escrow Reservation on Roomee',
        reason: 'Escrow reservation confirmed for your account.',
      };
    }

    const txs = financeRepository.getAllTransactions(300);
    const matchingTx = txs.find(
      (tx: any) =>
        (tx.user_id === actor.userId || tx.payer_id === actor.userId) &&
        (tx.status === 'VERIFIED' || tx.status === 'SETTLED' || tx.status === 'PAID') &&
        (!targetId || tx.property_id === targetId || tx.listing_id === targetId)
    );
    if (matchingTx) {
      return {
        isVerifiedInteraction: true,
        badgeType: category === 'BNB STAY' ? 'VERIFIED_STAY' : 'VERIFIED_VIEWING',
        verificationDetail: `Verified Payment · Ref ${matchingTx.reference || matchingTx.id}`,
        reason: 'Settled property or viewing payment confirmed on your account.',
      };
    }

    // 3. Verified completed viewing session reported by user activity center
    if (params.viewingRecordVerified) {
      return {
        isVerifiedInteraction: true,
        badgeType: category === 'BNB STAY' ? 'VERIFIED_STAY' : 'VERIFIED_VIEWING',
        verificationDetail: 'Completed Viewing Session Confirmed',
        reason: 'Completed viewing visit found in your viewing activity.',
      };
    }

    return {
      isVerifiedInteraction: false,
      badgeType: 'COMMUNITY_MEMBER',
      reason:
        'Published as a Community Review. Verified badges are granted automatically after a confirmed viewing, stay, or escrow payment.',
    };
  }

  public addReview(
    actor: VerifiedReviewActor,
    payload: {
      category: ReviewCategory;
      targetId: string;
      targetName: string;
      targetType: ReviewItem['targetType'];
      rating: number;
      content: string;
      unitNumber?: string;
      propertyId?: string;
      hostId?: string;
      hostName?: string;
      hostRating?: number;
      hostHighlights?: string[];
      stayBookingId?: string;
      stayDatesLabel?: string;
      subRatings?: ReviewItem['subRatings'];
      viewingRecordVerified?: boolean;
    }
  ): ReviewItem {
    const cleanContent = String(payload.content || '').trim();
    if (cleanContent.length < 8) {
      throw createServiceError('Please share at least 8 characters describing your real experience.', 400);
    }
    if (cleanContent.length > 1200) {
      throw createServiceError('Review must be 1,200 characters or fewer.', 400);
    }

    const numericRating = Number(payload.rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      throw createServiceError('Rating must be between 1.0 and 5.0.', 400);
    }

    if (payload.stayBookingId) {
      const duplicateStay = this.reviews.find(
        (r) => r.stayBookingId === payload.stayBookingId && r.authorId === actor.userId
      );
      if (duplicateStay) {
        throw createServiceError('You have already submitted a review for this stay booking.', 409);
      }
    }

    const cleanTargetId = String(payload.targetId || 'bld_sunrise_apt').trim().slice(0, 128);
    const cleanTargetName = String(payload.targetName || 'Roomee Listing').trim().slice(0, 140);

    const eligibility = this.checkEligibility(actor, {
      targetId: cleanTargetId,
      category: payload.category,
      stayBookingId: payload.stayBookingId,
      viewingRecordVerified: payload.viewingRecordVerified,
    });

    const createdAt = new Date().toISOString();
    const newReview: ReviewItem = normalizeReview({
      id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category: payload.category || 'PROPERTY',
      targetId: cleanTargetId,
      targetName: cleanTargetName,
      targetType: payload.targetType || 'property',
      authorId: actor.userId,
      authorName: actor.fullName,
      authorAvatar: pickAvatarForName(actor.fullName, actor.role),
      authorRoleLabel: formatAuthorRoleLabel(actor.role, eligibility.isVerifiedInteraction),
      rating: Number(numericRating.toFixed(1)),
      content: cleanContent,
      createdAt,
      timeAgo: 'Just now',
      isVerifiedViewing: eligibility.isVerifiedInteraction,
      verificationDetail: eligibility.verificationDetail,
      status: 'PUBLISHED',
      reports: [],
      comments: [],
      likedByUserIds: [],
      likedByNames: [],
      helpfulCount: 0,
      unitNumber: payload.unitNumber ? String(payload.unitNumber).trim().slice(0, 32) : undefined,
      propertyId: payload.propertyId,
      hostId: payload.hostId,
      hostName: payload.hostName,
      hostRating:
        typeof payload.hostRating === 'number'
          ? Number(Math.min(5, Math.max(1, payload.hostRating)).toFixed(1))
          : undefined,
      hostHighlights: Array.isArray(payload.hostHighlights)
        ? payload.hostHighlights.slice(0, 6).map((h) => String(h).trim()).filter(Boolean)
        : undefined,
      stayBookingId: payload.stayBookingId,
      stayDatesLabel: payload.stayDatesLabel,
      subRatings: payload.subRatings,
    });

    this.reviews = [newReview, ...this.reviews];
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_ADDED', { reviewId: newReview.id, targetId: newReview.targetId });
    return newReview;
  }

  public toggleHelpful(
    reviewId: string,
    actor: VerifiedReviewActor
  ): {
    liked: boolean;
    helpfulCount: number;
    likedByUserIds: string[];
    likedByNames: string[];
    review: ReviewItem;
  } {
    const idx = this.reviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) {
      throw createServiceError('Review not found.', 404);
    }

    const current = normalizeReview(this.reviews[idx]);
    if (current.status === 'REMOVED') {
      throw createServiceError('This review is no longer active.', 404);
    }
    if (current.authorId === actor.userId) {
      throw createServiceError('You cannot mark your own review as helpful.', 400);
    }

    const alreadyLiked = current.likedByUserIds.includes(actor.userId);
    let nextIds: string[];
    let nextNames: string[];

    if (alreadyLiked) {
      const removeIdx = current.likedByUserIds.indexOf(actor.userId);
      nextIds = current.likedByUserIds.filter((id) => id !== actor.userId);
      nextNames = (current.likedByNames || []).filter((_, i) => i !== removeIdx);
    } else {
      nextIds = [...current.likedByUserIds, actor.userId];
      nextNames = [...(current.likedByNames || []), actor.fullName];
    }

    const updated = normalizeReview({
      ...current,
      likedByUserIds: nextIds,
      likedByNames: nextNames,
      helpfulCount: nextIds.length,
    });

    this.reviews[idx] = updated;
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_HELPFUL_TOGGLED', {
      reviewId: updated.id,
      helpfulCount: updated.helpfulCount,
    });

    return {
      liked: !alreadyLiked,
      helpfulCount: updated.helpfulCount,
      likedByUserIds: updated.likedByUserIds,
      likedByNames: updated.likedByNames || [],
      review: updated,
    };
  }

  public addComment(
    reviewId: string,
    actor: VerifiedReviewActor,
    text: string
  ): { comment: ReviewComment; review: ReviewItem } {
    const idx = this.reviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) {
      throw createServiceError('Review not found.', 404);
    }

    const cleanText = String(text || '').trim();
    if (cleanText.length < 2) {
      throw createServiceError('Reply cannot be empty.', 400);
    }
    if (cleanText.length > 400) {
      throw createServiceError('Reply must be 400 characters or fewer.', 400);
    }

    const current = normalizeReview(this.reviews[idx]);
    if (current.status === 'REMOVED' || current.status === 'HIDDEN') {
      throw createServiceError('Replies are disabled on moderated reviews.', 400);
    }

    const existingByUser = (current.comments || []).filter((c) => c.authorId === actor.userId).length;
    if (existingByUser >= 5 && !actor.isAdmin) {
      throw createServiceError('Reply limit reached for this review thread.', 429);
    }

    const comment: ReviewComment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      authorId: actor.userId,
      authorName: actor.fullName,
      authorRole: mapRoleToCommentAuthorRole(actor.role),
      authorAvatar: pickAvatarForName(actor.fullName, actor.role),
      text: cleanText,
      createdAt: new Date().toISOString(),
      timeAgo: 'Just now',
    };

    const updated = normalizeReview({
      ...current,
      comments: [...(current.comments || []), comment],
    });

    this.reviews[idx] = updated;
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_COMMENT_ADDED', { reviewId: updated.id, commentId: comment.id });
    return { comment, review: updated };
  }

  public deleteComment(
    reviewId: string,
    commentId: string,
    actor: VerifiedReviewActor
  ): ReviewItem {
    const idx = this.reviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) {
      throw createServiceError('Review not found.', 404);
    }
    const current = normalizeReview(this.reviews[idx]);
    const target = (current.comments || []).find((c) => c.id === commentId);
    if (!target) {
      throw createServiceError('Reply not found.', 404);
    }
    if (target.authorId !== actor.userId && !actor.isAdmin) {
      throw createServiceError('You can only delete your own replies.', 403);
    }

    const updated = normalizeReview({
      ...current,
      comments: (current.comments || []).filter((c) => c.id !== commentId),
    });

    this.reviews[idx] = updated;
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_COMMENT_DELETED', { reviewId: updated.id, commentId });
    return updated;
  }

  public addHostResponse(
    reviewId: string,
    actor: VerifiedReviewActor,
    text: string
  ): ReviewItem {
    const upperRole = String(actor.role || '').toUpperCase();
    const allowed = new Set([
      'HOST',
      'CARETAKER',
      'PROPERTY_MANAGER',
      'LANDLORD',
      'AGENT',
      'SUPER_ADMIN',
      'SUPPORT_ADMIN',
    ]);
    if (!allowed.has(upperRole)) {
      throw createServiceError(
        'Official responses can only be posted by verified Hosts, Landlords, Agents, or Support Admins.',
        403
      );
    }

    const idx = this.reviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) {
      throw createServiceError('Review not found.', 404);
    }

    const cleanText = String(text || '').trim();
    if (cleanText.length < 4 || cleanText.length > 600) {
      throw createServiceError('Official response must be between 4 and 600 characters.', 400);
    }

    const replyRole = mapRoleToReplyRole(upperRole);
    const updated = normalizeReview({
      ...this.reviews[idx],
      hostResponse: {
        authorId: actor.userId,
        authorName: `${actor.fullName} (${replyRole})`,
        role: replyRole,
        text: cleanText,
        respondedAt: 'Just now',
      },
    });

    this.reviews[idx] = updated;
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_HOST_RESPONSE', { reviewId: updated.id });
    return updated;
  }

  public reportReview(
    reviewId: string,
    actor: VerifiedReviewActor,
    payload: {
      reason: ReviewReport['reason'];
      details?: string;
    }
  ): ReviewItem {
    const idx = this.reviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) {
      throw createServiceError('Review not found.', 404);
    }

    const current = normalizeReview(this.reviews[idx]);
    const alreadyReported = current.reports.some(
      (rep) =>
        (rep.reporterId && rep.reporterId === actor.userId) ||
        rep.reporterName.toLowerCase() === actor.fullName.toLowerCase()
    );
    if (alreadyReported) {
      throw createServiceError('You have already submitted a report for this review.', 409);
    }

    const report: ReviewReport = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      reporterId: actor.userId,
      reporterName: actor.fullName,
      reporterRole: formatAuthorRoleLabel(actor.role, true),
      reason: payload.reason || 'Other community guidelines violation',
      details: payload.details ? String(payload.details).trim().slice(0, 500) : undefined,
      reportedAt: 'Just now',
      status: 'PENDING_REVIEW',
    };

    const updated = normalizeReview({
      ...current,
      status: 'REPORTED',
      reports: [report, ...current.reports],
    });

    this.reviews[idx] = updated;
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_REPORTED', { reviewId: updated.id });
    return updated;
  }

  public moderateReview(
    reviewId: string,
    actor: VerifiedReviewActor,
    action: 'REVIEW' | 'HIDE' | 'REMOVE' | 'RESTORE',
    reason: string
  ): ReviewItem {
    if (!actor.isAdmin) {
      throw createServiceError('Administrator privileges required for review moderation.', 403);
    }
    const idx = this.reviews.findIndex((r) => r.id === reviewId);
    if (idx === -1) {
      throw createServiceError('Review not found.', 404);
    }

    const current = normalizeReview(this.reviews[idx]);
    let newStatus: ReviewStatus = current.status;
    if (action === 'HIDE') newStatus = 'HIDDEN';
    if (action === 'REMOVE') newStatus = 'REMOVED';
    if (action === 'RESTORE' || action === 'REVIEW') newStatus = 'PUBLISHED';

    const updatedReports = current.reports.map((rep) => ({
      ...rep,
      status: (action === 'HIDE' || action === 'REMOVE'
        ? 'ACTIONED'
        : 'DISMISSED') as ReviewReport['status'],
    }));

    const updated = normalizeReview({
      ...current,
      status: newStatus,
      reports: updatedReports,
      adminModeration: {
        action:
          action === 'REVIEW'
            ? 'REVIEWED'
            : action === 'HIDE'
            ? 'HIDDEN'
            : action === 'REMOVE'
            ? 'REMOVED'
            : 'RESTORED',
        moderatorName: actor.fullName || 'Roomee Trust & Safety Desk',
        reason: String(reason || 'Admin policy enforcement').trim().slice(0, 400),
        timestamp: new Date().toISOString(),
      },
    });

    this.reviews[idx] = updated;
    this.saveToDisk();
    this.emitRealtimeUpdate('REVIEW_MODERATED', { reviewId: updated.id, status: newStatus });
    return updated;
  }
}

export const reviewsService = new ReviewsService();
