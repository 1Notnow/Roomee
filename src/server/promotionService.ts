import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {
  CampaignStatus,
  EligibleListingCheckResult,
  PromotionAnalyticsSummary,
  PromotionAuditLogRecord,
  PromotionCampaignRecord,
  PromotionEventType,
  PromotionGatewayProvider,
  PromotionGlobalSettings,
  PromotionListingPurpose,
  PromotionNotificationRecord,
  PromotionPackageRecord,
  PromotionPackageType,
  PromotionPaymentRecord,
  PromotionPlacementSurface,
  PromotionRefundRecord,
  RegisteredListingSummary,
} from '../types/promotion.ts';
import { financeRepository, type GatewayProvider, type TransactionRecord } from './financeDb.ts';
import { PaymentGatewayService } from './paymentGateways.ts';
import { realtimeHub } from './realtimeHub.ts';
import { MOCK_PROPERTIES } from '../data/mockData.ts';
import { INITIAL_LANDLORD_PROPERTIES } from '../data/landlordDb.ts';
import { INITIAL_PORTFOLIO_BUILDINGS } from '../data/portfolioData.ts';

export class PromotionError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'PromotionError';
    this.statusCode = statusCode;
  }
}

interface PromotionAnalyticsEventRecord {
  id: string;
  campaignId: string;
  listingId: string;
  eventType: PromotionEventType;
  surface: PromotionPlacementSurface | 'DIRECT';
  sessionKey: string;
  userId?: string | null;
  dedupBucket: string;
  createdAt: string;
}

interface PromotionStoreState {
  packages: PromotionPackageRecord[];
  settings: PromotionGlobalSettings;
  listings: RegisteredListingSummary[];
  campaigns: PromotionCampaignRecord[];
  payments: PromotionPaymentRecord[];
  refunds: PromotionRefundRecord[];
  analyticsEvents: PromotionAnalyticsEventRecord[];
  notifications: PromotionNotificationRecord[];
  auditLogs: PromotionAuditLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.roomee-data');
const PRIMARY_STORE_FILE = path.join(DATA_DIR, 'promotions-v1.json');
const FALLBACK_STORE_FILE = path.join(os.tmpdir(), 'roomee-promotions-v1.json');

const AUTHORIZED_PROMOTER_ROLES = new Set(['LANDLORD', 'AGENT', 'PROPERTY_MANAGER', 'SUPER_ADMIN']);
const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'FINANCE_ADMIN', 'VERIFICATION_ADMIN', 'SUPPORT_ADMIN', 'SAFETY_ADMIN']);

function sanitizePlain(val: unknown, maxLen = 280): string {
  return String(val ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function buildSeededListings(): RegisteredListingSummary[] {
  const map = new Map<string, RegisteredListingSummary>();

  // 1. Seed Landlord unit inventory (owned by landlord_peter + managed by agt_sarah_prime for agency overlap)
  for (const unit of INITIAL_LANDLORD_PROPERTIES) {
    map.set(unit.id, {
      listingId: unit.id,
      title: unit.title,
      unitNumber: unit.unitNumber || 'Unit 1',
      propertyType: unit.propertyType || 'Apartment',
      purpose: 'RENT',
      county: 'Nairobi',
      neighborhood: unit.buildingName?.includes('Sunrise') ? 'Kileleshwa' : 'Westlands',
      address: unit.address || 'Rhapta Road, Westlands, Nairobi',
      priceKsh: Number(unit.rentMonthly || 15000),
      pricePeriod: 'MONTH',
      bedrooms: Number(unit.bedrooms ?? 1),
      bathrooms: Number(unit.bathrooms ?? 1),
      imageUrl:
        unit.image ||
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
      photosCount: 4,
      ownerUserId: 'landlord_peter',
      ownerName: 'Peter Mwangi (Sunrise Properties)',
      authorizedAgentIds: ['agt_sarah_prime'],
      authorizedManagerIds: ['landlord_peter', 'agt_sarah_prime'],
      isPublished: true,
      isVerified: true,
      isSuspended: false,
      availabilityStatus:
        unit.vacancyStatus === 'VACANT_NOW'
          ? 'VACANT_NOW'
          : unit.vacancyStatus === 'AVAILABLE_SOON'
          ? 'AVAILABLE_SOON'
          : unit.vacancyStatus === 'RESERVED'
          ? 'RESERVED'
          : 'OCCUPIED',
      publicationStatus: unit.vacancyStatus === 'OCCUPIED' ? 'OCCUPIED' : 'PUBLISHED',
      lat: -1.2681,
      lng: 36.8012,
    });
  }

  // 2. Seed Agency portfolio buildings/units managed by agt_sarah_prime
  for (const bld of INITIAL_PORTFOLIO_BUILDINGS) {
    const firstVacantUnit = bld.units.find((u) => u.status === 'VACANT') || bld.units[0];
    const listingId = bld.id;
    const isAuthorizedAgent = bld.isAuthorized && bld.authorizationAgreement?.assignedAgentId;
    map.set(listingId, {
      listingId,
      title: `${bld.name} — ${firstVacantUnit?.unitType || 'Residency'}`,
      unitNumber: firstVacantUnit?.unitNumber || 'Portfolio',
      propertyType: firstVacantUnit?.unitType || 'Apartment',
      purpose: 'RENT',
      county: 'Nairobi',
      neighborhood: bld.neighborhood || 'Kilimani',
      address: bld.location || bld.neighborhood || 'Nairobi',
      priceKsh: Number(firstVacantUnit?.rentMonthly || 25000),
      pricePeriod: 'MONTH',
      bedrooms: Number(firstVacantUnit?.bedrooms ?? 1),
      bathrooms: Number(firstVacantUnit?.bathrooms ?? 1),
      imageUrl:
        bld.image ||
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
      photosCount: 5,
      ownerUserId: 'landlord_peter',
      ownerName: bld.landlordName || 'Peter Mwangi',
      authorizedAgentIds: isAuthorizedAgent ? [String(isAuthorizedAgent)] : [],
      authorizedManagerIds: isAuthorizedAgent ? [String(isAuthorizedAgent)] : [],
      isPublished: Boolean(bld.isPublished),
      isVerified: Boolean(bld.isVerified),
      isSuspended: false,
      availabilityStatus: bld.units.some((u) => u.status === 'VACANT') ? 'VACANT_NOW' : 'OCCUPIED',
      publicationStatus: !bld.isPublished
        ? 'DRAFT'
        : !bld.isVerified
        ? 'PENDING_VERIFICATION'
        : 'PUBLISHED',
      lat: -1.2891,
      lng: 36.7834,
    });
  }

  // 3. Seed public marketplace MOCK_PROPERTIES (Rent / BNB / Buy)
  for (const prop of MOCK_PROPERTIES) {
    const purpose: PromotionListingPurpose =
      prop.mode === 'bnb'
        ? 'BNB'
        : prop.mode === 'buy'
        ? 'BUY'
        : prop.mode === 'commercial'
        ? 'COMMERCIAL'
        : 'RENT';
    const priceKsh =
      purpose === 'BNB'
        ? Number(prop.nightlyRate || prop.rentMonthly || 6500)
        : purpose === 'BUY'
        ? Number((prop as { salePrice?: number }).salePrice || prop.rentMonthly || 12500000)
        : Number(prop.rentMonthly || 18000);
    map.set(prop.id, {
      listingId: prop.id,
      title: prop.title,
      unitNumber: prop.unitNumber || 'Unit 1',
      propertyType: prop.propertyType || 'Apartment',
      purpose,
      county: prop.city || 'Nairobi',
      neighborhood: prop.neighborhood || 'Westlands',
      address: prop.address || prop.neighborhood || 'Nairobi',
      priceKsh,
      pricePeriod: purpose === 'BNB' ? 'NIGHT' : purpose === 'BUY' ? 'TOTAL' : 'MONTH',
      bedrooms: Number(prop.bedrooms ?? 1),
      bathrooms: Number(prop.bathrooms ?? 1),
      imageUrl:
        prop.images?.[0] ||
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
      photosCount: Math.max(3, prop.images?.length || 1),
      ownerUserId: 'landlord_peter',
      ownerName: 'Peter Mwangi (Sunrise Properties)',
      authorizedAgentIds: ['agt_sarah_prime'],
      authorizedManagerIds: ['landlord_peter', 'agt_sarah_prime'],
      isPublished: true,
      isVerified: prop.isVerified !== false,
      isSuspended: false,
      availabilityStatus:
        prop.availability_status === 'OCCUPIED'
          ? 'OCCUPIED'
          : prop.availability_status === 'AVAILABLE_SOON'
          ? 'AVAILABLE_SOON'
          : prop.status === 'reserved'
          ? 'RESERVED'
          : 'VACANT_NOW',
      publicationStatus: prop.isVerified === false ? 'PENDING_VERIFICATION' : 'PUBLISHED',
      lat: prop.lat,
      lng: prop.lng,
    });
  }

  // Add explicit test-edge listings for clear eligibility state feedback (pending KYC / draft)
  map.set('prop_pending_verification', {
    listingId: 'prop_pending_verification',
    title: 'Kilimani Ridge Pending Studio',
    unitNumber: 'Unit 2C',
    propertyType: 'Studio',
    purpose: 'RENT',
    county: 'Nairobi',
    neighborhood: 'Kilimani',
    address: 'Argwings Kodhek Road, Kilimani',
    priceKsh: 22000,
    pricePeriod: 'MONTH',
    bedrooms: 0,
    bathrooms: 1,
    imageUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
    photosCount: 3,
    ownerUserId: 'landlord_peter',
    ownerName: 'Peter Mwangi (Sunrise Properties)',
    authorizedAgentIds: ['agt_sarah_prime'],
    authorizedManagerIds: ['landlord_peter'],
    isPublished: true,
    isVerified: false,
    isSuspended: false,
    availabilityStatus: 'VACANT_NOW',
    publicationStatus: 'PENDING_VERIFICATION',
  });

  map.set('prop_draft_unpublished', {
    listingId: 'prop_draft_unpublished',
    title: 'Lavington Garden Draft Townhouse',
    unitNumber: 'House 7',
    propertyType: 'Townhouse',
    purpose: 'RENT',
    county: 'Nairobi',
    neighborhood: 'Lavington',
    address: 'James Gichuru Road, Lavington',
    priceKsh: 95000,
    pricePeriod: 'MONTH',
    bedrooms: 3,
    bathrooms: 3,
    imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
    photosCount: 4,
    ownerUserId: 'landlord_peter',
    ownerName: 'Peter Mwangi (Sunrise Properties)',
    authorizedAgentIds: ['agt_sarah_prime'],
    authorizedManagerIds: ['landlord_peter'],
    isPublished: false,
    isVerified: true,
    isSuspended: false,
    availabilityStatus: 'VACANT_NOW',
    publicationStatus: 'DRAFT',
  });

  return Array.from(map.values());
}

function buildDefaultPackages(nowIso: string): PromotionPackageRecord[] {
  const defaultEligibility = {
    requiresPublished: true,
    requiresVerified: true,
    allowSuspended: false,
    requiresAvailable: true,
    minPhotos: 1,
    allowedPurposes: ['RENT', 'BUY', 'BNB', 'COMMERCIAL'] as PromotionListingPurpose[],
    allowedPropertyTypes: [] as string[],
    allowedRoles: ['LANDLORD', 'AGENT', 'PROPERTY_MANAGER', 'SUPER_ADMIN'] as Array<
      'LANDLORD' | 'AGENT' | 'PROPERTY_MANAGER' | 'SUPER_ADMIN'
    >,
  };

  return [
    {
      id: 'pkg_boosted_listing',
      packageType: 'BOOSTED_LISTING',
      name: 'Boosted Listing',
      tagline: 'Higher search ranking & nearby discovery lift',
      description:
        'Places eligible published listings higher within matching search queries and nearby discovery without overriding hunter filters or verification rules.',
      priceKsh: 1500,
      currency: 'KES',
      isExamplePricing: true,
      durationDays: 7,
      availablePlacements: ['BOOSTED_SEARCH', 'FEATURED_NEARBY'],
      eligibilityRules: { ...defaultEligibility },
      maxActiveCampaigns: 100,
      maxActivePerListing: 1,
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'],
        neighborhoods: ['Westlands', 'Kilimani', 'Kileleshwa', 'Ngara', 'Lavington', 'Karen', 'Parklands'],
        propertyTypes: ['Bedsitter', 'Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'Villa', 'House', 'BNB'],
        purposes: ['RENT', 'BUY', 'BNB'],
      },
      benefits: [
        'Higher placement in relevant property search results',
        'Boosted visibility in nearby discovery suggestions',
        'Clear "Sponsored" disclosure badge on card',
        'Real-time campaign impressions & click analytics',
      ],
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 60,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 2,
      },
      badgeLabel: 'Sponsored',
      priorityWeight: 65,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedBy: 'Super Admin',
    },
    {
      id: 'pkg_featured_listing',
      packageType: 'FEATURED_LISTING',
      name: 'Featured Listing',
      tagline: 'Featured carousel & category discovery placement',
      description:
        'Highlights your verified unit inside designated Featured Listings carousels, category discovery rows, and matching search results.',
      priceKsh: 3500,
      currency: 'KES',
      isExamplePricing: true,
      durationDays: 14,
      availablePlacements: ['FEATURED_CAROUSEL', 'BOOSTED_SEARCH', 'CATEGORY_DISCOVERY', 'FEATURED_NEARBY'],
      eligibilityRules: { ...defaultEligibility },
      maxActiveCampaigns: 60,
      maxActivePerListing: 1,
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'],
        neighborhoods: ['Westlands', 'Kilimani', 'Kileleshwa', 'Ngara', 'Lavington', 'Karen', 'Parklands', 'Riverside'],
        propertyTypes: ['Bedsitter', 'Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'Villa', 'House', 'BNB'],
        purposes: ['RENT', 'BUY', 'BNB'],
      },
      benefits: [
        'Featured placement in designated discovery carousels',
        'Elevated Featured property card layout',
        'Increased visibility in matching neighborhood searches',
        'Clear "Featured" disclosure + conversion analytics',
      ],
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 60,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 4,
      },
      badgeLabel: 'Featured',
      priorityWeight: 80,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedBy: 'Super Admin',
    },
    {
      id: 'pkg_premium_spotlight',
      packageType: 'PREMIUM_SPOTLIGHT',
      name: 'Premium Spotlight',
      tagline: 'Priority multi-surface exposure & map marker highlight',
      description:
        'Unlocks priority spotlight distribution across search results, map markers, category discovery, and promotional discovery cards.',
      priceKsh: 6500,
      currency: 'KES',
      isExamplePricing: true,
      durationDays: 21,
      availablePlacements: [
        'FEATURED_CAROUSEL',
        'BOOSTED_SEARCH',
        'SPONSORED_MAP_MARKER',
        'CATEGORY_DISCOVERY',
        'PROMOTIONAL_SECTION',
      ],
      eligibilityRules: { ...defaultEligibility },
      maxActiveCampaigns: 30,
      maxActivePerListing: 1,
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'],
        neighborhoods: ['Westlands', 'Kilimani', 'Kileleshwa', 'Lavington', 'Karen', 'Riverside'],
        propertyTypes: ['1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'Villa', 'House', 'BNB'],
        purposes: ['RENT', 'BUY', 'BNB'],
      },
      benefits: [
        'Priority placement across selected marketplace sections',
        'Sponsored pin emphasis on the Live Radar Map',
        'Featured badge & enhanced property card presentation',
        'Detailed funnel breakdown (views, saves, bookings)',
      ],
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 90,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 6,
      },
      badgeLabel: 'Featured',
      priorityWeight: 95,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedBy: 'Super Admin',
    },
    {
      id: 'pkg_homepage_feature',
      packageType: 'HOMEPAGE_FEATURE',
      name: 'Homepage Feature',
      tagline: 'Designated Homepage Featured Properties showcase',
      description:
        'Positions your verified property inside the Homepage Featured Properties showcase section when matching hunter discovery intent.',
      priceKsh: 9500,
      currency: 'KES',
      isExamplePricing: true,
      durationDays: 30,
      availablePlacements: ['HOMEPAGE_FEATURED', 'FEATURED_CAROUSEL', 'BOOSTED_SEARCH', 'SPONSORED_MAP_MARKER'],
      eligibilityRules: { ...defaultEligibility },
      maxActiveCampaigns: 16,
      maxActivePerListing: 1,
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'],
        neighborhoods: ['Westlands', 'Kilimani', 'Kileleshwa', 'Lavington', 'Karen', 'Riverside'],
        propertyTypes: ['1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'Villa', 'House', 'BNB'],
        purposes: ['RENT', 'BUY', 'BNB'],
      },
      benefits: [
        'Designated Homepage Featured Properties showcase slot',
        'Homepage Featured property card with verified badge',
        'Sponsored Radar Map marker + top matching search lift',
        'Full 30-day conversion & viewing booking analytics',
      ],
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 90,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 12,
      },
      badgeLabel: 'Featured',
      priorityWeight: 100,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedBy: 'Super Admin',
    },
    {
      id: 'pkg_custom_campaign',
      packageType: 'CUSTOM_CAMPAIGN',
      name: 'Custom Campaign',
      tagline: 'Admin-configured custom duration, targeting & placement',
      description:
        'Flexible advertising campaign for portfolio launches, new developments, and targeted seasonal pushes with Admin-configurable rules.',
      priceKsh: 14000,
      currency: 'KES',
      isExamplePricing: true,
      durationDays: 30,
      availablePlacements: [
        'HOMEPAGE_FEATURED',
        'FEATURED_CAROUSEL',
        'BOOSTED_SEARCH',
        'SPONSORED_MAP_MARKER',
        'FEATURED_NEARBY',
        'CATEGORY_DISCOVERY',
        'PROMOTIONAL_SECTION',
      ],
      eligibilityRules: { ...defaultEligibility },
      maxActiveCampaigns: 20,
      maxActivePerListing: 1,
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'],
        neighborhoods: ['Westlands', 'Kilimani', 'Kileleshwa', 'Ngara', 'Lavington', 'Karen', 'Parklands', 'Riverside'],
        propertyTypes: ['Bedsitter', 'Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'Villa', 'House', 'BNB'],
        purposes: ['RENT', 'BUY', 'BNB'],
      },
      benefits: [
        'Admin-configured placements, targeting & schedule window',
        'Priority Homepage, Carousel, Map & Search coverage',
        'Dedicated promotional campaign tracking & CSV export',
      ],
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 120,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 24,
      },
      badgeLabel: 'Promoted',
      priorityWeight: 90,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedBy: 'Super Admin',
    },
  ];
}

