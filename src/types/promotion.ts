export type PromotionPackageType =
  | 'BOOSTED_LISTING'
  | 'FEATURED_LISTING'
  | 'PREMIUM_SPOTLIGHT'
  | 'HOMEPAGE_FEATURE'
  | 'CUSTOM_CAMPAIGN';

export type PromotionPlacementSurface =
  | 'HOMEPAGE_FEATURED'
  | 'FEATURED_CAROUSEL'
  | 'BOOSTED_SEARCH'
  | 'SPONSORED_MAP_MARKER'
  | 'FEATURED_NEARBY'
  | 'CATEGORY_DISCOVERY'
  | 'PROMOTIONAL_SECTION';

export type CampaignStatus =
  | 'DRAFT'
  | 'PENDING_PAYMENT'
  | 'PAYMENT_PROCESSING'
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'REFUNDED';

export type PromotionGatewayProvider = 'mpesa' | 'payhero' | 'paystack' | 'dpopay';

export type PromotionPaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export type PromotionEventType =
  | 'IMPRESSION'
  | 'LISTING_VIEW'
  | 'ENQUIRY'
  | 'VIEW_NOW_REQUEST'
  | 'VIEWING_BOOKING'
  | 'FAVORITE_SAVE';

export type PromotionListingPurpose = 'RENT' | 'BUY' | 'BNB' | 'COMMERCIAL';

export type PromotionPublicationStatus =
  | 'PUBLISHED'
  | 'DRAFT'
  | 'PENDING_VERIFICATION'
  | 'SUSPENDED'
  | 'OCCUPIED'
  | 'UNAVAILABLE';

export interface PromotionEligibilityRules {
  requiresPublished: boolean;
  requiresVerified: boolean;
  allowSuspended: boolean;
  requiresAvailable: boolean;
  minPhotos: number;
  allowedPurposes: PromotionListingPurpose[];
  allowedPropertyTypes: string[];
  allowedRoles: Array<'LANDLORD' | 'AGENT' | 'PROPERTY_MANAGER' | 'SUPER_ADMIN'>;
}

export interface PromotionTargetingOptions {
  counties: string[];
  neighborhoods: string[];
  propertyTypes: string[];
  purposes: PromotionListingPurpose[];
}

export interface PromotionSchedulingRules {
  allowScheduling: boolean;
  maxAdvanceScheduleDays: number;
  allowPauseResume: boolean;
  allowCancelRefund: boolean;
  minHoursBeforeStartForCancelRefund: number;
}

