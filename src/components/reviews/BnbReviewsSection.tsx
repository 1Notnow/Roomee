import React, { useEffect, useState } from 'react';
import {
  Star,
  ThumbsUp,
  CheckCircle2,
  UserCheck,
  MessageSquarePlus,
  MessageCircle,
  Send,
  LogIn,
  Trash2,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { ReviewItem } from '../../types/reviews.ts';
import { ReviewsDb, triggerRoomeeSignInPrompt } from '../../data/reviewsDb.ts';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { BnbReviewModal } from './BnbReviewModal.tsx';

interface BnbReviewsSectionProps {
  property: Property;
  hostInfo: {
    id: string;
    name: string;
    role: string;
    rating: number;
    avatar: string;
  };
  onReviewSubmitted?: (msg: string) => void;
  onOpenHostProfile?: () => void;
}

export const BnbReviewsSection: React.FC<BnbReviewsSectionProps> = ({
  property,
  hostInfo,
  onReviewSubmitted,
  onOpenHostProfile,
}) => {
  const [reviews, setReviews] = useState<ReviewItem[]>(() =>
    ReviewsDb.getBnbReviewsForProperty(property.id)
  );
  const [summary, setSummary] = useState(() =>
    ReviewsDb.getBnbRatingSummary(property.id)
  );
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [expandedCommentsForId, setExpandedCommentsForId] = useState<string | null>(null);
  const [commentDraftByReview, setCommentDraftByReview] = useState<Record<string, string>>({});
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const [busyLikeId, setBusyLikeId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setReviews(ReviewsDb.getBnbReviewsForProperty(property.id));
      setSummary(ReviewsDb.getBnbRatingSummary(property.id));
    };
    sync();
    const unsub = ReviewsDb.subscribe(sync);
    const syncAuth = () => setSessionUser(authClient.getStoredUser());
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => {
      unsub();
      window.removeEventListener('roomee:auth-changed', syncAuth);
    };
  }, [property.id]);

  const showFeedback = (msg: string) => {
    setInlineNotice(msg);
    setTimeout(() => {
      setInlineNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleToggleHelpful = async (rev: ReviewItem) => {
    if (busyLikeId === rev.id) return;
    if (!sessionUser) {
      showFeedback('Sign in to mark stay reviews as helpful.');
      triggerRoomeeSignInPrompt('Sign in to like or mark stay reviews as helpful.', 'HUNTER');
      return;
    }
    if (rev.authorId === sessionUser.id) {
      showFeedback('You cannot mark your own review as helpful.');
      return;
    }
    setBusyLikeId(rev.id);
    try {
      const res = await ReviewsDb.toggleHelpful(rev.id);
      if (!res.ok) {
        if (res.requiresAuth) {
          triggerRoomeeSignInPrompt(res.error, 'HUNTER');
        }
        showFeedback(res.error || 'Unable to update helpful vote.');
        return;
      }
      showFeedback(res.liked ? 'Marked review as helpful' : 'Removed helpful vote');
    } finally {
      setBusyLikeId(null);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent, revId: string) => {
    e.preventDefault();
    if (!sessionUser) {
      triggerRoomeeSignInPrompt('Sign in to ask a question or reply.', 'HUNTER');
      return;
    }
    const draft = (commentDraftByReview[revId] || '').trim();
    if (draft.length < 2) return;
    const res = await ReviewsDb.addComment(revId, draft);
    if (!res.ok) {
      showFeedback(res.error || 'Could not post reply.');
      return;
    }
    setCommentDraftByReview((prev) => ({ ...prev, [revId]: '' }));
    showFeedback('Reply added to review');
  };

  const displayedReviews = showAllReviews ? reviews : reviews.slice(0, 3);

  return (
    <div className="space-y-3">
      {/* Header + Write Review CTA */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            Guest Stay &amp; Host Reviews
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {summary.reviewCount > 0
              ? `★ ${summary.avgRating.toFixed(1)} Stay · ★ ${summary.hostAvgRating.toFixed(1)} Host · ${summary.reviewCount} review${summary.reviewCount > 1 ? 's' : ''}`
              : 'Be the first guest to rate this BNB stay & host'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowReviewModal(true)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
        >
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Rate Stay &amp; Host</span>
        </button>
      </div>

      {inlineNotice && (
        <div className="px-3 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[11px] font-semibold text-[#0F766E] dark:text-teal-300">
          {inlineNotice}
        </div>
      )}

      {/* Summary Metrics Card */}
      {summary.reviewCount > 0 && (
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 text-amber-600 dark:text-amber-300 flex items-center justify-center font-bold shrink-0">
                <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
              </div>
              <div>
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-lg font-bold text-slate-900 dark:text-white">
                    {summary.avgRating.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    / 5.0 Stay Rating
                  </span>
                </div>
                {onOpenHostProfile ? (
                  <button
                    type="button"
                    onClick={onOpenHostProfile}
                    className="text-[11px] text-[#0F766E] dark:text-teal-300 hover:underline font-semibold flex items-center gap-1 tabular-nums cursor-pointer"
                  >
                    <UserCheck className="w-3 h-3 shrink-0" />
                    <span>
                      Host {hostInfo.name}: ★ {summary.hostAvgRating.toFixed(1)} · View profile &amp; active BNBs
                    </span>
                  </button>
                ) : (
                  <span className="text-[11px] text-[#0F766E] dark:text-teal-300 font-semibold flex items-center gap-1 tabular-nums">
                    <UserCheck className="w-3 h-3" />
                    <span>
                      Host {hostInfo.name}: ★ {summary.hostAvgRating.toFixed(1)}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
              {summary.reviewCount} verified
            </span>
          </div>

          {/* 4-Metric Sub-Rating Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-[11px]">
            {[
              { label: 'Cleanliness', score: summary.breakdown.cleanliness },
              { label: 'Check-in', score: summary.breakdown.checkIn },
              { label: 'Accuracy', score: summary.breakdown.accuracy },
              { label: 'Host Comms', score: summary.breakdown.communication },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 tabular-nums">
                  <span>{item.label}</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {item.score.toFixed(1)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0F766E] dark:bg-teal-400"
                    style={{ width: `${Math.min(100, (item.score / 5) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Review List */}
      {displayedReviews.length > 0 ? (
        <div className="space-y-2.5">
          {displayedReviews.map((rev) => {
            const hasLiked = ReviewsDb.hasUserLiked(rev, sessionUser?.id);
            const isOwnReview = Boolean(sessionUser && rev.authorId === sessionUser.id);
            const comments = rev.comments || [];
            const isThreadOpen = expandedCommentsForId === rev.id;

            return (
              <div
                key={rev.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={rev.authorAvatar}
                      alt={rev.authorName}
                      className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {rev.authorName}
                        {isOwnReview && (
                          <span className="ml-1 text-[10px] font-mono text-[#0F766E] dark:text-teal-300">
                            (You)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>{rev.timeAgo}</span>
                        {rev.stayDatesLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{rev.stayDatesLabel}</span>
                          </>
                        )}
                        {rev.isVerifiedViewing && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-0.5">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Verified Stay</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      <span>{rev.rating.toFixed(1)}</span>
                    </div>
                    {typeof rev.hostRating === 'number' && (
                      <div className="text-[10px] font-semibold text-[#0F766E] dark:text-teal-300">
                        Host {rev.hostRating.toFixed(1)}
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  "{rev.content}"
                </p>

                {rev.hostHighlights && rev.hostHighlights.length > 0 && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Host highlights: {rev.hostHighlights.join(' · ')}
                  </div>
                )}

                {rev.hostResponse && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#172033] border border-slate-200/80 dark:border-slate-700/80 text-[11px] space-y-0.5">
                    <div className="font-bold text-slate-800 dark:text-slate-200">
                      Reply from {rev.hostResponse.authorName} · {rev.hostResponse.respondedAt}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {rev.hostResponse.text}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 gap-2 flex-wrap">
                  <span className="text-[10px] text-slate-400">
                    Rated {rev.hostName || hostInfo.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleHelpful(rev)}
                      disabled={isOwnReview || busyLikeId === rev.id}
                      aria-pressed={hasLiked}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors tabular-nums ${
                        isOwnReview
                          ? 'border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                          : hasLiked
                          ? 'border-[#0F766E]/40 dark:border-teal-500/50 bg-[#0F766E]/10 dark:bg-teal-950/70 text-[#0F766E] dark:text-teal-300 cursor-pointer'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white cursor-pointer'
                      }`}
                    >
                      <ThumbsUp
                        className={`w-3 h-3 ${
                          hasLiked ? 'fill-[#0F766E] text-[#0F766E] dark:fill-teal-300 dark:text-teal-300' : ''
                        }`}
                      />
                      <span>Helpful ({rev.helpfulCount})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCommentsForId((prev) => (prev === rev.id ? null : rev.id))
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 transition-colors cursor-pointer tabular-nums"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Reply{comments.length > 0 ? ` (${comments.length})` : ''}</span>
                    </button>
                  </div>
                </div>

                {isThreadOpen && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {comments.map((cmt) => (
                      <div
                        key={cmt.id}
                        className="p-2 rounded-xl bg-slate-50 dark:bg-[#172033]/80 border border-slate-200/80 dark:border-slate-800 text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {cmt.authorName}{' '}
                            <span className="font-mono text-[10px] text-[#0F766E] dark:text-teal-300">
                              · {cmt.authorRole}
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-slate-400 font-mono">
                              {cmt.timeAgo}
                            </span>
                            {sessionUser && cmt.authorId === sessionUser.id && (
                              <button
                                type="button"
                                onClick={() => void ReviewsDb.deleteComment(rev.id, cmt.id)}
                                className="text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="Delete your reply"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">{cmt.text}</p>
                      </div>
                    ))}

                    {sessionUser ? (
                      <form
                        onSubmit={(e) => void handleSubmitComment(e, rev.id)}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={commentDraftByReview[rev.id] || ''}
                          onChange={(e) =>
                            setCommentDraftByReview((prev) => ({
                              ...prev,
                              [rev.id]: e.target.value,
                            }))
                          }
                          maxLength={400}
                          placeholder={`Ask a question as ${sessionUser.fullName}...`}
                          className="flex-1 h-8 px-2.5 text-[11px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#172033] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E]"
                        />
                        <button
                          type="submit"
                          className="h-8 px-2.5 rounded-xl bg-[#0F766E] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Send</span>
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          triggerRoomeeSignInPrompt('Sign in to ask a question about this stay.', 'HUNTER')
                        }
                        className="w-full py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogIn className="w-3 h-3 text-[#0F766E] dark:text-teal-400" />
                        <span>Sign in to ask a question</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {reviews.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllReviews((prev) => !prev)}
              className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0F766E] cursor-pointer transition-colors"
            >
              {showAllReviews
                ? 'Show fewer reviews'
                : `View all ${reviews.length} guest reviews`}
            </button>
          )}
        </div>
      ) : (
        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B1220]/70 border border-slate-200 dark:border-slate-800 text-center space-y-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No guest reviews logged for this BNB stay yet.
          </p>
          <button
            type="button"
            onClick={() => setShowReviewModal(true)}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
          >
            Write First Stay &amp; Host Review
          </button>
        </div>
      )}

      {showReviewModal && (
        <BnbReviewModal
          property={property}
          hostId={hostInfo.id}
          hostName={hostInfo.name}
          hostRole={hostInfo.role}
          hostAvatar={hostInfo.avatar}
          onClose={() => setShowReviewModal(false)}
          onSuccess={() => {
            onReviewSubmitted?.('Stay and host review published.');
          }}
        />
      )}
    </div>
  );
};
