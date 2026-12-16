import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Star,
  Calendar,
  Eye,
  Clock,
  Award,
  Home,
  MessageSquare,
  Zap,
  Share2,
  Check,
  MapPin,
  Users,
  BedDouble,
  CalendarDays,
  ArrowRight,
  KeyRound,
  Compass,
  Wallet,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { PublicTrustProfile } from '../../types/trustProfile.ts';
import { TrustProfilesDb } from '../../data/trustProfilesDb.ts';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { ReviewItem } from '../../types/reviews.ts';
import { ReviewCard } from '../reviews/ReviewCard.tsx';
import { WriteReviewModal } from '../reviews/WriteReviewModal.tsx';
import { getActiveBnbListingsForHost } from '../../utils/hostListings.ts';
import { findFirstAvailableRange } from '../../data/bnbBookingsDb.ts';
import { VerifiedHostBadge } from '../common/VerifiedHostBadge.tsx';

interface PublicTrustProfileModalProps {
  profileId?: string;
  hostName?: string;
  allProperties?: Property[];
  initialTab?: 'overview' | 'bnb_listings' | 'performance' | 'booking_guide' | 'reviews';
  onClose: () => void;
  onRequestViewing?: () => void;
  onSelectProperty?: (property: Property) => void;
  onBookBnb?: (property: Property) => void;
  onSendMessage?: () => void;
  onToast?: (msg: string) => void;
}

