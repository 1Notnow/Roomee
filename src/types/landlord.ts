export type LandlordAccountStatus = 
  | 'INCOMPLETE'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export type IdDocumentType = 'National ID' | 'Passport';

export type OwnershipCapacity = 
  | 'Owner'
  | 'Landlord'
  | 'Licensed Agent'
  | 'Property Manager'
  | 'Caretaker / Representative'
  | 'Sole Property Owner'
  | 'Co-Owner / Joint Owner'
  | 'Authorized Property Manager'
  | 'Corporate / Real Estate Developer';

export type PropertyProofType = 
  | 'Title Deed'
  | 'Certificate of Lease'
  | 'Letter of Allotment'
  | 'Land Registry Search / Title Record'
  | 'Lease / Landlord Authorization Letter'
  | 'EARB Practicing Certificate & Agency Mandate'
  | 'Property Management Contract'
  | 'Caretaker Appointment Letter & Owner ID'
  | 'Power of Attorney / Management Contract';

export type PayoutMethod = 'mpesa' | 'bank';

export interface LandlordProfile {
  id: string;
  status: LandlordAccountStatus;
  
  // Step 1: Personal Information
  personal: {
    firstName: string;
    middleName: string;
    lastName: string;
    phone: string;
    email: string;
  };

  // Step 2: Identity Verification
  identity: {
    idType: IdDocumentType;
    idNumber: string;
    frontIdUrl: string;
    frontIdFileName?: string;
    backIdUrl: string;
    backIdFileName?: string;
    selfieUrl: string;
    selfieVerified: boolean;
    selfieConfidence?: number;
  };

  // Step 3: Contact Information
  contact: {
    primaryPhone: string;
    alternativePhone: string;
    email: string;
    preferredContactMethod?: 'phone' | 'email' | 'whatsapp';
  };

  // Step 4: Property Ownership/Authority
  propertyAuthority: {
    ownershipCapacity: OwnershipCapacity;
    estateName: string;
    lrNumber: string;
    documentType: PropertyProofType;
    documentUrl: string;
    documentFileName?: string;
    propertyAddress: string;
    county: string;
    propertyType: string;
    unitsCount: number;
  };

  // Step 5: Payment/Payout Setup
  payout: {
    method: PayoutMethod;
    // M-Pesa details
    mpesaType: 'Phone' | 'Paybill' | 'Till';
    mpesaPhone: string;
    mpesaAccountName: string;
    // Bank details
    bankName: string;
    bankAccountNumber: string;
    bankAccountName: string;
    bankBranch: string;
    // Preferences
    payoutSchedule: 'Instant upon Escrow Release' | 'Weekly (Every Friday)' | 'Monthly (1st of Month)';
    kraPin?: string;
  };

  // Step 6: Account Review & Acceptance
  legalAcceptance: {
    acceptedTerms: boolean;
    acceptedPrivacy: boolean;
    acceptedLandlordRules: boolean;
    acceptedAt?: string;
  };

  // Admin & Verification Tracking
  verification: {
    isBadgeGranted: boolean;
    badgeCertificateId?: string;
    verifiedAt?: string;
    verifiedBy?: string;
    rejectionReason?: string;
    adminNotes?: string;
    lastReviewedAt?: string;
  };

  currentStep: number; // 1 to 6
  createdAt: string;
  updatedAt: string;
}

export type OnboardingStepId = 1 | 2 | 3 | 4 | 5 | 6;

export interface OnboardingStepMeta {
  id: OnboardingStepId;
  title: string;
  shortDesc: string;
}

export const ONBOARDING_STEPS: OnboardingStepMeta[] = [
  { id: 1, title: 'Personal Information', shortDesc: 'Name, phone & email' },
  { id: 2, title: 'Identity Verification', shortDesc: 'ID / Passport & Selfie' },
  { id: 3, title: 'Contact Information', shortDesc: 'Primary & alternative lines' },
  { id: 4, title: 'Property Ownership/Authority', shortDesc: 'Title deed & estate details' },
  { id: 5, title: 'Payment/Payout Setup', shortDesc: 'M-Pesa or bank transfer' },
  { id: 6, title: 'Account Review', shortDesc: 'Confirm details & rules' },
];

