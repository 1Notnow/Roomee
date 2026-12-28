import React, { useState, useRef, useEffect } from 'react';
import { Property } from '../../types/index.ts';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { HostContactModal } from './HostContactModal.tsx';
import { InstantViewingConfirmationModal } from './InstantViewingConfirmationModal.tsx';
import { PropertyCalendarBookingPanel } from './PropertyCalendarBookingPanel.tsx';
import { BnbAvailabilityCalendar } from './BnbAvailabilityCalendar.tsx';
import { BnbReviewsSection } from '../reviews/BnbReviewsSection.tsx';
import { CaretakerAvailabilityDb, toDateIso } from '../../data/caretakerAvailabilityDb.ts';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import {
  calculateBnbPricing,
  findFirstAvailableRange,
} from '../../data/bnbBookingsDb.ts';
import { 
  ArrowLeft, 
  Share2, 
  Heart, 
  Check, 
  MapPin, 
  BedDouble, 
  Bath, 
  Car, 
  Maximize2, 
  ChevronDown, 
  ChevronUp, 
  Wifi, 
  Droplet, 
  ShieldCheck, 
  Camera, 
  Sun, 
  ArrowUpDown, 
  Zap, 
  Dumbbell, 
  Waves, 
  Star, 
  MessageSquare, 
  Phone, 
  Bus, 
  GraduationCap, 
  Building2, 
  ShoppingBag, 
  Lock, 
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  UserCheck,
  Video,
  Film,
  QrCode,
  Scale,
  Compass,
  Users,
  KeyRound,
  CalendarDays,
  UtensilsCrossed,
  Laptop,
  Shirt,
  Tv,
  PawPrint,
  Store,
  Layers,
  TrendingUp,
  Box,
  Ruler,
} from 'lucide-react';
import {
  isCommercialProperty,
  getCommercialShortBadge,
  getListingUnitLabel,
  getPriceSuffix,
} from '../../utils/propertyLabels.ts';
import { formatAvailabilityFreshness, classifyVacancyFreshness } from '../../types/landlord.ts';
import { LandlordDb } from '../../data/landlordDb.ts';
import { PublicTrustProfileModal } from '../trust/PublicTrustProfileModal.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { PropertyVideoPlayer } from './PropertyVideoPlayer.tsx';
import { PropertyQrModal } from './PropertyQrModal.tsx';
import { VirtualTour360Modal, EmbeddedVirtualTour360 } from './VirtualTour360Modal.tsx';
import { FloorPlan3DViewer, FloorPlan3DModal } from './FloorPlan3DViewer.tsx';
import { VirtualTourBookingModal } from './VirtualTourBookingModal.tsx';
import { generatePropertyFloorPlan } from '../../utils/floorPlanGenerator.ts';
import { buildUniquePropertyQrId } from '../../utils/propertyQrPass.ts';
import { getActiveBnbListingsForHost } from '../../utils/hostListings.ts';
import { TrustProfilesDb } from '../../data/trustProfilesDb.ts';
import { VerifiedHostBadge } from '../common/VerifiedHostBadge.tsx';
import { SharePropertyModal } from './SharePropertyModal.tsx';
import {
  buildPropertyShareUrl,
  copyTextToClipboard,
  sharePropertyViaWebShare,
} from '../../utils/propertyShare.ts';
import { PromotionsDb } from '../../data/promotionsDb.ts';
import { promotionClient } from '../../services/promotionClient.ts';

interface PropertyDetailSheetProps {
  property: Property;
  allProperties?: Property[];
  onSwitchProperty?: (property: Property) => void;
  onClose: () => void;
  onRequestInstantViewing: (property: Property, requestRecord?: ViewingRequestRecord) => void;
  onBookBnb?: (
    property: Property,
    dates?: { checkInDate?: string; checkOutDate?: string }
  ) => void;
  onToggleFavorite?: (id: string) => void;
  isFavorite?: boolean;
  isCompared?: boolean;
  compareCount?: number;
  onToggleCompare?: (property: Property) => void;
  onOpenComparisonDrawer?: () => void;
  initialAction?: 'schedule' | 'contact' | null;
}

