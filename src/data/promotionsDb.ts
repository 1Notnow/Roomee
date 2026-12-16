/**
 * Paid Property Promotions Bridge Store
 * Preserves compatibility exports (`PromotionsDb`, `PromotionPlan`, `PromotionCampaign`)
 * while hydrating live campaign and package data from `/api/promotions/*`.
 */

import { Property } from '../types/index.ts';
import type { PromotionPackageRecord } from '../types/promotion.ts';
import { promotionClient, type PromotedPlacementItem } from '../services/promotionClient.ts';

export type PromotionPackageType =
  | 'featured_listing'
  | 'priority_exposure'
  | 'area_promotion'
  | 'boosted_listing'
  | 'premium_spotlight'
  | 'homepage_feature'
  | 'custom_campaign';

export interface PromotionEligibilityRules {
  minVerificationStatus: 'VERIFIED' | 'ANY';
  requiresVacantNow: boolean;
  minPhotos: number;
  allowedListingTypes: string[];
}

export interface PromotionPlacementRules {
  maxSponsoredPerSearch: number;
  boostSlotPositions: number[];
  showGoldBorder: boolean;
  displaySponsoredBadge: true;
  disclosureText: string;
}

export interface PromotionPlan {
  id: string;
  packageType: PromotionPackageType;
  name: string;
  tagline: string;
  description: string;
  priceKsh: number;
  durationDays: number;
  expectedPlacement: string;
  terms: string[];
  eligibility: PromotionEligibilityRules;
  placementRules: PromotionPlacementRules;
  active: boolean;
  isExamplePricing?: boolean;
  updatedAt: string;
}

export interface PromotionCampaign {
  id: string;
  propertyId: string;
  propertyTitle: string;
  unitNumber: string;
  neighborhood: string;
  planId: string;
  packageName: string;
  packageType: PromotionPackageType;
  badgeLabel: 'Sponsored' | 'Featured' | 'Promoted';
  priorityWeight: number;
  landlordId: string;
  landlordName: string;
  pricePaidKsh: number;
  durationDays: number;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'EXPIRED' | 'PENDING' | 'CANCELLED' | 'SCHEDULED' | 'PAUSED';
  paymentGateway: 'mpesa' | 'payhero' | 'paystack' | 'dpopay' | 'card';
  paymentReference: string;
  impressions: number;
  clicks: number;
  inquiries: number;
  createdAt: string;
}

const STORAGE_PLANS_KEY = 'roomee_promotion_plans_v1';
const STORAGE_CAMPAIGNS_KEY = 'roomee_promotion_campaigns_v1';

function mapPackageType(type: PromotionPackageRecord['packageType']): PromotionPackageType {
  switch (type) {
    case 'BOOSTED_LISTING':
      return 'boosted_listing';
    case 'FEATURED_LISTING':
      return 'featured_listing';
    case 'PREMIUM_SPOTLIGHT':
      return 'premium_spotlight';
    case 'HOMEPAGE_FEATURE':
      return 'homepage_feature';
    default:
      return 'custom_campaign';
  }
}

