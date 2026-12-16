import { authClient } from '../services/authClient.ts';
import {
  ReviewCategory,
  ReviewItem,
  ReviewReport,
  ReviewResponse,
  ReviewStatus,
} from '../types/reviews.ts';
import { INITIAL_REVIEWS_SEED } from './initialReviewsSeed.ts';

const LEGACY_REVIEWS_DB_KEY = 'roomee_reviews_db_v1';
const REVIEWS_DB_STORAGE_KEY = 'roomee_reviews_db_v2';

export interface ReviewActionResult<T = ReviewItem> {
  ok: boolean;
  requiresAuth?: boolean;
  liked?: boolean;
  helpfulCount?: number;
  data?: T;
  error?: string;
}

export interface ReviewEligibilityInfo {
  isVerifiedInteraction: boolean;
  badgeType: 'VERIFIED_STAY' | 'VERIFIED_VIEWING' | 'COMMUNITY_MEMBER';
  verificationDetail?: string;
  reason: string;
}

function normalizeClientReview(raw: ReviewItem): ReviewItem {
  const likedByUserIds = Array.from(
    new Set(
      (Array.isArray(raw.likedByUserIds) ? raw.likedByUserIds : [])
        .map((id) => String(id || '').trim())
        .filter((id) => id.length > 0 && id !== raw.authorId)
    )
  );
  const likedByNames = Array.isArray(raw.likedByNames)
    ? raw.likedByNames.slice(0, likedByUserIds.length)
    : [];

  return {
    ...raw,
    likedByUserIds,
    likedByNames,
    helpfulCount: likedByUserIds.length,
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    reports: Array.isArray(raw.reports) ? raw.reports : [],
  };
}

export function triggerRoomeeSignInPrompt(message?: string, roleHint = 'HUNTER') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('roomee:require-signin', {
      detail: { message, role: roleHint },
    })
  );
}

class ReviewsDatabase {
  private reviews: ReviewItem[] = [];
  private listeners: (() => void)[] = [];
  private pendingLikeIds = new Set<string>();
  private syncInFlight: Promise<void> | null = null;

  constructor() {
    this.reviews = INITIAL_REVIEWS_SEED.map((r) => normalizeClientReview(r));
    this.loadState();

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(LEGACY_REVIEWS_DB_KEY);
      } catch {
        // ignore storage errors
      }

      window.addEventListener('storage', (e) => {
        if (e.key === REVIEWS_DB_STORAGE_KEY) {
          this.loadState();
          this.notify();
        }
      });

      window.addEventListener('roomee:auth-changed', () => {
        void this.syncFromServer();
      });