function formatShortIso(iso: string): string {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const PublicTrustProfileModal: React.FC<PublicTrustProfileModalProps> = ({
  profileId = 'ct_james',
  hostName = 'James K.',
  allProperties,
  initialTab = 'overview',
  onClose,
  onRequestViewing,
  onSelectProperty,
  onBookBnb,
  onSendMessage,
  onToast,
}) => {
  const [profile, setProfile] = useState<PublicTrustProfile>(() => {
    return (
      TrustProfilesDb.getProfile(profileId || hostName) ||
      TrustProfilesDb.getAllProfiles()[0]
    );
  });

  const [activeTab, setActiveTab] = useState<
    'overview' | 'bnb_listings' | 'performance' | 'booking_guide' | 'reviews'
  >(initialTab);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [showWriteReviewModal, setShowWriteReviewModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [liveTick, setLiveTick] = useState(0);
  const [modalToast, setModalToast] = useState<string | null>(null);

  const emitToast = (msg: string) => {
    setModalToast(msg);
    onToast?.(msg);
    setTimeout(() => {
      setModalToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const loaded = TrustProfilesDb.getProfile(profileId || hostName);
    if (loaded) {
      setProfile(loaded);
    }
  }, [profileId, hostName]);

  // Subscribe to ReviewsDb and LandlordDb so ratings and active BNB listings stay live
  useEffect(() => {
    const loadHostReviews = () => {
      const all = ReviewsDb.getAllReviews();
      const lowerName = profile.name.toLowerCase();
      const hostReviews = all.filter(
        (r) =>
          (r.targetId === profile.id ||
            r.hostId === profile.id ||
            (r.hostName && r.hostName.toLowerCase().includes(lowerName)) ||
            r.targetName.toLowerCase().includes(lowerName)) &&
          r.status !== 'REMOVED'
      );
      setReviews(hostReviews);
      setLiveTick((t) => t + 1);
    };

    loadHostReviews();
    const unsubReviews = ReviewsDb.subscribe(loadHostReviews);
    const unsubLandlord = LandlordDb.subscribe(() => setLiveTick((t) => t + 1));
    return () => {
      unsubReviews();
      unsubLandlord();
    };
  }, [profile.id, profile.name]);

  const liveHostSummary = useMemo(
    () => ReviewsDb.getHostRatingSummary(profile.id, profile.name),
    [profile.id, profile.name, reviews]
  );

  const displayedRating =
    liveHostSummary.reviewCount > 0 ? liveHostSummary.avgRating : profile.rating;

  const activeBnbListings = useMemo(() => {
    void liveTick;
    return getActiveBnbListingsForHost(profile.id, profile.name, allProperties);
  }, [profile.id, profile.name, allProperties, liveTick]);

  const serviceGuide = profile.serviceGuide || {
    viewingHours: 'Daily, 8:00 AM – 6:30 PM',
    checkInSupport: 'Smart-lock keypad & escorted lobby tour',
    languages: ['English', 'Swahili'],
    meetingProtocol: 'Main estate gate reception with live arrival check',
    escrowRefundWindowHours: 24,
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    onToast?.('Host profile link copied to clipboard');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const renderBnbListingCard = (bnb: Property) => {
    const ratingSummary = ReviewsDb.getBnbRatingSummary(bnb.id);
    const nextRange = findFirstAvailableRange(bnb.id, bnb.minNights || 1);
    const rate = bnb.nightlyRate || bnb.rentMonthly;

    return (
      <div
        key={bnb.id}
        className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0B1220] overflow-hidden shadow-2xs hover:border-[#0F766E] transition-colors flex flex-col sm:flex-row"
      >
        <div
          onClick={() => onSelectProperty?.(bnb)}
          className="relative w-full sm:w-40 h-36 sm:h-auto shrink-0 bg-slate-200 dark:bg-slate-800 cursor-pointer overflow-hidden group"
        >
          <img
            src={bnb.images?.[0]}
            alt={bnb.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-white text-[11px] font-semibold">
            <span>{bnb.neighborhood}</span>
            {bnb.instantBook !== false && (
              <span className="text-teal-300">Instant Book</span>
            )}
          </div>
        </div>

        <div className="flex-1 p-3.5 flex flex-col justify-between gap-2.5 min-w-0">
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {bnb.propertyType || 'Serviced BNB Stay'} · Unit {bnb.unitNumber}
                </div>
                <h4
                  onClick={() => onSelectProperty?.(bnb)}
                  className="text-sm font-bold text-slate-900 dark:text-white truncate cursor-pointer hover:text-[#0F766E] dark:hover:text-teal-300 transition-colors"
                >
                  {bnb.title}
                </h4>
              </div>

              <div className="text-right shrink-0 tabular-nums">
                <span className="text-sm font-bold text-[#0F766E] dark:text-teal-300 block">
                  KSh {rate.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400">/ night</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <BedDouble className="w-3.5 h-3.5 text-slate-400" />
                <span>{bnb.bedrooms === 0 ? 'Studio' : `${bnb.bedrooms} Bed`}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span>Up to {bnb.maxGuests || 2} guests</span>
              </span>
              {ratingSummary.reviewCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-slate-900 dark:text-white">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    <span>{ratingSummary.avgRating.toFixed(1)}</span>
                    <span className="text-slate-400 font-normal">
                      ({ratingSummary.reviewCount})
                    </span>
                  </span>
                </>
              )}
            </div>

            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1 tabular-nums pt-0.5">
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span>
                Next open stay: {formatShortIso(nextRange.checkInDate)} →{' '}
                {formatShortIso(nextRange.checkOutDate)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            {onSelectProperty && (
              <button
                type="button"
                onClick={() => onSelectProperty(bnb)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#172033] hover:border-[#0F766E] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer transition-colors"
              >
                View Details
              </button>
            )}
            {onBookBnb ? (
              <button
                type="button"
                onClick={() => onBookBnb(bnb)}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Book BNB Stay</span>
              </button>
            ) : onSelectProperty ? (
              <button
                type="button"
                onClick={() => onSelectProperty(bnb)}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Open BNB Listing</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col border border-slate-200 dark:border-slate-700 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="shrink-0 z-20 bg-white/95 dark:bg-[#172033]/95 backdrop-blur-md px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs min-w-0">
            <span className="font-bold text-slate-900 dark:text-white truncate">
              Public Host Profile
            </span>
            <span className="text-slate-300 dark:text-slate-600 shrink-0" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
              {profile.roomeeAccreditationNumber}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              title="Share Host Profile"
              aria-label="Share Host Profile"
            >
              {copiedLink ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              title="Close Profile"
              aria-label="Close Host Profile"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {modalToast && (
          <div className="shrink-0 px-4 py-2 bg-[#0F766E] text-white text-xs font-semibold flex items-center gap-2 border-b border-teal-700/60">
            <CheckCircle2 className="w-4 h-4 text-teal-200 shrink-0" />
            <span>{modalToast}</span>
          </div>
        )}

        {/* Dedicated Scrollable Viewport (Hero + Wrapping Tabs + Active Tab Body) */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* Profile Hero Header */}
          <div className="p-4 sm:p-6 bg-gradient-to-b from-slate-50 to-white dark:from-[#0B1220]/80 dark:to-[#172033] border-b border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {/* Host Avatar with Verified Ring */}
              <div className="relative shrink-0 self-start sm:self-center">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl overflow-hidden border-4 border-white dark:border-slate-800 shadow-xl bg-slate-100 dark:bg-slate-800">
                  <img
                    src={profile.avatar}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-white shadow-md">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
              </div>

              {/* Host Identity & Verification Status */}
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {profile.name}
                  </h1>
                  <VerifiedHostBadge user={profile} size="md" showPending />
                  {profile.isOnline && (
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      · Online now
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  {profile.role} · {profile.agencyOrBuilding}
                </p>

                {/* Verification Status Line */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {profile.badges.identityVerified && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Identity Verified</span>
                    </div>
                  )}

                  {profile.badges.propertyHostVerified && (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                      <span>Property Host Verified</span>
                    </div>
                  )}

                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    Background check: {profile.backgroundCheckStatus}
                  </span>
                </div>
              </div>
            </div>

            {/* Core Metrics Ribbon */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <div className="p-3 bg-white dark:bg-[#0B1220] rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-center space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-amber-500 font-bold text-lg font-mono tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  <span>{displayedRating.toFixed(1)}</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Host Rating ({liveHostSummary.reviewCount > 0 ? liveHostSummary.reviewCount : profile.viewingsCount})
                </span>
              </div>

              <div className="p-3 bg-white dark:bg-[#0B1220] rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-center space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-[#0F766E] dark:text-teal-300 font-bold text-lg font-mono tabular-nums">
                  <Home className="w-4 h-4" />
                  <span>{activeBnbListings.length}</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Active BNB Listings
                </span>
              </div>

              <div className="p-3 bg-white dark:bg-[#0B1220] rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-center space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-slate-900 dark:text-white font-bold text-lg font-mono tabular-nums">
                  <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>{profile.viewingsCount}</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Hosted Stays &amp; Tours
                </span>
              </div>

              <div className="p-3 bg-white dark:bg-[#0B1220] rounded-2xl border border-slate-200/80 dark:border-slate-700/80 text-center space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-slate-900 dark:text-white font-bold text-lg font-mono tabular-nums">
                  <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{profile.memberSince}</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Host Since
                </span>
              </div>
            </div>
          </div>

          {/* Single-Row Underline Navigation Tabs (Clean 44px mobile touch targets, zero pill wrapping) */}
          <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#172033]/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'bnb_listings', label: `BNBs (${activeBnbListings.length})` },
              { id: 'reviews', label: `Reviews (${reviews.length})` },
              { id: 'performance', label: 'Reliability' },
              { id: 'booking_guide', label: 'Booking & Guide' },
            ].map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`relative min-h-[44px] py-2.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 -mb-px ${
                    isSelected
                      ? 'border-[#0F766E] dark:border-teal-400 text-[#0F766E] dark:text-teal-300'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content Area */}
          <div className="p-4 sm:p-6 pb-8 space-y-6">
          {/* TAB 1: OVERVIEW (Bio, Verification Status, and All Current Active BNB Listings) */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Host Bio & Service Areas */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  About {profile.name}
                </h3>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {profile.bio}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                      <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                      <span>Areas: {profile.coverageAreas.join(' · ')}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Typical reply in {profile.responseTime}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Speaks {serviceGuide.languages.join(', ')}</span>
                  </div>
                </div>
              </div>

              {/* Verification Status Summary */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Verification Status
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-0.5">
                    <div className="font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Identity Verified</span>
                    </div>
                    <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 pl-5">
                      KYC cleared · {profile.badges.identityVerifiedDate}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 space-y-0.5">
                    <div className="font-bold text-teal-950 dark:text-teal-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                      <span>Host Accredited</span>
                    </div>
                    <p className="text-[11px] text-teal-800/80 dark:text-teal-300/80 pl-5">
                      Verified · {profile.badges.propertyHostVerifiedDate}
                    </p>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-0.5">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>Background: {profile.backgroundCheckStatus}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                      {profile.badges.accreditationAuthority}
                    </p>
                  </div>
                </div>
              </div>

              {/* All Current Active BNB Listings Hosted by This Host */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Current Active BNB Listings ({activeBnbListings.length})
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Bookable nightly stays currently managed by {profile.name}.
                    </p>
                  </div>
                  {activeBnbListings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('bnb_listings')}
                      className="text-xs font-semibold text-[#0F766E] dark:text-teal-300 hover:underline cursor-pointer shrink-0"
                    >
                      View all ({activeBnbListings.length})
                    </button>
                  )}
                </div>

                {activeBnbListings.length > 0 ? (
                  <div className="space-y-3">
                    {activeBnbListings.map((bnb) => renderBnbListingCard(bnb))}
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                    All BNB suites hosted by {profile.name} are currently booked. Check back soon or message the host for upcoming dates.
                  </div>
                )}
              </div>

              {/* Managed Properties / Jurisdictions */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Authorized Estates &amp; Complexes
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {profile.assignedProperties.map((prop) => (
                    <div
                      key={prop.id}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Home className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {prop.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium shrink-0">
                        Verified Access
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DEDICATED ACTIVE BNB LISTINGS */}
          {activeTab === 'bnb_listings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Active BNB Stays by {profile.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Real-time available BNB suites with smart-lock check-in and verified host support.
                  </p>
                </div>
                <span className="text-xs font-bold font-mono text-[#0F766E] dark:text-teal-300 tabular-nums shrink-0">
                  {activeBnbListings.length} live
                </span>
              </div>

              {activeBnbListings.length > 0 ? (
                <div className="space-y-3">
                  {activeBnbListings.map((bnb) => renderBnbListingCard(bnb))}
                </div>
              ) : (
                <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-2">
                  <Home className="w-7 h-7 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    No active BNB listings available right now
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Message {profile.name} directly to ask about upcoming open dates.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PERFORMANCE */}
          {activeTab === 'performance' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-[#0B1220] rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Host Reliability &amp; Response Scorecard
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calculated from {profile.viewingsCount} verified stays and GPS-checked tours since {profile.memberSince}.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                        <Award className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block">
                          Smooth Check-in &amp; Access Rate
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Guests checked in without lock or arrival delays
                        </span>
                      </div>
                    </div>
                    <span className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {profile.performance.successfulViewingsRate}%
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                      style={{ width: `${profile.performance.successfulViewingsRate}%` }}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-400 flex items-center justify-center font-bold">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 dark:text-white block">
                          Acceptance Reliability
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Booking &amp; viewing requests confirmed within SLA
                        </span>
                      </div>
                    </div>
                    <span className="text-xl font-bold font-mono text-sky-700 dark:text-sky-400 tabular-nums">
                      {profile.performance.acceptanceReliabilityRate}%
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full transition-all duration-500"
                      style={{ width: `${profile.performance.acceptanceReliabilityRate}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 bg-white dark:bg-[#0B1220] rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-0.5">
                    <span className="text-base font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {profile.performance.avgResponseTime}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Avg Response Time
                    </span>
                  </div>

                  <div className="p-3 bg-white dark:bg-[#0B1220] rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-0.5">
                    <span className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {profile.performance.punctualityRate}%
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      On-Time Readiness
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: BOOKING & RENTER GUIDE */}
          {activeTab === 'booking_guide' && (
            <div className="space-y-5">
              {/* Viewing Hours & Check-In Logistics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <Clock className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    <span>Viewing &amp; Check-In Hours</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-6">
                    {serviceGuide.viewingHours}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <KeyRound className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    <span>Access &amp; Handover</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-6">
                    {serviceGuide.checkInSupport}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Verified Meeting Point</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-6">
                    {serviceGuide.meetingProtocol}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Host Languages</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-6">
                    {serviceGuide.languages.join(' · ')}
                  </p>
                </div>
              </div>

              {/* Escrow & Arrival Protection Walkthrough */}
              <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200/80 dark:border-teal-800/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E] dark:text-teal-300">
                    <Wallet className="w-4 h-4 shrink-0" />
                    <span>Escrow &amp; Arrival Protection</span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Free reschedule ({serviceGuide.escrowRefundWindowHours}h notice)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-white/90 dark:bg-[#0B1220] border border-teal-200/60 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-[#0F766E] dark:text-teal-300 block">
                      1. Funds Held Safely
                    </span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      Viewing fees and BNB deposits stay in M-Pesa/Card escrow until you arrive at the property.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/90 dark:bg-[#0B1220] border border-teal-200/60 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-[#0F766E] dark:text-teal-300 block">
                      2. Gate Check-In PIN
                    </span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      Confirm meeting {profile.name.split(' ')[0]} at the property gate with your 4-digit check-in code.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white/90 dark:bg-[#0B1220] border border-teal-200/60 dark:border-slate-800 space-y-1">
                    <span className="text-[11px] font-bold text-[#0F766E] dark:text-teal-300 block">
                      3. Tour or Refund Guarantee
                    </span>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      Full instant refund if a unit differs from photos or the host misses your scheduled slot.
                    </p>
                  </div>
                </div>
              </div>

              {/* Coverage Neighborhoods & Quick Shortcuts */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Neighborhoods Served ({profile.coverageAreas.length})
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {profile.coverageAreas.join(' · ')}
                    </p>
                  </div>
                  {activeBnbListings.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('bnb_listings')}
                      className="min-h-[38px] px-3 rounded-xl bg-[#0F766E]/10 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300 text-xs font-bold hover:bg-[#0F766E]/15 transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <span>Browse {activeBnbListings.length} BNBs</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {onRequestViewing && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestViewing();
                    }}
                    className="w-full min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] bg-slate-50 dark:bg-[#172033] text-slate-900 dark:text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <span>Schedule Escorted Tour with {profile.name.split(' ')[0]}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: REVIEWS */}
          {activeTab === 'reviews' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Verified Guest &amp; Host Reviews ({reviews.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Feedback from confirmed BNB stays and escorted viewings.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowWriteReviewModal(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Write Review
                </button>
              </div>

              {reviews.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 dark:bg-[#0B1220] rounded-2xl border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  No public reviews logged yet for {profile.name}.
                </div>
              ) : (
                <div className="space-y-3">
                  {reviews.map((r) => (
                    <ReviewCard
                      key={r.id}
                      review={r}
                      onToast={(msg) => emitToast(msg)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Docked Bottom Action Footer (Never overlaps scrollable cards) */}
        <div className="shrink-0 bg-white/95 dark:bg-[#172033]/95 backdrop-blur-md px-4 sm:px-5 py-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 z-20">
          <button
            type="button"
            onClick={() => {
              if (onSendMessage) {
                onClose();
                onSendMessage();
              } else {
                onToast?.(`Direct message opened with ${profile.name}`);
              }
            }}
            className="flex-1 min-h-[44px] py-2.5 px-4 rounded-2xl border-2 border-slate-300 dark:border-slate-700 hover:border-[#0F766E] bg-white dark:bg-[#0B1220] text-slate-900 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>Message {profile.name.split(' ')[0]}</span>
          </button>

          {activeBnbListings.length > 0 && onBookBnb ? (
            <button
              type="button"
              onClick={() => onBookBnb(activeBnbListings[0])}
              className="flex-2 min-h-[44px] py-2.5 px-4 rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-98 cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-amber-300" />
              <span>Book Host BNB ({activeBnbListings.length} Available)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (onRequestViewing) {
                  onClose();
                  onRequestViewing();
                } else {
                  onToast?.(`Viewing dispatch initiated with ${profile.name}`);
                }
              }}
              className="flex-2 min-h-[44px] py-2.5 px-4 rounded-2xl bg-slate-900 dark:bg-[#0F766E] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-98 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span>Request Instant Viewing</span>
            </button>
          )}
        </div>
      </div>

      {/* Write Review Modal */}
      {showWriteReviewModal && (
        <WriteReviewModal
          initialCategory="HOST"
          defaultTargetId={profile.id}
          defaultTargetName={`${profile.name} (Property Host)`}
          onClose={() => setShowWriteReviewModal(false)}
          onSuccess={() => {
            setShowWriteReviewModal(false);
            emitToast('Thank you! Your review has been published.');
          }}
        />
      )}
    </div>
  );
};
