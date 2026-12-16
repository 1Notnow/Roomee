import React, { useEffect, useState } from 'react';
import {
  Star,
  Flag,
  ThumbsUp,
  MessageSquare,
  MessageCircle,
  Trash2,
  Send,
  Check,
  LogIn,
} from 'lucide-react';
import { ReviewItem } from '../../types/reviews.ts';
import { ReviewsDb, triggerRoomeeSignInPrompt } from '../../data/reviewsDb.ts';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';
import { ReportReviewModal } from './ReportReviewModal.tsx';
import { TamperProofWarningModal } from './TamperProofWarningModal.tsx';

interface ReviewCardProps {
  review: ReviewItem;
  currentUserRole?: 'hunter' | 'landlord' | 'host' | 'agent' | 'admin' | 'guest';
  onToast: (msg: string) => void;
}

function mapSessionRoleToCardRole(
  rawRole?: string
): 'hunter' | 'landlord' | 'host' | 'agent' | 'admin' | 'guest' {
  const upper = String(rawRole || '').toUpperCase();
  if (!upper) return 'guest';
  if (upper.includes('ADMIN')) return 'admin';
  if (upper === 'LANDLORD') return 'landlord';
  if (upper === 'AGENT') return 'agent';
  if (upper === 'HOST' || upper === 'CARETAKER' || upper === 'PROPERTY_MANAGER') return 'host';
  return 'hunter';
}