export type PropertyListingType = 
  | 'Single Room'
  | 'Bedsitter'
  | 'Studio'
  | '1 Bedroom'
  | '2 Bedroom'
  | '3 Bedroom'
  | 'Apartment'
  | 'Maisonette'
  | 'House'
  | 'Villa'
  | 'Hostel'
  | 'Student Housing'
  | 'Shop'
  | 'Kiosk'
  | 'Office'
  | 'Shelves'
  | 'Warehouse'
  | 'Land';

export type ListingPurpose = 'FOR RENT' | 'FOR SALE' | 'BNB' | 'COMMERCIAL';

export type FurnishedStatus = 'Unfurnished' | 'Semi-Furnished' | 'Furnished';

export interface PublicLocationInfo {
  approximateArea: string;
  county: string;
  townCity: string;
  estateNeighborhood: string;
  nearbyLandmark?: string;
  fuzzedLat: number;
  fuzzedLng: number;
  radiusMeters: number;
  isObfuscated: boolean;
}

export interface PreciseLocationInfo {
  latitude: number;
  longitude: number;
  buildingName: string;
  unitNumber: string;
  streetRoad: string;
  estateNeighborhood: string;
  townCity: string;
  county: string;
  nearbyLandmark: string;
  accessNotes?: string;
  requiresConfirmedViewing: boolean;
}

export type AmenityCategory = 'UTILITIES' | 'SECURITY' | 'BUILDING' | 'LIFESTYLE' | 'INTERIOR' | 'CUSTOM';

export interface AmenityItem {
  id: string; // Relational identifier (e.g., 'util_water', 'sec_cctv')
  name: string; // Display name (e.g., 'Water', 'CCTV')
  category: AmenityCategory;
  iconName?: string;
  emoji?: string;
  description?: string;
  isCustom?: boolean;
  addedAt?: string;
}

export type PropertyPhotoCategory = 
  | 'Cover Photo'
  | 'Living Area'
  | 'Bedroom'
  | 'Bathroom'
  | 'Kitchen'
  | 'Exterior'
  | 'Compound'
  | 'Other';

export interface PropertyMediaItem {
  id: string;
  url: string; // Sanitized public URL or optimized base64 Data URI
  label: string;
  category: PropertyPhotoCategory;
  isCover?: boolean;
  thumbnailUrl?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  mimeType?: string;
  sanitizedAt?: string;
  securityStatus?: 'CLEAN' | 'SCANNING' | 'FLAGGED';
}

export interface PropertyVideoAdaptiveStream {
  quality: '1080p' | '720p' | '480p';
  label: string;
  url: string;
  bitrateKbps: number;
}

export interface PropertyVideoMedia {
  id: string;
  url: string;
  name: string;
  sizeBytes: number;
  durationSeconds?: number;
  mimeType: string;
  thumbnailUrl?: string;
  securityStatus: 'CLEAN' | 'SCANNING';
  moderationStatus?: 'APPROVED' | 'PENDING_MODERATION' | 'REJECTED';
  moderationNotes?: string;
  resolution?: '1080p' | '720p' | '480p';
  adaptiveStreams?: PropertyVideoAdaptiveStream[];
  uploadedAt: string;
}

export type UnitAvailability = 'VACANT' | 'AVAILABLE_SOON' | 'RESERVED' | 'OCCUPIED' | 'OFF_MARKET' | 'MAINTENANCE';

export type VacancyControlStatus = 
  | 'VACANT_NOW' 
  | 'AVAILABLE_SOON' 
  | 'RESERVED' 
  | 'OCCUPIED' 
  | 'OFF_MARKET';

export type FreshnessCategory = 
  | 'LIVE' 
  | 'Recently Confirmed' 
  | 'Needs Confirmation' 
  | 'Stale';

