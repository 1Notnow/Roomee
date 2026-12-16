import React, { useEffect, useState } from 'react';
import { Flag, X, Check, LogIn } from 'lucide-react';
import { ReviewItem, ReviewReport } from '../../types/reviews.ts';
import { ReviewsDb, triggerRoomeeSignInPrompt } from '../../data/reviewsDb.ts';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';

interface ReportReviewModalProps {
  review: ReviewItem;
  onClose: () => void;
  onSuccess: () => void;
}

const REPORT_REASONS: ReviewReport['reason'][] = [
  'Inappropriate or abusive language',
  'Suspected fraud or fake review',
  'Conflict of interest or extortion',
  'Defamation or false factual claim',
  'Personal private phone/identity exposed',
  'Other community guidelines violation',
];

export const ReportReviewModal: React.FC<ReportReviewModalProps> = ({
  review,
  onClose,
  onSuccess,
}) => {
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );
  const [selectedReason, setSelectedReason] = useState<ReviewReport['reason']>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const syncAuth = () => setSessionUser(authClient.getStoredUser());
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => window.removeEventListener('roomee:auth-changed', syncAuth);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUser) {
      onClose();
      triggerRoomeeSignInPrompt('Sign in to report a review.', 'HUNTER');
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await ReviewsDb.reportReview(review.id, {
        reason: selectedReason,
        details: details.trim() || undefined,
      });

      if (!res.ok) {
        if (res.requiresAuth) {
          onClose();
          triggerRoomeeSignInPrompt(res.error, 'HUNTER');
          return;
        }
        setErrorMsg(res.error || 'Could not submit report.');
        return;
      }

      setIsSubmitted(true);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1400);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 animate-scale-in">
        {/* Header */}
        <div className="bg-slate-900 dark:bg-[#0B1220] p-5 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/30">
              <Flag className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                Community Trust &amp; Safety
              </span>
              <h3 className="text-base font-bold text-white">Report Review</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!sessionUser ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
              Sign in to submit an attributable community report so our Trust &amp; Safety team can prevent duplicate or abusive reports.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  triggerRoomeeSignInPrompt('Sign in to report a review.', 'HUNTER');
                }}
                className="flex-2 min-h-[42px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to Report</span>
              </button>
            </div>
          </div>
        ) : !isSubmitted ? (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs">
            {/* Review Snapshot */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">
                  {review.authorName}
                </span>
                <span className="font-mono text-[10px] text-slate-400">{review.category}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300 text-xs italic line-clamp-2">
                "{review.content}"
              </p>
            </div>

            {/* Reason Selection */}
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                Primary Reason for Report
              </label>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                      selectedReason === reason
                        ? 'border-slate-900 dark:border-[#0F766E] bg-slate-50 dark:bg-[#0B1220] text-slate-950 dark:text-white font-bold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#0B1220]/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="report_reason"
                      checked={selectedReason === reason}
                      onChange={() => setSelectedReason(reason)}
                      className="accent-[#0F766E]"
                    />
                    <span className="text-xs">{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Additional Details */}
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Additional Context / Evidence (Optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe why this review violates community standards or contains false claims..."
                rows={3}
                className="w-full p-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E] resize-none"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{errorMsg}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Submitting...' : 'Submit Report to Admin'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-8 text-center space-y-3 animate-fade-in">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Report Dispatched to Admin
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Thank you for keeping Roomee authentic, {sessionUser.fullName}. Our Trust &amp; Safety team has logged your report.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
