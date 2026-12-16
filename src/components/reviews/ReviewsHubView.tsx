import React, { useState, useEffect } from 'react';
import {
  Star,
  CheckCircle2,
  ShieldCheck,
  Plus,
  Filter,
  Search,
  Building2,
  Users,
  Award,
  Sparkles,
  Lock,
  ChevronDown,
  X
} from 'lucide-react';
import { ReviewCategory, ReviewItem } from '../../types/reviews.ts';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import { ReviewCard } from './ReviewCard.tsx';
import { WriteReviewModal } from './WriteReviewModal.tsx';

interface ReviewsHubViewProps {
  initialCategory?: 'ALL' | ReviewCategory;
  targetId?: string;
  targetName?: string;
  currentUserRole?: 'hunter' | 'landlord' | 'host' | 'agent' | 'admin' | 'guest';
  onToast: (msg: string) => void;
  onClose?: () => void;
}

const CATEGORIES: ('ALL' | ReviewCategory)[] = [
  'ALL',
  'BNB STAY',
  'PROPERTY',
  'HOST',
  'LANDLORD',
  'AGENT',
  'VIEWING EXPERIENCE',
];

export const ReviewsHubView: React.FC<ReviewsHubViewProps> = ({
  initialCategory = 'ALL',
  targetId,
  targetName,
  currentUserRole = 'hunter',
  onToast,
  onClose,
}) => {
  const [reviews, setReviews] = useState<ReviewItem[]>(() => ReviewsDb.getAllReviews());
  const [activeCategory, setActiveCategory] = useState<'ALL' | ReviewCategory>(initialCategory);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'helpful'>('newest');

  useEffect(() => {
    const unsub = ReviewsDb.subscribe(() => {
      setReviews(ReviewsDb.getAllReviews());
    });
    return () => unsub();
  }, []);

  // Filter reviews
  const filteredReviews = reviews
    .filter((r) => {
      if (targetId && r.targetId !== targetId) return false;
      if (activeCategory !== 'ALL' && r.category !== activeCategory) return false;
      if (onlyVerified && !r.isVerifiedViewing) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.content.toLowerCase().includes(q) ||
          r.authorName.toLowerCase().includes(q) ||
          r.targetName.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'highest') return b.rating - a.rating;
      if (sortBy === 'helpful') return b.helpfulCount - a.helpfulCount;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const verifiedCount = reviews.filter((r) => r.isVerifiedViewing).length;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <div className="space-y-4">
      
      {/* Top Banner & Trust Score Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {targetName ? `${targetName} Reviews` : 'Roomee Verified Reviews'}
              </h2>
              <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Tamper-Proof Ledger</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Transparent feedback verified by physical viewing and escrow agreements
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => setShowWriteModal(true)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Write a Review</span>
            </button>

            {onClose && (
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Close Reviews"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Rating Overview Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
              <Star className="w-5 h-5 fill-slate-950" />
            </div>
            <div>
              <span className="text-base font-bold text-slate-900 font-mono">{avgRating}</span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-mono">
                Average Score
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-base font-bold text-emerald-950 font-mono">
                {verifiedCount} ({Math.round((verifiedCount / reviews.length) * 100)}%)
              </span>
              <span className="text-[10px] text-emerald-700 uppercase tracking-wider block font-mono font-bold">
                ✓ Verified Viewings
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold">
              <Users className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <span className="text-base font-bold text-slate-900 font-mono">{reviews.length}</span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-mono">
                Total Reviews
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-700 text-white flex items-center justify-center font-bold">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-purple-950 block">Tamper-Proof</span>
              <span className="text-[10px] text-purple-700 block leading-tight">
                Hosts cannot delete reviews
              </span>
            </div>
          </div>
        </div>

        {/* Category Filter Pills (5 required categories) */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
              Review Category
            </span>
            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={onlyVerified}
                onChange={(e) => setOnlyVerified(e.target.checked)}
                className="w-3.5 h-3.5 text-emerald-600 rounded accent-emerald-600"
              />
              <span className="text-emerald-700 font-mono font-bold">✓ Verified Viewings Only</span>
            </label>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none font-mono text-xs font-bold">
            {CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat;
              const count =
                cat === 'ALL'
                  ? reviews.length
                  : reviews.filter((r) => r.category === cat).length;

              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors border flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search reviews by keyword, author, or subject..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:outline-hidden focus:border-[#0F766E]"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400 font-mono text-[11px]">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="h-8 px-2.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 text-xs focus:outline-hidden cursor-pointer"
            >
              <option value="newest">Most Recent</option>
              <option value="highest">Highest Rating</option>
              <option value="helpful">Most Helpful</option>
            </select>
          </div>
        </div>

      </div>

      {/* Reviews List */}
      <div className="space-y-3">
        {filteredReviews.map((review) => (
          <ReviewCard
            key={review.id}
            review={review}
            currentUserRole={currentUserRole}
            onToast={onToast}
          />
        ))}

        {filteredReviews.length === 0 && (
          <div className="bg-white rounded-3xl p-10 text-center text-slate-400 space-y-2 border border-slate-200">
            <Star className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-bold text-slate-700">No reviews found matching your filter</p>
            <p className="text-[11px] text-slate-400">Be the first to share an authentic review</p>
            <button
              onClick={() => setShowWriteModal(true)}
              className="mt-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              Write First Review
            </button>
          </div>
        )}
      </div>

      {/* Write Review Modal */}
      {showWriteModal && (
        <WriteReviewModal
          initialCategory={activeCategory !== 'ALL' ? activeCategory : 'PROPERTY'}
          defaultTargetId={targetId || 'bld_sunrise_apt'}
          defaultTargetName={targetName || 'Sunrise Apartments'}
          onClose={() => setShowWriteModal(false)}
          onSuccess={() => onToast('Review published to Roomee ledger!')}
        />
      )}

    </div>
  );
};
