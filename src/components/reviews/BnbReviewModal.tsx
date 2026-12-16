import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Star,
  Check,
  CheckCircle2,
  UserCheck,
  ShieldCheck,
  Home,
  LogIn,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { ReviewsDb, triggerRoomeeSignInPrompt } from '../../data/reviewsDb.ts';
import { BnbBookingsDb } from '../../data/bnbBookingsDb.ts';
import { authClient, AuthSessionUser } from '../../services/authClient.ts';

interface BnbReviewModalProps {
  property?: Property;
  propertyId?: string;
  propertyTitle?: string;
  unitNumber?: string;
  hostId?: string;
  hostName?: string;
  hostRole?: string;
  hostAvatar?: string;
  stayBookingId?: string;
  stayDatesLabel?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const HOST_HIGHLIGHT_OPTIONS = [
  'Fast replies',
  'Smooth check-in',
  'Spotless unit',
  'Helpful local tips',
  'Flexible check-out',
  'Clear directions',
];

const StarSelectorRow: React.FC<{
  label: string;
  value: number;
  onChange: (val: number) => void;
  size?: 'md' | 'sm';
}> = ({ label, value, onChange, size = 'md' }) => {
  const starSize = size === 'md' ? 'w-7 h-7' : 'w-5 h-5';
  return (
    <div className="flex items-center justify-between gap-3">
      <span
        className={`${
          size === 'md' ? 'text-xs font-semibold' : 'text-xs font-medium'
        } text-slate-700 dark:text-slate-200`}
      >
        {label}
      </span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-transform active:scale-95 cursor-pointer"
            aria-label={`Rate ${label} ${star} out of 5`}
          >
            <Star
              className={`${starSize} transition-colors ${
                value >= star
                  ? 'fill-amber-400 text-amber-500'
                  : 'text-slate-300 dark:text-slate-600'
              }`}
            />
          </button>
        ))}
        <span className="ml-1 w-7 text-right text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
          {value.toFixed(1)}
        </span>
      </div>
    </div>
  );
};