export const ReviewCard: React.FC<ReviewCardProps> = ({
  review,
  currentUserRole = 'hunter',
  onToast,
}) => {
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );
  const [showReportModal, setShowReportModal] = useState(false);
  const [showTamperModal, setShowTamperModal] = useState(false);
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  const [showComments, setShowComments] = useState(
    Boolean(review.comments && review.comments.length > 0)
  );
  const [commentText, setCommentText] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [likeInFlight, setLikeInFlight] = useState(false);

  useEffect(() => {
    const syncAuth = () => setSessionUser(authClient.getStoredUser());
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => window.removeEventListener('roomee:auth-changed', syncAuth);
  }, []);

  const effectiveRole = sessionUser
    ? mapSessionRoleToCardRole(sessionUser.role)
    : currentUserRole;

  const isLandlordOrHostOrAgent =
    effectiveRole === 'landlord' || effectiveRole === 'host' || effectiveRole === 'agent';
  const isAdmin = effectiveRole === 'admin';

  const isOwnReview = Boolean(sessionUser && review.authorId === sessionUser.id);
  const hasLiked = ReviewsDb.hasUserLiked(review, sessionUser?.id);
  const comments = review.comments || [];

  const handleHelpful = async () => {
    if (likeInFlight) return;
    if (!sessionUser) {
      onToast('Sign in to like or mark reviews as helpful.');
      triggerRoomeeSignInPrompt('Sign in to mark reviews as helpful.', 'HUNTER');
      return;
    }
    if (isOwnReview) {
      onToast('You cannot mark your own review as helpful.');
      return;
    }

    setLikeInFlight(true);
    try {
      const res = await ReviewsDb.toggleHelpful(review.id);
      if (!res.ok) {
        if (res.requiresAuth) {
          triggerRoomeeSignInPrompt(res.error || 'Sign in to like reviews.', 'HUNTER');
        }
        onToast(res.error || 'Could not update helpful vote.');
        return;
      }
      onToast(res.liked ? 'Marked review as helpful' : 'Removed helpful vote');
    } finally {
      setLikeInFlight(false);
    }
  };

  const handleAttemptDelete = () => {
    if (isLandlordOrHostOrAgent) {
      setShowTamperModal(true);
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || replySubmitting) return;
    setReplySubmitting(true);
    try {
      const res = await ReviewsDb.addHostResponse(review.id, replyText.trim());
      if (!res.ok) {
        if (res.requiresAuth) {
          triggerRoomeeSignInPrompt(res.error, 'HOST');
        }
        onToast(res.error || 'Could not publish official response.');
        return;
      }
      setReplyText('');
      setShowReplyForm(false);
      onToast('Official response published to review');
    } finally {
      setReplySubmitting(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUser) {
      onToast('Sign in to ask a question or reply.');
      triggerRoomeeSignInPrompt('Sign in to reply to this review.', 'HUNTER');
      return;
    }
    if (!commentText.trim() || commentSubmitting) return;
    setCommentSubmitting(true);
    try {
      const res = await ReviewsDb.addComment(review.id, commentText.trim());
      if (!res.ok) {
        if (res.requiresAuth) {
          triggerRoomeeSignInPrompt(res.error, 'HUNTER');
        }
        onToast(res.error || 'Could not post reply.');
        return;
      }
      setCommentText('');
      setShowComments(true);
      onToast('Reply added to discussion');
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const res = await ReviewsDb.deleteComment(review.id, commentId);
    if (!res.ok) {
      onToast(res.error || 'Unable to delete reply.');
      return;
    }
    onToast('Reply removed');
  };

  const likedSummary = (() => {
    const names = review.likedByNames || [];
    if (review.helpfulCount <= 0) return null;
    if (hasLiked) {
      return review.helpfulCount === 1
        ? 'You found this helpful'
        : `You & ${review.helpfulCount - 1} other${review.helpfulCount - 1 === 1 ? '' : 's'} found this helpful`;
    }
    if (names.length > 0) {
      return review.helpfulCount === 1
        ? `${names[0]} found this helpful`
        : `${names[0]} & ${review.helpfulCount - 1} other${review.helpfulCount - 1 === 1 ? '' : 's'} found this helpful`;
    }
    return `${review.helpfulCount} renter${review.helpfulCount === 1 ? '' : 's'} found this helpful`;
  })();

  return (
    <div
      className={`p-4 sm:p-5 rounded-3xl border transition-all space-y-3.5 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-slate-100 ${
        review.status === 'REPORTED'
          ? 'border-amber-300 dark:border-amber-700/70 ring-1 ring-amber-400/30'
          : review.status === 'HIDDEN'
          ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 opacity-70'
          : 'border-slate-200 dark:border-slate-800 shadow-2xs hover:shadow-xs'
      }`}
    >
      {/* Top Meta Bar: Category, Rating, Time, Status */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
            {review.category}
          </span>

          {review.unitNumber && (
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              Unit {review.unitNumber}
            </span>
          )}

          {review.status === 'REPORTED' && (
            <span className="text-[9px] font-mono font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded-lg flex items-center gap-1 border border-amber-200 dark:border-amber-800">
              <Flag className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
              <span>Reported ({review.reports.length})</span>
            </span>
          )}
        </div>

        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono shrink-0">
          {review.timeAgo}
        </span>
      </div>

      {/* Target Subject */}
      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Review for:{' '}
        <strong className="text-slate-900 dark:text-white">{review.targetName}</strong>
      </div>

      {/* Rating, Content, Verification */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center text-amber-400">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`w-4 h-4 ${
                  review.rating >= star
                    ? 'fill-amber-400 text-amber-400'
                    : review.rating >= star - 0.5
                    ? 'fill-amber-200 text-amber-400'
                    : 'text-slate-200 dark:text-slate-700'
                }`}
              />
            ))}
          </div>

          <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {review.rating.toFixed(1)}
          </span>
        </div>

        <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
          "{review.content}"
        </p>

        {(typeof review.hostRating === 'number' || review.stayDatesLabel) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 pt-0.5 tabular-nums">
            {review.hostName && typeof review.hostRating === 'number' && (
              <span className="font-semibold text-[#0F766E] dark:text-teal-300">
                Host {review.hostName}: ★ {review.hostRating.toFixed(1)}
              </span>
            )}
            {review.stayDatesLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{review.stayDatesLabel}</span>
              </>
            )}
            {review.hostHighlights && review.hostHighlights.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {review.hostHighlights.slice(0, 3).join(' · ')}
                </span>
              </>
            )}
          </div>
        )}

        {review.isVerifiedViewing ? (
          <div className="pt-0.5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700/70 px-2.5 py-1 rounded-lg shadow-2xs">
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
              <span>
                {review.category === 'BNB STAY' ? 'Verified BNB Stay' : 'Verified Viewing'}
              </span>
            </span>
            {review.verificationDetail && (
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono hidden sm:inline">
                ({review.verificationDetail})
              </span>
            )}
          </div>
        ) : (
          <div className="pt-0.5">
            <span className="inline-flex items-center text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-md">
              Community Review
            </span>
          </div>
        )}
      </div>

      {/* Author & Real-User Actions Bar */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={review.authorAvatar}
              alt={review.authorName}
              className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <span className="font-bold text-slate-900 dark:text-white text-xs block truncate">
                {review.authorName}
                {isOwnReview && (
                  <span className="ml-1.5 text-[10px] font-mono text-[#0F766E] dark:text-teal-300">
                    (You)
                  </span>
                )}
              </span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                {review.authorRoleLabel ||
                  (review.isVerifiedViewing ? 'Verified Tenant / Renter' : 'Roomee Member')}
              </span>
            </div>
          </div>

          {/* Interactive Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* One-Vote-Per-User Helpful Toggle */}
            <button
              type="button"
              onClick={() => void handleHelpful()}
              disabled={likeInFlight || isOwnReview}
              aria-pressed={hasLiked}
              title={
                isOwnReview
                  ? 'You cannot mark your own review as helpful'
                  : hasLiked
                  ? 'You marked this helpful — click to remove'
                  : 'Mark this review as helpful'
              }
              className={`min-h-[34px] px-2.5 py-1 rounded-xl border flex items-center gap-1.5 text-[11px] font-semibold transition-colors tabular-nums ${
                isOwnReview
                  ? 'border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900/50 cursor-not-allowed'
                  : hasLiked
                  ? 'border-[#0F766E]/40 dark:border-teal-500/50 bg-[#0F766E]/10 dark:bg-teal-950/70 text-[#0F766E] dark:text-teal-300 cursor-pointer'
                  : 'border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:border-[#0F766E] hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
              }`}
            >
              <ThumbsUp
                className={`w-3.5 h-3.5 ${
                  hasLiked ? 'fill-[#0F766E] text-[#0F766E] dark:fill-teal-300 dark:text-teal-300' : ''
                }`}
              />
              <span>
                {hasLiked ? 'Helpful' : 'Helpful'} ({review.helpfulCount})
              </span>
            </button>

            {/* Community Questions & Replies Toggle */}
            <button
              type="button"
              onClick={() => setShowComments((prev) => !prev)}
              aria-expanded={showComments}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl border flex items-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer tabular-nums ${
                showComments
                  ? 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title="Ask a follow-up question or reply"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Reply{comments.length > 0 ? ` (${comments.length})` : ''}</span>
            </button>

            {/* Report Review */}
            <button
              type="button"
              onClick={() => {
                if (!sessionUser) {
                  onToast('Please sign in to report a review.');
                  triggerRoomeeSignInPrompt('Sign in to report a review.', 'HUNTER');
                  return;
                }
                setShowReportModal(true);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-xl border border-transparent text-slate-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors"
              title="Report this review for community guidelines violation"
            >
              <Flag className="w-3 h-3" />
              <span>Report</span>
            </button>

            {/* Landlord/Host Official Reply */}
            {isLandlordOrHostOrAgent && !review.hostResponse && (
              <button
                type="button"
                onClick={() => setShowReplyForm(!showReplyForm)}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                <span>Official Reply</span>
              </button>
            )}

            {/* Landlord/Host attempt to delete (Tamper-proof guard) */}
            {isLandlordOrHostOrAgent && (
              <button
                type="button"
                onClick={handleAttemptDelete}
                className="min-h-[34px] px-2 py-1 rounded-xl text-slate-300 dark:text-slate-600 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                title="Delete review (Integrity protected)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {likedSummary && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{likedSummary}</p>
        )}
      </div>

      {/* Official Host/Landlord Response */}
      {review.hostResponse && (
        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#172033] border border-slate-200 dark:border-slate-700/80 space-y-1 text-xs">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
              <span>Official Response from {review.hostResponse.authorName}</span>
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
              {review.hostResponse.respondedAt}
            </span>
          </div>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-xs">
            {review.hostResponse.text}
          </p>
        </div>
      )}

      {/* Community Q&A / Discussion Thread */}
      {showComments && (
        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          {comments.length > 0 && (
            <div className="space-y-2">
              {comments.map((cmt) => {
                const canDelete =
                  Boolean(sessionUser && cmt.authorId === sessionUser.id) || isAdmin;
                return (
                  <div
                    key={cmt.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#172033]/80 border border-slate-200/80 dark:border-slate-800 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {cmt.authorName}
                        </span>
                        <span className="text-[10px] font-mono text-[#0F766E] dark:text-teal-300 shrink-0">
                          · {cmt.authorRole}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {cmt.timeAgo}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(cmt.id)}
                            className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            title="Delete your reply"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {cmt.text}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {sessionUser ? (
            <form onSubmit={handlePostComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={400}
                placeholder={`Reply as ${sessionUser.fullName}...`}
                className="flex-1 h-9 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#172033] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E]"
              />
              <button
                type="submit"
                disabled={commentSubmitting || commentText.trim().length < 2}
                className="h-9 px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <Send className="w-3 h-3" />
                <span>Send</span>
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() =>
                triggerRoomeeSignInPrompt('Sign in to ask a question or reply to this review.', 'HUNTER')
              }
              className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0F766E] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
              <span>Sign in to ask a follow-up question or reply</span>
            </button>
          )}
        </div>
      )}

      {/* Inline Official Reply Form for Landlord/Host */}
      {showReplyForm && (
        <form
          onSubmit={handlePostReply}
          className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 animate-fade-in"
        >
          <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
            Write an Official Response as {sessionUser?.fullName || 'Verified Partner'}:
          </label>
          <textarea
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Thank the reviewer or address any concerns constructively..."
            rows={2}
            className="w-full p-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E] resize-none"
            autoFocus
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowReplyForm(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={replySubmitting}
              className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-[#0F766E] text-white text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-90 disabled:opacity-50"
            >
              <Send className="w-3 h-3 text-amber-400" />
              <span>Post Reply</span>
            </button>
          </div>
        </form>
      )}

      {showReportModal && (
        <ReportReviewModal
          review={review}
          onClose={() => setShowReportModal(false)}
          onSuccess={() => onToast('Report received. Admin will investigate.')}
        />
      )}

      {showTamperModal && (
        <TamperProofWarningModal
          review={review}
          actorRole={effectiveRole as 'landlord' | 'host' | 'agent'}
          onClose={() => setShowTamperModal(false)}
          onOpenReply={() => setShowReplyForm(true)}
          onDispute={() => onToast('Review dispute submitted to Roomee Trust & Safety')}
        />
      )}
    </div>
  );
};