export const PropertyDetailSheet: React.FC<PropertyDetailSheetProps> = ({
  property,
  allProperties,
  onSwitchProperty,
  onClose,
  onRequestInstantViewing,
  onBookBnb,
  onToggleFavorite,
  isFavorite = false,
  isCompared = false,
  compareCount = 0,
  onToggleCompare,
  onOpenComparisonDrawer,
  initialAction = null,
}) => {
  const { isDark } = useTheme();
  // Gallery state
  const [mediaTab, setMediaTab] = useState<'photos' | 'floorplan3d' | 'video' | '360'>('photos');
  const [currentImgIndex, setCurrentImgIndex] = useState(0);
  const [favorite, setFavorite] = useState(isFavorite);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [shareToastMsg, setShareToastMsg] = useState<string | null>(null);
  const [showShareFallbackModal, setShowShareFallbackModal] = useState(false);

  // Modals & Calendar toggle state
  const [isCalendarOpen, setIsCalendarOpen] = useState(property.mode === 'bnb');
  const [bnbDates, setBnbDates] = useState<{ checkInDate: string; checkOutDate: string }>(() =>
    property.mode === 'bnb'
      ? findFirstAvailableRange(property.id, property.minNights || 1)
      : { checkInDate: '', checkOutDate: '' }
  );
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [showTrustProfileModal, setShowTrustProfileModal] = useState(false);
  const [showQrPassModal, setShowQrPassModal] = useState(false);
  const [show360Modal, setShow360Modal] = useState(false);
  const [show3DPlanModal, setShow3DPlanModal] = useState(false);
  const [focused3DRoomId, setFocused3DRoomId] = useState<string | null>(null);
  const [showVirtualTourModal, setShowVirtualTourModal] = useState(false);
  const [hostContactMode, setHostContactMode] = useState<'chat' | 'call' | null>(null);
  const [reviewToast, setReviewToast] = useState<string | null>(null);
  const calendarSectionRef = useRef<HTMLDivElement>(null);
  const reviewsSectionRef = useRef<HTMLDivElement>(null);

  const floorPlanBlueprint = React.useMemo(
    () => generatePropertyFloorPlan(property),
    [property]
  );

  const isReservedOrOccupied =
    property.status === 'reserved' ||
    property.status === 'occupied' ||
    property.availability_status === 'RESERVED' ||
    property.availability_status === 'OCCUPIED';

  const bnbPricingPreview = React.useMemo(() => {
    if (property.mode !== 'bnb' || !bnbDates.checkInDate || !bnbDates.checkOutDate) {
      return null;
    }
    return calculateBnbPricing(property, bnbDates.checkInDate, bnbDates.checkOutDate);
  }, [property, bnbDates]);

  const formatShortDate = (iso: string) => {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
    const dt = new Date(y, (m || 1) - 1, d || 1);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const [availabilityTick, setAvailabilityTick] = useState(0);
  const [reviewsTick, setReviewsTick] = useState(0);
  useEffect(() => {
    const unsubAvail = CaretakerAvailabilityDb.subscribe(() => {
      setAvailabilityTick((t) => t + 1);
    });
    const unsubRev = ReviewsDb.subscribe(() => {
      setReviewsTick((t) => t + 1);
    });
    return () => {
      unsubAvail();
      unsubRev();
    };
  }, []);

  // Record session-deduplicated listing view event for active campaigns
  useEffect(() => {
    const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
    if (activePromo) {
      void promotionClient.recordAnalyticsEvent({
        campaignId: activePromo.id,
        listingId: property.id,
        eventType: 'LISTING_VIEW',
        surface: 'DIRECT',
      });
    }
  }, [property.id]);

  // Gallery images (high quality interior & exterior angles)
  const galleryImages = [
    property.images[0] || '/src/assets/images/scandi_studio_apartment_1791131381057.jpg',
    '/src/assets/images/loft_downtown_apartment_1791131368216.jpg',
    '/src/assets/images/brick_warehouse_flat_1791131393790.jpg',
    '/src/assets/images/penthouse_skyline_suite_1791131407902.jpg',
    'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
  ];

  // Track scroll on gallery to update image counter
  const galleryScrollRef = useRef<HTMLDivElement>(null);
  const handleGalleryScroll = () => {
    if (!galleryScrollRef.current) return;
    const container = galleryScrollRef.current;
    const scrollPos = container.scrollLeft;
    const width = container.clientWidth;
    const newIndex = Math.round(scrollPos / width);
    if (newIndex !== currentImgIndex && newIndex >= 0 && newIndex < galleryImages.length) {
      setCurrentImgIndex(newIndex);
    }
  };

  const showTransientShareToast = (message: string) => {
    setShareToastMsg(message);
    setTimeout(() => setShareToastMsg(null), 2400);
  };

  const handleShare = async () => {
    const outcome = await sharePropertyViaWebShare(property);
    if (outcome === 'shared') {
      showTransientShareToast('Listing link shared!');
      return;
    }
    if (outcome === 'aborted') {
      return;
    }

    const copied = await copyTextToClipboard(buildPropertyShareUrl(property));
    if (copied) {
      showTransientShareToast('Link copied — choose a messaging app or paste to share');
    }
    setShowShareFallbackModal(true);
  };

  const handleFavoriteToggle = () => {
    const nextFav = !favorite;
    setFavorite(nextFav);
    if (nextFav) {
      const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
      if (activePromo) {
        void promotionClient.recordAnalyticsEvent({
          campaignId: activePromo.id,
          listingId: property.id,
          eventType: 'FAVORITE_SAVE',
          surface: 'DIRECT',
        });
      }
    }
    if (onToggleFavorite) onToggleFavorite(property.id);
  };

  // Format unit distance
  const distanceFormatted = property.distanceKm
    ? `${property.distanceKm} km away`
    : `${(property.distanceMiles * 1.6).toFixed(1)} km away`;

  // Synced caretaker/host metadata for this property
  const hostProfileRecord = TrustProfilesDb.getProfile(
    property.caretaker?.id || property.caretaker?.name || 'ct_james'
  );
  const hostInfo = {
    id: property.caretaker?.id || 'ct_james',
    name: property.caretaker?.name || 'James K.',
    role: property.caretaker?.role || 'Verified Caretaker',
    rating: property.caretaker?.rating || 4.8,
    completedViewings: property.caretaker?.reviewsCount || 124,
    avatar:
      property.caretaker?.avatar ||
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
    phone: property.caretaker?.phone,
    verificationStatus:
      property.caretaker?.verificationStatus ||
      hostProfileRecord?.verificationStatus,
    badges: hostProfileRecord?.badges,
  };

  const todayIso = toDateIso(new Date());
  const todayOpenSlots = React.useMemo(
    () =>
      CaretakerAvailabilityDb.getOpenSlotCountForDay(
        todayIso,
        property.id,
        hostInfo.name
      ),
    [todayIso, property.id, hostInfo.name, availabilityTick]
  );

  const openAndScrollToCalendar = () => {
    setIsCalendarOpen(true);
    setTimeout(() => {
      calendarSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    if (initialAction === 'schedule') {
      openAndScrollToCalendar();
    } else if (initialAction === 'contact') {
      setHostContactMode('chat');
    }
  }, [initialAction, property.id]);

  const bnbRatingSummary = React.useMemo(
    () => (property.mode === 'bnb' ? ReviewsDb.getBnbRatingSummary(property.id) : null),
    [property.mode, property.id, reviewsTick]
  );

  const liveHostSummary = React.useMemo(
    () => ReviewsDb.getHostRatingSummary(hostInfo.id, hostInfo.name),
    [hostInfo.id, hostInfo.name, reviewsTick]
  );

  const displayHostRating =
    liveHostSummary.reviewCount > 0 ? liveHostSummary.avgRating : hostInfo.rating;

  const hostActiveBnbCount = React.useMemo(
    () => getActiveBnbListingsForHost(hostInfo.id, hostInfo.name, allProperties).length,
    [hostInfo.id, hostInfo.name, allProperties]
  );

  const renderAmenityIcon = (label: string) => {
    const lower = label.toLowerCase();
    const cls = 'w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0';
    if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('fiber') || lower.includes('internet')) {
      return <Wifi className={cls} />;
    }
    if (lower.includes('kitchen')) return <UtensilsCrossed className={cls} />;
    if (lower.includes('workspace') || lower.includes('desk')) return <Laptop className={cls} />;
    if (lower.includes('self check-in') || lower.includes('keyless') || lower.includes('smart lock') || lower.includes('gate access')) {
      return <KeyRound className={cls} />;
    }
    if (lower.includes('washer') || lower.includes('w/d') || lower.includes('laundry')) {
      return <Shirt className={cls} />;
    }
    if (lower.includes('tv')) return <Tv className={cls} />;
    if (lower.includes('parking') || lower.includes('driveway')) return <Car className={cls} />;
    if (lower.includes('water') || lower.includes('borehole') || lower.includes('shower')) {
      return <Droplet className={cls} />;
    }
    if (lower.includes('cctv')) return <Camera className={cls} />;
    if (lower.includes('security') || lower.includes('guard') || lower.includes('gate')) {
      return <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    }
    if (lower.includes('balcony') || lower.includes('garden') || lower.includes('terrace')) {
      return <Sun className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />;
    }
    if (lower.includes('lift') || lower.includes('elevator')) return <ArrowUpDown className={cls} />;
    if (lower.includes('generator') || lower.includes('power') || lower.includes('solar')) {
      return <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />;
    }
    if (lower.includes('gym') || lower.includes('fitness')) return <Dumbbell className={cls} />;
    if (lower.includes('pool')) return <Waves className={cls} />;
    if (lower.includes('pet')) return <PawPrint className={cls} />;
    return <Check className={cls} />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-end md:items-center justify-center animate-fade-in select-none md:p-4">
      <div className="w-full sm:max-w-2xl lg:max-w-3xl roomee-glass-modal text-slate-900 dark:text-slate-100 h-full md:h-[min(92vh,880px)] md:rounded-3xl flex flex-col overflow-hidden animate-slide-up md:animate-scale-in relative transition-colors">
        {/* 1. TOP: FULL-WIDTH MEDIA CONTAINER (PHOTOS & VIDEO TOUR TABS) */}
        <div className="relative w-full h-64 xs:h-72 sm:h-80 md:h-96 bg-slate-900 shrink-0 overflow-hidden">
          {/* Photo Gallery (Preserved state, hidden when in video mode) */}
          <div
            ref={galleryScrollRef}
            onScroll={handleGalleryScroll}
            className={`w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth ${
              mediaTab === 'photos' ? 'flex' : 'hidden'
            }`}
          >
            {galleryImages.map((src, idx) => (
              <div
                key={idx}
                className="w-full h-full shrink-0 snap-center relative bg-slate-900"
              >
                <img
                  src={src}
                  alt={`${property.title} - Photo ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30 pointer-events-none" />
              </div>
            ))}
          </div>

          {/* Video Tour Player (Active when in video mode) */}
          {mediaTab === 'video' && (
            <div className="w-full h-full">
              <PropertyVideoPlayer
                videoUrl={property.videoUrl || property.video?.url}
                videoData={property.video}
                thumbnailUrl={property.videoThumbnail || property.video?.thumbnailUrl || galleryImages[0]}
                title={property.title}
              />
            </div>
          )}

          {/* Interactive 3D Floor Plan Viewer (Active when in floorplan3d mode) */}
          {mediaTab === 'floorplan3d' && (
            <div className="w-full h-full">
              <FloorPlan3DViewer
                property={property}
                compact
                onExpandFull={() => {
                  setFocused3DRoomId(null);
                  setShow3DPlanModal(true);
                }}
              />
            </div>
          )}

          {/* 360-Degree Three.js Panorama Viewer (Active when in 360 mode) */}
          {mediaTab === '360' && (
            <div className="w-full h-full">
              <EmbeddedVirtualTour360
                property={property}
                onExpandFullTour={() => setShow360Modal(true)}
              />
            </div>
          )}

          {/* Top Floating Header: Back, Media Tabs Switcher, Share/Favorite */}
          <div className="absolute top-3 sm:top-4 inset-x-3 sm:inset-x-4 flex items-center justify-between gap-1.5 z-20 pointer-events-none">
            {/* Back Button */}
            <button
              onClick={onClose}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md pointer-events-auto shrink-0"
              title="Back"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            {/* Media Mode Tabs: Photos vs 3D Plan vs 360° vs Video */}
            <div className="flex items-center p-0.5 sm:p-1 rounded-full bg-black/75 border border-white/15 shadow-xl pointer-events-auto min-w-0">
              <button
                type="button"
                onClick={() => setMediaTab('photos')}
                className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mediaTab === 'photos'
                    ? 'bg-white text-slate-900 shadow-md font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="sm:hidden">{galleryImages.length}</span>
                <span className="hidden sm:inline">Photos ({galleryImages.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setMediaTab('floorplan3d')}
                className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mediaTab === 'floorplan3d'
                    ? 'bg-[#0F766E] text-white shadow-md font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-teal-300 shrink-0" />
                <span>3D</span>
              </button>

              <button
                type="button"
                onClick={() => setMediaTab('360')}
                className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mediaTab === '360'
                    ? 'bg-teal-600 text-white shadow-md font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-teal-300 shrink-0" />
                <span>360°</span>
              </button>

              <button
                type="button"
                onClick={() => setMediaTab('video')}
                className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  mediaTab === 'video'
                    ? 'bg-emerald-600 text-white shadow-md font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Film className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-400 shrink-0" />
                <span>Video</span>
              </button>
            </div>

            {/* Right Buttons: Compare, Property QR, Share & Favorite */}
            <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto shrink-0">
              {onToggleCompare && (
                <button
                  type="button"
                  onClick={() => onToggleCompare(property)}
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full backdrop-blur-md flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md ${
                    isCompared
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-black/55 hover:bg-black/75 text-white'
                  }`}
                  title={isCompared ? 'Remove from Comparison' : 'Add to Side-by-Side Comparison'}
                  aria-label="Toggle property comparison"
                >
                  <Scale className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowQrPassModal(true)}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md"
                title="Property Caretaker & Emergency QR Code"
                aria-label="Open Property QR Code Pass"
              >
                <QrCode className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-300" />
              </button>

              <button
                onClick={handleShare}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md"
                title="Share Property"
                aria-label="Share Property"
              >
                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              <button
                onClick={handleFavoriteToggle}
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md"
                title="Save Property"
                aria-label="Save Property"
              >
                <Heart
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors ${
                    favorite ? 'fill-rose-500 text-rose-500' : 'text-white'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Photo Mode Overlays (Only visible when viewing photos) */}
          {mediaTab === 'photos' && (
            <>
              {/* Bottom Overlay: Image Counter */}
              <div className="absolute bottom-3 right-4 z-20 pointer-events-none">
                <div className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white font-mono text-[11px] font-bold tracking-wider shadow-sm flex items-center gap-1.5">
                  <span>{currentImgIndex + 1}</span>
                  <span className="opacity-50">/</span>
                  <span>{galleryImages.length}</span>
                </div>
              </div>

              {/* Swipe indicator dots */}
              <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1.5 pointer-events-none">
                {galleryImages.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      currentImgIndex === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          {/* Share notification toast */}
          {shareToastMsg && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-slate-900 text-white text-xs px-3.5 py-1.5 rounded-full shadow-lg border border-slate-700 animate-fade-in font-medium whitespace-nowrap max-w-[90vw] truncate">
              {shareToastMsg}
            </div>
          )}
        </div>

        {/* SCROLLABLE MAIN DETAILS */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 no-scrollbar pb-32">
          {/* 2. PROPERTY HEADER */}
          <div className="space-y-2.5">
            {/* Top row: Verified badge & Vacant Now badge */}
            <div className="flex items-start sm:items-center justify-between flex-wrap gap-2">
              {/* Verified badge or Unverified Status */}
              {(() => {
                const publicVerif = LandlordDb.getPublicPropertyVerificationDisplay(property.id);
                const isVerified = property.isVerified ?? publicVerif.isVerified;
                if (isVerified) {
                  return (
                    <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold shadow-2xs">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                      <span>Verified Property</span>
                      {publicVerif.badgeCertificateId && (
                        <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">({publicVerif.badgeCertificateId})</span>
                      )}
                    </div>
                  );
                }
                return (
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium">
                    <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Verification Pending</span>
                  </div>
                );
              })()}

              {/* Roomee Vacancy Freshness Status & Categories */}
              {(() => {
                const effectiveUpdatedAt = property.availability_confirmed_at || property.availability_updated_at || new Date(Date.now() - 35 * 60 * 1000).toISOString();
                const fresh = classifyVacancyFreshness(effectiveUpdatedAt);
                
                if (property.status === 'reserved' || property.availability_status === 'RESERVED') {
                  return (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold tracking-wide shadow-2xs">
                      <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>RESERVED (LOCKED HOLD)</span>
                    </div>
                  );
                }

                if (fresh.isStale) {
                  return (
                    <div className="flex flex-col items-end gap-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200 text-[11px] font-bold tracking-wide">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        <span>UNCONFIRMED VACANCY</span>
                      </div>
                      <span className="text-[10px] font-mono text-rose-700 dark:text-rose-300 font-bold bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                        {fresh.label} · Reconfirmation Required
                      </span>
                    </div>
                  );
                }

                if (fresh.isNeedsConfirmation) {
                  return (
                    <div className="flex flex-col items-end gap-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[11px] font-bold tracking-wide">
                        <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>NEEDS RECONFIRMATION</span>
                      </div>
                      <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300 font-medium">
                        {fresh.label}
                      </span>
                    </div>
                  );
                }

                return (
                  <div className="flex flex-col items-end gap-1">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold tracking-wide shadow-2xs">
                      <span>{property.mode === 'bnb' ? 'AVAILABLE NOW' : 'VACANT NOW'}</span>
                      {fresh.isLive && (
                        <span className="px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[9px] font-mono font-bold">
                          LIVE
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1 bg-emerald-50/80 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      <Clock className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{fresh.label}</span>
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Property Title & Type */}
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-tight">
                {property.propertyType || getListingUnitLabel(property)}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                {property.title}
              </p>
            </div>

            {/* Monthly Rent / Nightly BNB Rate + Share CTA */}
            <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-mono tracking-tight tabular-nums">
                  KSh {(property.mode === 'bnb' ? (property.nightlyRate || property.rentMonthly) : property.rentMonthly).toLocaleString()}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {getPriceSuffix(property) === '/night'
                    ? '/ night'
                    : getPriceSuffix(property) === ''
                    ? 'Guide Price'
                    : '/ month'}
                </span>
                {property.mode === 'bnb' && property.weeklyDiscountPercent ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    {property.weeklyDiscountPercent}% off 7+ nights
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                {property.mode === 'bnb' && bnbRatingSummary && bnbRatingSummary.reviewCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      reviewsSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-800 dark:text-slate-100 hover:text-[#0F766E] dark:hover:text-teal-300 cursor-pointer tabular-nums"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    <span>{bnbRatingSummary.avgRating.toFixed(1)}</span>
                    <span className="text-slate-500 dark:text-slate-400 font-normal">
                      ({bnbRatingSummary.reviewCount})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/70 border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Share listing with friends"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {/* Location & Distance */}
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 pt-0.5 flex-wrap">
              <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
                <MapPin className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
                <span>{property.neighborhood}, {property.city}</span>
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-500 dark:text-slate-400 font-medium tabular-nums">
                {distanceFormatted}
              </span>
            </div>
          </div>

          {/* BNB Stay Rules & Check-in Summary Card */}
          {property.mode === 'bnb' && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/35 border border-teal-200 dark:border-teal-800/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#0F766E] dark:text-teal-300 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>BNB Stay &amp; Self Check-in Details</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#0B1220] border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-300 text-[11px] font-bold">
                  {property.instantBook !== false ? 'Instant Book' : `Min ${property.minNights || 1} nights`}
                </span>
              </div>
              <div className="grid grid-cols-1 xs:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#0B1220] border border-teal-100 dark:border-slate-700/80 min-w-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Max Guests</span>
                  <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1 mt-0.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    <span className="truncate">{property.maxGuests || 2} guests</span>
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#0B1220] border border-teal-100 dark:border-slate-700/80 min-w-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Check-in</span>
                  <span className="font-bold text-slate-900 dark:text-white block mt-0.5 tabular-nums">
                    {property.checkInTime || '2:00 PM'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white dark:bg-[#0B1220] border border-teal-100 dark:border-slate-700/80 min-w-0">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Cleaning Fee</span>
                  <span className="font-bold text-slate-900 dark:text-white font-mono block mt-0.5 tabular-nums">
                    KSh {(property.cleaningFee ?? 1200).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 3. DETAIL CHIPS (Commercial vs Residential) */}
          {isCommercialProperty(property) ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                  <Store className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {getCommercialShortBadge(property)}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">Space Type</span>
                </div>

                <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                  <Building2 className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums truncate max-w-full">
                    {property.commercialSpecs?.deskCapacity
                      ? `${property.commercialSpecs.deskCapacity} Desks`
                      : property.commercialSpecs?.shelfCount
                      ? `${property.commercialSpecs.shelfCount} Shelves`
                      : property.commercialSpecs?.frontageType || 'Retail Unit'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Setup / Frontage
                  </span>
                </div>

                <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                  <Zap className="w-4 h-4 text-amber-500 dark:text-amber-400 mb-1" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-full">
                    {property.commercialSpecs?.powerSupply || 'Standard Grid'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {property.commercialSpecs?.footTraffic
                      ? `${property.commercialSpecs.footTraffic} Foot Traffic`
                      : 'Power Supply'}
                  </span>
                </div>

                <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                  <Maximize2 className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    {property.sqft ? `${Math.round(property.sqft * 0.0929)} m²` : '35 m²'}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {property.sqft ? `${property.sqft} sq ft` : 'Total Area'}
                  </span>
                </div>
              </div>

              {property.commercialSpecs && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/35 border border-teal-200 dark:border-teal-800/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#0F766E] dark:text-teal-300 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 shrink-0" />
                      <span>Commercial Space Specifications</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#0B1220] border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-300 text-[11px] font-bold">
                      {property.commercialSpecs.permitReady ? 'County Permit Ready' : 'Standard Zoning'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 xs:grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#0B1220] border border-teal-100 dark:border-slate-700/80 min-w-0">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Ideal Business Use</span>
                      <span className="font-bold text-slate-900 dark:text-white block mt-0.5">
                        {property.commercialSpecs.targetUse || 'Retail, Services & Office'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#0B1220] border border-teal-100 dark:border-slate-700/80 min-w-0">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Footfall &amp; Visibility</span>
                      <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1 mt-0.5">
                        <TrendingUp className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                        <span>
                          {property.commercialSpecs.footTraffic || 'High'} · {property.commercialSpecs.frontageType || 'Main Access'}
                        </span>
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#0B1220] border border-teal-100 dark:border-slate-700/80 min-w-0">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Lease Term</span>
                      <span className="font-bold text-slate-900 dark:text-white font-mono block mt-0.5 tabular-nums">
                        {property.commercialSpecs.leaseTerm || 'Flexible 6–12 mo'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                <BedDouble className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bed`}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Bedrooms</span>
              </div>

              <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                <Bath className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {property.bathrooms} Bath
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Bathrooms</span>
              </div>

              <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                <Car className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {property.amenities.some((a) => a.toLowerCase().includes('parking')) ? 'Parking' : 'Street'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {property.amenities.some((a) => a.toLowerCase().includes('parking')) ? 'Included' : 'Nearby'}
                </span>
              </div>

              <div className="p-3 rounded-2xl roomee-glass-card flex flex-col items-center justify-center text-center">
                <Maximize2 className="w-4 h-4 text-slate-700 dark:text-teal-400 mb-1" />
                <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                  {property.sqft ? `${Math.round(property.sqft * 0.0929)} m²` : '65 m²'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Total Area</span>
              </div>
            </div>
          )}

          {/* 3A. INTERACTIVE 3D FLOOR PLAN & LIVE VIRTUAL TOUR CARD */}
          <div className="p-4 rounded-2xl roomee-glass-card space-y-3 border border-teal-500/20">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70 text-[#0F766E] dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Box className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Interactive 3D Floor Plan &amp; Virtual Tour</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {floorPlanBlueprint.totalWidth}m × {floorPlanBlueprint.totalDepth}m ({floorPlanBlueprint.totalAreaSqm} m²) · {floorPlanBlueprint.rooms.length} mapped spaces
                  </p>
                </div>
              </div>

              <span className="px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-300 text-[10px] font-bold">
                KSh 0 Virtual Tour
              </span>
            </div>

            {/* Room Breakdown Chips (Click any room to jump into focused 3D view) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {floorPlanBlueprint.rooms.map((rm) => (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => {
                    setFocused3DRoomId(rm.id);
                    setShow3DPlanModal(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B1220]/70 hover:bg-teal-50 dark:hover:bg-teal-950/50 border border-slate-200 dark:border-slate-700 hover:border-[#0F766E] text-left shrink-0 cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 block leading-tight">
                    {rm.shortLabel}
                  </span>
                  <span className="text-[10px] font-mono text-[#0F766E] dark:text-teal-400 block tabular-nums">
                    {rm.dimensionsLabel} · {rm.areaSqm}m²
                  </span>
                </button>
              ))}
            </div>

            {/* Action Triggers: Fullscreen 3D Plan + Book Live Virtual Tour */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setFocused3DRoomId(null);
                  setShow3DPlanModal(true);
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Ruler className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span>Explore 3D Floor Plan</span>
              </button>

              {isReservedOrOccupied ? (
                <div className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-500 text-xs font-semibold flex items-center justify-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Virtual Tours Paused (Reserved)</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowVirtualTourModal(true)}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                >
                  <Video className="w-3.5 h-3.5 shrink-0" />
                  <span>Book Live Virtual Tour</span>
                </button>
              )}
            </div>
          </div>

          {/* 3B. INTERACTIVE BNB AVAILABILITY OR CARETAKER VIEWING CALENDAR */}
          <div ref={calendarSectionRef} className="space-y-3">
            <div className="p-3.5 rounded-2xl roomee-glass-card flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70 text-[#0F766E] dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {property.mode === 'bnb'
                      ? 'BNB Availability & Stay Dates'
                      : 'Caretaker Viewing Calendar'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {property.mode === 'bnb'
                      ? bnbPricingPreview
                        ? `${formatShortDate(bnbDates.checkInDate)} → ${formatShortDate(bnbDates.checkOutDate)} · ${bnbPricingPreview.nights} night${bnbPricingPreview.nights > 1 ? 's' : ''}`
                        : 'Select check-in & check-out dates'
                      : `${hostInfo.name} · ${todayOpenSlots} open slots today`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isCalendarOpen}
                onClick={() => setIsCalendarOpen((prev) => !prev)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer shrink-0 border ${
                  isCalendarOpen
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#0F766E]'
                }`}
              >
                <span>
                  {isCalendarOpen
                    ? 'Hide Calendar'
                    : property.mode === 'bnb'
                    ? 'Pick Dates'
                    : 'Book Slot'}
                </span>
                {isCalendarOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {isCalendarOpen &&
              (property.mode === 'bnb' ? (
                <BnbAvailabilityCalendar
                  property={property}
                  checkInDate={bnbDates.checkInDate}
                  checkOutDate={bnbDates.checkOutDate}
                  onSelectDates={(checkInDate, checkOutDate) =>
                    setBnbDates({ checkInDate, checkOutDate })
                  }
                />
              ) : (
                <PropertyCalendarBookingPanel
                  property={property}
                  caretakerName={hostInfo.name}
                  caretakerPhone={hostInfo.phone}
                />
              ))}
          </div>

          {/* 4. EXPANDABLE PROPERTY DESCRIPTION */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-wide uppercase">
              Description
            </h3>
            <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed">
              {isDescExpanded
                ? property.description +
                  ' Includes floor-to-ceiling double-glazed windows, ample built-in pantry space, premium porcelain tile flooring, and verified water supply backed by dedicated borehole reserve tanks. All electrical points and instant shower pressure pre-tested by Roomee certified caretakers.'
                : property.description}
            </p>
            <button
              type="button"
              onClick={() => setIsDescExpanded(!isDescExpanded)}
              aria-expanded={isDescExpanded}
              className="min-h-[36px] text-xs sm:text-sm font-semibold text-[#0F766E] dark:text-teal-400 hover:text-[#115E59] dark:hover:text-teal-300 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>{isDescExpanded ? 'Show less' : 'Read more'}</span>
              {isDescExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* TRUST & VERIFICATION STATUS (Public sanitized breakdown) */}
          {(() => {
            const publicVerif = LandlordDb.getPublicPropertyVerificationDisplay(property.id);
            const isVerified = property.isVerified ?? publicVerif.isVerified;
            return (
              <div className={`p-3.5 sm:p-4 rounded-2xl border space-y-2 ${
                isVerified 
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100' 
                  : 'bg-slate-50 dark:bg-[#0B1220]/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className={`w-4 h-4 ${isVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`} />
                    <h4 className="text-xs sm:text-sm font-bold">
                      {isVerified ? 'Verified Listing' : 'Verification Pending'}
                    </h4>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                    isVerified 
                      ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700' 
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}>
                    {isVerified ? 'VERIFIED' : 'PENDING'}
                  </span>
                </div>

                {isVerified ? (
                  <p className="text-xs text-emerald-900 dark:text-emerald-200 font-medium leading-relaxed">
                    Ownership, GPS location, photos, and host identity verified.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Under review before verification badge is issued.
                  </p>
                )}
              </div>
            );
          })()}

          {/* 5. AMENITIES (Dynamically rendered from property data with responsive layout) */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
              Amenities &amp; Utilities
            </h3>
            <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
              {(property.amenities.length > 0
                ? property.amenities
                : ['Dedicated Parking', 'Borehole Water 24/7', 'High-Speed Wi-Fi', '24/7 Security']
              ).map((amenity) => (
                <div
                  key={amenity}
                  className="p-2.5 sm:p-3 rounded-xl roomee-glass-card flex items-center gap-2.5 min-w-0"
                >
                  {renderAmenityIcon(amenity)}
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {amenity}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 6. LOCATION (Embedded Map + Privacy Protection) */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wide">
              Location
            </h3>

            {/* Embedded vector radar snippet */}
            <div className="relative w-full h-44 sm:h-52 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/15 bg-slate-100 dark:bg-slate-800 shadow-inner">
              <svg className="w-full h-full object-cover" viewBox="0 0 320 180">
                <rect width="100%" height="100%" fill="#f1f5f9" />
                {/* Parks */}
                <path d="M 10 10 Q 60 30 70 80 T 20 120 Z" fill="#dcfce7" opacity="0.9" />
                <path d="M 220 100 Q 280 120 290 170 T 230 180 Z" fill="#dcfce7" opacity="0.9" />
                {/* Roads */}
                <path d="M 0 60 L 320 60" stroke="#ffffff" strokeWidth="12" />
                <path d="M 0 120 L 320 120" stroke="#ffffff" strokeWidth="14" />
                <path d="M 90 0 L 90 180" stroke="#ffffff" strokeWidth="12" />
                <path d="M 210 0 L 210 180" stroke="#ffffff" strokeWidth="14" />
                {/* Road center dashed */}
                <path d="M 0 120 L 320 120" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4,4" />
                <path d="M 210 0 L 210 180" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4,4" />

                {/* Approximate Radius Circle */}
                <circle cx="160" cy="90" r="45" fill="#38bdf8" fillOpacity="0.18" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="3,3" />
                <circle cx="160" cy="90" r="8" fill="#0284c7" />
                <circle cx="160" cy="90" r="3" fill="#ffffff" />
              </svg>

              {/* Approximate Location Badge */}
              <div className="absolute top-2.5 left-2.5 bg-slate-900/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1 backdrop-blur-xs">
                <MapPin className="w-3 h-3 text-sky-400" />
                <span>{property.neighborhood}</span>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 roomee-glass-card rounded-xl flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>
                Exact door number and access code are shared upon arrival with your host.
              </span>
            </div>
          </div>

          {/* 7. BNB GUEST STAY & HOST EXPERIENCE REVIEWS */}
          {property.mode === 'bnb' && (
            <div ref={reviewsSectionRef}>
              <BnbReviewsSection
                property={property}
                hostInfo={hostInfo}
                onOpenHostProfile={() => setShowTrustProfileModal(true)}
                onReviewSubmitted={(msg) => {
                  setReviewToast(msg);
                  setTimeout(() => setReviewToast(null), 3200);
                }}
              />
            </div>
          )}

          {/* 8. HOST (James K., Verified Host, 4.8, 124 completed viewings) */}
          <div className="p-4 roomee-glass-card rounded-2xl space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div 
                onClick={() => setShowTrustProfileModal(true)}
                className="flex items-center gap-3 cursor-pointer group min-w-0"
              >
                <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-emerald-500 p-0.5 bg-white dark:bg-slate-800 shadow-xs group-hover:scale-105 transition-transform shrink-0">
                  <img
                    src={hostInfo.avatar}
                    alt={hostInfo.name}
                    className="w-full h-full object-cover rounded-full"
                  />
                  <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-teal-300 transition-colors">
                      {hostInfo.name}
                    </h4>
                    <VerifiedHostBadge user={hostInfo} size="sm" showPending />
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums flex-wrap">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{hostInfo.role}</span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center text-amber-600 dark:text-amber-400 font-bold">
                      <Star className="w-3 h-3 fill-current mr-0.5" />
                      {displayHostRating.toFixed(1)}
                    </span>
                    {liveHostSummary.reviewCount > 0 && (
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        ({liveHostSummary.reviewCount} ratings)
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block tabular-nums">
                    {hostInfo.completedViewings} completed {property.mode === 'bnb' ? 'stays & tours' : 'viewings'}
                    {hostActiveBnbCount > 0 && ` · ${hostActiveBnbCount} active BNB${hostActiveBnbCount > 1 ? 's' : ''}`}
                  </span>
                </div>
              </div>

              {/* View Host Profile & Active BNBs Badge CTA */}
              <button
                type="button"
                onClick={() => setShowTrustProfileModal(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs shrink-0 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Host Profile</span>
              </button>
            </div>

            {/* Chat & Call Buttons */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => {
                  const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
                  if (activePromo) {
                    void promotionClient.recordAnalyticsEvent({
                      campaignId: activePromo.id,
                      listingId: property.id,
                      eventType: 'ENQUIRY',
                      surface: 'DIRECT',
                    });
                  }
                  setHostContactMode('chat');
                }}
                className="min-h-[40px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-slate-600 dark:text-teal-400" />
                <span>Chat</span>
              </button>

              <button
                onClick={() => {
                  const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
                  if (activePromo) {
                    void promotionClient.recordAnalyticsEvent({
                      campaignId: activePromo.id,
                      listingId: property.id,
                      eventType: 'ENQUIRY',
                      surface: 'DIRECT',
                    });
                  }
                  setHostContactMode('call');
                }}
                className="min-h-[40px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-slate-600 dark:text-teal-400" />
                <span>Call</span>
              </button>
            </div>

            {/* Instant Scannable Caretaker & Emergency QR Pass */}
            <button
              type="button"
              onClick={() => setShowQrPassModal(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 text-[#0F766E] dark:text-teal-300 text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <QrCode className="w-4 h-4 shrink-0" />
                <span className="truncate">Generate Caretaker &amp; Emergency QR Pass</span>
              </div>
              <span className="text-[10px] font-mono text-teal-700 dark:text-teal-400 shrink-0 tabular-nums">
                {buildUniquePropertyQrId(property)}
              </span>
            </button>

              {/* Share Listing via Web Share API + Messaging Fallback */}
              <button
                type="button"
                onClick={() => void handleShare()}
                className="w-full min-h-[40px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/50 border border-slate-200 dark:border-slate-700 hover:border-teal-400 text-slate-900 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                <span>Share {property.mode === 'bnb' ? 'BNB Listing with Friends' : 'Property Link'}</span>
              </button>

            {onToggleCompare && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleCompare(property)}
                  className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isCompared
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-teal-500'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>
                    {isCompared
                      ? `Added to Compare (${compareCount}/3)`
                      : 'Compare Side-by-Side'}
                  </span>
                </button>
                {onOpenComparisonDrawer && compareCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenComparisonDrawer();
                    }}
                    className="px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Open Drawer
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 9. BOTTOM STICKY ACTION AREA */}
        <div className="absolute bottom-0 inset-x-0 roomee-glass-nav border-t border-b-0 border-slate-200/80 dark:border-white/12 p-3 sm:p-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl z-30 flex items-center gap-2 sm:gap-3 transition-colors">
          {/* Secondary Button: Toggle Inline Caretaker Calendar */}
          <button
            type="button"
            onClick={() => {
              if (isCalendarOpen) {
                setIsCalendarOpen(false);
              } else {
                openAndScrollToCalendar();
              }
            }}
            aria-pressed={isCalendarOpen}
            className={`w-24 xs:w-28 sm:w-36 h-13 sm:h-14 rounded-2xl border-2 font-bold text-xs flex flex-col items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0 ${
              isCalendarOpen
                ? 'border-[#0F766E] bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-300'
                : 'border-slate-300 dark:border-slate-700 hover:border-brand-primary-light bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{isCalendarOpen ? 'Calendar On' : 'Calendar'}</span>
            </div>
            <span className="text-[9px] opacity-75 font-normal truncate max-w-[96px]">
              {isCalendarOpen
                ? 'Tap to hide'
                : property.mode === 'bnb'
                ? 'Check-in / Out'
                : 'Pick Date & Time'}
            </span>
          </button>

          {/* PRIMARY ACTION: BOOK BNB STAY or VIEW NOW (or UNAVAILABLE / RESERVED guard) */}
          {(property.status === 'reserved' || property.status === 'occupied' || property.availability_status === 'RESERVED' || property.availability_status === 'OCCUPIED') ? (
            <div className="flex-1 min-w-0 h-13 sm:h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 text-slate-500 font-bold text-xs flex items-center justify-center gap-2 px-3">
              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="flex flex-col text-left min-w-0">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate">CURRENTLY RESERVED</span>
                <span className="text-[10px] text-slate-400 truncate">Another tenant holds this reservation</span>
              </div>
            </div>
          ) : property.mode === 'bnb' && onBookBnb ? (
            <button
              type="button"
              onClick={() => {
                const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
                if (activePromo) {
                  void promotionClient.recordAnalyticsEvent({
                    campaignId: activePromo.id,
                    listingId: property.id,
                    eventType: 'VIEWING_BOOKING',
                    surface: 'DIRECT',
                  });
                }
                onBookBnb(
                  property,
                  bnbDates.checkInDate && bnbDates.checkOutDate
                    ? bnbDates
                    : undefined
                );
              }}
              className="flex-1 min-w-0 h-13 sm:h-14 rounded-2xl bg-gradient-to-r from-brand-primary-light to-brand-primary-dark hover:brightness-110 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-teal-500/20 ring-2 ring-brand-accent/40 active:scale-95 transition-all cursor-pointer relative overflow-hidden group px-2 sm:px-4"
            >
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md shrink-0">
                <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>

              <div className="flex flex-col text-left min-w-0">
                <span className="text-xs sm:text-sm font-bold tracking-tight truncate">
                  BOOK BNB STAY
                </span>
                <span className="text-[9px] text-teal-100 font-normal truncate tabular-nums">
                  {bnbPricingPreview
                    ? `${bnbPricingPreview.nights}n · KSh ${bnbPricingPreview.totalAmount.toLocaleString()} total`
                    : `KSh ${(property.nightlyRate || property.rentMonthly).toLocaleString()}/night · Self Check-in`}
                </span>
              </div>
            </button>
          ) : (
            <button
              onClick={() => setShowConfirmationModal(true)}
              className="flex-1 min-w-0 h-13 sm:h-14 rounded-2xl bg-gradient-to-r from-brand-primary-light to-brand-primary-dark hover:brightness-110 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-teal-500/20 ring-2 ring-brand-accent/40 active:scale-95 transition-all cursor-pointer relative overflow-hidden group px-2 sm:px-4"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />

              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-md shrink-0">
                <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
              </div>

              <div className="flex flex-col text-left min-w-0">
                <span className="text-xs sm:text-sm font-bold tracking-tight truncate">
                  VIEW NOW
                </span>
                <span className="text-[9px] text-teal-100 font-normal truncate">
                  Host on-site · 2m away
                </span>
              </div>
            </button>
          )}
        </div>

        {/* Instant Viewing Confirmation Screen */}
        {showConfirmationModal && (
          <InstantViewingConfirmationModal
            property={property}
            onClose={() => setShowConfirmationModal(false)}
            onConfirmed={(requestRecord) => {
              const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
              if (activePromo) {
                void promotionClient.recordAnalyticsEvent({
                  campaignId: activePromo.id,
                  listingId: property.id,
                  eventType: 'VIEW_NOW_REQUEST',
                  surface: 'DIRECT',
                });
              }
              setShowConfirmationModal(false);
              onRequestInstantViewing(property, requestRecord);
            }}
            onScheduleInstead={() => {
              setShowConfirmationModal(false);
              openAndScrollToCalendar();
            }}
          />
        )}

        {/* Host Contact (Chat/Call) Modal */}
        {hostContactMode && (
          <HostContactModal
            hostUserId={hostInfo.id}
            hostName={hostInfo.name}
            hostAvatar={hostInfo.avatar}
            hostPhone={hostInfo.phone}
            hostRole="host"
            property={{
              id: property.id,
              title: property.title,
              rentMonthly: property.rentMonthly,
              priceFormatted: `KSh ${(property.rentMonthly || 0).toLocaleString()}/month`,
              address: `${property.address || property.neighborhood}, ${property.city}`,
              neighborhood: property.neighborhood,
              image: property.images[0] || '',
              bedrooms: property.bedrooms,
              bathrooms: property.bathrooms,
            }}
            mode={hostContactMode}
            onClose={() => setHostContactMode(null)}
          />
        )}

        {/* Public Host Profile & Trust Modal */}
        {showTrustProfileModal && (
          <PublicTrustProfileModal
            profileId={hostInfo.id}
            hostName={hostInfo.name}
            allProperties={allProperties}
            onClose={() => setShowTrustProfileModal(false)}
            onRequestViewing={() => {
              setShowTrustProfileModal(false);
              setShowConfirmationModal(true);
            }}
            onSelectProperty={(nextProp) => {
              setShowTrustProfileModal(false);
              if (nextProp.id !== property.id && onSwitchProperty) {
                onSwitchProperty(nextProp);
              }
            }}
            onBookBnb={
              onBookBnb
                ? (bnbProp) => {
                    setShowTrustProfileModal(false);
                    onBookBnb(bnbProp);
                  }
                : undefined
            }
            onSendMessage={() => {
              setShowTrustProfileModal(false);
              setHostContactMode('chat');
            }}
            onToast={(msg) => {
              setReviewToast(msg);
              setTimeout(() => setReviewToast(null), 3200);
            }}
          />
        )}
        {/* Property Caretaker & Emergency QR Code Modal */}
        {showQrPassModal && (
          <PropertyQrModal
            property={property}
            onClose={() => setShowQrPassModal(false)}
          />
        )}

        {/* Fullscreen 360-Degree Three.js Panorama Virtual Tour */}
        {show360Modal && (
          <VirtualTour360Modal
            property={property}
            onClose={() => setShow360Modal(false)}
            onBookViewing={() => setShowConfirmationModal(true)}
          />
        )}

        {/* Fullscreen Interactive 3D Floor Plan Modal */}
        {show3DPlanModal && (
          <FloorPlan3DModal
            property={property}
            initialRoomId={focused3DRoomId}
            onClose={() => setShow3DPlanModal(false)}
            onBookVirtualTour={() => setShowVirtualTourModal(true)}
            onBookInPerson={() => setShowConfirmationModal(true)}
          />
        )}

        {/* Live Guided Virtual Tour Booking Modal */}
        {showVirtualTourModal && (
          <VirtualTourBookingModal
            property={property}
            hostName={hostInfo.name}
            hostPhone={hostInfo.phone}
            onClose={() => setShowVirtualTourModal(false)}
            onOpenFloorPlan3D={() => {
              setFocused3DRoomId(null);
              setShow3DPlanModal(true);
            }}
            onConfirmed={(_booking, record) => {
              const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
              if (activePromo) {
                void promotionClient.recordAnalyticsEvent({
                  campaignId: activePromo.id,
                  listingId: property.id,
                  eventType: 'VIEWING_BOOKING',
                  surface: 'DIRECT',
                });
              }
              setReviewToast(
                `Virtual tour booked for ${record.scheduledTime || 'your slot'}!`
              );
              setTimeout(() => setReviewToast(null), 3200);
            }}
          />
        )}

        {reviewToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#0F766E] text-white text-xs font-semibold shadow-xl flex items-center gap-1.5 animate-fade-in whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
            <span>{reviewToast}</span>
          </div>
        )}

        {showShareFallbackModal && (
          <SharePropertyModal
            property={property}
            onClose={() => setShowShareFallbackModal(false)}
            onCopied={() => showTransientShareToast('Listing link copied to clipboard!')}
          />
        )}
      </div>
    </div>
  );
};