export interface FreshnessClassification {
  category: FreshnessCategory;
  categoryLabel: string;
  isLive: boolean;
  isRecentlyConfirmed: boolean;
  isNeedsConfirmation: boolean;
  isStale: boolean;
  label: string; // e.g. "Confirmed 35 minutes ago"
  displayBadge: string; // e.g. "🟢 Vacant Now · Confirmed 35 minutes ago"
  shortLabel: string;
  hoursAgo: number;
  minutesAgo: number;
  confidenceScore: number; // 100 for LIVE, 85 for Recently Confirmed, 50 for Needs Confirmation, 15 for Stale
  rankingMultiplier: number; // 1.25 for LIVE (boosted), 1.0 for Recently Confirmed, 0.7 for Needs Confirmation, 0.25 for Stale
  rankingLabel: string;
  badgeClass: string;
  dotColor: string;
  cardBorderClass: string;
}

export interface AvailabilityHistoryEntry {
  id: string;
  unitId: string;
  unitNumber: string;
  timestamp: string;
  previousStatus?: string;
  newStatus: string;
  category: FreshnessCategory;
  confirmedBy: string; // e.g. "Ahmed Al-Mansoor (Authorized Property Manager)", "Elena Kiprop (Caretaker)", "Roomee Automated Reservation Engine"
  actionType: 
    | 'ONE_TAP_RECONFIRM' 
    | 'MANUAL_VACANT_NOW' 
    | 'MARKED_OCCUPIED' 
    | 'AVAILABLE_SOON_SET' 
    | 'RESERVATION_COMPLETED' 
    | 'RENTAL_MOVE_IN' 
    | 'HOLD_RELEASED' 
    | 'OFF_MARKET_MAINTENANCE';
  note?: string;
  confidenceScore: number;
}

export interface FreshnessInfo {
  isFresh: boolean;
  isStale: boolean;
  label: string;
  shortLabel: string;
  hoursAgo: number;
  badgeClass: string;
  dotColor: string;
  category: FreshnessCategory;
}

