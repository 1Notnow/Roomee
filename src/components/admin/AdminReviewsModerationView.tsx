import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Flag,
  CheckCircle2,
  AlertTriangle,
  X,
  Star,
  Check,
  Clock,
  Filter,
  Search,
  MessageSquare
} from 'lucide-react';
import { ReviewItem, ReviewCategory, ReviewStatus } from '../../types/reviews.ts';
import { ReviewsDb } from '../../data/reviewsDb.ts';

interface AdminReviewsModerationViewProps {
  onToast: (msg: string) => void;
}

export const AdminReviewsModerationView: React.FC<AdminReviewsModerationViewProps> = ({
  onToast,
}) => {
  const [reviews, setReviews] = useState<ReviewItem[]>(() => ReviewsDb.getAllReviews(true));
  const [activeTab, setActiveTab] = useState<'ALL' | 'REPORTED' | 'PUBLISHED' | 'HIDDEN' | 'REMOVED'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ReviewCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Moderation action modal state
  const [targetReview, setTargetReview] = useState<ReviewItem | null>(null);
  const [moderationAction, setModerationAction] = useState<'REVIEW' | 'HIDE' | 'REMOVE' | 'RESTORE' | null>(null);
  const [actionReason, setActionReason] = useState('');

  useEffect(() => {
    void ReviewsDb.syncFromServer(true);
    const unsub = ReviewsDb.subscribe(() => {
      setReviews(ReviewsDb.getAllReviews(true));
    });
    return () => unsub();
  }, []);

  const handleOpenModeration = (review: ReviewItem, action: 'REVIEW' | 'HIDE' | 'REMOVE' | 'RESTORE') => {
    setTargetReview(review);
    setModerationAction(action);
    setActionReason(
      action === 'HIDE'
        ? 'Flagged for investigation of unsubstantiated defamatory claims'
        : action === 'REMOVE'
        ? 'Violates privacy standards (exposed phone/doxxing)'
        : action === 'RESTORE'
        ? 'Review reinstated following neutral investigation'
        : 'Reviewed and confirmed compliant with Community Guidelines'
    );
  };

  const handleExecuteModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetReview || !moderationAction) return;

    const res = await ReviewsDb.adminModerateReview(
      targetReview.id,
      moderationAction,
      actionReason.trim() || 'Admin policy enforcement',
      'Roomee Trust & Safety Desk'
    );

    if (!res.ok) {
      onToast(res.error || 'Could not apply moderation action.');
      return;
    }

    const actionText =
      moderationAction === 'REVIEW'
        ? 'reviewed and approved'
        : moderationAction === 'HIDE'
        ? 'hidden from public view'
        : moderationAction === 'REMOVE'
        ? 'removed'
        : 'restored to published';

    onToast(`Review ${actionText}`);
    setTargetReview(null);
    setModerationAction(null);
    setActionReason('');
  };

  const filteredReviews = reviews.filter((r) => {
    if (activeTab === 'REPORTED' && r.status !== 'REPORTED') return false;
    if (activeTab === 'PUBLISHED' && r.status !== 'PUBLISHED') return false;
    if (activeTab === 'HIDDEN' && r.status !== 'HIDDEN') return false;
    if (activeTab === 'REMOVED' && r.status !== 'REMOVED') return false;

    if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        r.content.toLowerCase().includes(q) ||
        r.authorName.toLowerCase().includes(q) ||
        r.targetName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const reportedCount = reviews.filter((r) => r.status === 'REPORTED').length;
  const hiddenCount = reviews.filter((r) => r.status === 'HIDDEN').length;
  const removedCount = reviews.filter((r) => r.status === 'REMOVED').length;
  const publishedCount = reviews.filter((r) => r.status === 'PUBLISHED').length;

  return (
    <div className="space-y-4">
      
      {/* Moderation Desk Header */}
      <div className="roomee-glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
                Review Moderation Desk
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-[#0F766E] text-white px-2.5 py-0.5 rounded-full">
                Admin Exclusive
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
              Review, Hide, Remove, and Restore reported reviews while protecting tamper-proof authenticity
            </p>
          </div>

          <div className="text-xs bg-teal-500/10 text-[#0F766E] dark:text-[#14B8A6] border border-teal-500/25 px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 self-start sm:self-center">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Landlord/Host deletion strictly blocked</span>
          </div>
        </div>

        {/* Status Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-200/70 dark:border-white/10 text-center">
          <div className="roomee-glass-card p-3 rounded-2xl">
            <span className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] block tabular-nums">{reviews.length}</span>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider block font-semibold">Total Ledger</span>
          </div>

          <div className="roomee-glass-card p-3 rounded-2xl border-amber-400/60 dark:border-amber-500/35">
            <span className="text-lg font-bold text-[#F59E0B] dark:text-amber-300 block tabular-nums">{reportedCount}</span>
            <span className="text-[10px] text-[#F59E0B] dark:text-amber-300 uppercase tracking-wider block font-bold">
              Action Required
            </span>
          </div>

          <div className="roomee-glass-card p-3 rounded-2xl">
            <span className="text-lg font-bold text-[#0F172A] dark:text-[#F8FAFC] block tabular-nums">{hiddenCount}</span>
            <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider block font-semibold">Hidden</span>
          </div>

          <div className="roomee-glass-card p-3 rounded-2xl border-rose-400/60 dark:border-rose-500/35">
            <span className="text-lg font-bold text-[#DC2626] dark:text-rose-300 block tabular-nums">{removedCount}</span>
            <span className="text-[10px] text-[#DC2626] dark:text-rose-300 uppercase tracking-wider block font-semibold">Removed</span>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs font-bold">
            {(
              [
                { id: 'ALL', label: 'All Reviews', count: reviews.length },
                { id: 'REPORTED', label: 'Reported', count: reportedCount },
                { id: 'PUBLISHED', label: 'Published', count: publishedCount },
                { id: 'HIDDEN', label: 'Hidden', count: hiddenCount },
                { id: 'REMOVED', label: 'Removed', count: removedCount },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'roomee-glass-card text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-slate-900/10 dark:bg-white/10 text-[#0F172A] dark:text-[#F8FAFC]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="relative sm:max-w-xs w-full">
            <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search moderation queue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="roomee-glass-input w-full h-9 pl-8 pr-3 text-xs rounded-xl"
            />
          </div>
        </div>

      </div>

      {/* Reviews Queue */}
      <div className="space-y-3">
        {filteredReviews.map((review) => {
          const isReported = review.status === 'REPORTED';
          const isHidden = review.status === 'HIDDEN';
          const isRemoved = review.status === 'REMOVED';

          return (
            <div
              key={review.id}
              className={`roomee-glass-card rounded-2xl p-4 sm:p-5 space-y-3.5 ${
                isReported
                  ? 'border-amber-400/75 dark:border-amber-500/45'
                  : isHidden
                  ? 'border-slate-300/80 dark:border-white/15 opacity-90'
                  : isRemoved
                  ? 'border-rose-300/80 dark:border-rose-500/35 opacity-80'
                  : ''
              }`}
            >
              {/* Header: Subject, Category, Badge, Status */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-[#0F172A] dark:text-[#F8FAFC] border border-slate-200/70 dark:border-white/15">
                    {review.category}
                  </span>
                  <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC] text-xs">
                    {review.targetName}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                      review.status === 'PUBLISHED'
                        ? 'bg-[#16A34A]/15 text-[#16A34A] dark:text-emerald-300'
                        : review.status === 'REPORTED'
                        ? 'bg-amber-500/15 text-[#F59E0B] dark:text-amber-300 border border-amber-500/30'
                        : review.status === 'HIDDEN'
                        ? 'bg-slate-900/10 dark:bg-white/10 text-[#64748B] dark:text-[#94A3B8]'
                        : 'bg-rose-500/15 text-[#DC2626] dark:text-rose-300'
                    }`}
                  >
                    ● {review.status}
                  </span>

                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">{review.timeAgo}</span>
                </div>
              </div>

              {/* Review content */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          review.rating >= s ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] tabular-nums">
                    {review.rating.toFixed(1)}
                  </span>
                  {review.isVerifiedViewing && (
                    <span className="text-[10px] font-bold text-[#16A34A] dark:text-emerald-300 bg-[#16A34A]/10 border border-emerald-500/25 px-2 py-0.5 rounded-full">
                      ✓ Verified Viewing
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#0F172A] dark:text-[#F8FAFC] leading-relaxed font-medium">
                  "{review.content}"
                </p>

                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  By: <strong className="text-[#0F172A] dark:text-[#F8FAFC]">{review.authorName}</strong>
                </div>
              </div>

              {/* User Reports section if present */}
              {review.reports.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#F59E0B] dark:text-amber-300">
                    <Flag className="w-3.5 h-3.5" />
                    <span className="tabular-nums">User Reports ({review.reports.length})</span>
                  </div>
                  {review.reports.map((rep) => (
                    <div key={rep.id} className="p-2.5 rounded-xl bg-white/75 dark:bg-[#0B1220]/60 border border-amber-500/20 text-[11px] space-y-0.5">
                      <div className="flex items-center justify-between text-[#64748B] dark:text-[#94A3B8]">
                        <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{rep.reporterName} ({rep.reporterRole})</span>
                        <span className="text-[10px] tabular-nums">{rep.reportedAt}</span>
                      </div>
                      <div className="font-medium text-[#DC2626] dark:text-rose-300">Reason: {rep.reason}</div>
                      {rep.details && <p className="text-[#64748B] dark:text-[#94A3B8] italic">"{rep.details}"</p>}
                    </div>
                  ))}
                </div>
              )}

              {/* Past Admin Moderation Log if present */}
              {review.adminModeration && (
                <div className="p-3 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-[11px] space-y-0.5 text-[#64748B] dark:text-[#94A3B8]">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                      Actioned: {review.adminModeration.action} by {review.adminModeration.moderatorName}
                    </span>
                    <span className="tabular-nums">{new Date(review.adminModeration.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="italic">Note: "{review.adminModeration.reason}"</p>
                </div>
              )}

              {/* ADMIN ACTIONS */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-white/10 text-xs">
                <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  Review ID: {review.id}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => handleOpenModeration(review, 'REVIEW')}
                    className="px-3 py-1.5 rounded-xl bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 text-[#0F172A] dark:text-[#F8FAFC] text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" />
                    <span>Review &amp; Keep</span>
                  </button>

                  {!isHidden && (
                    <button
                      onClick={() => handleOpenModeration(review, 'HIDE')}
                      className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/25 text-[#F59E0B] dark:text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide</span>
                    </button>
                  )}

                  {!isRemoved && (
                    <button
                      onClick={() => handleOpenModeration(review, 'REMOVE')}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 text-[#DC2626] dark:text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}

                  {(isHidden || isRemoved) && (
                    <button
                      onClick={() => handleOpenModeration(review, 'RESTORE')}
                      className="px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                  )}
                </div>
              </div>

            </div>
          );
        })}

        {filteredReviews.length === 0 && (
          <div className="roomee-glass-panel rounded-2xl p-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-[#16A34A] dark:text-emerald-400" />
            <h4 className="text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">Moderation Queue Clear</h4>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">No reviews found matching status &ldquo;{activeTab}&rdquo;</p>
          </div>
        )}
      </div>

      {/* Moderation Execution Dialog */}
      {targetReview && moderationAction && (
        <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fade-in">
          <div className="roomee-glass-modal w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase tracking-widest text-[#14B8A6] font-bold">
                  Admin Action
                </span>
                <h3 className="text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {moderationAction} Review
                </h3>
              </div>
              <button
                onClick={() => {
                  setTargetReview(null);
                  setModerationAction(null);
                }}
                className="w-7 h-7 rounded-full bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/20 flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-xs">
              <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{targetReview.authorName} on {targetReview.targetName}</div>
              <p className="text-[#64748B] dark:text-[#94A3B8] italic line-clamp-2 mt-0.5">&ldquo;{targetReview.content}&rdquo;</p>
            </div>

            <form onSubmit={handleExecuteModeration} className="space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] block mb-1">
                  Audit Log Justification (Permanent record)
                </label>
                <textarea
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="State policy rationale for this moderation action..."
                  rows={3}
                  className="roomee-glass-input w-full p-2.5 text-xs rounded-xl resize-none"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setTargetReview(null);
                    setModerationAction(null);
                  }}
                  className="px-4 py-2 rounded-xl roomee-glass-card hover:bg-white/95 dark:hover:bg-white/15 text-[#0F172A] dark:text-[#F8FAFC] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm cursor-pointer transition-colors ${
                    moderationAction === 'REMOVE'
                      ? 'bg-[#DC2626] hover:bg-rose-700'
                      : moderationAction === 'HIDE'
                      ? 'bg-[#F59E0B] hover:bg-amber-600'
                      : 'bg-[#0F766E] hover:bg-[#115E59]'
                  }`}
                >
                  Confirm {moderationAction}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
