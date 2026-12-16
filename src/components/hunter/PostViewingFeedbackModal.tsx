import React, { useState } from 'react';
import { Property, Caretaker } from '../../types/index.ts';
import { ViewingRequestRecord, ViewingRequestDb } from '../../data/viewingRequestsDb.ts';
import { 
  Star, 
  Heart, 
  Search, 
  Home, 
  ShieldCheck, 
  CheckCircle2, 
  X, 
  Building, 
  MessageSquare, 
  Sparkles,
  ArrowRight,
  AlertCircle
} from 'lucide-react';

interface PostViewingFeedbackModalProps {
  property: Property;
  caretaker: Caretaker;
  viewingRequest?: ViewingRequestRecord;
  onReserve: () => void;
  onSaveForLater: () => void;
  onShowSimilarProperties: () => void;
  onClose: () => void;
}

export const PostViewingFeedbackModal: React.FC<PostViewingFeedbackModalProps> = ({
  property,
  caretaker,
  viewingRequest,
  onReserve,
  onSaveForLater,
  onShowSimilarProperties,
  onClose,
}) => {
  // Ratings: Property Rating (1-5) and Viewing Experience Rating (1-5)
  const [propertyRating, setPropertyRating] = useState<number>(5);
  const [experienceRating, setExperienceRating] = useState<number>(5);
  const [hoverPropertyRating, setHoverPropertyRating] = useState<number>(0);
  const [hoverExperienceRating, setHoverExperienceRating] = useState<number>(0);

  // Optional comment
  const [comment, setComment] = useState<string>('');
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [reviewSubmitted, setReviewSubmitted] = useState<boolean>(false);

  // Verification check: Only users with completed verified viewings may submit a verified viewing review
  const isVerifiedCompleted = 
    viewingRequest?.status === 'COMPLETED' || 
    Boolean(viewingRequest?.customerArrivedAt) || 
    Boolean(viewingRequest?.viewingStartedAt);

  const handleSaveToggle = () => {
    setIsSaved(!isSaved);
    onSaveForLater();
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerifiedCompleted) return;

    setReviewSubmitted(true);
    setTimeout(() => {
      // Keep modal open or give user confirmation
    }, 1500);
  };

  const ratingLabels = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in select-none">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden animate-slide-up max-h-[92vh]">
        {/* Top Header */}
        <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">
              Viewing Completed
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-5 no-scrollbar">
          {/* 1. Header: "How was the property?" */}
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-slate-900">
              How was the property?
            </h1>
            <p className="text-xs text-slate-500">
              We hope your tour with {caretaker.name.split(' ')[0]} was insightful!
            </p>
          </div>

          {/* Property Image & Quick Details: 1 Bedroom Apartment · KSh 18,000/month */}
          <div className="bg-slate-50 border border-slate-200 rounded-3xl p-3.5 flex items-center gap-3.5 shadow-2xs">
            <div className="w-20 h-20 rounded-2xl overflow-hidden bg-slate-200 shrink-0 shadow-xs">
              <img
                src={property.images[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'}
                alt={property.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600">
                1 Bedroom Apartment
              </span>
              <h3 className="text-sm font-bold text-slate-900 truncate mt-0.5">
                {property.title}
              </h3>
              <p className="text-sm font-bold font-mono text-slate-900 mt-1">
                KSh 18,000<span className="text-xs font-normal text-slate-500">/month</span>
              </p>
            </div>
          </div>

          {/* 2. Ask: "Are you interested in this property?" */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 text-center">
              Are you interested in this property?
            </h3>

            {/* Primary CTA: 🔒 RESERVE THIS PROPERTY */}
            <button
              onClick={onReserve}
              className="w-full h-14 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-sm tracking-wider uppercase shadow-xl shadow-emerald-600/25 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border border-emerald-400"
            >
              <ShieldCheck className="w-5 h-5 text-white stroke-[2.5]" />
              <span>RESERVE THIS PROPERTY</span>
            </button>

            {/* Secondary CTA: ❤️ Save for Later */}
            {/* Third CTA: 🔎 Show Me Similar Properties */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleSaveToggle}
                className={`py-3 px-2 rounded-2xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                  isSaved
                    ? 'bg-rose-50 border-rose-300 text-rose-600'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-slate-500'}`} />
                <span>{isSaved ? 'Saved to Wishlist' : 'Save for Later'}</span>
              </button>

              <button
                onClick={onShowSimilarProperties}
                className="py-3 px-2 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <Search className="w-4 h-4 text-sky-600" />
                <span>Similar Properties</span>
              </button>
            </div>
          </div>

          {/* 3. REQUEST RATING SECTION */}
          <form onSubmit={handleSubmitReview} className="pt-2 border-t border-slate-100 space-y-4">
            {/* Verified viewing badge & check */}
            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-emerald-900 text-xs">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-[11px] leading-snug">
                <strong>Verified In-Person Review</strong>: Only users with completed verified viewings may submit a verified viewing review.
              </p>
            </div>

            {/* Rating 1: Rate the property */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2 text-center">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-800">
                  Rate the property
                </label>
                <span className="text-[11px] font-bold text-amber-600">
                  {ratingLabels[hoverPropertyRating || propertyRating]}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setPropertyRating(star)}
                    onMouseEnter={() => setHoverPropertyRating(star)}
                    onMouseLeave={() => setHoverPropertyRating(0)}
                    className="p-1 hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= (hoverPropertyRating || propertyRating)
                          ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Rating 2: Rate your viewing experience */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2 text-center">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-800">
                  Rate your viewing experience
                </label>
                <span className="text-[11px] font-bold text-sky-600">
                  {ratingLabels[hoverExperienceRating || experienceRating]}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setExperienceRating(star)}
                    onMouseEnter={() => setHoverExperienceRating(star)}
                    onMouseLeave={() => setHoverExperienceRating(0)}
                    className="p-1 hover:scale-110 active:scale-95 transition-transform cursor-pointer"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= (hoverExperienceRating || experienceRating)
                          ? 'fill-sky-400 text-sky-400 drop-shadow-xs'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Comment */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Optional comment
              </label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the natural lighting, water pressure, unit cleanliness, or host punctuality?"
                className="w-full p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-900"
              />
            </div>

            {/* Review Submit Button */}
            {!reviewSubmitted ? (
              <button
                type="submit"
                disabled={!isVerifiedCompleted}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:bg-slate-300 disabled:text-slate-500"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Submit Verified Review</span>
              </button>
            ) : (
              <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-2xl text-center space-y-1">
                <p className="text-xs font-bold text-emerald-800">
                  ✓ Verified Review Published!
                </p>
                <p className="text-[10px] text-emerald-600">
                  Thank you for keeping Roomee Nairobi verified and trustworthy.
                </p>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