export function classifyVacancyFreshness(confirmedAt?: string): FreshnessClassification {
  if (!confirmedAt) {
    return {
      category: 'Stale',
      categoryLabel: 'Stale',
      isLive: false,
      isRecentlyConfirmed: false,
      isNeedsConfirmation: false,
      isStale: true,
      label: 'Availability not verified',
      displayBadge: '⚠️ Unconfirmed · Not verified',
      shortLabel: 'Unverified',
      hoursAgo: 999,
      minutesAgo: 99999,
      confidenceScore: 10,
      rankingMultiplier: 0.2,
      rankingLabel: 'Penalized Rank: -80%',
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
      dotColor: 'bg-rose-500',
      cardBorderClass: 'border-rose-300 ring-1 ring-rose-200 bg-rose-50/20',
    };
  }

  const now = Date.now();
  const confirmedTime = new Date(confirmedAt).getTime();
  const diffMs = Math.max(0, now - confirmedTime);
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  let timeAgoText = '';
  if (diffMins < 5) {
    timeAgoText = 'just now';
  } else if (diffMins < 60) {
    timeAgoText = `${diffMins} minutes ago`;
  } else if (diffHours === 1) {
    timeAgoText = '1 hour ago';
  } else if (diffHours < 24) {
    timeAgoText = `${diffHours} hours ago`;
  } else if (diffDays === 1) {
    timeAgoText = 'yesterday';
  } else {
    timeAgoText = `${diffDays} days ago`;
  }

  // 1. LIVE: <= 2 hours (<= 120 minutes) - Boosted search ranking
  if (diffHours < 2) {
    return {
      category: 'LIVE',
      categoryLabel: 'LIVE',
      isLive: true,
      isRecentlyConfirmed: false,
      isNeedsConfirmation: false,
      isStale: false,
      label: `Confirmed ${timeAgoText}`,
      displayBadge: `🟢 Vacant Now · Confirmed ${timeAgoText}`,
      shortLabel: `LIVE (${timeAgoText})`,
      hoursAgo: diffHours,
      minutesAgo: diffMins,
      confidenceScore: 100,
      rankingMultiplier: 1.25,
      rankingLabel: '🚀 LIVE Boost: +25% Search Rank',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs',
      dotColor: 'bg-emerald-500 animate-pulse',
      cardBorderClass: 'border-emerald-300 ring-1 ring-emerald-200/60',
    };
  }

  // 2. Recently Confirmed: > 2 hours and <= 24 hours - High confidence
  if (diffHours <= 24) {
    return {
      category: 'Recently Confirmed',
      categoryLabel: 'Recently Confirmed',
      isLive: false,
      isRecentlyConfirmed: true,
      isNeedsConfirmation: false,
      isStale: false,
      label: `Confirmed ${timeAgoText}`,
      displayBadge: `🟢 Vacant Now · Confirmed ${timeAgoText}`,
      shortLabel: `Confirmed ${timeAgoText}`,
      hoursAgo: diffHours,
      minutesAgo: diffMins,
      confidenceScore: 85,
      rankingMultiplier: 1.0,
      rankingLabel: 'Standard Verified Rank',
      badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
      dotColor: 'bg-teal-500',
      cardBorderClass: 'border-slate-200',
    };
  }

  // 3. Needs Confirmation: > 24 hours and <= 48 hours - Moderate confidence, pending manager reconfirmation
  if (diffHours <= 48) {
    return {
      category: 'Needs Confirmation',
      categoryLabel: 'Needs Confirmation',
      isLive: false,
      isRecentlyConfirmed: false,
      isNeedsConfirmation: true,
      isStale: false,
      label: `Confirmed ${timeAgoText} (Reconfirm Soon)`,
      displayBadge: `🟡 Needs Confirmation · Confirmed ${timeAgoText}`,
      shortLabel: `Needs Confirm (${diffDays}d ago)`,
      hoursAgo: diffHours,
      minutesAgo: diffMins,
      confidenceScore: 50,
      rankingMultiplier: 0.7,
      rankingLabel: 'Rank Reduced: -30% (Pending Reconfirmation)',
      badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
      dotColor: 'bg-amber-500',
      cardBorderClass: 'border-amber-300 ring-1 ring-amber-200/70 bg-amber-50/15',
    };
  }

  // 4. Stale: > 48 hours - Reduced confidence & search ranking penalized
  return {
    category: 'Stale',
    categoryLabel: 'Stale',
    isLive: false,
    isRecentlyConfirmed: false,
    isNeedsConfirmation: false,
    isStale: true,
    label: `Last confirmed ${timeAgoText} (Stale Vacancy)`,
    displayBadge: `⚠️ Stale Vacancy · Confirmed ${timeAgoText}`,
    shortLabel: `Stale (${diffDays}d ago)`,
    hoursAgo: diffHours,
    minutesAgo: diffMins,
    confidenceScore: 15,
    rankingMultiplier: 0.25,
    rankingLabel: '⛔ Penalized Rank: -75% (Stale Data)',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-300',
    dotColor: 'bg-rose-500',
    cardBorderClass: 'border-rose-300 ring-1 ring-rose-200 bg-rose-50/25',
  };
}

export function formatAvailabilityFreshness(updatedAt?: string): FreshnessInfo {
  const c = classifyVacancyFreshness(updatedAt);
  return {
    isFresh: !c.isStale,
    isStale: c.isStale,
    label: c.label,
    shortLabel: c.shortLabel,
    hoursAgo: c.hoursAgo,
    badgeClass: c.badgeClass,
    dotColor: c.dotColor,
    category: c.category,
  };
}

