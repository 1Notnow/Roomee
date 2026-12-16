import React, { useState, useRef, useEffect } from 'react';
import { Property, Caretaker, ViewingStep } from '../../types/index.ts';
import { MOCK_PROPERTIES, CARETAKERS, CURRENT_HUNTER } from '../../data/mockData.ts';
import { RoomeeLogo } from '../common/RoomeeLogo.tsx';
import { InteractiveRadarMap } from './InteractiveRadarMap.tsx';
import { PropertyDetailSheet } from './PropertyDetailSheet.tsx';
import { HostMatchingScreen } from './HostMatchingScreen.tsx';
import { ViewingMatchedScreen } from './ViewingMatchedScreen.tsx';
import { ViewingInProgressScreen } from './ViewingInProgressScreen.tsx';
import { ViewingChecklistModal } from './ViewingChecklistModal.tsx';
import { ReserveAndPayModal } from './ReserveAndPayModal.tsx';
import { ReservationSuccessModal } from './ReservationSuccessModal.tsx';
import { MoveInSuccessModal } from './MoveInSuccessModal.tsx';
import { PushNotificationBanner } from './PushNotificationBanner.tsx';
import { notificationService } from '../../services/notificationService.ts';
import { ViewingRequestRecord } from '../../data/viewingRequestsDb.ts';
import { FilterCriteria, DEFAULT_FILTERS } from './FilterModal.tsx';
import {
  HunterFilterSidebar,
  matchesAmenityFilter,
  countActiveSidebarFilters,
} from './HunterFilterSidebar.tsx';
import { NotificationsDrawer } from './NotificationsDrawer.tsx';
import { LocationSelectorModal } from './LocationSelectorModal.tsx';
import { ExploreTab } from './ExploreTab.tsx';
import { SavedTab } from './SavedTab.tsx';
import { ViewingsTab, ActivityCenterTab } from './ViewingsTab.tsx';
import { ProfileTab } from './ProfileTab.tsx';
import { FindMeAHomeModal } from './FindMeAHomeModal.tsx';
import { RoomeeSafetyCenterModal } from '../safety/RoomeeSafetyCenterModal.tsx';
import { SecureMessagingView } from '../messaging/SecureMessagingView.tsx';
import { LandlordDb } from '../../data/landlordDb.ts';
import { classifyVacancyFreshness } from '../../types/landlord.ts';
import { SearchRankingEngine, RankedPropertyResult } from '../../data/searchRankingEngine.ts';
import { RankingTransparencyModal } from './RankingTransparencyModal.tsx';
import { SmartRecommendationsSection } from './SmartRecommendationsSection.tsx';
import { VirtualTour360Modal } from './VirtualTour360Modal.tsx';
import { 
  Search, 
  SlidersHorizontal, 
  Map, 
  List, 
  Bell, 
  ChevronDown, 
  ChevronUp,
  Check, 
  Heart, 
  Zap, 
  Home as HomeIcon, 
  Compass, 
  Bookmark, 
  Eye, 
  User as UserIcon,
  MapPin,
  ArrowRight,
  Sparkles,
  ShieldAlert,
  MessageSquare,
  Star,
  Key,
  Video,
  QrCode,
  Scale,
  CalendarDays,
  CalendarClock,
  Users,
  Minus,
  Plus,
  X,
  Store,
} from 'lucide-react';
import { NearbySlotsSuggestions } from './NearbySlotsSuggestions.tsx';
import {
  LatLngPoint,
  enrichPropertiesWithProximity,
  resolveHubCoordsFromLabel,
} from '../../utils/locationProximity.ts';
import { BnbBookingModal } from './BnbBookingModal.tsx';
import { ReviewsHubView } from '../reviews/ReviewsHubView.tsx';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import { useTheme } from '../../context/ThemeContext.tsx';
import { authClient } from '../../services/authClient.ts';
import { PropertyQrModal } from './PropertyQrModal.tsx';
import { PropertyQrScannerModal } from './PropertyQrScannerModal.tsx';
import { PropertyComparisonDrawer } from './PropertyComparisonDrawer.tsx';
import { MAX_COMPARE_PROPERTIES } from '../../utils/propertyComparison.ts';
import { PublicTrustProfileModal } from '../trust/PublicTrustProfileModal.tsx';
import {
  BnbPriceRangeControl,
  BNB_UNLIMITED_MAX,
} from './BnbPriceRangeControl.tsx';
import { BnbAmenitiesFilter } from './BnbAmenitiesFilter.tsx';
import {
  PropertyListingGridSkeleton,
  MapPreviewCarouselSkeleton,
} from '../ui/SkeletonLoader.tsx';
import { CreatePropertyAlertModal } from './CreatePropertyAlertModal.tsx';
import { SavedSearchRecord } from '../../data/savedSearchesDb.ts';
import {
  publishActiveListingSeo,
  publishHunterViewSeo,
} from '../../utils/seoManager.ts';
import { PromotionsDb } from '../../data/promotionsDb.ts';
import { promotionClient, PromotedPlacementItem } from '../../services/promotionClient.ts';
import {
  isCommercialProperty,
  isCommercialPropertyType,
  getCommercialCategory,
  getListingUnitLabel,
  formatListingPrimarySpec,
  getPriceSuffix,
} from '../../utils/propertyLabels.ts';

interface HunterHomeProps {
  onLogout: () => void;
  userLocation?: string;
  userGpsCoords?: LatLngPoint | null;
  nearbySlotsAutoOpenSignal?: number;
  onRequestLocationPrompt?: () => void;
  onSwitchToTenant?: () => void;
  initialPropertyId?: string;
}