export interface PromotionPackageRecord {
  id: string;
  packageType: PromotionPackageType;
  name: string;
  tagline: string;
  description: string;
  priceKsh: number;
  currency: 'KES';
  isExamplePricing: boolean;
  durationDays: number;
  availablePlacements: PromotionPlacementSurface[];
  eligibilityRules: PromotionEligibilityRules;
  maxActiveCampaigns: number;
  maxActivePerListing: number;
  targetingOptions: PromotionTargetingOptions;
  benefits: string[];
  schedulingRules: PromotionSchedulingRules;
  badgeLabel: 'Sponsored' | 'Featured' | 'Promoted';
  priorityWeight: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface PromotionGlobalSettings {
  maxSponsoredListingsPerSearch: number;
  maxHomepageFeaturedSlots: number;
  maxCarouselSlots: number;
  maxNearbySponsoredSlots: number;
  maxSponsoredMapMarkers: number;
  requireVerifiedListing: boolean;
  requirePublishedListing: boolean;
  autoPauseOnSuspensionOrUnavailable: boolean;
  refundPolicyHoursBeforeStart: number;
  refundPolicyPartialAfterActivation: boolean;
  refundPolicySummary: string;
  promotionTermsText: string;
  antiManipulationDisclosure: string;
  expiringSoonNoticeHours: number;
  schedulerTimezone: string;
  updatedAt: string;
  updatedBy: string;
}

export interface RegisteredListingSummary {
  listingId: string;
  title: string;
  unitNumber: string;
  propertyType: string;
  purpose: PromotionListingPurpose;
  county: string;
  neighborhood: string;
  address: string;
  priceKsh: number;
  pricePeriod: 'MONTH' | 'NIGHT' | 'TOTAL';
  bedrooms: number;
  bathrooms: number;
  imageUrl: string;
  photosCount: number;
  ownerUserId: string;
  ownerName: string;
  authorizedAgentIds: string[];
  authorizedManagerIds: string[];
  isPublished: boolean;
  isVerified: boolean;
  isSuspended: boolean;
  suspensionReason?: string;
  availabilityStatus: 'VACANT_NOW' | 'AVAILABLE_SOON' | 'RESERVED' | 'OCCUPIED' | 'OFF_MARKET';
  publicationStatus: PromotionPublicationStatus;
  lat?: number;
  lng?: number;
}

export interface PromotionCampaignRecord {
  id: string;
  campaignCode: string;
  userId: string;
  userName: string;
  userRole: string;
  listingId: string;
  listingTitle: string;
  unitNumber: string;
  listingCounty: string;
  listingNeighborhood: string;
  listingPropertyType: string;
  listingPurpose: PromotionListingPurpose;
  listingImageUrl: string;
  listingPriceKsh: number;
  packageId: string;
  packageName: string;
  packageType: PromotionPackageType;
  badgeLabel: 'Sponsored' | 'Featured' | 'Promoted';
  placements: PromotionPlacementSurface[];
  targeting: {
    county: string;
    neighborhood: string;
    propertyType: string;
    purpose: PromotionListingPurpose;
  };
  amountKsh: number;
  currency: 'KES';
  durationDays: number;
  remainingMs: number;
  status: CampaignStatus;
  statusReason?: string;
  paymentId?: string;
  paymentProvider?: PromotionGatewayProvider;
  paymentReference?: string;
  paymentStatus: PromotionPaymentStatus;
  termsAcceptedAt: string;
  scheduledStartAt: string | null;
  startAt: string | null;
  endAt: string | null;
  pausedAt?: string | null;
  cancelledAt?: string | null;
  rejectedAt?: string | null;
  refundedAt?: string | null;
  rejectionReason?: string;
  expiringSoonNotifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionPaymentRecord {
  id: string;
  category: 'LISTING_PROMOTION';
  userId: string;
  userName: string;
  userRole: string;
  listingId: string;
  listingTitle: string;
  packageId: string;
  packageName: string;
  campaignId: string;
  provider: PromotionGatewayProvider;
  providerReference: string;
  internalReference: string;
  receiptNumber: string;
  idempotencyKey: string;
  amount: number;
  currency: 'KES';
  paymentStatus: PromotionPaymentStatus;
  refundStatus: 'NONE' | 'PENDING' | 'REFUNDED' | 'PARTIALLY_REFUNDED' | 'REJECTED';
  refundAmount?: number;
  createdAt: string;
  verifiedAt?: string | null;
  failedAt?: string | null;
  failureReason?: string | null;
  refundedAt?: string | null;
  metadata?: Record<string, any>;
}

export interface PromotionRefundRecord {
  id: string;
  refundReference: string;
  paymentId: string;
  campaignId: string;
  userId: string;
  userName: string;
  listingId: string;
  listingTitle: string;
  provider: PromotionGatewayProvider;
  originalAmount: number;
  refundAmount: number;
  currency: 'KES';
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'COMPLETED' | 'REJECTED';
  requestedBy: string;
  authorizedBy?: string;
  createdAt: string;
  processedAt?: string | null;
}

export interface PromotionAnalyticsSummary {
  campaignId: string;
  impressions: number;
  listingViews: number;
  uniqueVisitors: number;
  enquiries: number;
  viewNowRequests: number;
  viewingBookings: number;
  favoriteSaves: number;
  ctrPercent: number;
  conversionRatePercent: number;
  dailySeries: Array<{
    date: string;
    impressions: number;
    listingViews: number;
    enquiries: number;
    bookings: number;
    saves: number;
  }>;
}

export interface PromotionNotificationRecord {
  id: string;
  userId: string;
  campaignId?: string;
  paymentId?: string;
  eventType:
    | 'PAYMENT_RECEIVED'
    | 'PAYMENT_PENDING'
    | 'PAYMENT_FAILED'
    | 'CAMPAIGN_ACTIVATED'
    | 'CAMPAIGN_SCHEDULED'
    | 'CAMPAIGN_EXPIRING_SOON'
    | 'CAMPAIGN_EXPIRED'
    | 'CAMPAIGN_PAUSED'
    | 'CAMPAIGN_REJECTED'
    | 'REFUND_PROCESSED';
  title: string;
  message: string;
  isRead: boolean;
  channels: {
    inApp: boolean;
    emailQueued: boolean;
    smsQueued: boolean;
  };
  createdAt: string;
}

export interface PromotionAuditLogRecord {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: 'PACKAGE' | 'CAMPAIGN' | 'PAYMENT' | 'REFUND' | 'SETTINGS';
  entityId: string;
  summary: string;
  beforeState?: Record<string, any> | null;
  afterState?: Record<string, any> | null;
  createdAt: string;
}

export interface EligibleListingCheckResult {
  listing: RegisteredListingSummary;
  eligible: boolean;
  blockingReasons: string[];
  activeCampaign?: PromotionCampaignRecord | null;
  scheduledCampaign?: PromotionCampaignRecord | null;
}