export interface BuildingUnitItem {
  id: string;
  buildingId?: string;
  buildingName?: string;
  unitNumber: string; // e.g. 'A1', 'A2', 'A3', 'B1', 'B2'
  floor: string; // e.g. 'Ground Floor', '1st Floor', '2nd Floor'
  type: PropertyListingType; // e.g. 'Bedsitter', '1 Bedroom', 'Studio'
  bedrooms: number;
  bathrooms: number;
  rent: number; // e.g. 10000, 11000, 15000
  deposit: number; // e.g. 10000, 11000, 15000
  availability: UnitAvailability; // 'VACANT' | 'AVAILABLE_SOON' | 'RESERVED' | 'OCCUPIED' | 'OFF_MARKET'
  vacancyStatus?: VacancyControlStatus;
  availableDate: string; // e.g. 'Immediately' or '2026-11-01'
  photos: string[]; // Photos where different from building photos
  notes: string; // Special notes, e.g. 'Corner unit with balcony'
  isLockedByReservation?: boolean; // Reservation locks individual unit, NOT the building!
  reservationHoldId?: string;
  reservedBy?: string;
  availability_status?: VacancyControlStatus;
  availability_confirmed_at?: string;
  availability_confirmed_by?: string;
  availability_updated_at?: string; // ISO date string of freshness confirmation
  availability_history?: AvailabilityHistoryEntry[];
}

export interface LandlordBuilding {
  id: string;
  name: string; // e.g. 'Sunrise Apartments', 'Al-Noor Residency'
  floorsCount: number;
  totalUnitsCount: number;
  vacantCount: number;
  occupiedCount: number;
  reservedCount: number;
  address: string;
  county?: string;
  townCity?: string;
  estateNeighborhood?: string;
  streetRoad?: string;
  nearbyLandmark?: string;
  amenityIds?: string[];
  amenities?: string[];
  coverImage?: string;
  description?: string;
  status?: 'PUBLISHED' | 'DRAFT' | 'PENDING_REVIEW' | 'PAUSED';
  isVerified?: boolean;
  viewsCount?: number;
  savesCount?: number;
  viewingRequestsCount?: number;
  completedViewingsCount?: number;
  reservationsCount?: number;
  createdAt: string;
}

export interface PropertyWizardDraft {
  step: number; // 1 to 8
  lastSavedAt: string;
  isDraft: boolean;

  // Multi-unit property support (Exact User Spec)
  hasMultipleUnits: boolean; // "Does this property contain multiple rentable units?"
  buildingName: string; // Example: "Sunrise Apartments"
  buildingFloors: number;
  units: BuildingUnitItem[];

  // Step 1: Property Basics
  propertyType: PropertyListingType;
  listingPurpose: ListingPurpose;
  title: string;
  description: string;
  bedrooms: number;
  bathrooms: number;
  furnished: FurnishedStatus;
  floorArea: string; // e.g. "650 sq ft" or "60 m²"
  
  // Step 2: Property Location
  county: string;
  townCity: string;
  estateNeighborhood: string;
  streetRoad: string;
  nearbyLandmark: string;
  // Aliases for backwards compatibility
  neighborhood: string;
  estateName: string;
  unitNumber: string;
  streetAddress: string;
  lrNumber?: string;
  // Geolocation & Interactive Map
  latitude: number;
  longitude: number;
  isLocationConfirmed: boolean;
  public_location: PublicLocationInfo;
  precise_location: PreciseLocationInfo;

