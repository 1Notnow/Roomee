import React, { useEffect, useMemo, useState } from 'react';
import {
  Star,
  X,
  Check,
  CheckCircle2,
  ShieldCheck,
  LogIn,
  UserCheck,
} from 'lucide-react';
import { ReviewCategory } from '../../types/reviews.ts';
import {
  ReviewsDb,
  ReviewEligibilityInfo,
  triggerRoomeeSignInPrompt,
} from '../../data/reviewsDb.ts';
import { ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { BnbBookingsDb } from '../../data/bnbBookingsDb.ts';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';

interface WriteReviewModalProps {
  initialCategory?: ReviewCategory;
  defaultTargetId?: string;
  defaultTargetName?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const CATEGORIES: ReviewCategory[] = [
  'BNB STAY',
  'PROPERTY',
  'HOST',
  'LANDLORD',
  'AGENT',
  'VIEWING EXPERIENCE',
];

export const WriteReviewModal: React.FC<WriteReviewModalProps> = ({
  initialCategory = 'PROPERTY',
  defaultTargetId = 'bld_sunrise_apt',
  defaultTargetName = 'Sunrise Apartments',
  onClose,
  onSuccess,
}) => {
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );
  const [category, setCategory] = useState<ReviewCategory>(initialCategory);
  const [targetName, setTargetName] = useState(defaultTargetName);
  const [rating, setRating] = useState<number>(4.8);
  const [content, setContent] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [eligibility, setEligibility] = useState<ReviewEligibilityInfo | null>(null);

  useEffect(() => {
    const syncAuth = () => setSessionUser(authClient.getStoredUser());
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => window.removeEventListener('roomee:auth-changed', syncAuth);
  }, []);

  const hasLocalCompletedInteraction = useMemo(() => {
    if (!sessionUser) return false;
    const viewings = ViewingRequestDb.getAll();
    const matchingViewing = viewings.some(
      (v) =>
        (v.userId === sessionUser.id ||
          v.userName?.toLowerCase() === sessionUser.fullName.toLowerCase()) &&
        v.status === 'COMPLETED' &&
        (v.propertyId === defaultTargetId || v.hostId === defaultTargetId)
    );
    const bookings = BnbBookingsDb.getAll();
    const matchingBooking = bookings.some(
      (b) => b.propertyId === defaultTargetId && b.status !== 'CANCELLED'
    );
    return matchingViewing || matchingBooking;
  }, [sessionUser, defaultTargetId]);

  useEffect(() => {
    let active = true;
    if (!sessionUser) {
      setEligibility(null);
      return;
    }
    ReviewsDb.checkEligibility({
      targetId: defaultTargetId,
      category,
      viewingRecordVerified: hasLocalCompletedInteraction,
    })
      .then((res) => {
        if (active) setEligibility(res);
      })
      .catch(() => {
        // non-fatal
      });
    return () => {
      active = false;
    };
  }, [sessionUser, defaultTargetId, category, hasLocalCompletedInteraction]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUser) {
      triggerRoomeeSignInPrompt('Please sign in to publish a review.', 'HUNTER');
      onClose();
      return;
    }
    if (content.trim().length < 8) {
      setErrorMsg('Please write at least 8 characters about your real experience.');
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await ReviewsDb.submitReview({
        category,
        targetId: defaultTargetId,
        targetName: targetName.trim() || defaultTargetName,
        targetType:
          category === 'HOST'
            ? 'host'
            : category === 'AGENT'
            ? 'agent'
            : category === 'LANDLORD'
            ? 'landlord'
            : category === 'BNB STAY'
            ? 'bnb'
            : 'property',
        rating,
        content: content.trim(),
        unitNumber: unitNumber.trim() || undefined,
        viewingRecordVerified: hasLocalCompletedInteraction,
      });

      if (!res.ok) {
        if (res.requiresAuth) {
          triggerRoomeeSignInPrompt(res.error, 'HUNTER');
          onClose();
          return;
        }
        setErrorMsg(res.error || 'Could not publish your review.');
        return;
      }

      onSuccess();
      onClose();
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
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 fill-slate-950" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                Real Renter Reviews
              </span>
              <h3 className="text-base font-bold text-white">Write a Review</h3>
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
            <div className="w-12 h-12 rounded-2xl bg-[#0F766E]/15 text-[#0F766E] dark:text-teal-300 flex items-center justify-center mx-auto">
              <UserCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Sign In Required to Publish Reviews
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                To keep reviews real and prevent anonymous or fake ratings, reviews are linked directly to your verified Roomee account.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  triggerRoomeeSignInPrompt('Sign in to publish an authentic review.', 'HUNTER');
                }}
                className="flex-2 min-h-[42px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to Review</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs">
            {/* Authenticated Reviewer Attribution */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                  Publishing As
                </span>
                <span className="font-bold text-slate-900 dark:text-white truncate block">
                  {sessionUser.fullName}
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-[#0F766E]/10 dark:bg-teal-950/70 text-[#0F766E] dark:text-teal-300 border border-[#0F766E]/25 shrink-0">
                {sessionUser.role}
              </span>
            </div>

            {/* Category Selector */}
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                Review Category
              </label>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {CATEGORIES.map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors border ${
                      category === cat
                        ? 'bg-slate-900 dark:bg-[#0F766E] text-white border-slate-900 dark:border-[#0F766E] shadow-xs'
                        : 'bg-slate-50 dark:bg-[#0B1220] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Target & Unit */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                  Subject / Target
                </label>
                <input
                  type="text"
                  value={targetName}
                  onChange={(e) => setTargetName(e.target.value)}
                  placeholder="Property, Host, or Agent name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E]"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                  Unit # (Optional)
                </label>
                <input
                  type="text"
                  value={unitNumber}
                  onChange={(e) => setUnitNumber(e.target.value)}
                  placeholder="e.g. A3"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E]"
                />
              </div>
            </div>

            {/* Star Rating */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Rating
                </label>
                <span className="text-sm font-bold text-amber-500 font-mono">
                  ★ {rating.toFixed(1)} / 5.0
                </span>
              </div>

              <div className="flex items-center gap-2 bg-slate-50 dark:bg-[#0B1220] p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 transition-colors cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          rating >= star
                            ? 'fill-amber-400 text-amber-500'
                            : rating >= star - 0.5
                            ? 'fill-amber-200 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                <div className="flex-1 flex items-center gap-2 pl-3 border-l border-slate-200 dark:border-slate-700">
                  <input
                    type="range"
                    min="1"
                    max="5"
                    step="0.1"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="w-full accent-[#0F766E]"
                  />
                </div>
              </div>
            </div>

            {/* Content */}
            <div>
              <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Your Review Experience
              </label>
              <textarea
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder='e.g. "Property matched the photos and the caretaker was helpful."'
                rows={3}
                maxLength={1200}
                className="w-full p-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white focus:outline-hidden focus:border-[#0F766E] resize-none"
                required
              />
            </div>

            {/* Server-Verified Interaction Badge Status (No self-checked fake badge!) */}
            <div
              className={`p-3 rounded-2xl border space-y-1 ${
                eligibility?.isVerifiedInteraction
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50 dark:bg-[#0B1220] border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900 dark:text-white">
                {eligibility?.isVerifiedInteraction ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-emerald-800 dark:text-emerald-300">
                      {eligibility.badgeType === 'VERIFIED_STAY'
                        ? 'Verified Stay Badge Earned'
                        : 'Verified Viewing Badge Earned'}
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    <span>Community Review Mode</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {eligibility?.reason ||
                  'Verified Viewing and Stay badges are awarded automatically when our records confirm a completed tour, lease, or escrow payment.'}
              </p>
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
                className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-[#0F766E] hover:opacity-95 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" />
                <span>{isSubmitting ? 'Publishing...' : 'Publish Review'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