export const INITIAL_PROMOTION_PLANS: PromotionPlan[] = [
  {
    id: 'pkg_boosted_listing',
    packageType: 'boosted_listing',
    name: 'Boosted Listing',
    tagline: 'Higher search placement & nearby discovery boost',
    description: 'Higher placement in relevant property search results and nearby discovery.',
    priceKsh: 1500,
    durationDays: 7,
    expectedPlacement: 'Boosted search placement + Nearby discovery + Sponsored label',
    terms: ['Always clearly labeled as Sponsored.', 'Activated strictly upon payment verification.'],
    eligibility: {
      minVerificationStatus: 'VERIFIED',
      requiresVacantNow: true,
      minPhotos: 1,
      allowedListingTypes: ['Single Room', 'Bedsitter', 'Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'House'],
    },
    placementRules: {
      maxSponsoredPerSearch: 3,
      boostSlotPositions: [1, 2, 3],
      showGoldBorder: false,
      displaySponsoredBadge: true,
      disclosureText: 'Sponsored Placement: Paid promotion configured by Admin.',
    },
    active: true,
    isExamplePricing: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pkg_featured_listing',
    packageType: 'featured_listing',
    name: 'Featured Listing',
    tagline: 'Featured card placement & designated discovery visibility',
    description: 'Featured placement in designated discovery sections with a featured property card.',
    priceKsh: 3500,
    durationDays: 14,
    expectedPlacement: 'Featured listings carousel + Search boost + Sponsored map marker',
    terms: ['Always clearly labeled as Sponsored.', 'Activated strictly upon payment verification.'],
    eligibility: {
      minVerificationStatus: 'VERIFIED',
      requiresVacantNow: true,
      minPhotos: 2,
      allowedListingTypes: ['Bedsitter', 'Studio', '1 Bedroom', '2 Bedroom', '3 Bedroom', 'Apartment', 'House', 'BNB'],
    },
    placementRules: {
      maxSponsoredPerSearch: 3,
      boostSlotPositions: [1, 2],
      showGoldBorder: true,
      displaySponsoredBadge: true,
      disclosureText: 'Featured Placement: Paid promotion by authorized listing manager.',
    },
    active: true,
    isExamplePricing: true,
    updatedAt: new Date().toISOString(),
  },
];

let plansCache: PromotionPlan[] = [...INITIAL_PROMOTION_PLANS];
let campaignsCache: PromotionCampaign[] = [];
let placementsCache: PromotedPlacementItem[] = [];
let hydratedOnce = false;
let hydrationPromise: Promise<void> | null = null;

type Listener = () => void;
const listeners = new Set<Listener>();

function initLocalFallback() {
  try {
    const rawPlans = localStorage.getItem(STORAGE_PLANS_KEY);
    if (rawPlans) {
      const parsed = JSON.parse(rawPlans);
      if (Array.isArray(parsed) && parsed.length > 0) plansCache = parsed;
    }
    const rawCampaigns = localStorage.getItem(STORAGE_CAMPAIGNS_KEY);
    if (rawCampaigns) {
      const parsed = JSON.parse(rawCampaigns);
      if (Array.isArray(parsed)) campaignsCache = parsed;
    }
  } catch {
    // Ignore storage read issues
  }
}

initLocalFallback();

export const PromotionsDb = {
  hasSyncedBackend(): boolean {
    return hydratedOnce;
  },

  getSyncedPlacements(): PromotedPlacementItem[] {
    if (!hydratedOnce && typeof window !== 'undefined') {
      void this.syncFromBackend();
    }
    return [...placementsCache];
  },

  getPlacementsForSurface(
    surface?: PromotedPlacementItem['placements'][number]
  ): PromotedPlacementItem[] {
    const list = this.getSyncedPlacements();
    if (!surface) return list;
    return list.filter((p) => p.placements.includes(surface));
  },

  async syncFromBackend(force = false): Promise<void> {
    if (typeof window === 'undefined') return;
    if (hydrationPromise && !force) return hydrationPromise;

    const runSync = (async () => {
      try {
        const [pkgRes, placements] = await Promise.all([
          promotionClient.getPublicPackages().catch(() => null),
          promotionClient.getPlacements({ limit: 24 }).catch(() => null as PromotedPlacementItem[] | null),
        ]);

        if (pkgRes && Array.isArray(pkgRes.packages) && pkgRes.packages.length > 0) {
          plansCache = pkgRes.packages.map((p) => ({
            id: p.id,
            packageType: mapPackageType(p.packageType),
            name: p.name,
            tagline: p.tagline,
            description: p.description,
            priceKsh: p.priceKsh,
            durationDays: p.durationDays,
            expectedPlacement: p.availablePlacements.join(' · '),
            terms: p.benefits,
            eligibility: {
              minVerificationStatus: p.eligibilityRules.requiresVerified ? 'VERIFIED' : 'ANY',
              requiresVacantNow: p.eligibilityRules.requiresAvailable,
              minPhotos: p.eligibilityRules.minPhotos,
              allowedListingTypes: p.eligibilityRules.allowedPropertyTypes,
            },
            placementRules: {
              maxSponsoredPerSearch: 3,
              boostSlotPositions: [1, 2, 3],
              showGoldBorder: p.packageType === 'HOMEPAGE_FEATURE' || p.packageType === 'PREMIUM_SPOTLIGHT',
              displaySponsoredBadge: true,
              disclosureText: pkgRes.disclosure,
            },
            active: p.isActive,
            isExamplePricing: p.isExamplePricing,
            updatedAt: p.updatedAt,
          }));
        }

        if (Array.isArray(placements)) {
          placementsCache = placements;
          const now = Date.now();
          campaignsCache = placements.map((item) => ({
            id: item.campaignId,
            propertyId: item.listingId,
            propertyTitle: item.listing?.title || item.listingId,
            unitNumber: item.listing?.unitNumber || '',
            neighborhood: item.listing?.neighborhood || 'Nairobi',
            planId: item.packageType,
            packageName: item.badgeLabel,
            packageType: mapPackageType(item.packageType),
            badgeLabel: item.badgeLabel,
            priorityWeight: item.priorityWeight,
            landlordId: item.listing?.ownerUserId || '',
            landlordName: item.listing?.ownerName || 'Verified Promoter',
            pricePaidKsh: item.priorityWeight * 100,
            durationDays: 14,
            startDate: new Date(now - 3600_000).toISOString(),
            endDate: new Date(now + 14 * 86400_000).toISOString(),
            status: 'ACTIVE',
            paymentGateway: 'mpesa',
            paymentReference: item.campaignCode,
            impressions: 0,
            clicks: 0,
            inquiries: 0,
            createdAt: new Date(now).toISOString(),
          }));
          hydratedOnce = true;
        }

        this.notify();
      } catch {
        // Keep current cache on transient network error
      } finally {
        hydrationPromise = null;
      }
    })();

    hydrationPromise = runSync;
    return runSync;
  },

  getPlans(): PromotionPlan[] {
    if (!hydratedOnce && typeof window !== 'undefined') {
      void this.syncFromBackend();
    }
    return [...plansCache];
  },

  getPlanById(id: string): PromotionPlan | undefined {
    return this.getPlans().find((p) => p.id === id);
  },

  updatePlan(id: string, patch: Partial<PromotionPlan>): PromotionPlan | undefined {
    let updated: PromotionPlan | undefined;
    plansCache = plansCache.map((p) => {
      if (p.id === id) {
        updated = { ...p, ...patch, updatedAt: new Date().toISOString() };
        return updated;
      }
      return p;
    });
    this.notify();
    return updated;
  },

  createPlan(newPlan: Omit<PromotionPlan, 'id' | 'updatedAt'>): PromotionPlan {
    const plan: PromotionPlan = {
      ...newPlan,
      id: `plan_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    plansCache = [...plansCache, plan];
    this.notify();
    return plan;
  },

  resetPlansToDefault(): void {
    plansCache = [...INITIAL_PROMOTION_PLANS];
    this.notify();
  },

  getCampaigns(): PromotionCampaign[] {
    if (!hydratedOnce && typeof window !== 'undefined') {
      void this.syncFromBackend();
    }
    return [...campaignsCache];
  },

  getActiveCampaigns(): PromotionCampaign[] {
    const now = Date.now();
    return this.getCampaigns().filter((c) => {
      if (c.status !== 'ACTIVE') return false;
      return new Date(c.endDate).getTime() > now;
    });
  },

  getActiveCampaignForProperty(propertyId: string): PromotionCampaign | undefined {
    return this.getActiveCampaigns().find((c) => c.propertyId === propertyId);
  },

  isPropertySponsored(propertyId: string): boolean {
    return Boolean(this.getActiveCampaignForProperty(propertyId));
  },

  getActiveCampaignsMap(): Record<string, PromotionCampaign> {
    const map: Record<string, PromotionCampaign> = {};
    this.getActiveCampaigns().forEach((c) => {
      map[c.propertyId] = c;
    });
    return map;
  },

  cancelCampaign(id: string): boolean {
    let found = false;
    campaignsCache = campaignsCache.map((c) => {
      if (c.id === id) {
        found = true;
        return { ...c, status: 'CANCELLED' };
      }
      return c;
    });
    if (found) this.notify();
    return found;
  },

  recordImpression(
    propertyId: string,
    surface: PromotedPlacementItem['placements'][number] = 'BOOSTED_SEARCH'
  ): void {
    const active = this.getActiveCampaignForProperty(propertyId);
    if (!active) return;
    void promotionClient.recordAnalyticsEvent({
      campaignId: active.id,
      listingId: propertyId,
      eventType: 'IMPRESSION',
      surface,
    });
  },

  recordClick(
    propertyId: string,
    surface: PromotedPlacementItem['placements'][number] | 'DIRECT' = 'BOOSTED_SEARCH'
  ): void {
    const active = this.getActiveCampaignForProperty(propertyId);
    if (!active) return;
    void promotionClient.recordAnalyticsEvent({
      campaignId: active.id,
      listingId: propertyId,
      eventType: 'LISTING_VIEW',
      surface,
    });
  },

  recordInquiry(
    propertyId: string,
    surface: PromotedPlacementItem['placements'][number] | 'DIRECT' = 'BOOSTED_SEARCH'
  ): void {
    const active = this.getActiveCampaignForProperty(propertyId);
    if (!active) return;
    void promotionClient.recordAnalyticsEvent({
      campaignId: active.id,
      listingId: propertyId,
      eventType: 'ENQUIRY',
      surface,
    });
  },

  checkPropertyEligibility(property: Property | any, planId: string): {
    eligible: boolean;
    checks: { name: string; passed: boolean; message: string }[];
  } {
    const plan = this.getPlanById(planId);
    if (!plan) return { eligible: true, checks: [] };

    const checks: { name: string; passed: boolean; message: string }[] = [];
    const rules = plan.eligibility;

    if (rules.minVerificationStatus === 'VERIFIED') {
      const isVerified = Boolean(property.isVerified || property.verificationStatus === 'VERIFIED');
      checks.push({
        name: 'Property Verification',
        passed: isVerified,
        message: isVerified ? 'Verified property ownership and inspection' : 'Awaiting property verification',
      });
    }
    if (rules.requiresVacantNow) {
      const isVacant =
        property.status === 'vacant_now' ||
        property.status === 'vacant' ||
        property.availability_status === 'VACANT_NOW' ||
        property.availabilityStatus === 'VACANT_NOW';
      checks.push({
        name: 'Listing Availability',
        passed: isVacant,
        message: isVacant ? 'Listing is available for discovery' : 'Listing is occupied or unavailable',
      });
    }

    return { eligible: checks.every((c) => c.passed), checks };
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  notify(): void {
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    });
  },
};