  // Step 3: Pricing
  rentMonthly: number;
  deposit: number;
  serviceCharge: number;
  waterBilling: string;
  electricityBilling: string;
  // Optional BNB stay settings
  nightlyRate?: number;
  cleaningFee?: number;
  minNights?: number;
  maxGuests?: number;
  checkInTime?: string;
  checkOutTime?: string;
  instantBook?: boolean;
  // Step 4: Amenities & Features (Relational storage)
  amenityIds: string[]; // relational foreign keys into standard master catalogue
  customAmenities?: AmenityItem[]; // relationally stored custom-added amenities
  amenities: string[]; // normalized display names for backwards compatibility
  // Step 5: Photos & Video
  images: PropertyMediaItem[];
  primaryImage: string;
  video?: PropertyVideoMedia;
  tour360Url?: string;
  // Step 6: Viewings
  viewingMode: 'instant' | 'scheduled' | 'smartlock';
  caretakerName: string;
  caretakerPhone: string;
  viewingHours: string;
  // Step 7: Policies
  minLeaseMonths: number;
  petPolicy: string;
  smokingPolicy: string;
  tenantPreference: string;
  // Viewing & Host settings
  allowInstantViewNow?: boolean;
  viewingDurationMinutes?: number;
  bufferMinutes?: number;
  weeklyAvailabilityHours?: string;
  assignedHostId?: string;
  assignedHostRole?: string;
}

export type PropertyPublicationStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED';

export interface LandlordPropertyUnit {
  id: string;
  title: string;
  unitNumber: string;
  propertyType: PropertyListingType | string;
  listingPurpose?: ListingPurpose;
  rentMonthly: number;
  deposit: number;
  serviceCharge?: number;
  nightlyRate?: number;
  cleaningFee?: number;
  minNights?: number;
  maxGuests?: number;
  checkInTime?: string;
  checkOutTime?: string;
  instantBook?: boolean;
  status: 'vacant' | 'occupied' | 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED';
  publicationStatus?: PropertyPublicationStatus;
  occupancyStatus?: 'vacant' | 'occupied';
  submittedForReviewAt?: string;
  publishedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
  address: string;
  estateName: string;
  county?: string;
  townCity?: string;
  estateNeighborhood?: string;
  streetRoad?: string;
  nearbyLandmark?: string;
  latitude?: number;
  longitude?: number;
  public_location?: PublicLocationInfo;
  precise_location?: PreciseLocationInfo;
  image: string;
  images?: string[];
  mediaItems?: PropertyMediaItem[];
  video?: PropertyVideoMedia;
  videoUrl?: string;
  videoThumbnail?: string;
  hasVideoTour?: boolean;
  tour360Url?: string;
  bedrooms?: number;
  bathrooms?: number;
  furnished?: FurnishedStatus;
  floorArea?: string;
  description?: string;
  amenityIds?: string[];
  customAmenities?: AmenityItem[];
  amenities?: string[];
  tenantName?: string;
  tenantPhone?: string;
  smartlockEnabled: boolean;
  viewsCount: number;
  savedCount: number;
  updatedAt?: string;
  caretakerName?: string;
  caretakerPhone?: string;
  // Multi-unit & Building Hierarchy
  buildingId?: string;
  buildingName?: string;
  floor?: string;
  availability?: UnitAvailability;
  availableDate?: string;
  unitNotes?: string;
  unitPhotos?: string[];
  // Unit Reservation Lock Exclusivity
  isLockedByReservation?: boolean;
  reservationHoldId?: string;
  reservedBy?: string;
  reservedAt?: string;
  // Vacancy Control & Freshness Tracking
  vacancyStatus?: VacancyControlStatus;
  availability_status?: VacancyControlStatus;
  availability_confirmed_at?: string;
  availability_confirmed_by?: string;
  availability_updated_at?: string;
  availability_history?: AvailabilityHistoryEntry[];
  freshnessCategory?: FreshnessCategory;
  rankingScore?: number;
  staleNoticeDismissed?: boolean;
  // Property Verification
  verificationStatus?: PropertyVerificationStatus;
  verification?: PropertyVerificationRecord;
  createdAt: string;
}

export interface LandlordViewing {
  id: string;
  propertyId?: string;
  hostId?: string;
  time: string;
  date: string;
  isToday: boolean;
  propertyTitle: string;
  unitNumber: string;
  propertyType: string;
  status: 'Confirmed' | 'Completed' | 'Pending' | 'Cancelled';
  hunterName: string;
  hunterPhone: string;
  hunterAvatar?: string;
  caretakerName: string;
  caretakerPhone: string;
  rentMonthly: number;
  pinCode: string;
  locationAddress: string;
}