function buildDefaultSettings(nowIso: string): PromotionGlobalSettings {
  return {
    maxSponsoredListingsPerSearch: 3,
    maxHomepageFeaturedSlots: 4,
    maxCarouselSlots: 6,
    maxNearbySponsoredSlots: 2,
    maxSponsoredMapMarkers: 5,
    requireVerifiedListing: true,
    requirePublishedListing: true,
    autoPauseOnSuspensionOrUnavailable: true,
    refundPolicyHoursBeforeStart: 2,
    refundPolicyPartialAfterActivation: false,
    refundPolicySummary:
      'Scheduled campaigns cancelled at least 2 hours before start qualify for a full refund to the original payment rail. Active campaigns may be paused without losing remaining paid days; refunds after activation require Admin review.',
    promotionTermsText:
      'Paid listing promotions increase visibility solely across eligible, verified, and available properties. Promotions never bypass ROOMEE verification, safety standards, availability accuracy, or hunter search filters, and all promotional fees are billed exclusively to the promoting Landlord or authorized Agent.',
    antiManipulationDisclosure:
      'Sponsored & Featured listings are clearly labeled and subject to slot caps so organic results remain prominent.',
    expiringSoonNoticeHours: 24,
    schedulerTimezone: 'Africa/Nairobi',
    updatedAt: nowIso,
    updatedBy: 'Super Admin',
  };
}

function createInitialState(): PromotionStoreState {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const packages = buildDefaultPackages(nowIso);
  const settings = buildDefaultSettings(nowIso);
  const listings = buildSeededListings();

  const dayMs = 24 * 3600 * 1000;
  const campaigns: PromotionCampaignRecord[] = [
    {
      id: 'camp_seed_obsidian',
      campaignCode: 'PROMO-OBS-104',
      userId: 'landlord_peter',
      userName: 'Peter Mwangi',
      userRole: 'LANDLORD',
      listingId: 'prop_01',
      listingTitle: 'The Obsidian Loft 4B',
      unitNumber: 'Unit 4B',
      listingCounty: 'Nairobi',
      listingNeighborhood: 'Kilimani',
      listingPropertyType: 'Loft Apartment',
      listingPurpose: 'RENT',
      listingImageUrl:
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
      listingPriceKsh: 22000,
      packageId: 'pkg_homepage_feature',
      packageName: 'Homepage Feature',
      packageType: 'HOMEPAGE_FEATURE',
      badgeLabel: 'Featured',
      placements: ['HOMEPAGE_FEATURED', 'FEATURED_CAROUSEL', 'BOOSTED_SEARCH', 'SPONSORED_MAP_MARKER'],
      targeting: {
        county: 'Nairobi',
        neighborhood: 'Kilimani',
        propertyType: 'Loft Apartment',
        purpose: 'RENT',
      },
      amountKsh: 9500,
      currency: 'KES',
      durationDays: 30,
      remainingMs: 22 * dayMs,
      status: 'ACTIVE',
      paymentId: 'ppay_seed_obsidian',
      paymentProvider: 'mpesa',
      paymentReference: 'RM-MPESA-PROMO-104',
      paymentStatus: 'PAID',
      termsAcceptedAt: new Date(nowMs - 8 * dayMs).toISOString(),
      scheduledStartAt: null,
      startAt: new Date(nowMs - 8 * dayMs).toISOString(),
      endAt: new Date(nowMs + 22 * dayMs).toISOString(),
      pausedAt: null,
      cancelledAt: null,
      rejectedAt: null,
      refundedAt: null,
      expiringSoonNotifiedAt: null,
      createdAt: new Date(nowMs - 8 * dayMs).toISOString(),
      updatedAt: new Date(nowMs - 8 * dayMs).toISOString(),
    },
    {
      id: 'camp_seed_bnb_westlands',
      campaignCode: 'PROMO-BNB-209',
      userId: 'agt_sarah_prime',
      userName: 'Sarah Chebet (Prime Homes Kenya)',
      userRole: 'AGENT',
      listingId: 'prop_bnb_westlands_studio',
      listingTitle: 'Westlands Skyline Executive BNB',
      unitNumber: 'Suite 11A',
      listingCounty: 'Nairobi',
      listingNeighborhood: 'Westlands',
      listingPropertyType: 'Executive BNB',
      listingPurpose: 'BNB',
      listingImageUrl:
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
      listingPriceKsh: 6500,
      packageId: 'pkg_featured_listing',
      packageName: 'Featured Listing',
      packageType: 'FEATURED_LISTING',
      badgeLabel: 'Featured',
      placements: ['FEATURED_CAROUSEL', 'BOOSTED_SEARCH', 'CATEGORY_DISCOVERY', 'FEATURED_NEARBY'],
      targeting: {
        county: 'Nairobi',
        neighborhood: 'Westlands',
        propertyType: 'Executive BNB',
        purpose: 'BNB',
      },
      amountKsh: 3500,
      currency: 'KES',
      durationDays: 14,
      remainingMs: 11 * dayMs,
      status: 'ACTIVE',
      paymentId: 'ppay_seed_bnb',
      paymentProvider: 'payhero',
      paymentReference: 'RM-PAYHERO-PROMO-209',
      paymentStatus: 'PAID',
      termsAcceptedAt: new Date(nowMs - 3 * dayMs).toISOString(),
      scheduledStartAt: null,
      startAt: new Date(nowMs - 3 * dayMs).toISOString(),
      endAt: new Date(nowMs + 11 * dayMs).toISOString(),
      pausedAt: null,
      cancelledAt: null,
      rejectedAt: null,
      refundedAt: null,
      expiringSoonNotifiedAt: null,
      createdAt: new Date(nowMs - 3 * dayMs).toISOString(),
      updatedAt: new Date(nowMs - 3 * dayMs).toISOString(),
    },
    {
      id: 'camp_seed_buy_westlands',
      campaignCode: 'PROMO-BUY-312',
      userId: 'agt_sarah_prime',
      userName: 'Sarah Chebet (Prime Homes Kenya)',
      userRole: 'AGENT',
      listingId: 'prop_buy_westlands_2br',
      listingTitle: 'Westlands Aura 2BR Residence (For Sale)',
      unitNumber: 'Unit 9C',
      listingCounty: 'Nairobi',
      listingNeighborhood: 'Westlands',
      listingPropertyType: '2 Bedroom Sale',
      listingPurpose: 'BUY',
      listingImageUrl:
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80',
      listingPriceKsh: 13500000,
      packageId: 'pkg_boosted_listing',
      packageName: 'Boosted Listing',
      packageType: 'BOOSTED_LISTING',
      badgeLabel: 'Sponsored',
      placements: ['BOOSTED_SEARCH', 'FEATURED_NEARBY'],
      targeting: {
        county: 'Nairobi',
        neighborhood: 'Westlands',
        propertyType: '2 Bedroom Sale',
        purpose: 'BUY',
      },
      amountKsh: 1500,
      currency: 'KES',
      durationDays: 7,
      remainingMs: 5 * dayMs,
      status: 'ACTIVE',
      paymentId: 'ppay_seed_buy',
      paymentProvider: 'paystack',
      paymentReference: 'RM-PSTK-PROMO-312',
      paymentStatus: 'PAID',
      termsAcceptedAt: new Date(nowMs - 2 * dayMs).toISOString(),
      scheduledStartAt: null,
      startAt: new Date(nowMs - 2 * dayMs).toISOString(),
      endAt: new Date(nowMs + 5 * dayMs).toISOString(),
      pausedAt: null,
      cancelledAt: null,
      rejectedAt: null,
      refundedAt: null,
      expiringSoonNotifiedAt: null,
      createdAt: new Date(nowMs - 2 * dayMs).toISOString(),
      updatedAt: new Date(nowMs - 2 * dayMs).toISOString(),
    },
  ];

  const payments: PromotionPaymentRecord[] = [
    {
      id: 'ppay_seed_obsidian',
      category: 'LISTING_PROMOTION',
      userId: 'landlord_peter',
      userName: 'Peter Mwangi',
      userRole: 'LANDLORD',
      listingId: 'prop_01',
      listingTitle: 'The Obsidian Loft 4B',
      packageId: 'pkg_homepage_feature',
      packageName: 'Homepage Feature',
      campaignId: 'camp_seed_obsidian',
      provider: 'mpesa',
      providerReference: 'MPESA_UJK9812LP',
      internalReference: 'RM-MPESA-PROMO-104',
      receiptNumber: 'RCT-PROMO104',
      idempotencyKey: 'idem_seed_obsidian',
      amount: 9500,
      currency: 'KES',
      paymentStatus: 'PAID',
      refundStatus: 'NONE',
      createdAt: new Date(nowMs - 8 * dayMs).toISOString(),
      verifiedAt: new Date(nowMs - 8 * dayMs + 25_000).toISOString(),
    },
    {
      id: 'ppay_seed_bnb',
      category: 'LISTING_PROMOTION',
      userId: 'agt_sarah_prime',
      userName: 'Sarah Chebet (Prime Homes Kenya)',
      userRole: 'AGENT',
      listingId: 'prop_bnb_westlands_studio',
      listingTitle: 'Westlands Skyline Executive BNB',
      packageId: 'pkg_featured_listing',
      packageName: 'Featured Listing',
      campaignId: 'camp_seed_bnb_westlands',
      provider: 'payhero',
      providerReference: 'PH-982174-KE',
      internalReference: 'RM-PAYHERO-PROMO-209',
      receiptNumber: 'RCT-PROMO209',
      idempotencyKey: 'idem_seed_bnb',
      amount: 3500,
      currency: 'KES',
      paymentStatus: 'PAID',
      refundStatus: 'NONE',
      createdAt: new Date(nowMs - 3 * dayMs).toISOString(),
      verifiedAt: new Date(nowMs - 3 * dayMs + 20_000).toISOString(),
    },
    {
      id: 'ppay_seed_buy',
      category: 'LISTING_PROMOTION',
      userId: 'agt_sarah_prime',
      userName: 'Sarah Chebet (Prime Homes Kenya)',
      userRole: 'AGENT',
      listingId: 'prop_buy_westlands_2br',
      listingTitle: 'Westlands Aura 2BR Residence (For Sale)',
      packageId: 'pkg_boosted_listing',
      packageName: 'Boosted Listing',
      campaignId: 'camp_seed_buy_westlands',
      provider: 'paystack',
      providerReference: 'pstk_seed_buy_312',
      internalReference: 'RM-PSTK-PROMO-312',
      receiptNumber: 'RCT-PROMO312',
      idempotencyKey: 'idem_seed_buy',
      amount: 1500,
      currency: 'KES',
      paymentStatus: 'PAID',
      refundStatus: 'NONE',
      createdAt: new Date(nowMs - 2 * dayMs).toISOString(),
      verifiedAt: new Date(nowMs - 2 * dayMs + 18_000).toISOString(),
    },
  ];

  // Seed authentic baseline analytics events matching the active campaigns (all counts sum strictly from these records)
  const analyticsEvents: PromotionAnalyticsEventRecord[] = [];
  const seedCampaignMetrics: Array<{
    campaignId: string;
    listingId: string;
    surface: PromotionPlacementSurface;
    impressions: number;
    views: number;
    enquiries: number;
    viewNow: number;
    bookings: number;
    saves: number;
  }> = [
    {
      campaignId: 'camp_seed_obsidian',
      listingId: 'prop_01',
      surface: 'HOMEPAGE_FEATURED',
      impressions: 34,
      views: 11,
      enquiries: 3,
      viewNow: 2,
      bookings: 2,
      saves: 4,
    },
    {
      campaignId: 'camp_seed_bnb_westlands',
      listingId: 'prop_bnb_westlands_studio',
      surface: 'FEATURED_CAROUSEL',
      impressions: 24,
      views: 8,
      enquiries: 2,
      viewNow: 1,
      bookings: 1,
      saves: 3,
    },
    {
      campaignId: 'camp_seed_buy_westlands',
      listingId: 'prop_buy_westlands_2br',
      surface: 'BOOSTED_SEARCH',
      impressions: 18,
      views: 6,
      enquiries: 2,
      viewNow: 1,
      bookings: 1,
      saves: 2,
    },
  ];

  seedCampaignMetrics.forEach((m) => {
    const pushBatch = (count: number, eventType: PromotionEventType) => {
      for (let i = 0; i < count; i++) {
        const dayOffset = i % 5;
        const ts = new Date(nowMs - dayOffset * dayMs - (i + 1) * 900_000).toISOString();
        analyticsEvents.push({
          id: `pevt_seed_${m.campaignId}_${eventType}_${i}`,
          campaignId: m.campaignId,
          listingId: m.listingId,
          eventType,
          surface: m.surface,
          sessionKey: `seed_sess_${m.campaignId}_${i}`,
          userId: null,
          dedupBucket: `seed_${m.campaignId}_${eventType}_${i}`,
          createdAt: ts,
        });
      }
    };
    pushBatch(m.impressions, 'IMPRESSION');
    pushBatch(m.views, 'LISTING_VIEW');
    pushBatch(m.enquiries, 'ENQUIRY');
    pushBatch(m.viewNow, 'VIEW_NOW_REQUEST');
    pushBatch(m.bookings, 'VIEWING_BOOKING');
    pushBatch(m.saves, 'FAVORITE_SAVE');
  });

  const notifications: PromotionNotificationRecord[] = [
    {
      id: 'pnot_seed_1',
      userId: 'landlord_peter',
      campaignId: 'camp_seed_obsidian',
      paymentId: 'ppay_seed_obsidian',
      eventType: 'CAMPAIGN_ACTIVATED',
      title: 'Campaign Active: The Obsidian Loft 4B',
      message: 'Your Homepage Feature campaign (KSh 9,500) is live across Nairobi discovery surfaces.',
      isRead: false,
      channels: { inApp: true, emailQueued: true, smsQueued: false },
      createdAt: new Date(nowMs - 8 * dayMs).toISOString(),
    },
    {
      id: 'pnot_seed_2',
      userId: 'agt_sarah_prime',
      campaignId: 'camp_seed_bnb_westlands',
      paymentId: 'ppay_seed_bnb',
      eventType: 'CAMPAIGN_ACTIVATED',
      title: 'Campaign Active: Westlands Skyline Executive BNB',
      message: 'Pay Hero payment verified (KSh 3,500). Featured Listing placement is active for 14 days.',
      isRead: false,
      channels: { inApp: true, emailQueued: true, smsQueued: false },
      createdAt: new Date(nowMs - 3 * dayMs).toISOString(),
    },
  ];

  const auditLogs: PromotionAuditLogRecord[] = [
    {
      id: 'paudit_seed_init',
      actorUserId: 'admin_super',
      actorName: 'Super Admin',
      actorRole: 'SUPER_ADMIN',
      action: 'INITIALIZE_PROMOTION_ENGINE',
      entityType: 'SETTINGS',
      entityId: 'global',
      summary: 'Initialized Paid Listing Promotion catalog (5 example packages, slot caps, and settlement isolation).',
      createdAt: nowIso,
    },
  ];

  return {
    packages,
    settings,
    listings,
    campaigns,
    payments,
    refunds: [],
    analyticsEvents,
    notifications,
    auditLogs,
  };
}