export const BnbReviewModal: React.FC<BnbReviewModalProps> = ({
  property,
  propertyId,
  propertyTitle,
  unitNumber,
  hostId,
  hostName,
  hostRole,
  hostAvatar,
  stayBookingId,
  stayDatesLabel,
  onClose,
  onSuccess,
}) => {
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(() =>
    authClient.getStoredUser()
  );

  useEffect(() => {
    const syncAuth = () => setSessionUser(authClient.getStoredUser());
    window.addEventListener('roomee:auth-changed', syncAuth);
    return () => window.removeEventListener('roomee:auth-changed', syncAuth);
  }, []);

  const resolvedPropertyId = property?.id || propertyId || 'prop_bnb_westlands_studio';
  const resolvedTitle = property?.title || propertyTitle || 'BNB Listing';
  const resolvedUnit = property?.unitNumber || unitNumber;
  const resolvedHostId = property?.caretaker?.id || hostId || 'ct_01';
  const resolvedHostName = property?.caretaker?.name || hostName || 'Elena Kiprop';
  const resolvedHostRole = property?.caretaker?.role || hostRole || 'Accredited BNB Host';
  const resolvedHostAvatar =
    property?.caretaker?.avatar ||
    hostAvatar ||
    'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80';

  const matchingUserBooking = useMemo(() => {
    const all = BnbBookingsDb.getAll();
    if (stayBookingId) {
      return all.find((b) => b.id === stayBookingId) || null;
    }
    return (
      all.find((b) => b.propertyId === resolvedPropertyId && b.status !== 'CANCELLED') || null
    );
  }, [stayBookingId, resolvedPropertyId]);

  const [stayRating, setStayRating] = useState<number>(5);
  const [hostRating, setHostRating] = useState<number>(5);
  const [cleanliness, setCleanliness] = useState<number>(5);
  const [checkIn, setCheckIn] = useState<number>(5);
  const [accuracy, setAccuracy] = useState<number>(5);
  const [communication, setCommunication] = useState<number>(5);
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([
    'Smooth check-in',
    'Fast replies',
  ]);
  const [content, setContent] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleHighlight = (label: string) => {
    setSelectedHighlights((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUser) {
      onClose();
      triggerRoomeeSignInPrompt('Please sign in to rate a BNB stay.', 'HUNTER');
      return;
    }
    if (content.trim().length < 8) {
      setErrorMsg('Please share a brief note about your BNB stay and host experience.');
      return;
    }
    if (isSubmitting) return;

    const effectiveBookingId = stayBookingId || matchingUserBooking?.id;
    const derivedDatesLabel =
      stayDatesLabel ||
      (matchingUserBooking
        ? `${matchingUserBooking.checkInDate} → ${matchingUserBooking.checkOutDate} · ${matchingUserBooking.nights}n`
        : undefined);

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await ReviewsDb.submitReview({
        category: 'BNB STAY',
        targetId: resolvedPropertyId,
        propertyId: resolvedPropertyId,
        targetName: resolvedTitle,
        targetType: 'bnb',
        rating: Number(stayRating.toFixed(1)),
        hostRating: Number(hostRating.toFixed(1)),
        hostId: resolvedHostId,
        hostName: resolvedHostName,
        hostHighlights: selectedHighlights,
        stayBookingId: effectiveBookingId,
        stayDatesLabel: derivedDatesLabel,
        subRatings: {
          cleanliness,
          accuracy,
          checkIn,
          communication,
        },
        content: content.trim(),
        unitNumber: resolvedUnit,
        viewingRecordVerified: Boolean(effectiveBookingId),
      });

      if (!res.ok) {
        if (res.requiresAuth) {
          onClose();
          triggerRoomeeSignInPrompt(res.error, 'HUNTER');
          return;
        }
        setErrorMsg(res.error || 'Could not publish stay rating.');
        return;
      }

      onSuccess();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div
        className="w-full max-w-lg bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[92vh] flex flex-col overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#0F766E] dark:text-teal-300">
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>BNB Stay &amp; Host Review</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate mt-0.5">
              {resolvedTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            aria-label="Close review modal"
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
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Sign In to Rate This Stay
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Guest stay ratings are connected directly to real Roomee accounts to protect hosts and future guests from fake reviews.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  triggerRoomeeSignInPrompt('Sign in to publish your stay and host rating.', 'HUNTER');
                }}
                className="flex-2 min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to Review</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto p-5 space-y-5 no-scrollbar"
          >
            {/* Reviewer Attribution */}
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                  Reviewing As
                </span>
                <span className="font-bold text-slate-900 dark:text-white truncate block">
                  {sessionUser.fullName}
                </span>
              </div>
              {(stayBookingId || matchingUserBooking) && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Verified Stay</span>
                </span>
              )}
            </div>

            {/* Section 1: Rate the BNB Stay */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Rate Your Stay
              </h3>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-2.5">
                <StarSelectorRow
                  label="Overall BNB Stay"
                  value={stayRating}
                  onChange={setStayRating}
                  size="md"
                />
                <div className="border-t border-slate-200/80 dark:border-slate-800 pt-2.5 space-y-1.5">
                  <StarSelectorRow
                    label="Cleanliness"
                    value={cleanliness}
                    onChange={setCleanliness}
                    size="sm"
                  />
                  <StarSelectorRow
                    label="Check-in & Smart Lock"
                    value={checkIn}
                    onChange={setCheckIn}
                    size="sm"
                  />
                  <StarSelectorRow
                    label="Matches Photos"
                    value={accuracy}
                    onChange={setAccuracy}
                    size="sm"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Rate Individual Property Host Experience */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Rate Host Experience
              </h3>

              <div className="p-3.5 rounded-2xl bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/60 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={resolvedHostAvatar}
                    alt={resolvedHostName}
                    className="w-11 h-11 rounded-full object-cover border-2 border-[#0F766E] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {resolvedHostName}
                      </span>
                      <UserCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      {resolvedHostRole} · Individual Property Host
                    </p>
                  </div>
                </div>

                <StarSelectorRow
                  label={`Host Rating (${resolvedHostName.split(' ')[0]})`}
                  value={hostRating}
                  onChange={setHostRating}
                  size="md"
                />
                <StarSelectorRow
                  label="Host Communication"
                  value={communication}
                  onChange={setCommunication}
                  size="sm"
                />

                <div className="pt-1 space-y-1.5">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                    What stood out with this host?
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {HOST_HIGHLIGHT_OPTIONS.map((tag) => {
                      const active = selectedHighlights.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleHighlight(tag)}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F766E] border-[#0F766E] text-white'
                              : 'bg-white dark:bg-[#172033] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#0F766E]'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Written Feedback */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Share Your Stay &amp; Host Review
                </label>
                <textarea
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    setErrorMsg(null);
                  }}
                  rows={3}
                  maxLength={500}
                  placeholder={`How was the unit cleanliness, smart-lock check-in, and hospitality from ${resolvedHostName}?`}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] text-xs leading-relaxed focus:outline-hidden focus:border-[#0F766E] resize-none"
                  required
                />
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{errorMsg}</p>
            )}

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
              <span>
                Reviews are tamper-proof — hosts can reply publicly but cannot delete guest ratings.
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 min-h-[44px] px-5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>{isSubmitting ? 'Publishing...' : 'Publish Stay & Host Rating'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