      // Hydrate from authoritative server store asynchronously
      void this.syncFromServer();
    }
  }

  private loadState() {
    try {
      const stored = localStorage.getItem(REVIEWS_DB_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((r: ReviewItem) => r.id));
          const missingSeeds = INITIAL_REVIEWS_SEED.filter((seed) => !existingIds.has(seed.id));
          this.reviews = [...parsed, ...missingSeeds].map((r) => normalizeClientReview(r));
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to load reviews cache', e);
    }
    this.reviews = INITIAL_REVIEWS_SEED.map((r) => normalizeClientReview(r));
  }

  private saveState() {
    try {
      localStorage.setItem(REVIEWS_DB_STORAGE_KEY, JSON.stringify(this.reviews));
    } catch (e) {
      console.warn('Failed to save reviews cache', e);
    }
    this.notify();
  }

  private upsertReview(updatedRaw: ReviewItem) {
    const normalized = normalizeClientReview(updatedRaw);
    const exists = this.reviews.some((r) => r.id === normalized.id);
    if (exists) {
      this.reviews = this.reviews.map((r) => (r.id === normalized.id ? normalized : r));
    } else {
      this.reviews = [normalized, ...this.reviews];
    }
    this.saveState();
  }

  public async syncFromServer(forceIncludeAll = false): Promise<void> {
    if (typeof fetch === 'undefined') return;
    if (this.syncInFlight) return this.syncInFlight;

    this.syncInFlight = (async () => {
      try {
        const user = authClient.getStoredUser();
        const isAdmin =
          Boolean(user) &&
          ['SUPER_ADMIN', 'SAFETY_ADMIN', 'SUPPORT_ADMIN', 'VERIFICATION_ADMIN', 'ADMIN'].includes(
            String(user?.role || '').toUpperCase()
          );
        const includeAll = forceIncludeAll || isAdmin;
        const res = await fetch(`/api/reviews${includeAll ? '?includeAll=true' : ''}`);
        if (!res.ok) return;
        const json = await res.json().catch(() => null);
        if (json?.success && Array.isArray(json.reviews)) {
          this.reviews = json.reviews.map((r: ReviewItem) => normalizeClientReview(r));
          this.saveState();
        }
      } catch {
        // Non-fatal offline fallback
      } finally {
        this.syncInFlight = null;
      }
    })();

    return this.syncInFlight;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
  }

  public hasUserLiked(review: ReviewItem, userId?: string | null): boolean {
    if (!userId) return false;
    return Array.isArray(review.likedByUserIds) && review.likedByUserIds.includes(userId);
  }

  public getAllReviews(includeHiddenOrRemoved = false): ReviewItem[] {
    if (includeHiddenOrRemoved) {
      return [...this.reviews];
    }
    return this.reviews.filter((r) => r.status === 'PUBLISHED' || r.status === 'REPORTED');
  }

  public getReviewsByCategory(category: ReviewCategory, includeHidden = false): ReviewItem[] {
    return this.getAllReviews(includeHidden).filter((r) => r.category === category);
  }

  public getReviewsForTarget(targetId: string, includeHidden = false): ReviewItem[] {
    return this.getAllReviews(includeHidden).filter((r) => r.targetId === targetId);
  }

  public getBnbReviewsForProperty(propertyId: string): ReviewItem[] {
    return this.getAllReviews(false)
      .filter(
        (r) =>
          (r.propertyId === propertyId || r.targetId === propertyId) &&
          r.status !== 'REMOVED' &&
          r.status !== 'HIDDEN'
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getBnbRatingSummary(propertyId: string): {
    avgRating: number;
    hostAvgRating: number;
    reviewCount: number;
    breakdown: {
      cleanliness: number;
      accuracy: number;
      checkIn: number;
      communication: number;
    };
  } {
    const items = this.getBnbReviewsForProperty(propertyId);
    if (items.length === 0) {
      return {
        avgRating: 0,
        hostAvgRating: 0,
        reviewCount: 0,
        breakdown: { cleanliness: 0, accuracy: 0, checkIn: 0, communication: 0 },
      };
    }

    const avgRating = items.reduce((sum, r) => sum + r.rating, 0) / items.length;
    const hostRated = items.filter((r) => typeof r.hostRating === 'number');
    const hostAvgRating =
      hostRated.length > 0
        ? hostRated.reduce((sum, r) => sum + (r.hostRating || r.rating), 0) / hostRated.length
        : avgRating;

    const subCount = items.filter((r) => Boolean(r.subRatings)).length;
    const breakdown =
      subCount > 0
        ? {
            cleanliness:
              items.reduce((s, r) => s + (r.subRatings?.cleanliness ?? r.rating), 0) / items.length,
            accuracy:
              items.reduce((s, r) => s + (r.subRatings?.accuracy ?? r.rating), 0) / items.length,
            checkIn:
              items.reduce((s, r) => s + (r.subRatings?.checkIn ?? r.rating), 0) / items.length,
            communication:
              items.reduce(
                (s, r) => s + (r.subRatings?.communication ?? r.hostRating ?? r.rating),
                0
              ) / items.length,
          }
        : {
            cleanliness: avgRating,
            accuracy: avgRating,
            checkIn: avgRating,
            communication: hostAvgRating,
          };

    return {
      avgRating: Number(avgRating.toFixed(1)),
      hostAvgRating: Number(hostAvgRating.toFixed(1)),
      reviewCount: items.length,
      breakdown: {
        cleanliness: Number(breakdown.cleanliness.toFixed(1)),
        accuracy: Number(breakdown.accuracy.toFixed(1)),
        checkIn: Number(breakdown.checkIn.toFixed(1)),
        communication: Number(breakdown.communication.toFixed(1)),
      },
    };
  }

  public getHostRatingSummary(
    hostId?: string,
    hostName?: string
  ): { avgRating: number; reviewCount: number; reviews: ReviewItem[] } {
    const normalizedName = (hostName || '').toLowerCase().trim();
    const matches = this.getAllReviews(false).filter((r) => {
      if (hostId && (r.hostId === hostId || r.targetId === hostId)) return true;
      if (
        normalizedName &&
        ((r.hostName || '').toLowerCase().includes(normalizedName) ||
          (r.targetType === 'host' && r.targetName.toLowerCase().includes(normalizedName)))
      ) {
        return true;
      }
      return false;
    });

    if (matches.length === 0) {
      return { avgRating: 0, reviewCount: 0, reviews: [] };
    }

    const total = matches.reduce(
      (sum, r) => sum + (typeof r.hostRating === 'number' ? r.hostRating : r.rating),
      0
    );
    return {
      avgRating: Number((total / matches.length).toFixed(1)),
      reviewCount: matches.length,
      reviews: matches,
    };
  }

  public hasReviewedStay(bookingId: string): boolean {
    if (!bookingId) return false;
    const currentUser = authClient.getStoredUser();
    return this.reviews.some(
      (r) =>
        r.stayBookingId === bookingId &&
        (!currentUser || r.authorId === currentUser.id)
    );
  }

  public getReviewById(id: string): ReviewItem | undefined {
    return this.reviews.find((r) => r.id === id);
  }

  /**
   * Check real verified interaction eligibility for the currently signed-in user
   */
  public async checkEligibility(params: {
    targetId?: string;
    category?: ReviewCategory;
    stayBookingId?: string;
    viewingRecordVerified?: boolean;
  }): Promise<ReviewEligibilityInfo> {
    const token = authClient.getStoredToken();
    if (!token) {
      return {
        isVerifiedInteraction: false,
        badgeType: 'COMMUNITY_MEMBER',
        reason: 'Sign in required to check verified viewing or stay eligibility.',
      };
    }

    try {
      const qs = new URLSearchParams();
      if (params.targetId) qs.set('targetId', params.targetId);
      if (params.category) qs.set('category', params.category);
      if (params.stayBookingId) qs.set('stayBookingId', params.stayBookingId);
      if (params.viewingRecordVerified) qs.set('viewingVerified', 'true');
      const res = await fetch(`/api/reviews/eligibility?${qs.toString()}`);
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        return {
          isVerifiedInteraction: Boolean(json.isVerifiedInteraction),
          badgeType: json.badgeType || 'COMMUNITY_MEMBER',
          verificationDetail: json.verificationDetail,
          reason: json.reason || '',
        };
      }
    } catch {
      // Fallback below
    }

    return {
      isVerifiedInteraction: Boolean(params.stayBookingId || params.viewingRecordVerified),
      badgeType: params.stayBookingId
        ? 'VERIFIED_STAY'
        : params.viewingRecordVerified
        ? 'VERIFIED_VIEWING'
        : 'COMMUNITY_MEMBER',
      reason:
        params.stayBookingId || params.viewingRecordVerified
          ? 'Verified interaction found on your account.'
          : 'Published as a Community Review unless a completed viewing or stay is on file.',
    };
  }

  /**
   * One-like-per-real-user toggle (never auto-likes or double-counts)
   */
  public async toggleHelpful(reviewId: string): Promise<ReviewActionResult> {
    const user = authClient.getStoredUser();
    const token = authClient.getStoredToken();
    if (!user || !token) {
      return {
        ok: false,
        requiresAuth: true,
        error: 'Sign in to mark reviews as helpful.',
      };
    }

    if (this.pendingLikeIds.has(reviewId)) {
      return {
        ok: false,
        error: 'Updating helpful vote...',
      };
    }

    const current = this.reviews.find((r) => r.id === reviewId);
    if (!current) {
      return { ok: false, error: 'Review not found.' };
    }

    if (current.authorId === user.id) {
      return { ok: false, error: 'You cannot mark your own review as helpful.' };
    }

    // Optimistic per-user toggle with rollback on failure
    this.pendingLikeIds.add(reviewId);
    const snapshot = current;
    const alreadyLiked = current.likedByUserIds.includes(user.id);
    const nextIds = alreadyLiked
      ? current.likedByUserIds.filter((id) => id !== user.id)
      : [...current.likedByUserIds, user.id];
    const nextNames = alreadyLiked
      ? (current.likedByNames || []).filter((n) => n !== user.fullName)
      : [...(current.likedByNames || []), user.fullName];

    this.upsertReview({
      ...current,
      likedByUserIds: nextIds,
      likedByNames: nextNames,
      helpfulCount: nextIds.length,
    });

    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/helpful`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.review) {
        this.upsertReview(snapshot);
        return {
          ok: false,
          requiresAuth: res.status === 401 || Boolean(json?.requiresAuth),
          error: json?.error || 'Could not update helpful vote.',
        };
      }

      this.upsertReview(json.review);
      return {
        ok: true,
        liked: Boolean(json.liked),
        helpfulCount: Number(json.helpfulCount ?? json.review.helpfulCount),
        data: json.review,
      };
    } catch {
      this.upsertReview(snapshot);
      return {
        ok: false,
        error: 'Network error while updating helpful vote.',
      };
    } finally {
      this.pendingLikeIds.delete(reviewId);
    }
  }

  public isLikePending(reviewId: string): boolean {
    return this.pendingLikeIds.has(reviewId);
  }

  /**
   * Legacy shim: routes through strict toggleHelpful so nothing can increment infinitely
   */
  public markHelpful(reviewId: string): void {
    void this.toggleHelpful(reviewId);
  }

  public async submitReview(payload: {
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
  }): Promise<ReviewActionResult> {
    const user = authClient.getStoredUser();
    const token = authClient.getStoredToken();
    if (!user || !token) {
      return {
        ok: false,
        requiresAuth: true,
        error: 'Please sign in to publish a review under your account.',
      };
    }

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.review) {
        return {
          ok: false,
          requiresAuth: res.status === 401 || Boolean(json?.requiresAuth),
          error: json?.error || 'Unable to publish review.',
        };
      }
      this.upsertReview(json.review);
      return { ok: true, data: json.review };
    } catch {
      return { ok: false, error: 'Network error while publishing review.' };
    }
  }

  public async addComment(reviewId: string, text: string): Promise<ReviewActionResult> {
    const user = authClient.getStoredUser();
    const token = authClient.getStoredToken();
    if (!user || !token) {
      return {
        ok: false,
        requiresAuth: true,
        error: 'Please sign in to ask a question or reply.',
      };
    }

    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.review) {
        return {
          ok: false,
          requiresAuth: res.status === 401 || Boolean(json?.requiresAuth),
          error: json?.error || 'Unable to post reply.',
        };
      }
      this.upsertReview(json.review);
      return { ok: true, data: json.review };
    } catch {
      return { ok: false, error: 'Network error while posting reply.' };
    }
  }

  public async deleteComment(reviewId: string, commentId: string): Promise<ReviewActionResult> {
    const token = authClient.getStoredToken();
    if (!token) {
      return { ok: false, requiresAuth: true, error: 'Sign in required.' };
    }

    try {
      const res = await fetch(
        `/api/reviews/${encodeURIComponent(reviewId)}/comments/${encodeURIComponent(commentId)}`,
        { method: 'DELETE' }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.review) {
        return { ok: false, error: json?.error || 'Unable to delete reply.' };
      }
      this.upsertReview(json.review);
      return { ok: true, data: json.review };
    } catch {
      return { ok: false, error: 'Network error while deleting reply.' };
    }
  }

  public async addHostResponse(reviewId: string, textOrResponse: string | ReviewResponse): Promise<ReviewActionResult> {
    const token = authClient.getStoredToken();
    if (!token) {
      return { ok: false, requiresAuth: true, error: 'Sign in required to post an official reply.' };
    }

    const text = typeof textOrResponse === 'string' ? textOrResponse : textOrResponse.text;
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/host-response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.review) {
        return {
          ok: false,
          requiresAuth: res.status === 401,
          error: json?.error || 'Unable to post official response.',
        };
      }
      this.upsertReview(json.review);
      return { ok: true, data: json.review };
    } catch {
      return { ok: false, error: 'Network error while publishing official reply.' };
    }
  }

  public async reportReview(
    reviewId: string,
    reportData: Pick<ReviewReport, 'reason' | 'details'>
  ): Promise<ReviewActionResult> {
    const user = authClient.getStoredUser();
    const token = authClient.getStoredToken();
    if (!user || !token) {
      return {
        ok: false,
        requiresAuth: true,
        error: 'Please sign in to report a review.',
      };
    }

    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportData),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.review) {
        return {
          ok: false,
          requiresAuth: res.status === 401 || Boolean(json?.requiresAuth),
          error: json?.error || 'Unable to submit report.',
        };
      }
      this.upsertReview(json.review);
      return { ok: true, data: json.review };
    } catch {
      return { ok: false, error: 'Network error while submitting report.' };
    }
  }

  public async adminModerateReview(
    reviewId: string,
    action: 'REVIEW' | 'HIDE' | 'REMOVE' | 'RESTORE',
    reason: string,
    moderatorName = 'Roomee Trust & Safety Desk'
  ): Promise<ReviewActionResult> {
    const token = authClient.getStoredToken();
    if (token) {
      try {
        const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}/moderate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, reason }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json.review) {
          this.upsertReview(json.review);
          return { ok: true, data: json.review };
        }
        return { ok: false, error: json?.error || 'Moderation failed.' };
      } catch {
        return { ok: false, error: 'Network error while moderating review.' };
      }
    }

    // Fallback offline update
    const review = this.reviews.find((r) => r.id === reviewId);
    if (!review) return { ok: false, error: 'Review not found.' };
    let newStatus: ReviewStatus = review.status;
    if (action === 'HIDE') newStatus = 'HIDDEN';
    if (action === 'REMOVE') newStatus = 'REMOVED';
    if (action === 'RESTORE' || action === 'REVIEW') newStatus = 'PUBLISHED';

    const updated: ReviewItem = {
      ...review,
      status: newStatus,
      adminModeration: {
        action:
          action === 'REVIEW'
            ? 'REVIEWED'
            : action === 'HIDE'
            ? 'HIDDEN'
            : action === 'REMOVE'
            ? 'REMOVED'
            : 'RESTORED',
        moderatorName,
        reason,
        timestamp: new Date().toISOString(),
      },
    };
    this.upsertReview(updated);
    return { ok: true, data: updated };
  }

  public attemptDeleteByHostOrLandlord(
    _reviewId: string,
    userRole: 'landlord' | 'host' | 'agent'
  ): { allowed: false; message: string } {
    return {
      allowed: false,
      message: `Integrity Protection Policy: ${userRole.toUpperCase()}s are strictly prohibited from deleting reviews. Reviews are permanent and tamper-proof to protect renter trust. If you believe this review violates community standards, please submit a report to Roomee Trust & Safety for independent admin moderation.`,
    };
  }

  public resetToDefaults() {
    this.reviews = INITIAL_REVIEWS_SEED.map((r) => normalizeClientReview(r));
    try {
      localStorage.removeItem(REVIEWS_DB_STORAGE_KEY);
      localStorage.removeItem(LEGACY_REVIEWS_DB_KEY);
    } catch {
      // ignore
    }
    this.notify();
  }
}

export const ReviewsDb = new ReviewsDatabase();