export interface LandlordPerformanceMetrics {
  views: number;
  saved: number;
  viewingRequests: number;
  completedViewings: number;
  reservations: number;
  conversionRate: number; // percentage, e.g. 15.8%
}

export interface LandlordMessage {
  id: string;
  senderName: string;
  senderRole: 'Hunter' | 'Caretaker' | 'Admin';
  avatar: string;
  lastMessage: string;
  timestamp: string;
  unread: boolean;
  unitReference?: string;
  messages: {
    id: string;
    text: string;
    sender: 'user' | 'other';
    timestamp: string;
  }[];
}

// ========================================================
// VIEWING HOSTS & PROPERTY HOST ASSIGNMENTS
// ========================================================

export type ViewingHostRole = 
  | 'Landlord'
  | 'Caretaker'
  | 'Agent'
  | 'Property Manager'
  | 'Building Manager';

export type PropertyHostAssignmentStatus = 
  | 'active'
  | 'pending_invitation'
  | 'pending_verification'
  | 'revoked'
  | 'suspended';

export interface PropertyHostAssignment {
  id: string;
  property_id: string; // Target property ID or '*' for all estate properties
  property_title?: string;
  host_id: string;
  host_name: string;
  host_phone?: string;
  host_email?: string;
  host_avatar?: string;
  role: ViewingHostRole;
  can_accept_instant_viewings: boolean;
  can_manage_units: boolean;
  can_edit_property: boolean;
  can_manage_viewings: boolean;
  status: PropertyHostAssignmentStatus;
  
  // Real-time presence & Verification display
  is_verified: boolean; // ✓ Verified
  is_online: boolean; // Online vs Offline
  
  // Audit & Verification metadata
  invitation_code?: string;
  invitation_sent_at?: string;
  invitation_accepted_at?: string;
  verification_completed_at?: string;
  verification_document_type?: 'national_id' | 'estate_agent_license' | 'caretaker_contract' | 'title_deed_authorization';
  verification_notes?: string;
  assigned_at: string;
  updated_at: string;
  notes?: string;
}

export interface ViewingHostInvitePayload {
  name: string;
  phone: string;
  email: string;
  role: ViewingHostRole;
  property_id: string;
  can_accept_instant_viewings: boolean;
  can_manage_units: boolean;
  can_edit_property: boolean;
  can_manage_viewings: boolean;
  invitation_note?: string;
}

// ========================================================
// PROPERTY VIEWING SETTINGS
// ========================================================

export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

export interface DayAvailability {
  enabled: boolean;
  startTime: string; // "08:00"
  endTime: string;   // "18:00"
}

export interface BlockedDateEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  reason: string;
}

export interface HolidayEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  name: string;
  blocked: boolean;
}

export interface CustomAvailabilityEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "14:00"
  endTime: string;   // "17:00"
  note?: string;
}

export interface PropertyViewingSettings {
  propertyId: string; // specific property ID or '*' for estate-wide default
  propertyTitle?: string;

  // INSTANT VIEWINGS
  allowInstantViewNow: boolean; // Toggle: Allow "View Now"
  // If enabled: require at least one eligible viewing host

  // SCHEDULED VIEWINGS
  scheduledViewingsEnabled: boolean;
  weeklyAvailability: Record<DayOfWeek, DayAvailability>;
  blockedDates: BlockedDateEntry[];
  holidays: HolidayEntry[];
  customAvailability: CustomAvailabilityEntry[];
  minimumNoticeHours: number; // e.g. 2, 4, 12, 24
  maxFutureBookingDays: number; // e.g. 7, 14, 30
  viewingDurationMinutes: number; // e.g. 30
  bufferMinutes: number; // e.g. 15
  preventOverlappingHostAppointments: boolean; // default: true
  updatedAt: string;
}