export const HunterHome: React.FC<HunterHomeProps> = ({
  onLogout,
  userLocation,
  userGpsCoords = null,
  nearbySlotsAutoOpenSignal = 0,
  onRequestLocationPrompt: _onRequestLocationPrompt,
  onSwitchToTenant,
  initialPropertyId,
}) => {
  const { isDark } = useTheme();
  const [activeNavTab, setActiveNavTab] = useState<'home' | 'explore' | 'saved' | 'viewings' | 'profile'>('home');
  const [activityCenterInitialTab, setActivityCenterInitialTab] = useState<ActivityCenterTab>('UPCOMING');
  const [confirmedTenancy, setConfirmedTenancy] = useState<any | null>(null);

  // Load tenant dashboard record only if signed in as an authenticated Hunter/Tenant
  useEffect(() => {
    const activeUser = authClient.getStoredUser();
    if (!activeUser) return;
    authClient
      .authFetch(`/api/tenant/dashboard?tenantId=${encodeURIComponent(activeUser.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && d.activeLease && d.activeLease.status === 'ACTIVE') {
          setConfirmedTenancy(d);
        }
      })
      .catch(() => {});
  }, []);

  // Quick Mode Selector: 'Rent' | 'Buy' | 'BNB' | 'Commercial'
  const [quickMode, setQuickMode] = useState<'Rent' | 'Buy' | 'BNB' | 'Commercial'>('Rent');

  // Location & Search
  const [currentLocation, setCurrentLocation] = useState<string>(
    userLocation || 'Westlands, Nairobi'
  );
  const [anchorCoords, setAnchorCoords] = useState<LatLngPoint | null>(
    () => userGpsCoords || resolveHubCoordsFromLabel(userLocation || 'Westlands, Nairobi')
  );
  const anchorCoordsRef = useRef<LatLngPoint | null>(anchorCoords);
  anchorCoordsRef.current = anchorCoords;
  const [isNearbySlotsOpen, setIsNearbySlotsOpen] = useState<boolean>(false);
  const lastHandledSlotsSignalRef = useRef<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSecureMessagesModal, setShowSecureMessagesModal] = useState(false);
  const [showReviewsModal, setShowReviewsModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isFilterSidebarOpen, setIsFilterSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [showFindMeAHome, setShowFindMeAHome] = useState(false);
  const [showQrScannerModal, setShowQrScannerModal] = useState(false);
  const [alertModalInitialValues, setAlertModalInitialValues] = useState<Partial<SavedSearchRecord> | null>(null);
  const [unreadNotifs, setUnreadNotifs] = useState<number>(notificationService.getUnreadCount());

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      setUnreadNotifs(notificationService.getUnreadCount());
    });
    return () => unsub();
  }, []);

  // View mode for Main Section: 'map' | 'list'
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [isRecentTourDismissed, setIsRecentTourDismissed] = useState<boolean>(false);
  const [isCompactMapHeader, setIsCompactMapHeader] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  // Helper to load only approved/published properties for public hunter marketplace
  const getPublicHunterProperties = (): Property[] => {
    const dbProps = LandlordDb.getProperties();
    
    // Filter out unapproved / draft / pending review properties
    const baseList: Property[] = MOCK_PROPERTIES.filter(p => {
      const match = dbProps.find(dp => dp.id === p.id || dp.unitNumber.toLowerCase() === p.unitNumber.toLowerCase());
      if (match) {
        if (match.status === 'PENDING_REVIEW' || match.status === 'DRAFT' || match.status === 'REJECTED') {
          return false;
        }
        if (match.publicationStatus && match.publicationStatus !== 'PUBLISHED') {
          return false;
        }
      }
      return true;
    }).map(p => {
      const match = dbProps.find(dp => dp.id === p.id || dp.unitNumber.toLowerCase() === p.unitNumber.toLowerCase());
      if (match) {
        return {
          ...p,
          status: (match.status === 'vacant' || match.status === 'PUBLISHED') ? (match.isLockedByReservation ? 'reserved' : 'vacant_now') : 'reserved',
          availability_status: match.availability_status || match.vacancyStatus,
          availability_confirmed_at: match.availability_confirmed_at,
          availability_updated_at: match.availability_updated_at,
          availability_confirmed_by: match.availability_confirmed_by,
          freshness_category: match.freshnessCategory,
          ranking_score: match.rankingScore,
          video: match.video || p.video,
          videoUrl: match.videoUrl || match.video?.url || p.videoUrl,
          videoThumbnail: match.videoThumbnail || match.video?.thumbnailUrl || p.videoThumbnail,
          hasVideoTour: match.hasVideoTour ?? p.hasVideoTour ?? !!(match.video || p.video),
        };
      }
      return p;
    });

    // Also include newly added approved/published properties from LandlordDb
    const newlyPublished = dbProps.filter(dp => 
      (dp.status === 'PUBLISHED' || dp.publicationStatus === 'PUBLISHED') &&
      !baseList.some(p => p.id === dp.id)
    );

    const convertedNewProps: Property[] = newlyPublished.map((dp, idx) => ({
      id: dp.id,
      title: dp.title,
      unitNumber: dp.unitNumber || 'Unit 1',
      address: dp.address,
      neighborhood: dp.estateNeighborhood || dp.estateName || 'Westlands',
      city: dp.townCity || dp.county || 'Nairobi',
      distanceMins: 5 + ((idx * 3) % 20),
      distanceMiles: 0.8 + ((idx * 0.4) % 3),
      distanceKm: 1.2 + ((idx * 0.6) % 5),
      lat: dp.latitude || -1.2635,
      lng: dp.longitude || 36.8028,
      xPercent: 40 + ((idx * 7) % 45),
      yPercent: 35 + ((idx * 9) % 50),
      rentMonthly: dp.listingPurpose === 'BNB' ? (dp.nightlyRate || dp.rentMonthly) : dp.rentMonthly,
      nightlyRate: dp.listingPurpose === 'BNB' ? (dp.nightlyRate || dp.rentMonthly) : undefined,
      cleaningFee: dp.cleaningFee,
      minNights: dp.minNights,
      maxGuests: dp.maxGuests,
      checkInTime: dp.checkInTime,
      checkOutTime: dp.checkOutTime,
      instantBook: dp.instantBook,
      deposit: dp.deposit,
      utilityEst: dp.serviceCharge || 1500,
      bedrooms: isCommercialPropertyType(dp.propertyType) ? 0 : dp.bedrooms ?? 1,
      bathrooms: dp.bathrooms || 1,
      sqft: parseInt(dp.floorArea || '650') || 650,
      floor: parseInt(dp.floor || '2') || 2,
      status: 'vacant_now',
      instantTourAvailable: dp.smartlockEnabled ?? true,
      caretaker: CARETAKERS[idx % CARETAKERS.length] || CARETAKERS[0],
      images: dp.images && dp.images.length > 0 ? dp.images : [dp.image],
      video: dp.video,
      videoUrl: dp.videoUrl || dp.video?.url,
      videoThumbnail: dp.videoThumbnail || dp.video?.thumbnailUrl,
      hasVideoTour: dp.hasVideoTour ?? !!dp.video,
      amenities: dp.amenities || ['Water Backup', 'Security Guard', 'Wi-Fi'],
      smartLockId: 'LK-NEW-01',
      lockPasscode: '2849',
      description: dp.description || 'Newly approved modern listing.',
      highlights: ['Newly Approved & Published', 'Verified Inspection', 'Instant Escrow'],
      availableDate: dp.listingPurpose === 'BNB' ? 'Available Tonight' : 'Immediately',
      propertyType: dp.propertyType,
      isVerified: dp.verificationStatus === 'VERIFIED',
      availability_status: 'VACANT_NOW',
      mode:
        dp.listingPurpose === 'BNB'
          ? 'bnb'
          : dp.listingPurpose === 'FOR SALE'
          ? 'buy'
          : dp.listingPurpose === 'COMMERCIAL' || isCommercialPropertyType(dp.propertyType)
          ? 'commercial'
          : 'rent',
      commercialCategory:
        dp.listingPurpose === 'COMMERCIAL' || isCommercialPropertyType(dp.propertyType)
          ? getCommercialCategory({ propertyType: dp.propertyType, title: dp.title })
          : undefined,
    }));

    return enrichPropertiesWithProximity(
      [...baseList, ...convertedNewProps],
      anchorCoordsRef.current
    );
  };

  // Properties State - synchronized with LandlordDb real-time availability
  const [properties, setProperties] = useState<Property[]>(() => getPublicHunterProperties());

  useEffect(() => {
    if (userLocation) {
      setCurrentLocation((prev) => (prev === userLocation ? prev : userLocation));
    }
    if (userGpsCoords) {
      setAnchorCoords((prev) =>
        prev && prev.lat === userGpsCoords.lat && prev.lng === userGpsCoords.lng
          ? prev
          : userGpsCoords
      );
    } else if (userLocation) {
      const resolved = resolveHubCoordsFromLabel(userLocation);
      if (resolved) {
        setAnchorCoords((prev) =>
          prev && prev.lat === resolved.lat && prev.lng === resolved.lng
            ? prev
            : resolved
        );
      }
    }
  }, [userLocation, userGpsCoords]);

  useEffect(() => {
    if (
      nearbySlotsAutoOpenSignal > 0 &&
      nearbySlotsAutoOpenSignal !== lastHandledSlotsSignalRef.current
    ) {
      lastHandledSlotsSignalRef.current = nearbySlotsAutoOpenSignal;
      setActiveNavTab('home');
      setIsNearbySlotsOpen(true);
    }
  }, [nearbySlotsAutoOpenSignal]);

  const prevAnchorKeyRef = useRef<string>(
    anchorCoords ? `${anchorCoords.lat}:${anchorCoords.lng}` : 'null'
  );
  useEffect(() => {
    const nextKey = anchorCoords ? `${anchorCoords.lat}:${anchorCoords.lng}` : 'null';
    if (prevAnchorKeyRef.current === nextKey) return;
    prevAnchorKeyRef.current = nextKey;
    setProperties((prev) => enrichPropertiesWithProximity(prev, anchorCoords));
  }, [anchorCoords]);
  const [isLoadingListings, setIsLoadingListings] = useState<boolean>(true);
  const listingsFetchTimerRef = useRef<number | null>(null);

  const [reviewsTick, setReviewsTick] = useState<number>(0);
  const [promoTick, setPromoTick] = useState<number>(0);
  const [homepagePlacements, setHomepagePlacements] = useState<PromotedPlacementItem[]>([]);

  const triggerListingsFetch = React.useCallback((durationMs = 320) => {
    if (listingsFetchTimerRef.current !== null) {
      window.clearTimeout(listingsFetchTimerRef.current);
    }
    setIsLoadingListings(true);
    listingsFetchTimerRef.current = window.setTimeout(() => {
      setProperties(getPublicHunterProperties());
      setIsLoadingListings(false);
      listingsFetchTimerRef.current = null;
    }, durationMs);
  }, []);

  // Initial marketplace fetch & background sync + LandlordDb / ReviewsDb subscriptions
  useEffect(() => {
    let active = true;
    const minDelayPromise = new Promise<void>((resolve) => {
      window.setTimeout(resolve, 420);
    });
    const warmSyncPromise = fetch('/api/properties/recommendations')
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);

    void Promise.all([minDelayPromise, warmSyncPromise]).then(() => {
      if (!active) return;
      setProperties(getPublicHunterProperties());
      setIsLoadingListings(false);
    });

    const unsub = LandlordDb.subscribe(() => {
      setProperties(getPublicHunterProperties());
    });
    const unsubReviews = ReviewsDb.subscribe(() => {
      setReviewsTick((t) => t + 1);
    });
    const unsubPromos = PromotionsDb.subscribe(() => {
      setPromoTick((t) => t + 1);
    });
    void PromotionsDb.syncFromBackend(true);
    return () => {
      active = false;
      if (listingsFetchTimerRef.current !== null) {
        window.clearTimeout(listingsFetchTimerRef.current);
      }
      unsub();
      unsubReviews();
      unsubPromos();
    };
  }, []);
  const SAVED_PROPERTIES_STORAGE_KEY = 'roomee_saved_property_ids_v1';
  const [savedPropertyIds, setSavedPropertyIds] = useState<string[]>(() => {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return ['prop_18k', 'prop_01'];
    }
    try {
      const raw = localStorage.getItem('roomee_saved_property_ids_v1');
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return Array.from(
            new Set(parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0))
          );
        }
      }
    } catch {
      // Fallback to default seed only on corrupted storage
    }
    const defaults = ['prop_18k', 'prop_01'];
    try {
      localStorage.setItem('roomee_saved_property_ids_v1', JSON.stringify(defaults));
    } catch {
      // ignore storage quota errors
    }
    return defaults;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(SAVED_PROPERTIES_STORAGE_KEY, JSON.stringify(savedPropertyIds));
    } catch {
      // ignore storage quota errors
    }
  }, [savedPropertyIds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== SAVED_PROPERTIES_STORAGE_KEY) return;
      try {
        if (e.newValue !== null) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setSavedPropertyIds(
              Array.from(
                new Set(parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0))
              )
            );
          }
        }
      } catch {
        // ignore parse error
      }
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);
  const [comparePropertyIds, setComparePropertyIds] = useState<string[]>([]);
  const [isCompareDrawerOpen, setIsCompareDrawerOpen] = useState<boolean>(false);
  
  // Selected Property for Map Marker & Bottom Preview Card
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(MOCK_PROPERTIES[0]);
  const [detailModalProperty, setDetailModalProperty] = useState<Property | null>(null);
  const [detailModalInitialAction, setDetailModalInitialAction] = useState<'schedule' | 'contact' | null>(null);
  const handledInitialPropertyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!initialPropertyId || handledInitialPropertyRef.current === initialPropertyId) {
      return;
    }
    const target = properties.find((p) => p.id === initialPropertyId);
    if (!target) return;
    handledInitialPropertyRef.current = initialPropertyId;
    const targetMode: 'Rent' | 'Buy' | 'BNB' | 'Commercial' =
      target.mode === 'bnb'
        ? 'BNB'
        : target.mode === 'buy'
        ? 'Buy'
        : target.mode === 'commercial' || isCommercialProperty(target)
        ? 'Commercial'
        : 'Rent';
    setQuickMode(targetMode);
    setFilterCriteria((prev) => ({
      ...prev,
      listingPurpose: targetMode,
    }));
    setSelectedProperty(target);
    setDetailModalProperty(target);
  }, [initialPropertyId, properties]);
  const [virtualTourProperty, setVirtualTourProperty] = useState<Property | null>(null);
  const [qrPassProperty, setQrPassProperty] = useState<Property | null>(null);
  const [bnbBookingProperty, setBnbBookingProperty] = useState<Property | null>(null);
  const [bnbCheckIn, setBnbCheckIn] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [bnbCheckOut, setBnbCheckOut] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [bnbGuests, setBnbGuests] = useState<number>(1);
  const [activeBnbStripPanel, setActiveBnbStripPanel] = useState<'budget' | 'amenities' | null>(null);
  const [showGlobalSafetyModal, setShowGlobalSafetyModal] = useState<boolean>(false);
  const [selectedRankedResult, setSelectedRankedResult] = useState<RankedPropertyResult | null>(null);
  const [hostProfileTarget, setHostProfileTarget] = useState<{
    profileId?: string;
    hostName?: string;
  } | null>(null);

  // Geospatial Search state
  const [isSearchingArea, setIsSearchingArea] = useState<boolean>(false);
  const [searchedAreaLabel, setSearchedAreaLabel] = useState<string | null>(null);

  // Carousel ref, collapse toggle, and programmatic scroll lock
  const [isMapCardsExpanded, setIsMapCardsExpanded] = useState<boolean>(true);
  const carouselRef = useRef<HTMLDivElement>(null);
  const isScrollingProgrammatically = useRef<boolean>(false);

  // Filters State
  const [filterCriteria, setFilterCriteria] = useState<FilterCriteria>(DEFAULT_FILTERS);

  // Instant Viewing Flow State Machine
  const [currentStep, setCurrentStep] = useState<ViewingStep>('idle');
  const [activeProperty, setActiveProperty] = useState<Property | null>(null);
  const [activeCaretaker, setActiveCaretaker] = useState<Caretaker | null>(null);
  const [activeViewingRequest, setActiveViewingRequest] = useState<ViewingRequestRecord | null>(null);
  const [paymentData, setPaymentData] = useState<{ amount: number; transactionId: string } | null>(null);
  const [reservedPropertyId, setReservedPropertyId] = useState<string | null>(null);

  useEffect(() => {
    publishHunterViewSeo({
      quickMode,
      activeTab: activeNavTab,
      location: currentLocation,
    });
  }, [quickMode, activeNavTab, currentLocation]);

  useEffect(() => {
    if (bnbBookingProperty) {
      publishActiveListingSeo(bnbBookingProperty, 'bnb_booking');
    } else if (virtualTourProperty) {
      publishActiveListingSeo(virtualTourProperty, 'virtual_tour');
    } else if (qrPassProperty) {
      publishActiveListingSeo(qrPassProperty, 'qr_pass');
    } else if (activeProperty) {
      publishActiveListingSeo(activeProperty, 'viewing');
    } else if (detailModalProperty) {
      publishActiveListingSeo(detailModalProperty, 'detail');
    } else {
      publishActiveListingSeo(null);
    }
  }, [
    bnbBookingProperty,
    virtualTourProperty,
    qrPassProperty,
    activeProperty,
    detailModalProperty,
  ]);

  useEffect(() => {
    return () => {
      publishActiveListingSeo(null);
      publishHunterViewSeo(null);
    };
  }, []);

  // Toggle bookmark
  const toggleSaveProperty = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const isAdding = !savedPropertyIds.includes(id);
    if (isAdding) {
      const activePromo = PromotionsDb.getActiveCampaignForProperty(id);
      if (activePromo) {
        void promotionClient.recordAnalyticsEvent({
          campaignId: activePromo.id,
          listingId: id,
          eventType: 'FAVORITE_SAVE',
          surface: viewMode === 'map' ? 'SPONSORED_MAP_MARKER' : 'BOOSTED_SEARCH',
        });
      }
    }
    setSavedPropertyIds((prev) => {
      const next = prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id];
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(SAVED_PROPERTIES_STORAGE_KEY, JSON.stringify(next));
        }
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    showTransientToast(isAdding ? 'Saved to your shortlist.' : 'Removed from saved shortlist.');
  };

  const comparedProperties: Property[] = React.useMemo(
    () =>
      comparePropertyIds
        .map((id) => properties.find((p) => p.id === id))
        .filter((p): p is Property => Boolean(p)),
    [comparePropertyIds, properties]
  );

  const showTransientToast = (message: string) => {
    setToastMsg(message);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const handleToggleCompare = (prop: Property, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setComparePropertyIds((prev) => {
      if (prev.includes(prop.id)) {
        return prev.filter((id) => id !== prop.id);
      }
      if (prev.length >= MAX_COMPARE_PROPERTIES) {
        showTransientToast(
          `Limit reached: up to ${MAX_COMPARE_PROPERTIES} properties can be compared side-by-side.`
        );
        setIsCompareDrawerOpen(true);
        return prev;
      }
      const next = [...prev, prop.id];
      showTransientToast(
        `Added "${prop.title}" to comparison (${next.length}/${MAX_COMPARE_PROPERTIES})`
      );
      return next;
    });
  };

  const handleAddToCompare = (prop: Property) => {
    setComparePropertyIds((prev) => {
      if (prev.includes(prop.id)) return prev;
      if (prev.length >= MAX_COMPARE_PROPERTIES) {
        showTransientToast(
          `Limit reached: up to ${MAX_COMPARE_PROPERTIES} properties can be compared.`
        );
        return prev;
      }
      return [...prev, prop.id];
    });
  };

  const handleRemoveFromCompare = (propertyId: string) => {
    setComparePropertyIds((prev) => prev.filter((id) => id !== propertyId));
  };

  const handleClearCompare = () => {
    setComparePropertyIds([]);
  };

  // Filter logic (strictly preserved across searches and zooms)
  const filteredProperties = React.useMemo(
    () =>
      properties.filter((p) => {
        // 1. Search query match
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const match =
            p.title.toLowerCase().includes(q) ||
            p.neighborhood.toLowerCase().includes(q) ||
            p.address.toLowerCase().includes(q) ||
            (p.propertyType && p.propertyType.toLowerCase().includes(q));
          if (!match) return false;
        }

        // 2. Listing Purpose ('Rent' | 'Buy' | 'BNB' | 'Commercial')
        if (filterCriteria.listingPurpose === 'BNB') {
          if (p.mode !== 'bnb') return false;
          if (bnbGuests > 1 && (p.maxGuests || 2) < bnbGuests) return false;
        } else if (filterCriteria.listingPurpose === 'Buy') {
          if (p.mode !== 'buy' && p.rentMonthly < 500000) return false;
        } else if (filterCriteria.listingPurpose === 'Commercial') {
          if (p.mode !== 'commercial' && !isCommercialProperty(p)) return false;
        } else {
          if (p.mode === 'bnb' || p.mode === 'buy' || p.mode === 'commercial' || isCommercialPropertyType(p.propertyType)) return false;
        }

        // 3. Budget (Monthly Rent, Commercial Lease, or BNB Nightly Rate)
        const effectiveRate = p.mode === 'bnb' ? (p.nightlyRate || p.rentMonthly) : p.rentMonthly;
        if (filterCriteria.minPrice > 0 && effectiveRate < filterCriteria.minPrice) return false;
        if (filterCriteria.maxPrice < 200000 && effectiveRate > filterCriteria.maxPrice) return false;

        // 4. Property Type
        if (filterCriteria.propertyTypes.length > 0) {
          const pType = (p.propertyType || '').toLowerCase();
          const cat = isCommercialProperty(p) ? getCommercialCategory(p) : '';
          const matchesType = filterCriteria.propertyTypes.some(
            (t) =>
              pType.includes(t.toLowerCase()) ||
              p.title.toLowerCase().includes(t.toLowerCase()) ||
              (cat && cat === t.toLowerCase())
          );
          if (!matchesType) return false;
        }

        // 5. Bedrooms ('Any' | '1' | '2' | '3' | '4' | '5+') — skip for Commercial
        if (filterCriteria.listingPurpose !== 'Commercial' && filterCriteria.bedrooms !== 'Any') {
          if (filterCriteria.bedrooms === '5+') {
            if (p.bedrooms < 5) return false;
          } else {
            const bedCount = parseInt(filterCriteria.bedrooms, 10);
            if (p.bedrooms !== bedCount) return false;
          }
        }

        // 6. Bathrooms ('Any' | '1' | '2' | '3+') — skip for Commercial
        if (filterCriteria.listingPurpose !== 'Commercial' && filterCriteria.bathrooms !== 'Any') {
          if (filterCriteria.bathrooms === '3+') {
            if (p.bathrooms < 3) return false;
          } else {
            const bathCount = parseInt(filterCriteria.bathrooms, 10);
            if (Math.floor(p.bathrooms) !== bathCount) return false;
          }
        }

        // 7. Distance ('1 km' | '3 km' | '5 km' | '10 km' | '20 km')
        const maxDistKm = parseInt(filterCriteria.distance.replace(' km', ''), 10);
        const propDist = p.distanceKm || (p.distanceMiles ? p.distanceMiles * 1.6 : 0.8);
        if (propDist > maxDistKm) return false;

        // 8. Availability ('Vacant Now' | 'Available Soon')
        if (filterCriteria.availability.length > 0 && !filterCriteria.availability.includes('Available Soon')) {
          if (p.status !== 'vacant_now') return false;
        }

        // 9. Amenities (Parking, Water, Wi-Fi, Security, CCTV, Balcony, Lift, Generator, Borehole, Gym, Swimming Pool)
        if (filterCriteria.amenities.length > 0) {
          const hasAll = filterCriteria.amenities.every((req) => matchesAmenityFilter(p, req));
          if (!hasAll) return false;
        }

        // 10. Verification ('Verified properties only')
        if (filterCriteria.verifiedOnly && !p.isVerified) return false;

        return true;
      }),
    [properties, searchQuery, filterCriteria, bnbGuests]
  );

  const filteredPropertiesRef = useRef(filteredProperties);
  filteredPropertiesRef.current = filteredProperties;

  const activeFilterCount = countActiveSidebarFilters(filterCriteria, searchQuery);
  const shortLocationLabel = searchedAreaLabel || currentLocation.split(',')[0] || 'Nairobi';
  const bnbStayNights = Math.max(
    1,
    Math.round((Date.parse(bnbCheckOut) - Date.parse(bnbCheckIn)) / (1000 * 60 * 60 * 24)) || 2
  );
  const bnbProperties = React.useMemo(
    () => properties.filter((p) => p.mode === 'bnb'),
    [properties]
  );

  const isFeedLoading = isLoadingListings || isSearchingArea;

  const areaBannerText = isFeedLoading
    ? `Fetching ${
        quickMode === 'BNB'
          ? 'BNB stays'
          : quickMode === 'Commercial'
          ? 'commercial spaces'
          : 'properties'
      } near ${shortLocationLabel}...`
    : quickMode === 'BNB'
    ? `${filteredProperties.length} ${filteredProperties.length === 1 ? 'BNB stay' : 'BNB stays'} · ${bnbStayNights}n · ${bnbGuests} ${bnbGuests === 1 ? 'guest' : 'guests'}`
    : quickMode === 'Commercial'
    ? `${filteredProperties.length} ${
        filteredProperties.length === 1 ? 'commercial space' : 'commercial spaces'
      } within ${filterCriteria.distance} of ${shortLocationLabel}`
    : `${filteredProperties.length} ${
        filteredProperties.length === 1 ? 'property' : 'properties'
      } within ${filterCriteria.distance} of ${shortLocationLabel}`;

  const compactAreaBannerText = isFeedLoading
    ? 'Updating...'
    : quickMode === 'BNB'
    ? `${filteredProperties.length} stays · ${bnbStayNights}n`
    : quickMode === 'Commercial'
    ? `${filteredProperties.length} ${filteredProperties.length === 1 ? 'space' : 'spaces'} · ${shortLocationLabel}`
    : `${filteredProperties.length} ${filteredProperties.length === 1 ? 'home' : 'homes'} · ${shortLocationLabel}`;

  // Keep selected property valid when filters narrow results
  const selectedPropertyId = selectedProperty?.id || null;
  useEffect(() => {
    if (filteredProperties.length === 0) {
      if (selectedPropertyId !== null) setSelectedProperty(null);
      return;
    }
    if (!selectedPropertyId || !filteredProperties.some((p) => p.id === selectedPropertyId)) {
      setSelectedProperty(filteredProperties[0]);
    }
  }, [filteredProperties, selectedPropertyId]);

  // Roomee Search Ranking Engine (11 Legitimate Marketplace Signals):
  // 1. Distance, 2. Search Relevance, 3. Budget Match, 4. Property Type,
  // 5. Availability Freshness, 6. Verification, 7. User Preferences,
  // 8. Property Quality, 9. Listing Completeness, 10. Viewing Availability, 11. Historical Engagement
  // + Strict decoupling of organic merit score from paid advertising (SPONSORED)
  const rankingContext = React.useMemo(() => ({
    searchQuery,
    maxBudget: filterCriteria.maxPrice < 200000 ? filterCriteria.maxPrice : undefined,
    targetPropertyType: filterCriteria.propertyTypes.length > 0 ? filterCriteria.propertyTypes[0] : undefined,
    userLocation: currentLocation,
    userPreferredBedrooms: filterCriteria.bedrooms !== 'Any' ? parseInt(filterCriteria.bedrooms, 10) : undefined,
    userPreferredAmenities: filterCriteria.amenities,
  }), [searchQuery, filterCriteria, currentLocation]);

  const rankingOutput = React.useMemo(() => {
    void promoTick;
    return SearchRankingEngine.rankProperties(filteredProperties, rankingContext);
  }, [filteredProperties, rankingContext, promoTick]);

  const rankedSearchResults: RankedPropertyResult[] = rankingOutput.rankedResults;
  const rankedFilteredProperties = React.useMemo(
    () => rankedSearchResults.map((r) => r.property),
    [rankedSearchResults]
  );

  // Sync homepage/carousel placements filtered strictly to user's active search parameters & availability
  useEffect(() => {
    let active = true;
    const purpose =
      quickMode === 'Commercial'
        ? 'COMMERCIAL'
        : quickMode === 'BNB'
        ? 'BNB'
        : quickMode === 'Buy'
        ? 'BUY'
        : 'RENT';
    promotionClient
      .getPlacements({
        surface: 'HOMEPAGE_FEATURED',
        purpose,
        query: searchQuery || undefined,
        minPrice: filterCriteria.minPrice > 0 ? filterCriteria.minPrice : undefined,
        maxPrice: filterCriteria.maxPrice < 200000 ? filterCriteria.maxPrice : undefined,
        propertyType:
          filterCriteria.propertyTypes.length > 0 ? filterCriteria.propertyTypes[0] : undefined,
        limit: 6,
      })
      .then((items) => {
        if (active) setHomepagePlacements(items);
      })
      .catch(() => {
        // Ignore transient network failures
      });
    return () => {
      active = false;
    };
  }, [quickMode, searchQuery, filterCriteria.minPrice, filterCriteria.maxPrice, filterCriteria.propertyTypes, promoTick]);

  const featuredBannerItems = React.useMemo(() => {
    const fallbackItems = PromotionsDb.getPlacementsForSurface('HOMEPAGE_FEATURED');
    const source = homepagePlacements.length > 0 ? homepagePlacements : fallbackItems;
    const matched: Array<{ placement: PromotedPlacementItem; property: Property }> = [];
    const seenIds = new Set<string>();

    for (const placement of source) {
      if (seenIds.has(placement.listingId)) continue;
      const prop = filteredProperties.find((p) => p.id === placement.listingId);
      if (!prop) continue;
      if (prop.status === 'reserved' || prop.availability_status === 'RESERVED') continue;
      seenIds.add(prop.id);
      matched.push({ placement, property: prop });
      if (matched.length >= 3) break;
    }
    return matched;
  }, [homepagePlacements, filteredProperties, promoTick]);

  // Record session-deduplicated IMPRESSION events for rendered featured & boosted placements
  useEffect(() => {
    if (isFeedLoading) return;
    for (const { placement, property } of featuredBannerItems) {
      void promotionClient.recordAnalyticsEvent({
        campaignId: placement.campaignId,
        listingId: property.id,
        eventType: 'IMPRESSION',
        surface: 'HOMEPAGE_FEATURED',
      });
    }
    for (const item of rankedSearchResults.slice(0, 8)) {
      if (!item.isSponsored || !item.sponsoredCampaign?.campaignId) continue;
      void promotionClient.recordAnalyticsEvent({
        campaignId: item.sponsoredCampaign.campaignId,
        listingId: item.property.id,
        eventType: 'IMPRESSION',
        surface: viewMode === 'map' ? 'SPONSORED_MAP_MARKER' : 'BOOSTED_SEARCH',
      });
    }
  }, [isFeedLoading, featuredBannerItems, rankedSearchResults, viewMode]);

  // Saved properties list
  const savedPropertiesList = React.useMemo(
    () => properties.filter((p) => savedPropertyIds.includes(p.id)),
    [properties, savedPropertyIds]
  );

  // Handle marker click: highlight marker + reveal & scroll carousel to card
  const handleSelectPropertyFromMap = React.useCallback((prop: Property) => {
    setSelectedProperty(prop);
    setIsMapCardsExpanded(true);
    const activePromo = PromotionsDb.getActiveCampaignForProperty(prop.id);
    if (activePromo) {
      void promotionClient.recordAnalyticsEvent({
        campaignId: activePromo.id,
        listingId: prop.id,
        eventType: 'LISTING_VIEW',
        surface: 'SPONSORED_MAP_MARKER',
      });
    }
    isScrollingProgrammatically.current = true;
    setTimeout(() => {
      const el = document.getElementById(`preview-card-${prop.id}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
      setTimeout(() => {
        isScrollingProgrammatically.current = false;
      }, 450);
    }, 30);
  }, []);

  // Handle horizontal card swiping: highlight corresponding marker on map
  const handleCarouselScroll = () => {
    if (isScrollingProgrammatically.current) return;
    if (!carouselRef.current) return;

    const container = carouselRef.current;
    const containerCenter = container.scrollLeft + container.clientWidth / 2;

    let closestProp: Property | null = null;
    let minDiff = Infinity;

    for (const p of filteredProperties) {
      const el = document.getElementById(`preview-card-${p.id}`);
      if (el) {
        const elCenter = el.offsetLeft + el.clientWidth / 2;
        const diff = Math.abs(containerCenter - elCenter);
        if (diff < minDiff) {
          minDiff = diff;
          closestProp = p;
        }
      }
    }

    if (closestProp !== null && (closestProp as Property).id !== selectedProperty?.id && minDiff < 140) {
      setSelectedProperty(closestProp);
    }
  };

  // Geospatial Query: "Search this area"
  const handleSearchThisArea = React.useCallback((panOffset: { x: number; y: number }, _zoomScale: number) => {
    setIsSearchingArea(true);

    setTimeout(() => {
      let areaName = 'Westlands';
      if (panOffset.x < -30 && panOffset.y < -20) {
        areaName = 'Riverside / Lavington';
      } else if (panOffset.x > 30 && panOffset.y > 20) {
        areaName = 'Kilimani / Upper Hill';
      } else if (panOffset.x > 30 && panOffset.y < -20) {
        areaName = 'Parklands / CBD';
      } else if (panOffset.y > 30) {
        areaName = 'Kilimani / Kileleshwa';
      } else if (panOffset.x < -30) {
        areaName = 'Riverside Drive';
      }

      setSearchedAreaLabel(areaName);
      setIsSearchingArea(false);

      // Focus first property in new visible bounds
      if (filteredPropertiesRef.current.length > 0) {
        handleSelectPropertyFromMap(filteredPropertiesRef.current[0]);
      }
    }, 380);
  }, [handleSelectPropertyFromMap]);

  const handleSelectNeighborhood = React.useCallback((hood: string | null) => {
    setSearchQuery(hood || '');
  }, []);

  // Viewing Flow Handlers
  const handleStartInstantViewing = (property: Property, requestRecord?: ViewingRequestRecord) => {
    const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
    if (activePromo) {
      void promotionClient.recordAnalyticsEvent({
        campaignId: activePromo.id,
        listingId: property.id,
        eventType: 'VIEW_NOW_REQUEST',
        surface: viewMode === 'map' ? 'SPONSORED_MAP_MARKER' : 'BOOSTED_SEARCH',
      });
    }
    setActiveProperty(property);
    setActiveCaretaker(property.caretaker);
    setDetailModalProperty(null);
    if (requestRecord) {
      setActiveViewingRequest(requestRecord);
    }
    setCurrentStep('searching_host');
  };

  const handleHostAccepted = (caretaker: Caretaker) => {
    setActiveCaretaker(caretaker);
    setCurrentStep('navigating');
  };

  const handleArrivedAtProperty = () => {
    setCurrentStep('viewing_active');
  };

  const handleReserveProperty = () => {
    setCurrentStep('reserving');
  };

  const handlePaymentSuccess = (summary: { amount: number; transactionId: string }) => {
    setPaymentData(summary);
    if (activeProperty) {
      setReservedPropertyId(activeProperty.id);
      // Automatically update unit availability to RESERVED with audit history
      LandlordDb.completeReservation(activeProperty.id, {
        hunterName: 'Maya Wanjiku',
        reservationCode: summary.transactionId,
        isMoveIn: false,
      });
      setProperties((prev) =>
        prev.map((p) => (p.id === activeProperty.id ? { 
          ...p, 
          status: 'reserved',
          availability_status: 'RESERVED',
          availability_confirmed_at: new Date().toISOString(),
          availability_confirmed_by: 'Roomee Automated Reservation Engine',
        } : p))
      );
    }
    setCurrentStep('move_in_ready');
  };

  const resetViewingFlow = () => {
    setCurrentStep('idle');
    setActiveProperty(null);
    setActiveCaretaker(null);
  };

  const handleOpenPropertyById = (propId: string) => {
    const prop = properties.find((p) => p.id === propId);
    if (prop) {
      setSelectedProperty(prop);
      setDetailModalProperty(prop);
    }
  };

  return (
    <div className="relative flex flex-col flex-1 min-h-0 h-full w-full roomee-ambient-canvas text-slate-900 dark:text-slate-100 overflow-hidden select-none font-sans transition-colors duration-200">
      {/* Floating System Push Notification Banner with interactive VIEW PROPERTY CTA */}
      <PushNotificationBanner onOpenProperty={handleOpenPropertyById} />

      {/* 1. TOP HEADER (Location selector, Notifications, Profile) */}
      <div className="roomee-glass-nav px-3 sm:px-4 py-2 z-30 shadow-xs flex items-center justify-between gap-2 transition-colors shrink-0">
        {/* Location selector */}
        <button
          type="button"
          onClick={() => setShowLocationModal(true)}
          className="flex items-center gap-1.5 sm:gap-2 cursor-pointer group min-w-0 flex-1 text-left"
        >
          <div className="w-8 h-8 rounded-full bg-teal-500/12 dark:bg-teal-400/15 text-brand-primary-light dark:text-teal-300 flex items-center justify-center border border-teal-500/25 dark:border-teal-400/25 group-hover:bg-teal-500/20 transition-colors shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider leading-tight">
              Location
            </span>
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentLocation}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors shrink-0" />
            </div>
          </div>
        </button>

        {/* Right: Scan QR, Messages, Notifications, Reviews, Safety & Profile Avatar */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Physical Roomee Sign QR Scanner Button (hidden on mobile Home since Scan QR is inline in search bar) */}
          <button
            type="button"
            onClick={() => setShowQrScannerModal(true)}
            className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-teal-500/12 dark:bg-teal-400/12 hover:bg-teal-500/20 border border-teal-500/25 dark:border-teal-400/25 items-center justify-center text-teal-700 dark:text-teal-300 transition-colors cursor-pointer shadow-2xs shrink-0 ${
              activeNavTab === 'home' ? 'hidden sm:flex' : 'flex'
            }`}
            title="Scan Roomee Sign QR Code"
            aria-label="Scan Roomee Sign QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>

          {/* Secure Messages Button */}
          <button
            type="button"
            onClick={() => setShowSecureMessagesModal(true)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/70 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/12 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shadow-2xs shrink-0"
            title="Messages"
            aria-label="Messages"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-white dark:border-[#0B1220]" />
          </button>

          {/* Notification icon */}
          <button
            type="button"
            onClick={() => setShowNotifications(true)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/70 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 border border-slate-200/80 dark:border-white/12 flex items-center justify-center text-slate-600 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifs}
              </span>
            )}
          </button>

          {/* Verified Reviews Button */}
          <button
            type="button"
            onClick={() => setShowReviewsModal(true)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-amber-500/12 dark:bg-amber-400/12 hover:bg-amber-500/20 border border-amber-500/25 dark:border-amber-400/25 flex items-center justify-center text-amber-600 dark:text-amber-300 transition-colors cursor-pointer shadow-2xs shrink-0"
            title="Reviews"
            aria-label="Verified Reviews"
          >
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
          </button>

          {/* Safety Center Quick Access */}
          <button
            type="button"
            onClick={() => setShowGlobalSafetyModal(true)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-rose-500/12 dark:bg-rose-400/12 hover:bg-rose-500/20 border border-rose-500/25 dark:border-rose-400/25 flex items-center justify-center text-rose-600 dark:text-rose-300 transition-colors cursor-pointer shadow-2xs shrink-0"
            title="Safety Center"
            aria-label="Safety Center"
          >
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </button>

          {/* Profile avatar (desktop/tablet; mobile uses bottom nav Profile tab to save header space) */}
          <button
            type="button"
            onClick={() => setActiveNavTab('profile')}
            className="hidden sm:block w-9 h-9 rounded-full overflow-hidden border-2 border-teal-500/40 dark:border-teal-400/40 hover:border-brand-primary-light transition-colors cursor-pointer shrink-0"
            title="View Profile"
            aria-label="View Profile"
          >
            <img
              src={CURRENT_HUNTER.avatar}
              alt={CURRENT_HUNTER.name}
              className="w-full h-full object-cover"
            />
          </button>
        </div>
      </div>

      {/* RENDER ACTIVE TAB */}
      {activeNavTab === 'explore' ? (
        <ExploreTab
          properties={properties}
          savedPropertyIds={savedPropertyIds}
          onToggleFavorite={toggleSaveProperty}
          onSelectProperty={(prop) => {
            setSelectedProperty(prop);
            setDetailModalProperty(prop);
          }}
          onRequestInstantViewing={(prop) => handleStartInstantViewing(prop)}
          onBookBnb={(prop) => setBnbBookingProperty(prop)}
          onFilterEstateInHome={(estateName, searchToken, preferredView) => {
            setCurrentLocation(`${estateName}, Nairobi`);
            setSearchQuery(searchToken);
            setViewMode(preferredView);
            setActiveNavTab('home');
            triggerListingsFetch(320);
            showTransientToast(`Showing verified listings in ${estateName}`);
          }}
          onOpenFindMeAHome={() => setShowFindMeAHome(true)}
          onOpenHostProfile={(profileId, hostName) =>
            setHostProfileTarget({ profileId, hostName })
          }
          onSubscribeAlert={(initialVals) => setAlertModalInitialValues(initialVals)}
          isLoading={isFeedLoading}
        />
      ) : activeNavTab === 'saved' ? (
        <SavedTab
          savedProperties={savedPropertiesList}
          onSelectProperty={(p) => setDetailModalProperty(p)}
          onStartTour={handleStartInstantViewing}
          onRemoveSavedProperty={(propertyId, e) => toggleSaveProperty(propertyId, e)}
          comparedPropertyIds={comparePropertyIds}
          onToggleCompare={handleToggleCompare}
          onOpenComparisonDrawer={() => setIsCompareDrawerOpen(true)}
        />
      ) : activeNavTab === 'viewings' ? (
        <ViewingsTab
          initialTab={activityCenterInitialTab}
          onStartNewViewing={() => setActiveNavTab('home')}
          onSelectProperty={(p) => setDetailModalProperty(p)}
          recentProperty={activeProperty}
          onReserveProperty={(p) => {
            setActiveProperty(p);
            setCurrentStep('reserving');
          }}
          onSwitchToTenant={onSwitchToTenant}
        />
      ) : activeNavTab === 'profile' ? (
        <ProfileTab onLogout={onLogout} />
      ) : (
        /* HOME TAB (Main Mobility Radar Experience) */
        <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* 2. SEARCH & 3. QUICK MODE SELECTOR SECTION */}
          <div className="bg-white/75 dark:bg-[#101B2D]/78 backdrop-blur-lg px-3 sm:px-4 pt-2 pb-2 border-b border-slate-200/80 dark:border-white/10 z-20 flex flex-col gap-2 shrink-0 max-h-[52dvh] sm:max-h-none overflow-y-auto sm:overflow-visible no-scrollbar shadow-xs">
            {/* Large search field with inline QR Sign Scanner */}
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search estate, town or landmark"
                className="w-full pl-9 pr-24 py-1.5 sm:py-2 text-base sm:text-xs roomee-glass-input rounded-xl font-medium"
              />
              <button
                type="button"
                onClick={() => setShowQrScannerModal(true)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-teal-500/12 dark:bg-teal-400/15 hover:bg-teal-500/20 border border-teal-500/25 dark:border-teal-400/25 text-teal-700 dark:text-teal-300 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                title="Scan physical Roomee QR sign at a property"
                aria-label="Scan QR sign"
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>Scan QR</span>
              </button>
            </div>

            {/* Responsive Quick Utility Banners: Active Tenancy, Find Me A Home & Recent Tour */}
            {!(isCompactMapHeader && viewMode === 'map') && (
              <div className="flex flex-col lg:flex-row lg:items-stretch gap-1.5 sm:gap-2">
                {/* Active Confirmed Tenancy Banner */}
                {confirmedTenancy && onSwitchToTenant && (
                  <div className="p-2 sm:p-2.5 bg-teal-500/10 dark:bg-teal-500/12 backdrop-blur-md border border-teal-500/25 dark:border-teal-400/25 rounded-xl sm:rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2.5 shadow-xs lg:flex-1 min-w-0">
                    <div className="flex items-center justify-between sm:justify-start gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                          <Key className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 whitespace-nowrap shrink-0">
                              Active Tenancy
                            </span>
                            <span className="hidden sm:inline text-[10px] text-slate-400 shrink-0" aria-hidden="true">·</span>
                            <span className="hidden sm:inline text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {confirmedTenancy.header?.property || 'Sunrise Apartments'} ({confirmedTenancy.header?.unit || 'Unit A4'})
                            </span>
                          </div>
                          <p className="hidden sm:block text-[11px] text-slate-600 dark:text-slate-300 truncate tabular-nums">
                            Rent: KSh {Number(confirmedTenancy.summary?.monthlyRent || 18000).toLocaleString()} · Due: {confirmedTenancy.summary?.nextDueDate || '1 Nov 2026'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={onSwitchToTenant}
                        className="sm:hidden px-2.5 py-1 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-[11px] font-semibold rounded-lg shrink-0 transition-all cursor-pointer flex items-center gap-1 shadow-xs whitespace-nowrap"
                      >
                        <span>Welcome Home</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Full readable tenancy line on mobile without mid-number truncation */}
                    <div className="sm:hidden flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-200 pl-9 tabular-nums">
                      <span className="font-semibold truncate">
                        {confirmedTenancy.header?.property || 'Sunrise Apartments'} ({confirmedTenancy.header?.unit || 'Unit A4'})
                      </span>
                      <span className="font-bold text-teal-800 dark:text-teal-300 whitespace-nowrap shrink-0">
                        KSh {Number(confirmedTenancy.summary?.monthlyRent || 18000).toLocaleString()} · {confirmedTenancy.summary?.nextDueDate || '1 Nov'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={onSwitchToTenant}
                      className="hidden sm:flex px-3 py-1.5 bg-teal-600 hover:bg-teal-700 active:scale-95 text-white text-xs font-semibold rounded-xl shrink-0 transition-all cursor-pointer items-center gap-1 shadow-xs whitespace-nowrap"
                    >
                      <span>Welcome Home</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* FIND ME A HOME Feature Action */}
                <button
                  type="button"
                  onClick={() => setShowFindMeAHome(true)}
                  className="w-full lg:flex-1 min-w-0 py-1.5 sm:py-2 px-3 bg-gradient-to-r from-brand-primary-dark via-slate-900 to-[#0F766E] text-white rounded-xl sm:rounded-2xl text-xs font-bold flex items-center justify-between gap-2 shadow-sm hover:shadow-md transition-all cursor-pointer border border-teal-500/30 group active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center shrink-0 border border-teal-500/30">
                      <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-300" />
                    </span>
                    <div className="text-left min-w-0">
                      <span className="text-xs font-bold text-teal-300 block leading-tight truncate">
                        Find Me A Home
                      </span>
                      <span className="hidden sm:block lg:hidden xl:block text-[11px] text-slate-300 font-normal leading-tight mt-0.5 truncate">
                        Location, budget & move-in match
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg sm:rounded-xl bg-brand-accent text-slate-950 text-[11px] font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform shadow-xs whitespace-nowrap shrink-0">
                    <span>Start</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </button>

                {/* Recent Tour Follow-up */}
                {!isRecentTourDismissed && (
                  <div className="bg-slate-900/90 dark:bg-[#101B2D]/90 backdrop-blur-md text-white px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl border border-teal-400/25 shadow-xs flex items-center justify-between gap-2 lg:flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="text-xs font-semibold text-white truncate">
                        Recent Tour · 1 Bed
                      </span>
                      <span className="text-xs font-bold text-teal-300 tabular-nums whitespace-nowrap shrink-0">
                        KSh 18,000/mo
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProperty(MOCK_PROPERTIES[0]);
                          setCurrentStep('reserving');
                        }}
                        className="px-2.5 py-1 rounded-lg sm:rounded-xl bg-brand-accent hover:brightness-110 text-slate-950 font-bold text-[11px] shrink-0 flex items-center gap-1 shadow-xs cursor-pointer whitespace-nowrap"
                      >
                        <span>Reserve Unit</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRecentTourDismissed(true)}
                        aria-label="Dismiss recent tour banner"
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quick Mode Selector (Rent, Buy, BNB, Commercial) */}
            <div className="flex items-center p-1 bg-slate-200/70 dark:bg-white/5 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-xl gap-0.5">
              {(['Rent', 'Buy', 'BNB', 'Commercial'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    if (quickMode !== mode) {
                      triggerListingsFetch(300);
                    }
                    setQuickMode(mode);
                    setActiveBnbStripPanel(null);
                    setFilterCriteria((prev) => ({
                      ...prev,
                      listingPurpose: mode,
                      bedrooms: 'Any',
                      bathrooms: 'Any',
                      propertyTypes: [],
                      minPrice: 0,
                      maxPrice: 200000,
                      amenities: [],
                    }));
                  }}
                  className={`flex-1 py-1.5 px-1.5 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                    quickMode === mode
                      ? 'bg-white/95 dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {mode === 'Commercial' && <Store className="w-3.5 h-3.5 shrink-0" />}
                  <span>{mode}</span>
                </button>
              ))}
            </div>

            {/* Interactive BNB Stay, Budget & Amenities Strip when BNB mode is active */}
            {quickMode === 'BNB' && (() => {
              const hasBnbBudgetFilter =
                filterCriteria.minPrice > 0 ||
                filterCriteria.maxPrice < BNB_UNLIMITED_MAX;
              const shortBnbBudget = !hasBnbBudgetFilter
                ? 'Budget'
                : filterCriteria.maxPrice >= BNB_UNLIMITED_MAX
                ? `${Math.round(filterCriteria.minPrice / 1000)}K+`
                : filterCriteria.minPrice === 0
                ? `≤ ${Math.round(filterCriteria.maxPrice / 1000)}K`
                : `${Math.round(filterCriteria.minPrice / 1000)}K–${Math.round(
                    filterCriteria.maxPrice / 1000
                  )}K`;
              const bnbAmenityCount = filterCriteria.amenities.length;

              return (
                <div className="space-y-2">
                  <div className="p-2 rounded-xl bg-teal-500/10 dark:bg-teal-500/12 backdrop-blur-md border border-teal-500/25 dark:border-teal-400/20 grid grid-cols-12 gap-1.5 items-center">
                    <div className="col-span-6 sm:col-span-3 flex items-center gap-1 roomee-glass-input px-2 py-1 rounded-lg">
                      <CalendarDays className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                      <input
                        type="date"
                        aria-label="BNB Check-in date"
                        value={bnbCheckIn}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBnbCheckIn(val);
                          if (val >= bnbCheckOut) {
                            const d = new Date(val);
                            d.setDate(d.getDate() + 1);
                            setBnbCheckOut(d.toISOString().slice(0, 10));
                          }
                        }}
                        className="w-full text-[11px] font-semibold bg-transparent text-slate-900 dark:text-white focus:outline-hidden"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-3 flex items-center gap-1 roomee-glass-input px-2 py-1 rounded-lg">
                      <CalendarDays className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                      <input
                        type="date"
                        aria-label="BNB Check-out date"
                        value={bnbCheckOut}
                        min={bnbCheckIn}
                        onChange={(e) => setBnbCheckOut(e.target.value)}
                        className="w-full text-[11px] font-semibold bg-transparent text-slate-900 dark:text-white focus:outline-hidden"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2 flex items-center justify-between gap-1 roomee-glass-input px-1.5 sm:px-2 py-1 rounded-lg">
                      <div className="flex items-center gap-1 min-w-0">
                        <Users className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                        <span className="text-[11px] font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                          <span>{bnbGuests}</span>
                          <span className="hidden sm:inline"> {bnbGuests === 1 ? 'Guest' : 'Guests'}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setBnbGuests((g) => Math.max(1, g - 1))}
                          className="w-6 h-6 sm:w-5 sm:h-5 rounded bg-slate-200/70 dark:bg-white/10 hover:bg-slate-300/70 dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                          aria-label="Fewer guests"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBnbGuests((g) => Math.min(8, g + 1))}
                          className="w-6 h-6 sm:w-5 sm:h-5 rounded bg-slate-200/70 dark:bg-white/10 hover:bg-slate-300/70 dark:hover:bg-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
                          aria-label="More guests"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveBnbStripPanel((prev) =>
                          prev === 'budget' ? null : 'budget'
                        )
                      }
                      aria-expanded={activeBnbStripPanel === 'budget'}
                      className={`col-span-4 sm:col-span-2 px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-between gap-1 transition-colors cursor-pointer tabular-nums ${
                        activeBnbStripPanel === 'budget' || hasBnbBudgetFilter
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'bg-white/75 dark:bg-white/8 border-slate-200/80 dark:border-white/12 text-slate-800 dark:text-slate-100 hover:border-[#0F766E]'
                      }`}
                    >
                      <span className="truncate">{shortBnbBudget}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          activeBnbStripPanel === 'budget' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveBnbStripPanel((prev) =>
                          prev === 'amenities' ? null : 'amenities'
                        )
                      }
                      aria-expanded={activeBnbStripPanel === 'amenities'}
                      className={`col-span-4 sm:col-span-2 px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-between gap-1 transition-colors cursor-pointer tabular-nums ${
                        activeBnbStripPanel === 'amenities' || bnbAmenityCount > 0
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'bg-white/75 dark:bg-white/8 border-slate-200/80 dark:border-white/12 text-slate-800 dark:text-slate-100 hover:border-[#0F766E]'
                      }`}
                    >
                      <span className="truncate">
                        {bnbAmenityCount > 0 ? `Amenities (${bnbAmenityCount})` : 'Amenities'}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          activeBnbStripPanel === 'amenities' ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {activeBnbStripPanel === 'budget' && (
                    <div className="p-3 rounded-2xl roomee-glass-modal animate-fade-in">
                      <BnbPriceRangeControl
                        minPrice={filterCriteria.minPrice}
                        maxPrice={filterCriteria.maxPrice}
                        onChange={(minPrice, maxPrice) =>
                          setFilterCriteria((prev) => ({
                            ...prev,
                            listingPurpose: 'BNB',
                            minPrice,
                            maxPrice,
                          }))
                        }
                        matchingCount={filteredProperties.length}
                        compact
                      />
                    </div>
                  )}

                  {activeBnbStripPanel === 'amenities' && (
                    <div className="p-3 rounded-2xl roomee-glass-modal animate-fade-in">
                      <BnbAmenitiesFilter
                        selectedAmenities={filterCriteria.amenities}
                        onChange={(nextAmenities) =>
                          setFilterCriteria((prev) => ({
                            ...prev,
                            listingPurpose: 'BNB',
                            amenities: nextAmenities,
                          }))
                        }
                        bnbProperties={bnbProperties}
                        compact
                      />
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Commercial Space Filter Strip when Commercial mode is active */}
            {quickMode === 'Commercial' && (() => {
              const commercialPool = properties.filter((p) => isCommercialProperty(p));
              const categoryTabs = [
                { id: 'All', label: 'All Spaces', count: commercialPool.length },
                {
                  id: 'Shop',
                  label: 'Shops',
                  count: commercialPool.filter((p) => getCommercialCategory(p) === 'shop').length,
                },
                {
                  id: 'Kiosk',
                  label: 'Kiosks',
                  count: commercialPool.filter((p) => getCommercialCategory(p) === 'kiosk').length,
                },
                {
                  id: 'Office',
                  label: 'Offices',
                  count: commercialPool.filter((p) => getCommercialCategory(p) === 'office').length,
                },
                {
                  id: 'Shelves',
                  label: 'Shelves',
                  count: commercialPool.filter((p) => getCommercialCategory(p) === 'shelves').length,
                },
              ];

              return (
                <div className="p-1.5 rounded-xl bg-teal-500/10 dark:bg-teal-500/12 backdrop-blur-md border border-teal-500/25 dark:border-teal-400/20 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-[#0F766E] dark:text-teal-300 whitespace-nowrap shrink-0">
                    <Store className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">Space Type:</span>
                  </div>
                  {categoryTabs.map((tab) => {
                    const isAll = tab.id === 'All';
                    const isSelected = isAll
                      ? filterCriteria.propertyTypes.length === 0
                      : filterCriteria.propertyTypes.includes(tab.id);
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setFilterCriteria((prev) => ({
                            ...prev,
                            listingPurpose: 'Commercial',
                            propertyTypes: isAll
                              ? []
                              : prev.propertyTypes.includes(tab.id)
                              ? prev.propertyTypes.filter((t) => t !== tab.id)
                              : [...prev.propertyTypes, tab.id],
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors cursor-pointer border tabular-nums ${
                          isSelected
                            ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                            : 'bg-white/80 dark:bg-white/8 border-slate-200/80 dark:border-white/12 text-slate-700 dark:text-slate-200 hover:border-[#0F766E]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`text-[10px] ${
                            isSelected ? 'text-teal-100' : 'text-slate-400 dark:text-slate-400'
                          }`}
                        >
                          ({tab.count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}

            {/* 4. ABOVE MAP BANNER & PRIMARY/SECONDARY CONTROLS */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 pt-0.5">
              {/* Mobile Top Line: Result count + Shortcuts toggle + ALWAYS-VISIBLE Filters & Map/List */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums truncate">
                    <span className="sm:hidden">{compactAreaBannerText}</span>
                    <span className="hidden sm:inline">{areaBannerText}</span>
                  </span>
                  {viewMode === 'map' && (
                    <button
                      type="button"
                      onClick={() => setIsCompactMapHeader((v) => !v)}
                      className="lg:hidden px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer"
                      aria-label={isCompactMapHeader ? 'Show quick banners' : 'Expand map space'}
                    >
                      <span>{isCompactMapHeader ? 'Shortcuts' : 'Less'}</span>
                      {isCompactMapHeader ? (
                        <ChevronDown className="w-3 h-3" />
                      ) : (
                        <ChevronUp className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>

                {/* Pinned primary actions on mobile (<lg): Filters & Map/List never scroll off-screen */}
                <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsFilterSidebarOpen((prev) => !prev)}
                    aria-expanded={isFilterSidebarOpen}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                      isFilterSidebarOpen || activeFilterCount > 0
                        ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                        : 'bg-white/80 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 text-slate-800 dark:text-slate-100 border-slate-200/80 dark:border-white/15'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">
                      Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </span>
                  </button>

                  <div className="flex items-center p-0.5 bg-slate-200/75 dark:bg-white/10 border border-slate-200/70 dark:border-white/10 rounded-lg shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewMode('map')}
                      className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center cursor-pointer ${
                        viewMode === 'map'
                          ? 'bg-white dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                      title="Map View"
                      aria-label="Map View"
                    >
                      <Map className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-white dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                      title="List View"
                      aria-label="List View"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Buttons: Quick Discovery Tools + Desktop Filters & View Switcher */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5 lg:pb-0">
                {/* Side-by-Side Compare Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => setIsCompareDrawerOpen(true)}
                  className={`px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    comparePropertyIds.length > 0
                      ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                      : 'bg-white/70 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/12'
                  }`}
                  title="Open side-by-side property comparison drawer (up to 3)"
                >
                  <Scale className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Compare{comparePropertyIds.length > 0 ? ` (${comparePropertyIds.length}/3)` : ''}
                  </span>
                </button>

                {/* Subscribe to Listing Alerts CTA */}
                <button
                  type="button"
                  onClick={() => {
                    const hood =
                      searchQuery.trim() ||
                      currentLocation.split(',')[0]?.trim() ||
                      'Westlands';
                    setAlertModalInitialValues({
                      location: hood,
                      neighborhoods: [hood],
                      minBudget: filterCriteria.minPrice,
                      maxBudget: filterCriteria.maxPrice,
                      propertyTypes:
                        quickMode === 'BNB'
                          ? ['BNB / Short Stay']
                          : quickMode === 'Commercial'
                          ? filterCriteria.propertyTypes.length > 0
                            ? filterCriteria.propertyTypes
                            : ['Shop', 'Kiosk', 'Office', 'Shelves']
                          : filterCriteria.propertyTypes.length > 0
                          ? filterCriteria.propertyTypes
                          : ['1 Bedroom Apartment'],
                      bedrooms:
                        filterCriteria.bedrooms === 'Any'
                          ? 'Any'
                          : filterCriteria.bedrooms === '5+'
                          ? '4+'
                          : (filterCriteria.bedrooms as '1' | '2' | '3' | '4+'),
                      amenities: filterCriteria.amenities,
                    });
                  }}
                  className="px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer bg-white/70 dark:bg-white/8 hover:bg-teal-500/12 dark:hover:bg-teal-400/15 text-slate-700 dark:text-slate-200 hover:text-[#0F766E] dark:hover:text-teal-300 border border-slate-200/80 dark:border-white/12 whitespace-nowrap shrink-0"
                  title="Subscribe to email or push alerts for this search"
                >
                  <Bell className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                  <span>Alerts</span>
                </button>

                {/* Nearby Available Slots CTA */}
                <button
                  type="button"
                  onClick={() => setIsNearbySlotsOpen(true)}
                  className={`px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isNearbySlotsOpen
                      ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                      : 'bg-teal-500/10 dark:bg-teal-400/12 hover:bg-teal-500/20 text-[#0F766E] dark:text-teal-300 border-teal-500/25 dark:border-teal-400/25'
                  }`}
                  title="Browse nearby available viewing slots around your location"
                >
                  <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                  <span>Nearby Slots</span>
                </button>

                {/* Quick Recommended Switch */}
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    viewMode === 'list'
                      ? 'bg-teal-700 border-teal-700 text-white shadow-xs'
                      : 'bg-teal-500/10 dark:bg-teal-400/12 hover:bg-teal-500/20 text-teal-800 dark:text-teal-300 border-teal-500/25 dark:border-teal-400/25'
                  }`}
                  title="View Recommended for You listings"
                >
                  <Sparkles className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                  <span className="sm:hidden">For You</span>
                  <span className="hidden sm:inline">Recommended</span>
                </button>

                {/* Desktop Sidebar Filters toggle button with active filter count */}
                <button
                  type="button"
                  onClick={() => setIsFilterSidebarOpen((prev) => !prev)}
                  aria-expanded={isFilterSidebarOpen}
                  className={`hidden lg:flex px-2.5 py-1 text-xs font-semibold rounded-lg items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isFilterSidebarOpen || activeFilterCount > 0
                      ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                      : 'bg-white/70 dark:bg-white/8 hover:bg-white dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 border-slate-200/80 dark:border-white/12'
                  }`}
                  title={isFilterSidebarOpen ? 'Hide search and filter sidebar' : 'Show search and filter sidebar'}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="tabular-nums">
                    Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </span>
                </button>

                {/* Desktop Map/List toggle */}
                <div className="hidden lg:flex items-center p-0.5 bg-slate-200/70 dark:bg-white/8 border border-slate-200/70 dark:border-white/10 rounded-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
                      viewMode === 'map'
                        ? 'bg-white/95 dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                    title="Map View"
                    aria-label="Map View"
                  >
                    <Map className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
                      viewMode === 'list'
                        ? 'bg-white/95 dark:bg-[#0F766E] text-[#0F766E] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                    title="List View"
                    aria-label="List View"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* MAIN SECTION: Collapsible Search & Filter Sidebar + Interactive Map / List Feed */}
          <div className="relative flex-1 flex min-h-0 overflow-hidden">
            <HunterFilterSidebar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              filters={filterCriteria}
              onChangeFilters={(next) => {
                setFilterCriteria(next);
                setQuickMode(next.listingPurpose);
              }}
              currentLocation={currentLocation}
              onOpenLocationModal={() => setShowLocationModal(true)}
              allProperties={properties}
              matchingCount={filteredProperties.length}
              isOpen={isFilterSidebarOpen}
              onClose={() => setIsFilterSidebarOpen(false)}
              onOpenAlertModal={(initialVals) => setAlertModalInitialValues(initialVals)}
            />

            <div className="relative flex-1 min-w-0 h-full overflow-hidden">
              {viewMode === 'map' ? (
                <div className="relative w-full h-full">
                {/* Interactive Map with Pan, Zoom, D3 Affordability Heatmap, and Search this area */}
                <InteractiveRadarMap
                  properties={filteredProperties}
                  marketProperties={properties}
                  selectedProperty={selectedProperty}
                  onSelectProperty={handleSelectPropertyFromMap}
                  caretakers={CARETAKERS}
                  onSearchThisArea={handleSearchThisArea}
                  isSearchingArea={isSearchingArea}
                  isLoading={isLoadingListings}
                  activeNeighborhood={searchQuery || null}
                  onSelectNeighborhood={handleSelectNeighborhood}
                  userGpsCoords={anchorCoords}
                  focusAreaCoords={anchorCoords}
                />

                {/* 5. BOTTOM PROPERTY CARDS: Sleek Collapsible Horizontal Carousel (raised clear of map attribution) */}
                <div className="absolute bottom-4 sm:bottom-6 inset-x-0 z-30 pointer-events-none">
                  {isFeedLoading ? (
                    isMapCardsExpanded ? (
                      <MapPreviewCarouselSkeleton count={3} />
                    ) : null
                  ) : rankedSearchResults.length === 0 ? (
                    <div className="w-full flex justify-center px-4">
                      <div className="roomee-glass-modal rounded-2xl p-4 text-center max-w-xs space-y-2.5 pointer-events-auto">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                          No vacant properties in this radius
                        </span>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400">
                          Pan the map or adjust your active filters to explore nearby homes.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCriteria({
                              ...DEFAULT_FILTERS,
                              listingPurpose: quickMode,
                            });
                            setSearchQuery('');
                          }}
                          className="min-h-[40px] px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Reset Filters
                        </button>
                      </div>
                    </div>
                  ) : !isMapCardsExpanded ? (
                    <div className="w-full flex justify-center px-3">
                      <button
                        type="button"
                        onClick={() => setIsMapCardsExpanded(true)}
                        className="pointer-events-auto min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/94 dark:bg-[#0F172A]/94 backdrop-blur-xl border border-slate-200/85 dark:border-white/15 shadow-[0_12px_32px_rgb(15,23,42,0.18)] text-xs font-bold text-slate-900 dark:text-white hover:border-[#14B8A6] transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <span className="tabular-nums">
                          Show {rankedSearchResults.length}{' '}
                          {rankedSearchResults.length === 1 ? 'listing' : 'listings'}
                        </span>
                        {selectedProperty && (
                          <span className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] truncate max-w-[140px] tabular-nums">
                            · KSh{' '}
                            {(selectedProperty.mode === 'bnb'
                              ? selectedProperty.nightlyRate || selectedProperty.rentMonthly
                              : selectedProperty.rentMonthly
                            ).toLocaleString()}
                          </span>
                        )}
                        <ChevronUp className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex justify-center sm:justify-start px-3 sm:px-4">
                        <button
                          type="button"
                          onClick={() => setIsMapCardsExpanded(false)}
                          className="pointer-events-auto min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/92 dark:bg-[#0F172A]/92 backdrop-blur-xl border border-slate-200/85 dark:border-white/15 shadow-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#14B8A6] transition-colors cursor-pointer"
                          aria-label="Hide map property cards to view full map"
                        >
                          <span className="tabular-nums">
                            Hide cards ({rankedSearchResults.length})
                          </span>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                        </button>
                      </div>
                      <div
                        ref={carouselRef}
                        onScroll={handleCarouselScroll}
                        className="flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory px-3 sm:px-4 pt-0.5 pb-1.5 no-scrollbar scroll-smooth pointer-events-auto"
                      >
                        {rankedSearchResults.map((result) => {
                          const prop = result.property;
                          const isSelected = selectedProperty?.id === prop.id;
                          const fresh = classifyVacancyFreshness(prop.availability_confirmed_at || prop.availability_updated_at);
                          const isReserved = prop.status === 'reserved' || prop.availability_status === 'RESERVED';
                          const displayPrice =
                            prop.mode === 'bnb'
                              ? prop.nightlyRate || prop.rentMonthly
                              : prop.rentMonthly;
                          void reviewsTick;
                          const bnbRating =
                            prop.mode === 'bnb' ? ReviewsDb.getBnbRatingSummary(prop.id) : null;

                          return (
                            <div
                              key={prop.id}
                              id={`preview-card-${prop.id}`}
                              onClick={() => handleSelectPropertyFromMap(prop)}
                              className={`group roomee-listing-card-hover w-[calc(100vw-3rem)] max-w-[328px] sm:w-[356px] shrink-0 snap-center bg-white/94 dark:bg-[#0F172A]/94 backdrop-blur-xl rounded-2xl p-2.5 sm:p-3 border cursor-pointer shadow-[0_14px_36px_rgb(15,23,42,0.16)] dark:shadow-[0_16px_40px_rgb(2,6,23,0.55)] overflow-hidden ${
                                isSelected
                                  ? 'border-[#0F766E] dark:border-[#14B8A6] ring-2 ring-[#14B8A6]/45'
                                  : isReserved || result.isSponsored
                                  ? 'border-amber-400/75 dark:border-amber-500/50'
                                  : fresh.isStale
                                  ? 'border-rose-400/75 dark:border-rose-700/60'
                                  : 'border-slate-200/85 dark:border-white/12 hover:border-[#14B8A6]'
                              }`}
                            >
                              {/* Top Split: Photo Thumbnail + Clear Price & Spec Stack */}
                              <div className="flex gap-2.5 sm:gap-3 items-stretch">
                                <div className="relative w-[78px] h-[78px] sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                                  <img
                                    src={prop.images[0]}
                                    alt={prop.title}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      e.currentTarget.src = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80';
                                    }}
                                    className="w-full h-full object-cover roomee-card-img-zoom"
                                  />
                                  <button
                                    type="button"
                                    onClick={(e) => toggleSaveProperty(prop.id, e)}
                                    className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-white/92 dark:bg-slate-900/92 backdrop-blur-xs flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-rose-500 shadow-sm cursor-pointer"
                                    aria-label="Save property"
                                  >
                                    <Heart
                                      className={`w-3.5 h-3.5 ${
                                        savedPropertyIds.includes(prop.id)
                                          ? 'fill-rose-500 text-rose-500'
                                          : ''
                                      }`}
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setVirtualTourProperty(prop);
                                    }}
                                    className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-950/88 hover:bg-teal-700 text-white text-[10px] font-semibold flex items-center gap-1 border border-white/15 cursor-pointer transition-colors"
                                    title="Launch 360-degree virtual tour"
                                  >
                                    <Compass className="w-2.5 h-2.5 text-teal-300" />
                                    <span>360°</span>
                                  </button>
                                </div>

                                <div className="flex-1 min-w-0 flex flex-col justify-between gap-0.5">
                                  {/* Price Row: Full Unclipped Price + Match Score */}
                                  <div className="flex items-baseline justify-between gap-2">
                                    <div className="min-w-0 flex items-baseline gap-1">
                                      <span className="text-[15px] sm:text-base font-extrabold text-[#0F172A] dark:text-white tabular-nums tracking-tight whitespace-nowrap">
                                        KSh {displayPrice.toLocaleString()}
                                      </span>
                                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        {getPriceSuffix(prop)}
                                      </span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedRankedResult(result);
                                      }}
                                      className="text-[11px] font-bold text-[#0F766E] dark:text-teal-300 hover:underline cursor-pointer shrink-0 tabular-nums whitespace-nowrap"
                                      title="View ranking breakdown"
                                    >
                                      ★ {Math.round(result.totalOrganicScore)}
                                    </button>
                                  </div>

                                  {/* Title */}
                                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {prop.title}
                                  </h3>

                                  {/* Specs & Guest Review Rating */}
                                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 truncate tabular-nums">
                                    <span className="font-medium text-slate-900 dark:text-slate-100">
                                      {getListingUnitLabel(prop)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    {isCommercialProperty(prop) ? (
                                      <span className="truncate">{formatListingPrimarySpec(prop)}</span>
                                    ) : prop.mode === 'bnb' ? (
                                      <span>Up to {prop.maxGuests || 2} guests</span>
                                    ) : (
                                      <span>{prop.distanceKm || (prop.distanceMiles * 1.6).toFixed(1)} km</span>
                                    )}
                                    {bnbRating && bnbRating.reviewCount > 0 && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="inline-flex items-center gap-0.5 font-bold text-slate-900 dark:text-white">
                                          <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                          <span>{bnbRating.avgRating.toFixed(1)}</span>
                                          <span className="text-slate-400 font-normal">({bnbRating.reviewCount})</span>
                                        </span>
                                      </>
                                    )}
                                  </div>

                                  {/* Clean Status & Mode Line */}
                                  <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] font-semibold leading-tight">
                                    {prop.mode === 'bnb' && (
                                      <span className="text-[#0F766E] dark:text-teal-300 whitespace-nowrap">
                                        {prop.instantBook !== false ? 'Instant Book' : `${prop.minNights || 1}n min`}
                                      </span>
                                    )}
                                    {result.isSponsored && (
                                      <>
                                        {prop.mode === 'bnb' && <span className="text-slate-400" aria-hidden="true">·</span>}
                                        <span className="text-amber-700 dark:text-amber-300 whitespace-nowrap">{result.badgeLabel || 'Sponsored'}</span>
                                      </>
                                    )}
                                    {(prop.mode === 'bnb' || result.isSponsored) && (
                                      <span className="text-slate-400" aria-hidden="true">·</span>
                                    )}
                                    {isReserved ? (
                                      <span className="text-amber-600 dark:text-amber-400 whitespace-nowrap">Reserved</span>
                                    ) : fresh.isStale ? (
                                      <span className="text-rose-600 dark:text-rose-400 whitespace-nowrap">Check Availability</span>
                                    ) : (
                                      <span className="text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                        {prop.mode === 'bnb' ? 'Ready Tonight' : 'Vacant Now'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Full-Width Responsive Bottom Action Bar */}
                              <div className="pt-2 mt-2 border-t border-slate-100 dark:border-white/10 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (prop.mode === 'bnb') {
                                      setBnbBookingProperty(prop);
                                    } else {
                                      handleStartInstantViewing(prop);
                                    }
                                  }}
                                  className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center whitespace-nowrap"
                                >
                                  {prop.mode === 'bnb' ? 'Book Stay' : 'View Now'}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailModalProperty(prop);
                                  }}
                                  className="min-h-[40px] px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#0F172A] dark:text-slate-100 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  Details
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => handleToggleCompare(prop, e)}
                                  className={`min-h-[40px] w-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                                    comparePropertyIds.includes(prop.id)
                                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                                      : 'bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-600 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-teal-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                  title={
                                    comparePropertyIds.includes(prop.id)
                                      ? 'Remove from Comparison'
                                      : 'Compare Side-by-Side (max 3)'
                                  }
                                  aria-label={`Compare ${prop.title}`}
                                >
                                  {comparePropertyIds.includes(prop.id) ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Scale className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setQrPassProperty(prop);
                                  }}
                                  className="min-h-[40px] w-10 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-600 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-teal-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                                  title="Generate Caretaker & Emergency QR Pass"
                                  aria-label={`Generate QR code for ${prop.title}`}
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
          ) : (
              /* Full List Feed View */
              <div className="h-full w-full overflow-y-auto overscroll-contain p-4 space-y-3 no-scrollbar pb-6">
                {quickMode === 'BNB' && (
                  <div className="p-3.5 rounded-2xl roomee-glass-card space-y-3">
                    <BnbPriceRangeControl
                      minPrice={filterCriteria.minPrice}
                      maxPrice={filterCriteria.maxPrice}
                      onChange={(minPrice, maxPrice) =>
                        setFilterCriteria((prev) => ({
                          ...prev,
                          listingPurpose: 'BNB',
                          minPrice,
                          maxPrice,
                        }))
                      }
                      matchingCount={filteredProperties.length}
                    />
                    <div className="pt-3 border-t border-slate-200/70 dark:border-white/10">
                      <BnbAmenitiesFilter
                        selectedAmenities={filterCriteria.amenities}
                        onChange={(nextAmenities) =>
                          setFilterCriteria((prev) => ({
                            ...prev,
                            listingPurpose: 'BNB',
                            amenities: nextAmenities,
                          }))
                        }
                        bnbProperties={bnbProperties}
                      />
                    </div>
                  </div>
                )}

                {/* Featured & Sponsored Properties Showcase (capped & matching active filters) */}
                {!isFeedLoading && featuredBannerItems.length > 0 && (
                  <div className="space-y-2.5 p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-white/75 to-teal-500/10 dark:from-amber-500/10 dark:via-[#101B2D]/80 dark:to-teal-500/10 backdrop-blur-md border border-amber-400/40 dark:border-amber-400/25 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                          Featured Properties
                        </h3>
                      </div>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30">
                        Paid Promotion · Filter Matched
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {featuredBannerItems.map(({ placement, property: featProp }) => {
                        const featPrice =
                          featProp.mode === 'bnb'
                            ? featProp.nightlyRate || featProp.rentMonthly
                            : featProp.rentMonthly;
                        return (
                          <div
                            key={placement.campaignId}
                            onClick={() => {
                              void promotionClient.recordAnalyticsEvent({
                                campaignId: placement.campaignId,
                                listingId: featProp.id,
                                eventType: 'LISTING_VIEW',
                                surface: 'HOMEPAGE_FEATURED',
                              });
                              setSelectedProperty(featProp);
                              setDetailModalProperty(featProp);
                            }}
                            className="roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl border-amber-400/50 dark:border-amber-400/30 overflow-hidden cursor-pointer flex flex-col justify-between group"
                          >
                            <div className="relative h-28 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <img
                                src={featProp.images[0]}
                                alt={featProp.title}
                                loading="lazy"
                                className="w-full h-full object-cover roomee-card-img-zoom"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                                {placement.badgeLabel}
                              </span>
                              <div className="absolute bottom-2 left-2.5 right-2.5 text-white flex items-baseline justify-between gap-1">
                                <span className="text-xs font-bold truncate">{featProp.title}</span>
                                <span className="text-xs font-extrabold text-teal-300 tabular-nums shrink-0">
                                  KSh {featPrice.toLocaleString()}
                                </span>
                              </div>
                            </div>
                            <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-slate-500 dark:text-slate-400 truncate">
                                {featProp.neighborhood} · {getListingUnitLabel(featProp)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void promotionClient.recordAnalyticsEvent({
                                    campaignId: placement.campaignId,
                                    listingId: featProp.id,
                                    eventType: featProp.mode === 'bnb' ? 'VIEWING_BOOKING' : 'VIEW_NOW_REQUEST',
                                    surface: 'HOMEPAGE_FEATURED',
                                  });
                                  if (featProp.mode === 'bnb') {
                                    setBnbBookingProperty(featProp);
                                  } else {
                                    handleStartInstantViewing(featProp);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white font-semibold text-[10px] shrink-0 cursor-pointer"
                              >
                                {featProp.mode === 'bnb' ? 'Book Stay' : 'View Now'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Nearby Available Viewing Slots Suggestions */}
                <NearbySlotsSuggestions
                  variant="inline"
                  properties={properties}
                  anchorCoords={anchorCoords}
                  locationLabel={currentLocation}
                  activeMode={quickMode}
                  onSelectProperty={(p) => {
                    setSelectedProperty(p);
                    setDetailModalProperty(p);
                  }}
                  onRequestInstantViewing={(p, record) =>
                    handleStartInstantViewing(p, record)
                  }
                  onBookBnb={(p) => setBnbBookingProperty(p)}
                  onChangeLocation={() => setShowLocationModal(true)}
                  onSlotBooked={(booking) => {
                    showTransientToast(
                      `Slot booked: ${booking.timeSlot} (${booking.propertyTitle}) · Check-in PIN ${booking.viewingPin}`
                    );
                  }}
                />

                {/* Smart Recommendations */}
                <SmartRecommendationsSection
                  properties={properties}
                  onSelectProperty={(p) => setDetailModalProperty(p)}
                  onRequestInstantViewing={handleStartInstantViewing}
                  userLocation={currentLocation}
                  isLoading={isFeedLoading}
                />

                {isFeedLoading ? (
                  <PropertyListingGridSkeleton count={6} layout="feed" />
                ) : rankedSearchResults.length === 0 ? (
                  <div className="py-16 text-center space-y-3 roomee-glass-card rounded-2xl p-6">
                    <div className="w-12 h-12 rounded-full bg-slate-200/70 dark:bg-white/10 flex items-center justify-center text-slate-400 mx-auto">
                      <Search className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        No Properties Match Your Search
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto mt-1 leading-relaxed">
                        Try broadening your price range, clearing amenity filters, or searching another neighborhood.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const hood = searchQuery.trim() || currentLocation.split(',')[0]?.trim() || 'Westlands';
                          setAlertModalInitialValues({
                            location: hood,
                            neighborhoods: [hood],
                            minBudget: filterCriteria.minPrice,
                            maxBudget: filterCriteria.maxPrice,
                            propertyTypes:
                              quickMode === 'BNB'
                                ? ['BNB / Short Stay']
                                : quickMode === 'Commercial'
                                ? filterCriteria.propertyTypes.length > 0
                                  ? filterCriteria.propertyTypes
                                  : ['Shop', 'Kiosk', 'Office', 'Shelves']
                                : filterCriteria.propertyTypes.length > 0
                                ? filterCriteria.propertyTypes
                                : ['1 Bedroom Apartment'],
                          });
                        }}
                        className="px-4 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-colors inline-flex items-center gap-1.5"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Notify Me When Available</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterCriteria({
                            ...DEFAULT_FILTERS,
                            listingPurpose: quickMode,
                          });
                          setSearchQuery('');
                        }}
                        className="px-4 py-2 bg-slate-900 dark:bg-white/12 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer hover:bg-slate-800 dark:hover:bg-white/20 transition-colors inline-block"
                      >
                        Reset All Filters
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {rankedSearchResults.map((result) => {
                    const prop = result.property;
                    const fresh = classifyVacancyFreshness(prop.availability_confirmed_at || prop.availability_updated_at);
                    const isReserved = prop.status === 'reserved' || prop.availability_status === 'RESERVED';
                    const displayPrice =
                      prop.mode === 'bnb'
                        ? prop.nightlyRate || prop.rentMonthly
                        : prop.rentMonthly;
                    void reviewsTick;
                    const bnbRating =
                      prop.mode === 'bnb' ? ReviewsDb.getBnbRatingSummary(prop.id) : null;

                    return (
                      <div
                        key={prop.id}
                        onClick={() => {
                          setSelectedProperty(prop);
                          setDetailModalProperty(prop);
                        }}
                        className={`group roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl p-3.5 cursor-pointer flex flex-col justify-between gap-3 ${
                          isReserved
                            ? 'border-amber-300 dark:border-amber-500/40'
                            : result.isSponsored
                            ? 'border-amber-400/70 dark:border-amber-400/40'
                            : fresh.isStale
                            ? 'border-rose-300 dark:border-rose-500/40'
                            : ''
                        }`}
                      >
                        <div className="flex gap-3">
                          <div className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800">
                            <img
                              src={prop.images[0]}
                              alt={prop.title}
                              loading="lazy"
                              decoding="async"
                              onError={(e) => {
                                e.currentTarget.src = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80';
                              }}
                              className="w-full h-full object-cover roomee-card-img-zoom"
                            />
                            <div className="absolute bottom-1 left-1 bg-slate-900/85 text-white text-[10px] font-medium px-1.5 py-0.5 rounded">
                              {prop.distanceKm || (prop.distanceMiles * 1.6).toFixed(1)} km
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setVirtualTourProperty(prop);
                              }}
                              className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-slate-950/85 hover:bg-teal-700 text-white text-[10px] font-semibold flex items-center gap-1 border border-white/20 cursor-pointer transition-colors"
                              title="Open 360° interactive virtual tour"
                            >
                              <Compass className="w-2.5 h-2.5 text-teal-300" />
                              <span>360°</span>
                            </button>
                          </div>

                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                <div className="flex items-baseline gap-1">
                                  <span className="text-base font-extrabold text-[#0F172A] dark:text-white tabular-nums whitespace-nowrap">
                                    KSh {displayPrice.toLocaleString()}
                                  </span>
                                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                    {getPriceSuffix(prop)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedRankedResult(result);
                                  }}
                                  className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-[#14B8A6] text-[11px] font-bold border border-teal-200 dark:border-teal-800 cursor-pointer tabular-nums shrink-0"
                                >
                                  <span>★ {Math.round(result.totalOrganicScore)}</span>
                                </button>
                              </div>

                              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white truncate mt-0.5">
                                {prop.title}
                              </h3>

                              <div className="text-xs text-[#64748B] dark:text-slate-400 flex items-center gap-1.5 flex-wrap mt-0.5 tabular-nums">
                                {isCommercialProperty(prop) ? (
                                  <>
                                    <span className="font-medium text-slate-800 dark:text-slate-200">
                                      {getListingUnitLabel(prop)}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>{formatListingPrimarySpec(prop)}</span>
                                  </>
                                ) : (
                                  <>
                                    <span>{prop.bedrooms === 0 ? 'Studio' : `${prop.bedrooms} Bed`}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{prop.bathrooms} Bath</span>
                                  </>
                                )}
                                {prop.mode === 'bnb' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Max {prop.maxGuests || 2} guests</span>
                                  </>
                                )}
                                {bnbRating && bnbRating.reviewCount > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-0.5 font-bold text-slate-800 dark:text-slate-100">
                                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                      <span>{bnbRating.avgRating.toFixed(1)}</span>
                                      <span className="text-slate-400 font-normal">
                                        ({bnbRating.reviewCount})
                                      </span>
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 text-[11px] font-semibold flex-wrap pt-1">
                              {prop.mode === 'bnb' && (
                                <span className="text-[#0F766E] dark:text-teal-300">
                                  BNB · {prop.instantBook !== false ? 'Instant Book' : `${prop.minNights || 1}n min`}
                                </span>
                              )}
                              {result.isSponsored && (
                                <span className="text-amber-700 dark:text-amber-300">
                                  {result.badgeLabel || 'Sponsored'}
                                </span>
                              )}
                              {isReserved ? (
                                <span className="text-[#D97706] dark:text-amber-400">
                                  Reserved
                                </span>
                              ) : fresh.isStale ? (
                                <span className="text-[#DC2626] dark:text-rose-400">
                                  Check Availability
                                </span>
                              ) : (
                                <span className="text-[#16A34A] dark:text-emerald-400">
                                  {prop.mode === 'bnb' ? 'Ready Tonight' : 'Vacant Now'}
                                </span>
                              )}
                            </div>

                            {prop.mode === 'bnb' && prop.amenities.length > 0 && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                                {[
                                  ...filterCriteria.amenities.filter((req) =>
                                    matchesAmenityFilter(prop, req)
                                  ),
                                  ...prop.amenities.filter(
                                    (a) =>
                                      !filterCriteria.amenities.some(
                                        (req) =>
                                          a.toLowerCase().includes(req.toLowerCase()) ||
                                          req.toLowerCase().includes(a.toLowerCase())
                                      )
                                  ),
                                ]
                                  .slice(0, 4)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                          {prop.mode === 'bnb' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setBnbBookingProperty(prop);
                              }}
                              className="min-h-[38px] px-3.5 py-1.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                            >
                              Book BNB
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetailModalProperty(prop);
                            }}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                              prop.mode === 'bnb'
                                ? 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100'
                                : 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                            }`}
                          >
                            View Details
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleToggleCompare(prop, e)}
                            className={`min-h-[38px] px-2.5 py-1.5 border rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1 whitespace-nowrap ${
                              comparePropertyIds.includes(prop.id)
                                ? 'bg-[#0F766E] border-[#0F766E] text-white'
                                : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                            }`}
                            title="Select up to 3 properties to compare side-by-side"
                          >
                            {comparePropertyIds.includes(prop.id) ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Scale className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                            )}
                            <span>{comparePropertyIds.includes(prop.id) ? 'Comparing' : 'Compare'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setQrPassProperty(prop);
                            }}
                            className="min-h-[38px] px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1 whitespace-nowrap"
                            title="Generate Property QR Code for Caretaker & Emergency Lines"
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
                            <span>QR Pass</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  </div>
              )}
            </div>
            )}
            </div>
          </div>
        </div>
      )}

      {/* 6. BOTTOM NAVIGATION (Home, Explore, Saved, Viewings, Profile) */}
      <nav
        aria-label="Hunter portal navigation"
        className="roomee-glass-nav border-t border-b-0 border-slate-200/80 dark:border-white/10 px-2 sm:px-4 py-1 pb-[max(0.45rem,env(safe-area-inset-bottom))] z-40 shadow-lg flex items-center justify-around sm:justify-center sm:gap-4 md:gap-8 shrink-0"
      >
        <button
          type="button"
          onClick={() => setActiveNavTab('home')}
          className={`min-h-[46px] flex-1 sm:flex-initial sm:min-w-[70px] flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-2xl transition-colors cursor-pointer ${
            activeNavTab === 'home'
              ? 'text-brand-primary-light dark:text-teal-400 bg-teal-500/10 dark:bg-teal-400/10 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <HomeIcon className="w-5 h-5" />
          <span className="text-[10px] leading-none">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNavTab('explore')}
          className={`min-h-[46px] flex-1 sm:flex-initial sm:min-w-[70px] flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-2xl transition-colors cursor-pointer ${
            activeNavTab === 'explore'
              ? 'text-brand-primary-light dark:text-teal-400 bg-teal-500/10 dark:bg-teal-400/10 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] leading-none">Explore</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNavTab('saved')}
          className={`min-h-[46px] flex-1 sm:flex-initial sm:min-w-[70px] flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-2xl transition-colors cursor-pointer relative ${
            activeNavTab === 'saved'
              ? 'text-brand-primary-light dark:text-teal-400 bg-teal-500/10 dark:bg-teal-400/10 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <div className="relative">
            <Bookmark className="w-5 h-5" />
            {savedPropertyIds.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-brand-primary-light text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {savedPropertyIds.length}
              </span>
            )}
          </div>
          <span className="text-[10px] leading-none">Saved</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActivityCenterInitialTab('UPCOMING');
            setActiveNavTab('viewings');
          }}
          className={`min-h-[46px] flex-1 sm:flex-initial sm:min-w-[70px] flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-2xl transition-colors cursor-pointer relative ${
            activeNavTab === 'viewings'
              ? 'text-brand-primary-light dark:text-teal-400 bg-teal-500/10 dark:bg-teal-400/10 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Eye className="w-5 h-5" />
          <span className="text-[10px] leading-none">Viewings</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveNavTab('profile')}
          className={`min-h-[46px] flex-1 sm:flex-initial sm:min-w-[70px] flex flex-col items-center justify-center gap-0.5 py-1 px-2 rounded-2xl transition-colors cursor-pointer ${
            activeNavTab === 'profile'
              ? 'text-brand-primary-light dark:text-teal-400 bg-teal-500/10 dark:bg-teal-400/10 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <UserIcon className="w-5 h-5" />
          <span className="text-[10px] leading-none">Profile</span>
        </button>
      </nav>

      {/* Selected Property Detail Sheet */}
      {detailModalProperty && !activeProperty && (
        <PropertyDetailSheet
          property={detailModalProperty}
          allProperties={properties}
          initialAction={detailModalInitialAction}
          onSwitchProperty={(prop) => {
            setDetailModalInitialAction(null);
            setSelectedProperty(prop);
            setDetailModalProperty(prop);
          }}
          onClose={() => {
            setDetailModalInitialAction(null);
            setDetailModalProperty(null);
          }}
          onRequestInstantViewing={handleStartInstantViewing}
          onBookBnb={(prop, dates) => {
            if (dates?.checkInDate) setBnbCheckIn(dates.checkInDate);
            if (dates?.checkOutDate) setBnbCheckOut(dates.checkOutDate);
            setDetailModalInitialAction(null);
            setDetailModalProperty(null);
            setBnbBookingProperty(prop);
          }}
          isFavorite={savedPropertyIds.includes(detailModalProperty.id)}
          onToggleFavorite={(id) => toggleSaveProperty(id)}
          isCompared={comparePropertyIds.includes(detailModalProperty.id)}
          compareCount={comparePropertyIds.length}
          onToggleCompare={(prop) => handleToggleCompare(prop)}
          onOpenComparisonDrawer={() => setIsCompareDrawerOpen(true)}
        />
      )}

      {/* Host Matching Screen (Full-Screen Map with Search Radius & Multi-Factor Scoring) */}
      {currentStep === 'searching_host' && activeProperty && (
        <HostMatchingScreen
          property={activeProperty}
          viewingRequest={activeViewingRequest || undefined}
          onCancel={resetViewingFlow}
          onHostMatched={handleHostAccepted}
          onScheduleViewing={() => {
            const prop = activeProperty;
            resetViewingFlow();
            setDetailModalInitialAction('schedule');
            setDetailModalProperty(prop);
          }}
          onContactProperty={() => {
            const prop = activeProperty;
            resetViewingFlow();
            setDetailModalInitialAction('contact');
            setDetailModalProperty(prop);
          }}
        />
      )}

      {/* Roomee Viewing Matched & Live Route Screen */}
      {currentStep === 'navigating' && activeProperty && activeCaretaker && (
        <ViewingMatchedScreen
          property={activeProperty}
          caretaker={activeCaretaker}
          viewingRequest={activeViewingRequest || undefined}
          onArrivedAtProperty={handleArrivedAtProperty}
          onCancelViewing={resetViewingFlow}
        />
      )}

      {/* Roomee Viewing In Progress Screen */}
      {currentStep === 'viewing_active' && activeProperty && activeCaretaker && (
        <ViewingInProgressScreen
          property={activeProperty}
          caretaker={activeCaretaker}
          viewingRequest={activeViewingRequest || undefined}
          onFinishViewing={resetViewingFlow}
          onReserveProperty={handleReserveProperty}
          onSaveForLater={() => {
            if (activeProperty) toggleSaveProperty(activeProperty.id);
          }}
          onShowSimilarProperties={() => {
            resetViewingFlow();
            setViewMode('map');
            setSearchQuery('1 Bedroom');
          }}
        />
      )}

      {currentStep === 'reserving' && (
        <ReserveAndPayModal
          property={activeProperty || MOCK_PROPERTIES[0]}
          onBack={() => setCurrentStep(activeCaretaker ? 'viewing_active' : 'idle')}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {currentStep === 'move_in_ready' && paymentData && (
        <ReservationSuccessModal
          property={activeProperty || MOCK_PROPERTIES[0]}
          reservationId={paymentData.transactionId?.startsWith('RM-RES') ? paymentData.transactionId : 'RM-RES-20491'}
          amount={paymentData.amount || 1000}
          paymentMethod="M-Pesa"
          onViewReservation={() => {
            resetViewingFlow();
            setActivityCenterInitialTab('RESERVATIONS');
            setActiveNavTab('viewings');
          }}
          onBackHome={resetViewingFlow}
        />
      )}

      {/* Notifications Drawer */}
      {showNotifications && (
        <NotificationsDrawer 
          onClose={() => setShowNotifications(false)} 
          onOpenProperty={handleOpenPropertyById}
          onOpenViewing={(vId) => {
            setShowNotifications(false);
            setActivityCenterInitialTab('UPCOMING');
            setActiveNavTab('viewings');
          }}
          onOpenReservation={(rId) => {
            setShowNotifications(false);
            setActivityCenterInitialTab('RESERVATIONS');
            setActiveNavTab('viewings');
          }}
          onOpenChat={(convId) => {
            setShowNotifications(false);
            setShowSecureMessagesModal(true);
          }}
        />
      )}

      {/* Location Selector Modal */}
      {showLocationModal && (
        <LocationSelectorModal
          currentLocation={currentLocation}
          onSelectLocation={(loc, coords, source) => {
            setCurrentLocation(loc);
            const nextCoords =
              coords || resolveHubCoordsFromLabel(loc) || anchorCoords;
            if (nextCoords) {
              setAnchorCoords(nextCoords);
            }
            setSearchedAreaLabel(null);
            triggerListingsFetch(320);
            if (source === 'gps_device') {
              setIsNearbySlotsOpen(true);
              showTransientToast(`GPS updated to ${loc}. Showing nearby available slots.`);
            }
          }}
          onClose={() => setShowLocationModal(false)}
        />
      )}

      {/* Automatic Nearby Available Slots & Homes Sheet */}
      <NearbySlotsSuggestions
        variant="sheet"
        isOpen={isNearbySlotsOpen}
        onClose={() => setIsNearbySlotsOpen(false)}
        properties={properties}
        anchorCoords={anchorCoords}
        locationLabel={currentLocation}
        activeMode={quickMode}
        onSelectProperty={(p) => {
          setIsNearbySlotsOpen(false);
          setSelectedProperty(p);
          setDetailModalProperty(p);
        }}
        onRequestInstantViewing={(p, record) => {
          setIsNearbySlotsOpen(false);
          handleStartInstantViewing(p, record);
        }}
        onBookBnb={(p) => {
          setIsNearbySlotsOpen(false);
          setBnbBookingProperty(p);
        }}
        onChangeLocation={() => {
          setIsNearbySlotsOpen(false);
          setShowLocationModal(true);
        }}
        onSlotBooked={(booking) => {
          showTransientToast(
            `Viewing slot reserved (${booking.timeSlot}) · PIN ${booking.viewingPin}`
          );
        }}
      />

      {/* FIND ME A HOME Modal */}
      {showFindMeAHome && (
        <FindMeAHomeModal
          allProperties={properties}
          onClose={() => setShowFindMeAHome(false)}
          onSelectProperty={(prop) => {
            setSelectedProperty(prop);
            setDetailModalProperty(prop);
          }}
          onRequestInstantViewing={(prop) => {
            handleStartInstantViewing(prop);
          }}
          onReserveProperty={(prop) => {
            setActiveProperty(prop);
            setCurrentStep('reserving');
          }}
        />
      )}

      {/* Global Roomee Safety Center Modal */}
      {showGlobalSafetyModal && (
        <RoomeeSafetyCenterModal
          property={activeProperty || selectedProperty || properties[0]}
          caretaker={activeCaretaker || (selectedProperty ? selectedProperty.caretaker : CARETAKERS[0])}
          viewingId={activeViewingRequest?.id || 'VR-2026-9812'}
          startTimeText="Today · Active Session"
          onClose={() => setShowGlobalSafetyModal(false)}
        />
      )}

      {/* Secure Roomee Messaging Modal */}
      {showSecureMessagesModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-fade-in">
          <div className="w-full max-w-4xl h-[90vh] bg-white rounded-3xl overflow-hidden shadow-2xl flex flex-col animate-slide-up border border-slate-200">
            <SecureMessagingView
              isEmbedded={true}
              onClose={() => setShowSecureMessagesModal(false)}
              onViewPropertyDetails={(propId) => {
                setShowSecureMessagesModal(false);
                const found = properties.find((p) => p.id === propId);
                if (found) setDetailModalProperty(found);
              }}
              onManageViewing={() => {
                setShowSecureMessagesModal(false);
                setActivityCenterInitialTab('UPCOMING');
                setActiveNavTab('viewings');
              }}
              onManageReservation={() => {
                setShowSecureMessagesModal(false);
                setActivityCenterInitialTab('RESERVATIONS');
                setActiveNavTab('viewings');
              }}
            />
          </div>
        </div>
      )}

      {/* Roomee Verified Reviews & Reputation Hub Modal */}
      {showReviewsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-fade-in">
          <div className="w-full max-w-4xl max-h-[92vh] bg-slate-50 rounded-3xl overflow-y-auto p-4 sm:p-6 shadow-2xl animate-slide-up border border-slate-200">
            <ReviewsHubView
              currentUserRole="hunter"
              onClose={() => setShowReviewsModal(false)}
              onToast={(msg) => {
                setToastMsg(msg);
                setTimeout(() => setToastMsg(null), 3500);
              }}
            />
          </div>
        </div>
      )}

      {/* Roomee 11-Signal Ranking Transparency Modal */}
      {selectedRankedResult && (
        <RankingTransparencyModal
          rankedResult={selectedRankedResult}
          onClose={() => setSelectedRankedResult(null)}
        />
      )}

      {/* Virtual 360-Degree Interactive Tour Modal */}
      {virtualTourProperty && (
        <VirtualTour360Modal
          property={virtualTourProperty}
          onClose={() => setVirtualTourProperty(null)}
          onBookViewing={(prop) => handleStartInstantViewing(prop)}
          onOpenDetails={(prop) => setDetailModalProperty(prop)}
        />
      )}

      {/* Unique Property QR Code Modal (Caretaker & Emergency Lines) */}
      {qrPassProperty && (
        <PropertyQrModal
          property={qrPassProperty}
          onClose={() => setQrPassProperty(null)}
        />
      )}

      {/* Physical Roomee Unit QR Scanner Modal (Camera API + Photo/Manual Fallback) */}
      {showQrScannerModal && (
        <PropertyQrScannerModal
          properties={properties}
          onClose={() => setShowQrScannerModal(false)}
          onPropertyFound={(prop) => {
            setShowQrScannerModal(false);
            setSelectedProperty(prop);
            setDetailModalProperty(prop);
            showTransientToast(`Matched Roomee sign: ${prop.title}`);
          }}
          onOpenEmergencyPass={(prop) => {
            setShowQrScannerModal(false);
            setQrPassProperty(prop);
          }}
        />
      )}

      {/* Property Side-by-Side Comparison Drawer & Selection Tray (Up to 3) */}
      <PropertyComparisonDrawer
        selectedProperties={comparedProperties}
        availableProperties={properties}
        isOpen={isCompareDrawerOpen}
        onOpen={() => setIsCompareDrawerOpen(true)}
        onClose={() => setIsCompareDrawerOpen(false)}
        onAddProperty={handleAddToCompare}
        onRemoveProperty={handleRemoveFromCompare}
        onClearAll={handleClearCompare}
        onViewDetails={(prop) => setDetailModalProperty(prop)}
        onBookViewing={(prop) => handleStartInstantViewing(prop)}
      />

      {/* BNB Instant Stay Booking Modal */}
      {bnbBookingProperty && (
        <BnbBookingModal
          property={bnbBookingProperty}
          initialCheckIn={bnbCheckIn}
          initialCheckOut={bnbCheckOut}
          initialGuests={bnbGuests}
          onClose={() => setBnbBookingProperty(null)}
          onBookingConfirmed={(booking) => {
            setBnbBookingProperty(null);
            setActivityCenterInitialTab('BNB');
            setActiveNavTab('viewings');
            showTransientToast(`BNB Stay confirmed (${booking.confirmationCode})`);
          }}
        />
      )}

      {/* Public Host Profile Page (Explore & Global Entry) */}
      {hostProfileTarget && (
        <PublicTrustProfileModal
          profileId={hostProfileTarget.profileId}
          hostName={hostProfileTarget.hostName}
          allProperties={properties}
          onClose={() => setHostProfileTarget(null)}
          onSelectProperty={(prop) => {
            setHostProfileTarget(null);
            setSelectedProperty(prop);
            setDetailModalProperty(prop);
          }}
          onBookBnb={(prop) => {
            setHostProfileTarget(null);
            setBnbBookingProperty(prop);
          }}
          onSendMessage={() => {
            setHostProfileTarget(null);
            setShowSecureMessagesModal(true);
          }}
          onToast={(msg) => showTransientToast(msg)}
        />
      )}

      {/* Subscribe to Neighborhood & Property Type Alerts Modal */}
      {alertModalInitialValues && (
        <CreatePropertyAlertModal
          isOpen={true}
          initialValues={alertModalInitialValues}
          onClose={() => setAlertModalInitialValues(null)}
          onSaved={(savedRec) => {
            const ch =
              savedRec.channels.email && savedRec.channels.push
                ? 'Email & Push'
                : savedRec.channels.email
                ? 'Email'
                : 'Push';
            showTransientToast(`Subscribed to ${savedRec.location} alerts via ${ch}`);
          }}
        />
      )}

      {/* Quick Action Toast */}
      {toastMsg && (
        <div className="fixed bottom-20 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 px-4 py-3 bg-slate-900 text-white text-xs font-bold rounded-2xl shadow-xl border border-slate-700 animate-slide-up flex items-center justify-center sm:justify-start gap-2">
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
};