class PromotionServiceStore {
  private state: PromotionStoreState;
  private activeFile: string = PRIMARY_STORE_FILE;
  private schedulerHandle: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.state = this.loadState();
    this.syncSeededFinanceTransactions();

    // Hook into central payment settlement listener so ANY verified webhook/verify triggers campaign activation
    financeRepository.registerTransactionSettledListener((tx) => {
      if (tx.purpose === 'LISTING_PROMOTION') {
        this.reconcileGatewayTransaction(tx);
      }
    });
  }

  private ensureDir(targetFile: string) {
    const dir = path.dirname(targetFile);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  private loadState(): PromotionStoreState {
    for (const candidate of [PRIMARY_STORE_FILE, FALLBACK_STORE_FILE]) {
      try {
        if (fs.existsSync(candidate)) {
          const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
          if (parsed && Array.isArray(parsed.packages) && parsed.settings && Array.isArray(parsed.campaigns)) {
            this.activeFile = candidate;
            // Merge any newly introduced seeded listings missing from saved snapshot
            const defaultListings = buildSeededListings();
            const existingIds = new Set((parsed.listings || []).map((l: RegisteredListingSummary) => l.listingId));
            for (const item of defaultListings) {
              if (!existingIds.has(item.listingId)) {
                parsed.listings.push(item);
              }
            }
            return parsed as PromotionStoreState;
          }
        }
      } catch {
        // Ignore corrupt file and fall back
      }
    }

    const seeded = createInitialState();
    this.state = seeded;
    this.persistState();
    return seeded;
  }

  private persistState() {
    const payload = JSON.stringify(this.state, null, 2);
    for (const candidate of [this.activeFile, FALLBACK_STORE_FILE]) {
      try {
        this.ensureDir(candidate);
        const tmpFile = `${candidate}.tmp`;
        fs.writeFileSync(tmpFile, payload, 'utf8');
        fs.renameSync(tmpFile, candidate);
        this.activeFile = candidate;
        return;
      } catch {
        // Fallback to tmp dir
      }
    }
  }

  private syncSeededFinanceTransactions() {
    for (const p of this.state.payments) {
      if (p.paymentStatus === 'PAID') {
        const existing =
          financeRepository.getTransactionByInternalReference(p.internalReference) ||
          financeRepository.getTransactionByReference(p.providerReference);
        if (!existing) {
          financeRepository.createTransaction({
            internal_reference: p.internalReference,
            reference: p.internalReference,
            provider: p.provider as GatewayProvider,
            provider_reference: p.providerReference,
            purpose: 'LISTING_PROMOTION',
            customer_id: p.userId,
            customer_name: p.userName,
            property_id: p.listingId,
            beneficiary_id: 'platform_roomee',
            beneficiary_type: 'PLATFORM',
            beneficiary_name: 'Roomee Platform Revenue',
            amount: p.amount,
            currency: p.currency,
            receipt_number: p.receiptNumber,
            idempotency_key: p.idempotencyKey,
            status: 'SUCCESSFUL',
            verified_at: p.verifiedAt || p.createdAt,
            metadata: {
              campaignId: p.campaignId,
              packageId: p.packageId,
              listingTitle: p.listingTitle,
            },
          });
        }
      }
    }
  }

  private addAuditLog(entry: Omit<PromotionAuditLogRecord, 'id' | 'createdAt'>) {
    this.state.auditLogs.unshift({
      id: `paudit_${Date.now()}_${randomUUID().slice(0, 6)}`,
      createdAt: new Date().toISOString(),
      ...entry,
    });
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 500);
    }
  }

  private pushNotification(params: {
    userId: string;
    campaignId?: string;
    paymentId?: string;
    eventType: PromotionNotificationRecord['eventType'];
    title: string;
    message: string;
  }) {
    const rec: PromotionNotificationRecord = {
      id: `pnot_${Date.now()}_${randomUUID().slice(0, 6)}`,
      userId: params.userId,
      campaignId: params.campaignId,
      paymentId: params.paymentId,
      eventType: params.eventType,
      title: params.title,
      message: params.message,
      isRead: false,
      channels: {
        inApp: true,
        emailQueued: true,
        smsQueued:
          params.eventType === 'PAYMENT_FAILED' ||
          params.eventType === 'CAMPAIGN_EXPIRING_SOON' ||
          params.eventType === 'REFUND_PROCESSED',
      },
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift(rec);
    if (this.state.notifications.length > 500) {
      this.state.notifications = this.state.notifications.slice(0, 500);
    }
    realtimeHub.broadcastToChannel(`user:${params.userId}`, {
      type: 'PING',
      channel: `user:${params.userId}`,
      payload: { promotionNotification: rec },
      timestamp: rec.createdAt,
    });
    return rec;
  }

  // -------------------------------------------------------------------------
  // Role & Listing Authority Helpers
  // -------------------------------------------------------------------------

  assertPromoterRole(role?: string | null) {
    const upper = String(role || '').toUpperCase();
    if (!AUTHORIZED_PROMOTER_ROLES.has(upper)) {
      throw new PromotionError(
        `Access Denied: Role '${upper || 'UNKNOWN'}' is not authorized to purchase or manage listing promotions. Only Landlords, Property Owners, Authorized Agents, or Property Managers can promote listings.`,
        403
      );
    }
  }

  isUserAuthorizedForListing(userId: string, role: string, listing: RegisteredListingSummary): boolean {
    const upperRole = role.toUpperCase();
    if (ADMIN_ROLES.has(upperRole)) return true;
    if (!AUTHORIZED_PROMOTER_ROLES.has(upperRole)) return false;

    if (upperRole === 'LANDLORD') {
      if (listing.ownerUserId === userId) return true;
      // Newly registered local accounts promoting demo listings or explicitly registered units
      return listing.authorizedManagerIds.includes(userId);
    }

    if (upperRole === 'AGENT' || upperRole === 'PROPERTY_MANAGER') {
      return (
        listing.ownerUserId === userId ||
        listing.authorizedAgentIds.includes(userId) ||
        listing.authorizedManagerIds.includes(userId)
      );
    }

    return false;
  }

  // -------------------------------------------------------------------------
  // Packages & Settings
  // -------------------------------------------------------------------------

  getPackages(includeInactive = false): PromotionPackageRecord[] {
    return this.state.packages
      .filter((p) => includeInactive || p.isActive)
      .sort((a, b) => a.priceKsh - b.priceKsh);
  }

  getPackageById(packageId: string): PromotionPackageRecord | undefined {
    return this.state.packages.find((p) => p.id === packageId);
  }

  getSettings(): PromotionGlobalSettings {
    return { ...this.state.settings };
  }

  upsertPackage(
    input: Partial<PromotionPackageRecord> & { id?: string },
    actor: { userId: string; name: string; role: string }
  ): PromotionPackageRecord {
    const nowIso = new Date().toISOString();
    const existing = input.id ? this.state.packages.find((p) => p.id === input.id) : undefined;

    if (input.priceKsh !== undefined && (!Number.isFinite(Number(input.priceKsh)) || Number(input.priceKsh) < 50)) {
      throw new PromotionError('Package price must be at least KSh 50.', 400);
    }
    if (input.durationDays !== undefined && (!Number.isInteger(Number(input.durationDays)) || Number(input.durationDays) < 1)) {
      throw new PromotionError('Package durationDays must be a positive integer >= 1.', 400);
    }

    if (existing) {
      const before = {
        priceKsh: existing.priceKsh,
        durationDays: existing.durationDays,
        isActive: existing.isActive,
        maxActiveCampaigns: existing.maxActiveCampaigns,
      };

      const updated: PromotionPackageRecord = {
        ...existing,
        name: input.name !== undefined ? sanitizePlain(input.name, 120) : existing.name,
        tagline: input.tagline !== undefined ? sanitizePlain(input.tagline, 160) : existing.tagline,
        description: input.description !== undefined ? sanitizePlain(input.description, 500) : existing.description,
        packageType: (input.packageType || existing.packageType) as PromotionPackageType,
        priceKsh: input.priceKsh !== undefined ? Math.round(Number(input.priceKsh)) : existing.priceKsh,
        durationDays: input.durationDays !== undefined ? Math.round(Number(input.durationDays)) : existing.durationDays,
        isExamplePricing: input.isExamplePricing !== undefined ? Boolean(input.isExamplePricing) : false,
        availablePlacements: Array.isArray(input.availablePlacements) && input.availablePlacements.length > 0
          ? input.availablePlacements
          : existing.availablePlacements,
        eligibilityRules: input.eligibilityRules
          ? { ...existing.eligibilityRules, ...input.eligibilityRules }
          : existing.eligibilityRules,
        maxActiveCampaigns: input.maxActiveCampaigns !== undefined ? Math.max(1, Number(input.maxActiveCampaigns)) : existing.maxActiveCampaigns,
        maxActivePerListing: input.maxActivePerListing !== undefined ? Math.max(1, Number(input.maxActivePerListing)) : existing.maxActivePerListing,
        targetingOptions: input.targetingOptions
          ? { ...existing.targetingOptions, ...input.targetingOptions }
          : existing.targetingOptions,
        benefits: Array.isArray(input.benefits)
          ? input.benefits.map((b) => sanitizePlain(b, 180)).filter(Boolean)
          : existing.benefits,
        schedulingRules: input.schedulingRules
          ? { ...existing.schedulingRules, ...input.schedulingRules }
          : existing.schedulingRules,
        badgeLabel: input.badgeLabel || existing.badgeLabel,
        priorityWeight: input.priorityWeight !== undefined ? Number(input.priorityWeight) : existing.priorityWeight,
        isActive: input.isActive !== undefined ? Boolean(input.isActive) : existing.isActive,
        updatedAt: nowIso,
        updatedBy: actor.name,
      };

      this.state.packages = this.state.packages.map((p) => (p.id === existing.id ? updated : p));
      this.addAuditLog({
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'UPDATE_PROMOTION_PACKAGE',
        entityType: 'PACKAGE',
        entityId: updated.id,
        summary: `Updated package "${updated.name}": KSh ${updated.priceKsh.toLocaleString()} for ${updated.durationDays} days (${updated.isActive ? 'Active' : 'Inactive'})`,
        beforeState: before,
        afterState: {
          priceKsh: updated.priceKsh,
          durationDays: updated.durationDays,
          isActive: updated.isActive,
          maxActiveCampaigns: updated.maxActiveCampaigns,
        },
      });
      this.persistState();
      return updated;
    }

    const pkgType: PromotionPackageType = (input.packageType || 'CUSTOM_CAMPAIGN') as PromotionPackageType;
    const name = sanitizePlain(input.name, 120);
    if (!name) throw new PromotionError('Package name is required.', 400);

    const created: PromotionPackageRecord = {
      id: input.id || `pkg_${pkgType.toLowerCase()}_${Date.now().toString(36)}`,
      packageType: pkgType,
      name,
      tagline: sanitizePlain(input.tagline || 'Custom Admin-configured promotion package', 160),
      description: sanitizePlain(input.description || 'Custom promotional visibility across targeted marketplace placements.', 500),
      priceKsh: Math.max(50, Math.round(Number(input.priceKsh || 5000))),
      currency: 'KES',
      isExamplePricing: input.isExamplePricing !== undefined ? Boolean(input.isExamplePricing) : false,
      durationDays: Math.max(1, Math.round(Number(input.durationDays || 14))),
      availablePlacements:
        Array.isArray(input.availablePlacements) && input.availablePlacements.length > 0
          ? input.availablePlacements
          : ['BOOSTED_SEARCH', 'FEATURED_CAROUSEL'],
      eligibilityRules: {
        requiresPublished: true,
        requiresVerified: true,
        allowSuspended: false,
        requiresAvailable: true,
        minPhotos: 1,
        allowedPurposes: ['RENT', 'BUY', 'BNB'],
        allowedPropertyTypes: [],
        allowedRoles: ['LANDLORD', 'AGENT', 'PROPERTY_MANAGER', 'SUPER_ADMIN'],
        ...input.eligibilityRules,
      },
      maxActiveCampaigns: Math.max(1, Number(input.maxActiveCampaigns || 25)),
      maxActivePerListing: Math.max(1, Number(input.maxActivePerListing || 1)),
      targetingOptions: {
        counties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'],
        neighborhoods: ['Westlands', 'Kilimani', 'Kileleshwa', 'Lavington'],
        propertyTypes: ['Bedsitter', 'Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'BNB'],
        purposes: ['RENT', 'BUY', 'BNB'],
        ...input.targetingOptions,
      },
      benefits: Array.isArray(input.benefits) && input.benefits.length > 0
        ? input.benefits.map((b) => sanitizePlain(b, 180)).filter(Boolean)
        : ['Sponsored disclosure label', 'Admin-configured placement targeting', 'Real campaign analytics'],
      schedulingRules: {
        allowScheduling: true,
        maxAdvanceScheduleDays: 60,
        allowPauseResume: true,
        allowCancelRefund: true,
        minHoursBeforeStartForCancelRefund: 2,
        ...input.schedulingRules,
      },
      badgeLabel: input.badgeLabel || 'Promoted',
      priorityWeight: Number(input.priorityWeight || 75),
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedBy: actor.name,
    };

    this.state.packages.push(created);
    this.addAuditLog({
      actorUserId: actor.userId,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'CREATE_PROMOTION_PACKAGE',
      entityType: 'PACKAGE',
      entityId: created.id,
      summary: `Created promotion package "${created.name}" at KSh ${created.priceKsh.toLocaleString()} for ${created.durationDays} days`,
    });
    this.persistState();
    return created;
  }

  updateSettings(
    patch: Partial<PromotionGlobalSettings>,
    actor: { userId: string; name: string; role: string }
  ): PromotionGlobalSettings {
    const before = { ...this.state.settings };
    const next: PromotionGlobalSettings = {
      ...this.state.settings,
      maxSponsoredListingsPerSearch:
        patch.maxSponsoredListingsPerSearch !== undefined
          ? Math.max(1, Math.min(10, Number(patch.maxSponsoredListingsPerSearch)))
          : this.state.settings.maxSponsoredListingsPerSearch,
      maxHomepageFeaturedSlots:
        patch.maxHomepageFeaturedSlots !== undefined
          ? Math.max(1, Math.min(12, Number(patch.maxHomepageFeaturedSlots)))
          : this.state.settings.maxHomepageFeaturedSlots,
      maxCarouselSlots:
        patch.maxCarouselSlots !== undefined
          ? Math.max(1, Math.min(12, Number(patch.maxCarouselSlots)))
          : this.state.settings.maxCarouselSlots,
      maxNearbySponsoredSlots:
        patch.maxNearbySponsoredSlots !== undefined
          ? Math.max(1, Math.min(6, Number(patch.maxNearbySponsoredSlots)))
          : this.state.settings.maxNearbySponsoredSlots,
      maxSponsoredMapMarkers:
        patch.maxSponsoredMapMarkers !== undefined
          ? Math.max(1, Math.min(15, Number(patch.maxSponsoredMapMarkers)))
          : this.state.settings.maxSponsoredMapMarkers,
      requireVerifiedListing:
        patch.requireVerifiedListing !== undefined
          ? Boolean(patch.requireVerifiedListing)
          : this.state.settings.requireVerifiedListing,
      requirePublishedListing:
        patch.requirePublishedListing !== undefined
          ? Boolean(patch.requirePublishedListing)
          : this.state.settings.requirePublishedListing,
      autoPauseOnSuspensionOrUnavailable:
        patch.autoPauseOnSuspensionOrUnavailable !== undefined
          ? Boolean(patch.autoPauseOnSuspensionOrUnavailable)
          : this.state.settings.autoPauseOnSuspensionOrUnavailable,
      refundPolicyHoursBeforeStart:
        patch.refundPolicyHoursBeforeStart !== undefined
          ? Math.max(0, Number(patch.refundPolicyHoursBeforeStart))
          : this.state.settings.refundPolicyHoursBeforeStart,
      refundPolicyPartialAfterActivation:
        patch.refundPolicyPartialAfterActivation !== undefined
          ? Boolean(patch.refundPolicyPartialAfterActivation)
          : this.state.settings.refundPolicyPartialAfterActivation,
      refundPolicySummary:
        patch.refundPolicySummary !== undefined
          ? sanitizePlain(patch.refundPolicySummary, 500)
          : this.state.settings.refundPolicySummary,
      promotionTermsText:
        patch.promotionTermsText !== undefined
          ? sanitizePlain(patch.promotionTermsText, 900)
          : this.state.settings.promotionTermsText,
      expiringSoonNoticeHours:
        patch.expiringSoonNoticeHours !== undefined
          ? Math.max(1, Math.min(168, Number(patch.expiringSoonNoticeHours)))
          : this.state.settings.expiringSoonNoticeHours,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };

    this.state.settings = next;
    this.addAuditLog({
      actorUserId: actor.userId,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'UPDATE_PROMOTION_SETTINGS',
      entityType: 'SETTINGS',
      entityId: 'global',
      summary: 'Updated global promotion placement caps, terms, and refund policy.',
      beforeState: {
        maxSponsoredListingsPerSearch: before.maxSponsoredListingsPerSearch,
        maxHomepageFeaturedSlots: before.maxHomepageFeaturedSlots,
        refundPolicyHoursBeforeStart: before.refundPolicyHoursBeforeStart,
      },
      afterState: {
        maxSponsoredListingsPerSearch: next.maxSponsoredListingsPerSearch,
        maxHomepageFeaturedSlots: next.maxHomepageFeaturedSlots,
        refundPolicyHoursBeforeStart: next.refundPolicyHoursBeforeStart,
      },
    });
    this.persistState();
    return next;
  }

  // -------------------------------------------------------------------------
  // Listing Registration & Eligibility
  // -------------------------------------------------------------------------

  registerOrSyncListing(
    input: Partial<RegisteredListingSummary> & { listingId: string; title: string },
    actor: { userId: string; name: string; role: string }
  ): RegisteredListingSummary {
    const existing = this.state.listings.find((l) => l.listingId === input.listingId);
    if (existing) {
      if (!ADMIN_ROLES.has(actor.role) && !this.isUserAuthorizedForListing(actor.userId, actor.role, existing)) {
        throw new PromotionError('Access denied: you do not have authority to modify this listing registration.', 403);
      }
      const updated: RegisteredListingSummary = {
        ...existing,
        ...input,
        title: sanitizePlain(input.title || existing.title, 160),
        authorizedAgentIds: input.authorizedAgentIds || existing.authorizedAgentIds,
        authorizedManagerIds: input.authorizedManagerIds || existing.authorizedManagerIds,
      };
      this.state.listings = this.state.listings.map((l) => (l.listingId === existing.listingId ? updated : l));
      this.persistState();
      return updated;
    }

    this.assertPromoterRole(actor.role);
    const created: RegisteredListingSummary = {
      listingId: sanitizePlain(input.listingId, 128),
      title: sanitizePlain(input.title, 160),
      unitNumber: sanitizePlain(input.unitNumber || 'Unit 1', 40),
      propertyType: sanitizePlain(input.propertyType || 'Apartment', 48),
      purpose: (input.purpose || 'RENT') as PromotionListingPurpose,
      county: sanitizePlain(input.county || 'Nairobi', 64),
      neighborhood: sanitizePlain(input.neighborhood || 'Westlands', 80),
      address: sanitizePlain(input.address || 'Nairobi', 180),
      priceKsh: Math.max(500, Number(input.priceKsh || 15000)),
      pricePeriod: input.pricePeriod || 'MONTH',
      bedrooms: Number(input.bedrooms ?? 1),
      bathrooms: Number(input.bathrooms ?? 1),
      imageUrl:
        input.imageUrl ||
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
      photosCount: Math.max(1, Number(input.photosCount || 3)),
      ownerUserId: actor.role === 'LANDLORD' ? actor.userId : (input.ownerUserId || actor.userId),
      ownerName: sanitizePlain(input.ownerName || actor.name, 120),
      authorizedAgentIds:
        actor.role === 'AGENT'
          ? Array.from(new Set([...(input.authorizedAgentIds || []), actor.userId]))
          : (input.authorizedAgentIds || []),
      authorizedManagerIds: Array.from(new Set([...(input.authorizedManagerIds || []), actor.userId])),
      isPublished: input.isPublished !== undefined ? Boolean(input.isPublished) : true,
      isVerified: input.isVerified !== undefined ? Boolean(input.isVerified) : true,
      isSuspended: Boolean(input.isSuspended),
      availabilityStatus: input.availabilityStatus || 'VACANT_NOW',
      publicationStatus: input.publicationStatus || 'PUBLISHED',
      lat: input.lat,
      lng: input.lng,
    };

    this.state.listings.unshift(created);
    this.persistState();
    return created;
  }

  getListingById(listingId: string): RegisteredListingSummary | undefined {
    return this.state.listings.find((l) => l.listingId === listingId);
  }

  setListingModerationState(
    listingId: string,
    patch: {
      isSuspended?: boolean;
      suspensionReason?: string;
      isPublished?: boolean;
      isVerified?: boolean;
      availabilityStatus?: RegisteredListingSummary['availabilityStatus'];
    },
    actor: { userId: string; name: string; role: string }
  ): { listing: RegisteredListingSummary; autoPausedCampaigns: string[] } {
    const listing = this.getListingById(listingId);
    if (!listing) {
      throw new PromotionError(`Listing '${listingId}' not found.`, 404);
    }
    const nextSuspended = patch.isSuspended !== undefined ? Boolean(patch.isSuspended) : listing.isSuspended;
    const nextPublished = patch.isPublished !== undefined ? Boolean(patch.isPublished) : listing.isPublished;
    const nextVerified = patch.isVerified !== undefined ? Boolean(patch.isVerified) : listing.isVerified;
    const updated: RegisteredListingSummary = {
      ...listing,
      isSuspended: nextSuspended,
      suspensionReason:
        patch.suspensionReason !== undefined
          ? sanitizePlain(patch.suspensionReason, 240)
          : !nextSuspended
          ? undefined
          : listing.suspensionReason,
      isPublished: nextPublished,
      isVerified: nextVerified,
      availabilityStatus: patch.availabilityStatus || listing.availabilityStatus,
      publicationStatus: nextSuspended
        ? 'SUSPENDED'
        : !nextPublished
        ? 'DRAFT'
        : !nextVerified
        ? 'PENDING_VERIFICATION'
        : 'PUBLISHED',
    };
    this.state.listings = this.state.listings.map((l) => (l.listingId === listingId ? updated : l));

    const autoPausedCampaigns: string[] = [];
    if (
      this.state.settings.autoPauseOnSuspensionOrUnavailable &&
      (updated.isSuspended || !updated.isPublished || !updated.isVerified || updated.availabilityStatus === 'OCCUPIED' || updated.availabilityStatus === 'OFF_MARKET')
    ) {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      this.state.campaigns = this.state.campaigns.map((c) => {
        if (c.listingId === listingId && (c.status === 'ACTIVE' || c.status === 'SCHEDULED')) {
          const remainingMs = c.endAt ? Math.max(0, new Date(c.endAt).getTime() - nowMs) : c.remainingMs;
          autoPausedCampaigns.push(c.id);
          this.pushNotification({
            userId: c.userId,
            campaignId: c.id,
            eventType: 'CAMPAIGN_PAUSED',
            title: `Campaign Auto-Paused: ${c.listingTitle}`,
            message: updated.isSuspended
              ? `Promotional delivery paused because this listing was suspended (${updated.suspensionReason || 'Compliance review'}).`
              : 'Promotional delivery paused automatically because listing publication or availability changed.',
          });
          return {
            ...c,
            status: 'PAUSED' as CampaignStatus,
            statusReason: updated.isSuspended
              ? `Auto-paused: listing suspended (${updated.suspensionReason || 'Policy check'})`
              : 'Auto-paused: listing unpublished, unverified, or unavailable',
            remainingMs,
            pausedAt: nowIso,
            updatedAt: nowIso,
          };
        }
        return c;
      });
    }

    this.addAuditLog({
      actorUserId: actor.userId,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'UPDATE_LISTING_ELIGIBILITY',
      entityType: 'CAMPAIGN',
      entityId: listingId,
      summary: `Updated moderation/eligibility state for ${updated.title}; auto-paused ${autoPausedCampaigns.length} campaign(s).`,
    });
    this.persistState();
    return { listing: updated, autoPausedCampaigns };
  }

  evaluateListingEligibility(
    listing: RegisteredListingSummary,
    pkg?: PromotionPackageRecord
  ): { eligible: boolean; blockingReasons: string[] } {
    const reasons: string[] = [];
    const rules = pkg?.eligibilityRules;

    if (listing.isSuspended || listing.publicationStatus === 'SUSPENDED') {
      reasons.push(
        `Listing has been suspended${listing.suspensionReason ? ` (${listing.suspensionReason})` : ''} and is ineligible for promotion.`
      );
    }
    if ((this.state.settings.requireVerifiedListing || rules?.requiresVerified) && !listing.isVerified) {
      reasons.push('Listing is awaiting verification. Complete property verification before promoting.');
    }
    if ((this.state.settings.requirePublishedListing || rules?.requiresPublished) && !listing.isPublished) {
      reasons.push('Listing is not published yet. Publish your property listing before promoting.');
    }
    if (
      (rules?.requiresAvailable ?? true) &&
      (listing.availabilityStatus === 'OCCUPIED' || listing.availabilityStatus === 'OFF_MARKET')
    ) {
      reasons.push('Listing is currently marked occupied or unavailable and cannot be promoted.');
    }
    if (rules && listing.photosCount < rules.minPhotos) {
      reasons.push(`At least ${rules.minPhotos} verified photo(s) required.`);
    }
    if (pkg) {
      if (!pkg.isActive) {
        reasons.push(`Package "${pkg.name}" is currently inactive.`);
      }
      if (!pkg.eligibilityRules.allowedPurposes.includes(listing.purpose)) {
        reasons.push(`Package "${pkg.name}" does not support ${listing.purpose} listings.`);
      }
      const activeForPackage = this.state.campaigns.filter(
        (c) => c.packageId === pkg.id && (c.status === 'ACTIVE' || c.status === 'SCHEDULED')
      ).length;
      if (activeForPackage >= pkg.maxActiveCampaigns) {
        reasons.push(`Package "${pkg.name}" has reached its maximum active campaign quota.`);
      }
      const activeForListing = this.state.campaigns.filter(
        (c) =>
          c.listingId === listing.listingId &&
          (c.status === 'ACTIVE' || c.status === 'SCHEDULED')
      ).length;
      if (activeForListing >= pkg.maxActivePerListing) {
        reasons.push(`Listing already has an active or scheduled promotion campaign.`);
      }
    }

    return {
      eligible: reasons.length === 0,
      blockingReasons: reasons,
    };
  }

  getPromoterListings(actor: { userId: string; role: string }): EligibleListingCheckResult[] {
    this.assertPromoterRole(actor.role);
    return this.state.listings
      .filter((l) => this.isUserAuthorizedForListing(actor.userId, actor.role, l))
      .map((listing) => {
        const evalRes = this.evaluateListingEligibility(listing);
        const activeCampaign =
          this.state.campaigns.find((c) => c.listingId === listing.listingId && c.status === 'ACTIVE') || null;
        const scheduledCampaign =
          this.state.campaigns.find((c) => c.listingId === listing.listingId && c.status === 'SCHEDULED') || null;
        return {
          listing,
          eligible: evalRes.eligible,
          blockingReasons: evalRes.blockingReasons,
          activeCampaign,
          scheduledCampaign,
        };
      });
  }

  // -------------------------------------------------------------------------
  // Server-Side Checkout & Authoritative Price Validation
  // -------------------------------------------------------------------------

  validatePromotionCheckoutAmount(params: {
    packageId: string;
    rawAmount: unknown;
  }): { valid: boolean; amount: number; error?: string } {
    const pkg = this.getPackageById(params.packageId);
    if (!pkg || !pkg.isActive) {
      return { valid: false, amount: 0, error: 'Selected promotion package does not exist or is inactive.' };
    }
    const numeric = Number(params.rawAmount);
    if (!Number.isFinite(numeric) || Math.abs(numeric - pkg.priceKsh) > 0.01) {
      return {
        valid: false,
        amount: pkg.priceKsh,
        error: `Authoritative package price mismatch: "${pkg.name}" costs KSh ${pkg.priceKsh.toLocaleString()}, received ${numeric}.`,
      };
    }
    return { valid: true, amount: pkg.priceKsh };
  }

  async initiateCheckout(params: {
    actor: { userId: string; name: string; role: string; email?: string; phone?: string };
    listingId: string;
    packageId: string;
    provider: PromotionGatewayProvider;
    scheduledStartAt?: string | null;
    acceptedTerms: boolean;
    idempotencyKey?: string;
    customerPhone?: string;
    customerEmail?: string;
    expectedPriceKsh?: number;
    targeting?: Partial<PromotionCampaignRecord['targeting']>;
  }) {
    const { actor } = params;
    this.assertPromoterRole(actor.role);

    if (!params.acceptedTerms) {
      throw new PromotionError('You must accept the ROOMEE Listing Promotion Terms before checkout.', 400);
    }

    if (!['mpesa', 'payhero', 'paystack'].includes(params.provider)) {
      throw new PromotionError(
        `Unsupported payment gateway '${params.provider}'. Only M-PESA, PAYHERO, and PAYSTACK are supported.`,
        400
      );
    }

    const pkg = this.getPackageById(params.packageId);
    if (!pkg || !pkg.isActive) {
      throw new PromotionError('Promotion package not found or currently disabled.', 404);
    }

    if (params.expectedPriceKsh !== undefined) {
      const check = this.validatePromotionCheckoutAmount({
        packageId: pkg.id,
        rawAmount: params.expectedPriceKsh,
      });
      if (!check.valid) {
        throw new PromotionError(check.error || 'Package price validation failed.', 400);
      }
    }

    const listing = this.getListingById(params.listingId);
    if (!listing) {
      throw new PromotionError(`Listing '${params.listingId}' not found.`, 404);
    }
    if (!this.isUserAuthorizedForListing(actor.userId, actor.role, listing)) {
      throw new PromotionError('Access denied: you do not own or have management authorization for this listing.', 403);
    }

    const eligibility = this.evaluateListingEligibility(listing, pkg);
    if (!eligibility.eligible) {
      throw new PromotionError(eligibility.blockingReasons[0] || 'Listing is not eligible for promotion.', 400);
    }

    // Check idempotency key to prevent duplicate campaigns/charges
    const idemKey = sanitizePlain(
      params.idempotencyKey || `promo_${actor.userId}_${listing.listingId}_${pkg.id}_${Date.now()}`,
      128
    );
    const duplicatePayment = this.state.payments.find(
      (p) => p.idempotencyKey === idemKey && p.userId === actor.userId
    );
    if (duplicatePayment) {
      const existingCampaign = this.state.campaigns.find((c) => c.id === duplicatePayment.campaignId);
      return {
        success: true,
        idempotentReplay: true,
        campaign: existingCampaign,
        payment: duplicatePayment,
        internalReference: duplicatePayment.internalReference,
        providerReference: duplicatePayment.providerReference,
        message: 'Existing pending/verified checkout retrieved idempotently.',
      };
    }

    // Validate optional scheduled start time
    let normalizedScheduleIso: string | null = null;
    if (params.scheduledStartAt) {
      if (!pkg.schedulingRules.allowScheduling) {
        throw new PromotionError(`Package "${pkg.name}" does not support future scheduling.`, 400);
      }
      const schedMs = new Date(params.scheduledStartAt).getTime();
      if (!Number.isFinite(schedMs)) {
        throw new PromotionError('Invalid scheduled start date/time.', 400);
      }
      const nowMs = Date.now();
      const maxMs = nowMs + pkg.schedulingRules.maxAdvanceScheduleDays * 24 * 3600 * 1000;
      if (schedMs > maxMs) {
        throw new PromotionError(
          `Scheduled start cannot exceed ${pkg.schedulingRules.maxAdvanceScheduleDays} days in advance.`,
          400
        );
      }
      if (schedMs > nowMs + 60_000) {
        normalizedScheduleIso = new Date(schedMs).toISOString();
      }
    }

    const nowIso = new Date().toISOString();
    const durationMs = pkg.durationDays * 24 * 3600 * 1000;
    const campaignId = `camp_${Date.now()}_${randomUUID().slice(0, 6)}`;
    const paymentId = `ppay_${Date.now()}_${randomUUID().slice(0, 6)}`;

    const gwResponse: any = await PaymentGatewayService.initiatePayment({
      provider: params.provider,
      purpose: 'LISTING_PROMOTION',
      amount: pkg.priceKsh,
      currency: 'KES',
      customerId: actor.userId,
      customerName: actor.name,
      customerPhone: params.customerPhone || actor.phone || '+254712345678',
      customerEmail: params.customerEmail || actor.email || 'promoter@roomee.co.ke',
      propertyId: listing.listingId,
      propertyType: listing.propertyType,
      beneficiaryId: 'platform_roomee',
      beneficiaryType: 'PLATFORM',
      beneficiaryName: 'Roomee Platform Advertising Revenue',
      idempotencyKey: idemKey,
      metadata: {
        campaignId,
        paymentId,
        packageId: pkg.id,
        packageType: pkg.packageType,
        listingId: listing.listingId,
        listingTitle: listing.title,
        scheduledStartAt: normalizedScheduleIso,
      },
    });

    const internalRef =
      gwResponse?.internalReference ||
      gwResponse?.transaction?.internal_reference ||
      `RM-PROMO-${Date.now()}`;
    const providerRef =
      gwResponse?.providerReference ||
      gwResponse?.reference ||
      gwResponse?.checkoutRequestId ||
      gwResponse?.transToken ||
      internalRef;
    const receiptNo =
      gwResponse?.transaction?.receipt_number || `RCT-${randomUUID().slice(0, 6).toUpperCase()}`;

    const campaign: PromotionCampaignRecord = {
      id: campaignId,
      campaignCode: `PROMO-${randomUUID().slice(0, 6).toUpperCase()}`,
      userId: actor.userId,
      userName: actor.name,
      userRole: actor.role,
      listingId: listing.listingId,
      listingTitle: listing.title,
      unitNumber: listing.unitNumber,
      listingCounty: listing.county,
      listingNeighborhood: listing.neighborhood,
      listingPropertyType: listing.propertyType,
      listingPurpose: listing.purpose,
      listingImageUrl: listing.imageUrl,
      listingPriceKsh: listing.priceKsh,
      packageId: pkg.id,
      packageName: pkg.name,
      packageType: pkg.packageType,
      badgeLabel: pkg.badgeLabel,
      placements: [...pkg.availablePlacements],
      targeting: {
        county: params.targeting?.county || listing.county,
        neighborhood: params.targeting?.neighborhood || listing.neighborhood,
        propertyType: params.targeting?.propertyType || listing.propertyType,
        purpose: params.targeting?.purpose || listing.purpose,
      },
      amountKsh: pkg.priceKsh,
      currency: 'KES',
      durationDays: pkg.durationDays,
      remainingMs: durationMs,
      status: 'PENDING_PAYMENT',
      statusReason: 'Awaiting server-side payment confirmation.',
      paymentId,
      paymentProvider: params.provider,
      paymentReference: internalRef,
      paymentStatus: 'PENDING',
      termsAcceptedAt: nowIso,
      scheduledStartAt: normalizedScheduleIso,
      startAt: null,
      endAt: null,
      pausedAt: null,
      cancelledAt: null,
      rejectedAt: null,
      refundedAt: null,
      expiringSoonNotifiedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const payment: PromotionPaymentRecord = {
      id: paymentId,
      category: 'LISTING_PROMOTION',
      userId: actor.userId,
      userName: actor.name,
      userRole: actor.role,
      listingId: listing.listingId,
      listingTitle: listing.title,
      packageId: pkg.id,
      packageName: pkg.name,
      campaignId,
      provider: params.provider,
      providerReference: String(providerRef),
      internalReference: String(internalRef),
      receiptNumber: String(receiptNo),
      idempotencyKey: idemKey,
      amount: pkg.priceKsh,
      currency: 'KES',
      paymentStatus: 'PENDING',
      refundStatus: 'NONE',
      createdAt: nowIso,
      verifiedAt: null,
      metadata: {
        checkoutUrl: gwResponse?.checkoutUrl || gwResponse?.authorizationUrl || gwResponse?.paymentUrl || null,
        checkoutRequestId: gwResponse?.checkoutRequestId || null,
      },
    };

    this.state.campaigns.unshift(campaign);
    this.state.payments.unshift(payment);
    this.pushNotification({
      userId: actor.userId,
      campaignId: campaign.id,
      paymentId: payment.id,
      eventType: 'PAYMENT_PENDING',
      title: `Payment Pending: ${listing.title}`,
      message: `Complete your KSh ${pkg.priceKsh.toLocaleString()} payment via ${params.provider.toUpperCase()} to launch "${pkg.name}".`,
    });
    this.persistState();

    return {
      success: true,
      idempotentReplay: false,
      campaign,
      payment,
      internalReference: internalRef,
      providerReference: providerRef,
      checkoutUrl: gwResponse?.checkoutUrl || gwResponse?.authorizationUrl || gwResponse?.paymentUrl || null,
      gatewayMessage: gwResponse?.message || 'Payment initialized. Waiting for verification.',
    };
  }

  /**
   * Reconciles a central Payment Gateway TransactionRecord settlement/failure with the promotion campaign.
   * Guarantee: Never activates on unverified/failed/amount-mismatched state, and repeated calls are strictly idempotent.
   */
  reconcileGatewayTransaction(tx: TransactionRecord): {
    matched: boolean;
    alreadyProcessed?: boolean;
    campaign?: PromotionCampaignRecord;
    payment?: PromotionPaymentRecord;
  } {
    const payment = this.state.payments.find(
      (p) =>
        p.internalReference === tx.internal_reference ||
        p.internalReference === tx.reference ||
        p.providerReference === tx.provider_reference ||
        (tx.metadata?.paymentId && p.id === tx.metadata.paymentId)
    );
    if (!payment) return { matched: false };

    const campaign = this.state.campaigns.find((c) => c.id === payment.campaignId);
    if (!campaign) return { matched: false };

    // Idempotency guard: if already PAID & scheduled/active/terminal, never re-activate or double charge
    if (payment.paymentStatus === 'PAID') {
      return { matched: true, alreadyProcessed: true, campaign, payment };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    if (tx.status === 'FAILED' || tx.status === 'CANCELLED' || tx.status === 'TIMED_OUT') {
      payment.paymentStatus = tx.status === 'CANCELLED' ? 'CANCELLED' : 'FAILED';
      payment.failedAt = nowIso;
      payment.failureReason = tx.error_message || `Payment ${tx.status.toLowerCase()}`;
      campaign.paymentStatus = payment.paymentStatus;
      campaign.status = 'PAYMENT_PROCESSING';
      campaign.statusReason = payment.failureReason;
      campaign.updatedAt = nowIso;

      this.pushNotification({
        userId: campaign.userId,
        campaignId: campaign.id,
        paymentId: payment.id,
        eventType: 'PAYMENT_FAILED',
        title: `Payment Not Completed: ${campaign.listingTitle}`,
        message: `${payment.failureReason}. Your campaign remains inactive and no promotion has started.`,
      });
      this.persistState();
      return { matched: true, campaign, payment };
    }

    if (tx.status === 'SUCCESSFUL' || tx.status === 'SUCCESS' || tx.status === 'SETTLED') {
      // Strict authoritative amount & currency check
      if (Math.abs(Number(tx.amount) - payment.amount) > 0.01 || tx.currency !== payment.currency) {
        payment.paymentStatus = 'FAILED';
        payment.failedAt = nowIso;
        payment.failureReason = `Amount/currency mismatch during reconciliation (expected KES ${payment.amount}, got ${tx.currency} ${tx.amount}).`;
        campaign.paymentStatus = 'FAILED';
        campaign.statusReason = payment.failureReason;
        campaign.updatedAt = nowIso;
        this.persistState();
        return { matched: true, campaign, payment };
      }

      payment.paymentStatus = 'PAID';
      payment.verifiedAt = tx.verified_at || nowIso;
      if (tx.provider_reference) {
        payment.providerReference = tx.provider_reference;
      }

      const durationMs = campaign.durationDays * 24 * 3600 * 1000;
      const schedMs = campaign.scheduledStartAt ? new Date(campaign.scheduledStartAt).getTime() : 0;
      const isFutureSchedule = Number.isFinite(schedMs) && schedMs > nowMs + 60_000;

      campaign.paymentStatus = 'PAID';
      campaign.remainingMs = durationMs;
      campaign.updatedAt = nowIso;

      if (isFutureSchedule) {
        campaign.status = 'SCHEDULED';
        campaign.startAt = new Date(schedMs).toISOString();
        campaign.endAt = new Date(schedMs + durationMs).toISOString();
        campaign.statusReason = `Scheduled to launch at ${campaign.startAt}`;
        this.pushNotification({
          userId: campaign.userId,
          campaignId: campaign.id,
          paymentId: payment.id,
          eventType: 'CAMPAIGN_SCHEDULED',
          title: `Promotion Scheduled: ${campaign.listingTitle}`,
          message: `Payment of KSh ${payment.amount.toLocaleString()} verified. Campaign will go live automatically on ${new Date(schedMs).toLocaleString()}.`,
        });
      } else {
        campaign.status = 'ACTIVE';
        campaign.startAt = nowIso;
        campaign.endAt = new Date(nowMs + durationMs).toISOString();
        campaign.statusReason = 'Payment verified server-side. Campaign is live.';
        this.pushNotification({
          userId: campaign.userId,
          campaignId: campaign.id,
          paymentId: payment.id,
          eventType: 'CAMPAIGN_ACTIVATED',
          title: `Promotion Active: ${campaign.listingTitle}`,
          message: `Payment of KSh ${payment.amount.toLocaleString()} verified. "${campaign.packageName}" is live for ${campaign.durationDays} days.`,
        });
      }

      this.pushNotification({
        userId: campaign.userId,
        campaignId: campaign.id,
        paymentId: payment.id,
        eventType: 'PAYMENT_RECEIVED',
        title: `Receipt ${payment.receiptNumber}: KSh ${payment.amount.toLocaleString()}`,
        message: `Confirmed via ${payment.provider.toUpperCase()} (${payment.internalReference}).`,
      });

      this.persistState();
      return { matched: true, alreadyProcessed: false, campaign, payment };
    }

    return { matched: true, campaign, payment };
  }

  async verifyCampaignPayment(
    campaignIdOrRef: string,
    actor: { userId: string; role: string }
  ) {
    const campaign = this.state.campaigns.find(
      (c) => c.id === campaignIdOrRef || c.paymentReference === campaignIdOrRef
    );
    if (!campaign) {
      throw new PromotionError(`Promotion campaign '${campaignIdOrRef}' not found.`, 404);
    }
    if (!ADMIN_ROLES.has(actor.role) && campaign.userId !== actor.userId) {
      throw new PromotionError('Access denied: cannot verify another user’s campaign payment.', 403);
    }

    const payment = this.state.payments.find((p) => p.campaignId === campaign.id);
    if (!payment) {
      throw new PromotionError('Associated payment record not found for campaign.', 404);
    }

    if (payment.paymentStatus === 'PAID') {
      return {
        success: true,
        verified: true,
        alreadyProcessed: true,
        campaign,
        payment,
      };
    }

    const verifyResult: any = await PaymentGatewayService.verifyPayment(
      payment.provider,
      payment.internalReference,
      payment.amount,
      payment.currency
    );

    const tx =
      financeRepository.getTransactionByInternalReference(payment.internalReference) ||
      financeRepository.getTransactionByReference(payment.providerReference);
    if (tx) {
      this.reconcileGatewayTransaction(tx);
    }

    const freshCampaign = this.state.campaigns.find((c) => c.id === campaign.id)!;
    const freshPayment = this.state.payments.find((p) => p.id === payment.id)!;

    return {
      success: Boolean(verifyResult?.verified),
      verified: Boolean(verifyResult?.verified),
      status: verifyResult?.status || freshPayment.paymentStatus,
      error: verifyResult?.error,
      campaign: freshCampaign,
      payment: freshPayment,
    };
  }

  // -------------------------------------------------------------------------
  // Campaign Lifecycle Operations & Scheduler
  // -------------------------------------------------------------------------

  runSchedulerTick(nowMs = Date.now()): { activated: number; expired: number; notifiedExpiring: number } {
    let activated = 0;
    let expired = 0;
    let notifiedExpiring = 0;
    const nowIso = new Date(nowMs).toISOString();
    const soonThresholdMs = this.state.settings.expiringSoonNoticeHours * 3600 * 1000;

    for (const c of this.state.campaigns) {
      if (c.status === 'SCHEDULED' && c.startAt) {
        const startMs = new Date(c.startAt).getTime();
        if (nowMs >= startMs && c.paymentStatus === 'PAID') {
          const listing = this.getListingById(c.listingId);
          if (listing && listing.isPublished && listing.isVerified && !listing.isSuspended) {
            c.status = 'ACTIVE';
            c.statusReason = 'Scheduled start window reached. Campaign activated automatically.';
            c.updatedAt = nowIso;
            activated += 1;
            this.pushNotification({
              userId: c.userId,
              campaignId: c.id,
              eventType: 'CAMPAIGN_ACTIVATED',
              title: `Scheduled Promotion Started: ${c.listingTitle}`,
              message: `Your scheduled "${c.packageName}" campaign is now live.`,
            });
          }
        }
      }

      if (c.status === 'ACTIVE' && c.endAt) {
        const endMs = new Date(c.endAt).getTime();
        const remaining = endMs - nowMs;
        if (remaining <= 0) {
          c.status = 'EXPIRED';
          c.remainingMs = 0;
          c.statusReason = 'Paid promotion duration completed.';
          c.updatedAt = nowIso;
          expired += 1;
          this.pushNotification({
            userId: c.userId,
            campaignId: c.id,
            eventType: 'CAMPAIGN_EXPIRED',
            title: `Campaign Expired: ${c.listingTitle}`,
            message: `Your "${c.packageName}" campaign ended. View final performance or renew.`,
          });
        } else {
          c.remainingMs = remaining;
          if (!c.expiringSoonNotifiedAt && remaining <= soonThresholdMs) {
            c.expiringSoonNotifiedAt = nowIso;
            notifiedExpiring += 1;
            this.pushNotification({
              userId: c.userId,
              campaignId: c.id,
              eventType: 'CAMPAIGN_EXPIRING_SOON',
              title: `Expiring Soon: ${c.listingTitle}`,
              message: `Your "${c.packageName}" campaign expires within ${this.state.settings.expiringSoonNoticeHours} hours.`,
            });
          }
        }
      }
    }

    if (activated > 0 || expired > 0 || notifiedExpiring > 0) {
      this.persistState();
    }
    return { activated, expired, notifiedExpiring };
  }

  startScheduler() {
    if (this.schedulerHandle) return;
    this.runSchedulerTick();
    this.schedulerHandle = setInterval(() => {
      try {
        this.runSchedulerTick();
      } catch {
        // Never crash server loop on scheduler tick
      }
    }, 15_000);
    if (this.schedulerHandle.unref) {
      this.schedulerHandle.unref();
    }
  }

  pauseCampaign(campaignId: string, actor: { userId: string; name: string; role: string }, reason?: string) {
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new PromotionError(`Campaign '${campaignId}' not found.`, 404);
    const isAdmin = ADMIN_ROLES.has(actor.role);
    if (!isAdmin && campaign.userId !== actor.userId) {
      throw new PromotionError('Access denied: cannot pause another user’s campaign.', 403);
    }
    if (campaign.status !== 'ACTIVE' && campaign.status !== 'SCHEDULED') {
      throw new PromotionError(`Only ACTIVE or SCHEDULED campaigns can be paused (current: ${campaign.status}).`, 400);
    }

    const pkg = this.getPackageById(campaign.packageId);
    if (!isAdmin && pkg && !pkg.schedulingRules.allowPauseResume) {
      throw new PromotionError(`Package "${pkg.name}" does not allow self-service pausing.`, 400);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const remainingMs =
      campaign.status === 'ACTIVE' && campaign.endAt
        ? Math.max(0, new Date(campaign.endAt).getTime() - nowMs)
        : campaign.remainingMs;

    campaign.status = 'PAUSED';
    campaign.remainingMs = remainingMs;
    campaign.pausedAt = nowIso;
    campaign.statusReason = sanitizePlain(reason || `Paused by ${actor.name}`, 240);
    campaign.updatedAt = nowIso;

    this.pushNotification({
      userId: campaign.userId,
      campaignId: campaign.id,
      eventType: 'CAMPAIGN_PAUSED',
      title: `Campaign Paused: ${campaign.listingTitle}`,
      message: `Promotional placement paused with ${Math.ceil(remainingMs / 3600_000)}h remaining paid duration.`,
    });
    if (isAdmin) {
      this.addAuditLog({
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_PAUSE_CAMPAIGN',
        entityType: 'CAMPAIGN',
        entityId: campaign.id,
        summary: `Paused campaign ${campaign.campaignCode}: ${campaign.statusReason}`,
      });
    }
    this.persistState();
    return campaign;
  }

  resumeCampaign(campaignId: string, actor: { userId: string; name: string; role: string }) {
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new PromotionError(`Campaign '${campaignId}' not found.`, 404);
    const isAdmin = ADMIN_ROLES.has(actor.role);
    if (!isAdmin && campaign.userId !== actor.userId) {
      throw new PromotionError('Access denied: cannot resume another user’s campaign.', 403);
    }
    if (campaign.status !== 'PAUSED') {
      throw new PromotionError(`Campaign must be PAUSED to resume (current: ${campaign.status}).`, 400);
    }
    if (campaign.paymentStatus !== 'PAID') {
      throw new PromotionError('Cannot resume campaign without verified payment.', 400);
    }
    if (campaign.remainingMs <= 0) {
      campaign.status = 'EXPIRED';
      campaign.statusReason = 'No remaining paid duration left.';
      this.persistState();
      throw new PromotionError('Campaign has 0 remaining duration and has expired.', 400);
    }

    const listing = this.getListingById(campaign.listingId);
    if (listing) {
      const check = this.evaluateListingEligibility(listing);
      if (!check.eligible) {
        throw new PromotionError(check.blockingReasons[0], 400);
      }
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    campaign.status = 'ACTIVE';
    campaign.startAt = nowIso;
    campaign.endAt = new Date(nowMs + campaign.remainingMs).toISOString();
    campaign.pausedAt = null;
    campaign.statusReason = `Resumed by ${actor.name} with remaining paid duration.`;
    campaign.updatedAt = nowIso;

    this.pushNotification({
      userId: campaign.userId,
      campaignId: campaign.id,
      eventType: 'CAMPAIGN_ACTIVATED',
      title: `Campaign Resumed: ${campaign.listingTitle}`,
      message: `Promotional delivery resumed until ${new Date(campaign.endAt).toLocaleString()}.`,
    });
    this.persistState();
    return campaign;
  }

  async cancelCampaign(
    campaignId: string,
    actor: { userId: string; name: string; role: string },
    reason?: string
  ) {
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new PromotionError(`Campaign '${campaignId}' not found.`, 404);
    const isAdmin = ADMIN_ROLES.has(actor.role);
    if (!isAdmin && campaign.userId !== actor.userId) {
      throw new PromotionError('Access denied: cannot cancel another user’s campaign.', 403);
    }
    if (['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(campaign.status)) {
      throw new PromotionError(`Campaign is already in terminal state '${campaign.status}'.`, 400);
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const payment = this.state.payments.find((p) => p.campaignId === campaign.id);

    // Check refund eligibility under Admin refund policy
    let refund: PromotionRefundRecord | null = null;
    const minHours = this.state.settings.refundPolicyHoursBeforeStart;
    const isScheduledBeforeWindow =
      campaign.status === 'SCHEDULED' &&
      campaign.startAt &&
      new Date(campaign.startAt).getTime() - nowMs >= minHours * 3600 * 1000;

    if (
      payment &&
      payment.paymentStatus === 'PAID' &&
      (isScheduledBeforeWindow || (isAdmin && this.state.settings.refundPolicyPartialAfterActivation))
    ) {
      refund = await this.processCampaignRefund({
        campaignId: campaign.id,
        reason: reason || 'Cancelled within refund policy window',
        actor,
      });
      return { campaign: this.state.campaigns.find((c) => c.id === campaign.id)!, refund };
    }

    campaign.status = 'CANCELLED';
    campaign.cancelledAt = nowIso;
    campaign.remainingMs = 0;
    campaign.statusReason = sanitizePlain(
      reason ||
        (payment?.paymentStatus === 'PAID'
          ? 'Cancelled without automatic refund (outside scheduled refund window — Admin dispute available).'
          : 'Checkout cancelled before payment.'),
      260
    );
    campaign.updatedAt = nowIso;

    if (isAdmin) {
      this.addAuditLog({
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_CANCEL_CAMPAIGN',
        entityType: 'CAMPAIGN',
        entityId: campaign.id,
        summary: `Cancelled campaign ${campaign.campaignCode}: ${campaign.statusReason}`,
      });
    }
    this.persistState();
    return { campaign, refund };
  }

  async moderateCampaign(
    campaignId: string,
    decision: 'APPROVE' | 'REJECT' | 'PAUSE' | 'RESUME' | 'TERMINATE',
    actor: { userId: string; name: string; role: string },
    reason?: string,
    issueRefundOnReject = false
  ) {
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new PromotionError(`Campaign '${campaignId}' not found.`, 404);

    if (decision === 'PAUSE') return { campaign: this.pauseCampaign(campaignId, actor, reason) };
    if (decision === 'RESUME') return { campaign: this.resumeCampaign(campaignId, actor) };

    const nowIso = new Date().toISOString();
    if (decision === 'APPROVE') {
      if (campaign.paymentStatus !== 'PAID') {
        throw new PromotionError('Admin cannot activate an unpaid campaign. Payment verification required.', 400);
      }
      campaign.status = 'ACTIVE';
      campaign.startAt = campaign.startAt || nowIso;
      campaign.endAt = campaign.endAt || new Date(Date.now() + campaign.durationDays * 86_400_000).toISOString();
      campaign.statusReason = sanitizePlain(reason || 'Approved by Admin moderation.', 240);
      campaign.updatedAt = nowIso;
      this.addAuditLog({
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ADMIN_APPROVE_CAMPAIGN',
        entityType: 'CAMPAIGN',
        entityId: campaign.id,
        summary: `Approved campaign ${campaign.campaignCode}`,
      });
      this.persistState();
      return { campaign };
    }

    if (decision === 'REJECT' || decision === 'TERMINATE') {
      campaign.status = 'REJECTED';
      campaign.rejectedAt = nowIso;
      campaign.remainingMs = 0;
      campaign.rejectionReason = sanitizePlain(reason || 'Rejected by ROOMEE Ad Compliance', 240);
      campaign.statusReason = campaign.rejectionReason;
      campaign.updatedAt = nowIso;

      this.pushNotification({
        userId: campaign.userId,
        campaignId: campaign.id,
        eventType: 'CAMPAIGN_REJECTED',
        title: `Campaign Rejected: ${campaign.listingTitle}`,
        message: campaign.rejectionReason,
      });

      this.addAuditLog({
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: `ADMIN_${decision}_CAMPAIGN`,
        entityType: 'CAMPAIGN',
        entityId: campaign.id,
        summary: `${decision} campaign ${campaign.campaignCode}: ${campaign.rejectionReason}`,
      });

      let refund: PromotionRefundRecord | null = null;
      if (issueRefundOnReject) {
        const payment = this.state.payments.find((p) => p.campaignId === campaign.id);
        if (payment && payment.paymentStatus === 'PAID') {
          refund = await this.processCampaignRefund({
            campaignId: campaign.id,
            reason: `Refund issued following campaign rejection: ${campaign.rejectionReason}`,
            actor,
          });
        }
      }
      this.persistState();
      return { campaign: this.state.campaigns.find((c) => c.id === campaign.id)!, refund };
    }

    throw new PromotionError(`Unsupported moderation action '${decision}'.`, 400);
  }

  async processCampaignRefund(params: {
    campaignId: string;
    refundAmount?: number;
    reason: string;
    actor: { userId: string; name: string; role: string };
  }): Promise<PromotionRefundRecord> {
    const campaign = this.state.campaigns.find((c) => c.id === params.campaignId);
    if (!campaign) throw new PromotionError(`Campaign '${params.campaignId}' not found.`, 404);
    const payment = this.state.payments.find((p) => p.campaignId === campaign.id);
    if (!payment) throw new PromotionError('Payment record not found for campaign.', 404);
    if (payment.paymentStatus !== 'PAID') {
      throw new PromotionError(`Cannot refund unpaid transaction (status: ${payment.paymentStatus}).`, 400);
    }
    if (payment.refundStatus === 'REFUNDED') {
      throw new PromotionError('Payment has already been refunded.', 400);
    }

    const amount = params.refundAmount !== undefined ? Number(params.refundAmount) : payment.amount;
    if (!Number.isFinite(amount) || amount <= 0 || amount > payment.amount) {
      throw new PromotionError(`Invalid refund amount: max KSh ${payment.amount}.`, 400);
    }

    const tx =
      financeRepository.getTransactionByInternalReference(payment.internalReference) ||
      financeRepository.getTransactionByReference(payment.providerReference);
    if (tx && tx.status !== 'REFUNDED') {
      await PaymentGatewayService.processRefund(
        payment.provider,
        payment.internalReference,
        amount,
        params.reason,
        params.actor.name
      );
    }

    const nowIso = new Date().toISOString();
    const isPartial = amount < payment.amount;

    payment.refundStatus = isPartial ? 'PARTIALLY_REFUNDED' : 'REFUNDED';
    payment.refundAmount = amount;
    payment.refundedAt = nowIso;
    if (!isPartial) {
      payment.paymentStatus = 'REFUNDED';
      campaign.status = 'REFUNDED';
    }
    campaign.paymentStatus = payment.paymentStatus;
    campaign.refundedAt = nowIso;
    campaign.remainingMs = 0;
    campaign.statusReason = `Refund processed (KSh ${amount.toLocaleString()}): ${sanitizePlain(params.reason, 200)}`;
    campaign.updatedAt = nowIso;

    const refund: PromotionRefundRecord = {
      id: `pref_${Date.now()}_${randomUUID().slice(0, 6)}`,
      refundReference: `RFD-${randomUUID().slice(0, 8).toUpperCase()}`,
      paymentId: payment.id,
      campaignId: campaign.id,
      userId: campaign.userId,
      userName: campaign.userName,
      listingId: campaign.listingId,
      listingTitle: campaign.listingTitle,
      provider: payment.provider,
      originalAmount: payment.amount,
      refundAmount: amount,
      currency: 'KES',
      reason: sanitizePlain(params.reason, 300),
      status: 'COMPLETED',
      requestedBy: campaign.userName,
      authorizedBy: params.actor.name,
      createdAt: nowIso,
      processedAt: nowIso,
    };

    this.state.refunds.unshift(refund);
    this.pushNotification({
      userId: campaign.userId,
      campaignId: campaign.id,
      paymentId: payment.id,
      eventType: 'REFUND_PROCESSED',
      title: `Refund Processed: KSh ${amount.toLocaleString()}`,
      message: `Refund ${refund.refundReference} issued to your ${payment.provider.toUpperCase()} account.`,
    });
    this.addAuditLog({
      actorUserId: params.actor.userId,
      actorName: params.actor.name,
      actorRole: params.actor.role,
      action: 'PROCESS_PROMOTION_REFUND',
      entityType: 'REFUND',
      entityId: refund.id,
      summary: `Refunded KSh ${amount.toLocaleString()} for campaign ${campaign.campaignCode} (${refund.reason})`,
    });

    this.persistState();
    return refund;
  }

  // -------------------------------------------------------------------------
  // Discovery Placements (Relevance, Verification & Slot-Capped)
  // -------------------------------------------------------------------------

  getActivePlacements(filters?: {
    surface?: PromotionPlacementSurface;
    purpose?: PromotionListingPurpose | 'ALL';
    county?: string;
    neighborhood?: string;
    propertyType?: string;
    minPrice?: number;
    maxPrice?: number;
    query?: string;
    limit?: number;
  }) {
    this.runSchedulerTick();

    const pkgMap = new Map(this.state.packages.map((p) => [p.id, p]));
    const listingMap = new Map(this.state.listings.map((l) => [l.listingId, l]));

    const active = this.state.campaigns.filter((c) => {
      if (c.status !== 'ACTIVE' || c.paymentStatus !== 'PAID') return false;
      const listing = listingMap.get(c.listingId);
      // Safety rule: NEVER surface suspended, unverified, unpublished, or unavailable listings
      if (listing) {
        if (listing.isSuspended || !listing.isPublished || !listing.isVerified) return false;
        if (listing.availabilityStatus === 'OCCUPIED' || listing.availabilityStatus === 'OFF_MARKET') return false;
      }

      if (filters?.surface && !c.placements.includes(filters.surface)) return false;
      if (filters?.purpose && filters.purpose !== 'ALL' && c.listingPurpose !== filters.purpose) return false;

      if (filters?.county && !c.listingCounty.toLowerCase().includes(filters.county.toLowerCase())) {
        return false;
      }
      if (
        filters?.neighborhood &&
        filters.neighborhood.toLowerCase() !== 'all' &&
        !c.listingNeighborhood.toLowerCase().includes(filters.neighborhood.toLowerCase())
      ) {
        return false;
      }
      if (
        filters?.propertyType &&
        filters.propertyType.toLowerCase() !== 'all' &&
        !c.listingPropertyType.toLowerCase().includes(filters.propertyType.toLowerCase())
      ) {
        return false;
      }
      if (filters?.minPrice !== undefined && c.listingPriceKsh < filters.minPrice) return false;
      if (filters?.maxPrice !== undefined && c.listingPriceKsh > filters.maxPrice) return false;
      if (filters?.query && filters.query.trim()) {
        const q = filters.query.trim().toLowerCase();
        const hay = `${c.listingTitle} ${c.listingNeighborhood} ${c.listingCounty} ${c.listingPropertyType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = active.sort((a, b) => {
      const wa = pkgMap.get(a.packageId)?.priorityWeight ?? 50;
      const wb = pkgMap.get(b.packageId)?.priorityWeight ?? 50;
      if (wb !== wa) return wb - wa;
      return new Date(b.startAt || b.createdAt).getTime() - new Date(a.startAt || a.createdAt).getTime();
    });

    // Enforce Admin anti-overwhelm placement caps
    let surfaceCap = 10;
    switch (filters?.surface) {
      case 'HOMEPAGE_FEATURED':
        surfaceCap = this.state.settings.maxHomepageFeaturedSlots;
        break;
      case 'FEATURED_CAROUSEL':
        surfaceCap = this.state.settings.maxCarouselSlots;
        break;
      case 'BOOSTED_SEARCH':
        surfaceCap = this.state.settings.maxSponsoredListingsPerSearch;
        break;
      case 'FEATURED_NEARBY':
        surfaceCap = this.state.settings.maxNearbySponsoredSlots;
        break;
      case 'SPONSORED_MAP_MARKER':
        surfaceCap = this.state.settings.maxSponsoredMapMarkers;
        break;
      default:
        surfaceCap = Math.max(4, this.state.settings.maxCarouselSlots);
    }
    const effectiveLimit = filters?.limit ? Math.min(filters.limit, surfaceCap) : surfaceCap;
    const sliced = sorted.slice(0, effectiveLimit);

    return sliced.map((c) => ({
      campaignId: c.id,
      campaignCode: c.campaignCode,
      listingId: c.listingId,
      packageType: c.packageType,
      badgeLabel: c.badgeLabel,
      placements: c.placements,
      priorityWeight: pkgMap.get(c.packageId)?.priorityWeight ?? 50,
      listing: listingMap.get(c.listingId) || null,
    }));
  }

  // -------------------------------------------------------------------------
  // Real Session-Deduplicated Analytics Engine
  // -------------------------------------------------------------------------

  recordAnalyticsEvent(params: {
    campaignId?: string;
    listingId: string;
    eventType: PromotionEventType;
    surface?: PromotionPlacementSurface | 'DIRECT';
    sessionKey: string;
    userId?: string | null;
  }): { recorded: boolean; deduplicated: boolean } {
    const campaign = params.campaignId
      ? this.state.campaigns.find((c) => c.id === params.campaignId && c.status === 'ACTIVE')
      : this.state.campaigns.find((c) => c.listingId === params.listingId && c.status === 'ACTIVE');

    if (!campaign) {
      return { recorded: false, deduplicated: false };
    }

    const bucketMinutes =
      params.eventType === 'IMPRESSION' || params.eventType === 'LISTING_VIEW' ? 15 : 720;
    const bucketIndex = Math.floor(Date.now() / (bucketMinutes * 60_000));
    const dedupKey = `${campaign.id}:${params.eventType}:${params.sessionKey}:${bucketIndex}`;

    const alreadyLogged = this.state.analyticsEvents.some((e) => e.dedupBucket === dedupKey);
    if (alreadyLogged) {
      return { recorded: false, deduplicated: true };
    }

    this.state.analyticsEvents.unshift({
      id: `pevt_${Date.now()}_${randomUUID().slice(0, 6)}`,
      campaignId: campaign.id,
      listingId: campaign.listingId,
      eventType: params.eventType,
      surface: params.surface || 'DIRECT',
      sessionKey: sanitizePlain(params.sessionKey || 'anon', 120),
      userId: params.userId || null,
      dedupBucket: dedupKey,
      createdAt: new Date().toISOString(),
    });
    if (this.state.analyticsEvents.length > 10_000) {
      this.state.analyticsEvents = this.state.analyticsEvents.slice(0, 10_000);
    }
    this.persistState();
    return { recorded: true, deduplicated: false };
  }

  getCampaignAnalytics(campaignId: string): PromotionAnalyticsSummary {
    const events = this.state.analyticsEvents.filter((e) => e.campaignId === campaignId);
    const impressions = events.filter((e) => e.eventType === 'IMPRESSION').length;
    const listingViews = events.filter((e) => e.eventType === 'LISTING_VIEW').length;
    const enquiries = events.filter((e) => e.eventType === 'ENQUIRY').length;
    const viewNowRequests = events.filter((e) => e.eventType === 'VIEW_NOW_REQUEST').length;
    const viewingBookings = events.filter((e) => e.eventType === 'VIEWING_BOOKING').length;
    const favoriteSaves = events.filter((e) => e.eventType === 'FAVORITE_SAVE').length;
    const uniqueVisitors = new Set(events.map((e) => e.sessionKey)).size;

    const ctrPercent = impressions > 0 ? Number(((listingViews / impressions) * 100).toFixed(1)) : 0;
    const actionsTotal = enquiries + viewNowRequests + viewingBookings;
    const conversionRatePercent =
      listingViews > 0 ? Number(((actionsTotal / listingViews) * 100).toFixed(1)) : 0;

    // Group events by ISO date (last 7 days up to today)
    const dailyMap = new Map<
      string,
      { date: string; impressions: number; listingViews: number; enquiries: number; bookings: number; saves: number }
    >();
    const todayMs = Date.now();
    for (let i = 6; i >= 0; i--) {
      const dateStr = new Date(todayMs - i * 86_400_000).toISOString().slice(0, 10);
      dailyMap.set(dateStr, { date: dateStr, impressions: 0, listingViews: 0, enquiries: 0, bookings: 0, saves: 0 });
    }

    for (const ev of events) {
      const dateStr = ev.createdAt.slice(0, 10);
      if (!dailyMap.has(dateStr)) {
        dailyMap.set(dateStr, { date: dateStr, impressions: 0, listingViews: 0, enquiries: 0, bookings: 0, saves: 0 });
      }
      const bucket = dailyMap.get(dateStr)!;
      if (ev.eventType === 'IMPRESSION') bucket.impressions += 1;
      else if (ev.eventType === 'LISTING_VIEW') bucket.listingViews += 1;
      else if (ev.eventType === 'ENQUIRY') bucket.enquiries += 1;
      else if (ev.eventType === 'VIEWING_BOOKING' || ev.eventType === 'VIEW_NOW_REQUEST') bucket.bookings += 1;
      else if (ev.eventType === 'FAVORITE_SAVE') bucket.saves += 1;
    }

    const dailySeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    return {
      campaignId,
      impressions,
      listingViews,
      uniqueVisitors,
      enquiries,
      viewNowRequests,
      viewingBookings,
      favoriteSaves,
      ctrPercent,
      conversionRatePercent,
      dailySeries,
    };
  }

  // -------------------------------------------------------------------------
  // Query Methods for Promoter & Admin Dashboards
  // -------------------------------------------------------------------------

  getPromoterCampaigns(userId: string) {
    this.runSchedulerTick();
    return this.state.campaigns
      .filter((c) => c.userId === userId)
      .map((campaign) => ({
        ...campaign,
        analytics: this.getCampaignAnalytics(campaign.id),
        payment: this.state.payments.find((p) => p.campaignId === campaign.id) || null,
      }));
  }

  getPromoterPayments(userId: string) {
    return this.state.payments.filter((p) => p.userId === userId);
  }

  getCampaignInvoice(campaignId: string, actor: { userId: string; role: string }) {
    const campaign = this.state.campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new PromotionError('Campaign not found.', 404);
    if (!ADMIN_ROLES.has(actor.role) && campaign.userId !== actor.userId) {
      throw new PromotionError('Access denied to this campaign invoice.', 403);
    }
    const payment = this.state.payments.find((p) => p.campaignId === campaign.id) || null;
    return {
      invoiceNumber: `INV-${campaign.campaignCode}`,
      category: 'LISTING_PROMOTION',
      beneficiary: 'ROOMEE Real Estate Marketplace Platform Revenue',
      isolationNotice:
        'Charged solely to the promoting Landlord/Agent account. Never deducted from rent, security deposits, property sales, or viewing host payouts.',
      campaign,
      payment,
      generatedAt: new Date().toISOString(),
    };
  }

  getUserNotifications(userId: string) {
    return this.state.notifications.filter((n) => n.userId === userId);
  }

  markNotificationsRead(userId: string, notificationId?: string) {
    this.state.notifications = this.state.notifications.map((n) => {
      if (n.userId !== userId) return n;
      if (notificationId && n.id !== notificationId) return n;
      return { ...n, isRead: true };
    });
    this.persistState();
    return this.getUserNotifications(userId);
  }

  getAdminOverview(filters?: { status?: string; search?: string }) {
    this.runSchedulerTick();

    const searchLower = filters?.search?.trim().toLowerCase() || '';
    const filteredCampaigns = this.state.campaigns
      .filter((c) => {
        if (filters?.status && filters.status !== 'ALL' && c.status !== filters.status) return false;
        if (searchLower) {
          const hay = `${c.id} ${c.campaignCode} ${c.userId} ${c.userName} ${c.listingId} ${c.listingTitle} ${c.paymentReference || ''}`.toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      })
      .map((c) => ({
        ...c,
        analytics: this.getCampaignAnalytics(c.id),
        payment: this.state.payments.find((p) => p.campaignId === c.id) || null,
      }));

    const paidPayments = this.state.payments.filter((p) => p.paymentStatus === 'PAID');
    const totalPromotionRevenueKsh = paidPayments.reduce((s, p) => s + p.amount, 0);
    const totalRefundedKsh = this.state.refunds
      .filter((r) => r.status === 'COMPLETED')
      .reduce((s, r) => s + r.refundAmount, 0);
    const netPromotionRevenueKsh = Math.max(0, totalPromotionRevenueKsh - totalRefundedKsh);

    const byGateway: Record<string, { count: number; totalKsh: number }> = {
      mpesa: { count: 0, totalKsh: 0 },
      payhero: { count: 0, totalKsh: 0 },
      paystack: { count: 0, totalKsh: 0 },
    };
    paidPayments.forEach((p) => {
      if (!byGateway[p.provider]) byGateway[p.provider] = { count: 0, totalKsh: 0 };
      byGateway[p.provider].count += 1;
      byGateway[p.provider].totalKsh += p.amount;
    });

    const totalImpressions = this.state.analyticsEvents.filter((e) => e.eventType === 'IMPRESSION').length;
    const totalViews = this.state.analyticsEvents.filter((e) => e.eventType === 'LISTING_VIEW').length;
    const totalConversions = this.state.analyticsEvents.filter(
      (e) => e.eventType === 'ENQUIRY' || e.eventType === 'VIEWING_BOOKING' || e.eventType === 'VIEW_NOW_REQUEST'
    ).length;

    return {
      summary: {
        activeCampaigns: this.state.campaigns.filter((c) => c.status === 'ACTIVE').length,
        scheduledCampaigns: this.state.campaigns.filter((c) => c.status === 'SCHEDULED').length,
        pausedCampaigns: this.state.campaigns.filter((c) => c.status === 'PAUSED').length,
        pendingPayments: this.state.payments.filter((p) => p.paymentStatus === 'PENDING' || p.paymentStatus === 'PROCESSING').length,
        totalPromotionRevenueKsh,
        totalRefundedKsh,
        netPromotionRevenueKsh,
        totalImpressions,
        totalViews,
        totalConversions,
        byGateway,
      },
      packages: this.state.packages,
      settings: this.state.settings,
      campaigns: filteredCampaigns,
      payments: this.state.payments,
      refunds: this.state.refunds,
      auditLogs: this.state.auditLogs,
      listings: this.state.listings,
    };
  }

  exportFinancialLedgerCsv(): string {
    const header = [
      'Payment ID',
      'Category',
      'Campaign ID',
      'User ID',
      'User Name',
      'User Role',
      'Listing ID',
      'Listing Title',
      'Package Name',
      'Gateway Provider',
      'Provider Reference',
      'Internal Reference',
      'Receipt Number',
      'Amount (KES)',
      'Payment Status',
      'Refund Status',
      'Created At',
      'Verified At',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = this.state.payments.map((p) =>
      [
        p.id,
        p.category,
        p.campaignId,
        p.userId,
        p.userName,
        p.userRole,
        p.listingId,
        p.listingTitle,
        p.packageName,
        p.provider.toUpperCase(),
        p.providerReference,
        p.internalReference,
        p.receiptNumber,
        p.amount,
        p.paymentStatus,
        p.refundStatus,
        p.createdAt,
        p.verifiedAt || '',
      ]
        .map(esc)
        .join(',')
    );
    return [header.map(esc).join(','), ...rows].join('\n');
  }

  findPaymentVerificationRecord(rawQuery: string) {
    const clean = String(rawQuery || '').trim();
    if (!clean) return null;
    const norm = clean.toUpperCase();

    const eq = (val?: string | null) => Boolean(val && String(val).trim().toUpperCase() === norm);

    for (const p of this.state.payments) {
      let matchedField: string | null = null;
      if (eq(p.id)) matchedField = 'Payment ID';
      else if (eq(p.receiptNumber)) matchedField = 'Receipt Number';
      else if (eq(p.internalReference)) matchedField = 'Internal Reference';
      else if (eq(p.providerReference)) matchedField = 'Provider Reference';

      const campaign = this.state.campaigns.find((c) => c.id === p.campaignId);
      if (!matchedField && campaign) {
        if (eq(`INV-${campaign.campaignCode}`)) matchedField = 'Invoice Number';
        else if (eq(campaign.campaignCode)) matchedField = 'Campaign Code';
      }

      if (matchedField) {
        const statusNorm =
          p.paymentStatus === 'PAID'
            ? ('PAID' as const)
            : p.paymentStatus === 'FAILED'
            ? ('FAILED' as const)
            : ('PENDING' as const);
        return {
          source: 'PROMOTION_PAYMENT' as const,
          transactionId: p.id,
          receiptNumber: p.receiptNumber || (campaign ? `INV-${campaign.campaignCode}` : p.internalReference),
          internalReference: p.internalReference,
          providerReference: p.providerReference || undefined,
          invoiceNumber: campaign ? `INV-${campaign.campaignCode}` : undefined,
          rawStatus: p.paymentStatus,
          status: statusNorm,
          amount: Number(p.amount) || 0,
          currency: 'KES',
          platformFee: 0,
          netAmount: Number(p.amount) || 0,
          purpose: 'LISTING_PROMOTION',
          provider: String(p.provider || 'MPESA').toUpperCase(),
          customerId: p.userId,
          payerName: p.userName,
          beneficiaryName: 'ROOMEE Marketplace Promotions',
          beneficiaryType: 'PLATFORM',
          propertyName: p.listingTitle,
          unitId: campaign?.unitNumber,
          paidAt: p.verifiedAt || p.createdAt,
          matchedField,
        };
      }
    }

    return null;
  }
}

export const promotionService = new PromotionServiceStore();