export interface ViewingSlotInfo {
  time: string; // e.g. "8:00 AM"
  startTimeFormatted: string; // "08:00"
  endTimeFormatted: string;   // "08:30"
  startMinutes: number;
  endMinutes: number;
  bufferEndMinutes: number;
  isAvailable: boolean;
  isOverlapping: boolean;
  conflictReason?: string;
  assignedHostName?: string;
}

// ========================================================
// PROPERTY VERIFICATION & EVIDENCE GOVERNANCE
// ========================================================

export type PropertyVerificationStatus = 
  | 'NOT_SUBMITTED'
  | 'PENDING'
  | 'MORE_INFORMATION_REQUIRED'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export type PropertyVerificationRole = 
  | 'Owner'
  | 'Landlord'
  | 'Licensed Agent'
  | 'Property Manager'
  | 'Caretaker / Representative';

export type PropertyVerificationDocType = 
  | 'title_deed'                      // Ownership evidence
  | 'certificate_of_lease'            // Ownership evidence
  | 'sectional_title_deed'            // Ownership evidence
  | 'rates_utility_ownership'         // Ownership evidence
  | 'landlord_authorization_letter'   // Landlord authorization
  | 'power_of_attorney'               // Landlord authorization
  | 'agent_mandate_agreement'         // Agent authorization
  | 'estate_agent_license'            // Agent authorization
  | 'property_management_contract'    // Property management authority
  | 'building_occupation_permit'      // Relevant property documentation
  | 'sectional_plan_approval'         // Relevant property documentation
  | 'city_county_business_permit';    // Relevant property documentation

export interface ProtectedVerificationDocument {
  id: string;
  documentType: PropertyVerificationDocType;
  title: string;
  category: 'Ownership evidence' | 'Landlord authorization' | 'Agent authorization' | 'Property management authority' | 'Relevant property documentation';
  fileName: string;
  fileSize: string;
  fileUrl: string;
  uploadedAt: string;
  is_private: true; // Private documents must never appear on public listing pages
  storage_vault: string; // Protected storage e.g. "vault://encrypted/roomee-verification-bucket"
  requires_authorization: true;
  accessRestrictedTo: ('landlord_submitter' | 'compliance_admin' | 'platform_auditor')[];
  mimeType: string;
  verificationNotes?: string;
}

export interface LocationVerificationData {
  status: 'unverified' | 'pending' | 'verified' | 'failed';
  latitude: number;
  longitude: number;
  pinnedAddress: string;
  nearbyLandmark?: string;
  gpsMatchScore: number; // e.g. 96 (%)
  geofenceRadiusMeters: number;
  utilityAddressMatch: boolean;
  verifiedAt?: string;
  notes?: string;
}

export interface PhotoVerificationData {
  status: 'unverified' | 'pending' | 'verified' | 'failed';
  totalPhotosCount: number;
  originalUploadCount: number;
  exifMetadataPresent: boolean;
  reverseImageSearchClean: boolean; // no web scrape duplicates or stock photos
  geoTagConsistent: boolean;
  duplicateHashDetected: boolean;
  verifiedAt?: string;
  notes?: string;
}

export interface HostIdentityVerificationData {
  status: 'unverified' | 'pending' | 'verified' | 'failed';
  hostId: string;
  hostName: string;
  hostRole: string;
  idNumberVerified: boolean;
  selfieMatchVerified: boolean;
  authorizationAssignmentValid: boolean;
  verifiedAt?: string;
  notes?: string;
}

export interface PropertyVerificationRecord {
  propertyId: string;
  propertyTitle: string;
  status: PropertyVerificationStatus;
  submitterRole: PropertyVerificationRole;
  listingType: string;
  documents: ProtectedVerificationDocument[];
  locationVerification: LocationVerificationData;
  photoVerification: PhotoVerificationData;
  hostVerification: HostIdentityVerificationData;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNotes?: string;
  rejectionReason?: string;
  moreInfoRequestedNote?: string;
  policyComplianceScore?: number; // 0-100 score
  trustBadgeGranted: boolean;
  badgeCertificateId?: string;
}

