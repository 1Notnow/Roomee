/**
 * Roomee Search Ranking Engine & Marketplace Signals Processor
 * 
 * Ranks properties using legitimate marketplace signals:
 * 1. Distance (proximity to search location)
 * 2. Search relevance (query match across title, estate, description)
 * 3. Budget match (closeness to user's targeted budget range)
 * 4. Property type (exact match to desired layout)
 * 5. Availability freshness (LIVE verification vs stale listings)
 * 6. Verification (Verified Landlord, physical title/inspection checks)
 * 7. User preferences (amenities, parking, borehole water, security)
 * 8. Property quality (high-res sanitized photos, smart lock, sqft)
 * 9. Listing completeness (breakdown of utilities, deposits, rules)
 * 10. Viewing availability (on-demand View Now dispatch readiness)
 * 11. Historical engagement (ratings, tour completions, prompt response)
 * 
 * Strict Commercial Integrity Mandate:
 * - Do NOT automatically make the highest-paying advertiser appear to be the best organic match.
 * - Sponsored properties must be clearly labelled: SPONSORED
 * - Keep organic ranking and advertising logic distinguishable.
 */

import { Property } from '../types/index.ts';
import { classifyVacancyFreshness } from '../types/landlord.ts';
import { PromotionsDb } from './promotionsDb.ts';

export interface RankingSignalsBreakdown {
  distanceScore: number; // 0 - 100
  searchRelevanceScore: number; // 0 - 100
  budgetMatchScore: number; // 0 - 100
  propertyTypeScore: number; // 0 - 100
  availabilityFreshnessScore: number; // 0 - 100
  verificationScore: number; // 0 - 100
  userPreferencesScore: number; // 0 - 100
  propertyQualityScore: number; // 0 - 100
  listingCompletenessScore: number; // 0 - 100
  viewingAvailabilityScore: number; // 0 - 100
  historicalEngagementScore: number; // 0 - 100
}

export interface RankingSignalsWeights {
  distance: number; // default 0.15
  searchRelevance: number; // default 0.15
  budgetMatch: number; // default 0.12
  propertyType: number; // default 0.10
  availabilityFreshness: number; // default 0.12
  verification: number; // default 0.10
  userPreferences: number; // default 0.08
  propertyQuality: number; // default 0.06
  listingCompleteness: number; // default 0.04
  viewingAvailability: number; // default 0.05
  historicalEngagement: number; // default 0.03
}

export const DEFAULT_RANKING_WEIGHTS: RankingSignalsWeights = {
  distance: 0.15,
  searchRelevance: 0.15,
  budgetMatch: 0.12,
  propertyType: 0.10,
  availabilityFreshness: 0.12,
  verification: 0.10,
  userPreferences: 0.08,
  propertyQuality: 0.06,
  listingCompleteness: 0.04,
  viewingAvailability: 0.05,
  historicalEngagement: 0.03,
};

export interface SearchContext {
  query?: string;
  targetLocation?: string;
  targetCoordinates?: { lat: number; lng: number };
  targetBudgetMin?: number;
  targetBudgetMax?: number;
  targetPropertyType?: string;
  userPreferredAmenities?: string[];
  requiresInstantViewing?: boolean;
}

export interface SponsoredCampaignMeta {
  campaignId: string;
  advertiserName: string;
  bidAmountKsh: number;
  targetKeyword: string;
  promotedHeadline: string;
}

export interface RankedPropertyResult {
  property: Property;
  totalOrganicScore: number; // 0 - 100 purely from marketplace quality signals
  organicRank: number; // position based strictly on merit
  isSponsored: boolean;
  sponsoredLabel: 'SPONSORED' | null;
  badgeLabel?: 'Sponsored' | 'Featured' | 'Promoted';
  sponsoredCampaign?: SponsoredCampaignMeta;
  breakdown: RankingSignalsBreakdown;
  signalRationales: {
    distance: string;
    searchRelevance: string;
    budgetMatch: string;
    propertyType: string;
    availabilityFreshness: string;
    verification: string;
    userPreferences: string;
    propertyQuality: string;
    listingCompleteness: string;
    viewingAvailability: string;
    historicalEngagement: string;
  };
  finalDisplayRank: number;
}

// ----------------------------------------------------------------------------
// SPONSORED PROMOTIONS REGISTRY (Completely Decoupled from Organic Score)
// ----------------------------------------------------------------------------
export const ACTIVE_SPONSORED_CAMPAIGNS: Record<string, SponsoredCampaignMeta> = {};

// ----------------------------------------------------------------------------
// RANKING ENGINE IMPLEMENTATION
// ----------------------------------------------------------------------------

class SearchRankingProcessor {
  private weights: RankingSignalsWeights = { ...DEFAULT_RANKING_WEIGHTS };
  private listeners: Set<() => void> = new Set();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public getWeights(): RankingSignalsWeights {
    return { ...this.weights };
  }

  public updateWeights(newWeights: Partial<RankingSignalsWeights>): void {
    this.weights = { ...this.weights, ...newWeights };
    this.notify();
  }

  public resetWeights(): void {
    this.weights = { ...DEFAULT_RANKING_WEIGHTS };
    this.notify();
  }

  /**
   * Evaluates a single property across all 11 legitimate signals
   */
  public evaluatePropertySignals(
    property: Property,
    context: SearchContext
  ): {
    breakdown: RankingSignalsBreakdown;
    rationales: RankedPropertyResult['signalRationales'];
    totalScore: number;
  } {
    // 1. Distance (0 - 100)
    let distanceScore = 80;
    let distanceRationale = 'Within standard neighborhood perimeter';
    if (property.distanceKm !== undefined) {
      if (property.distanceKm <= 0.8) {
        distanceScore = 100;
        distanceRationale = `Immediate walking distance (${property.distanceKm} km)`;
      } else if (property.distanceKm <= 2.0) {
        distanceScore = 88;
        distanceRationale = `Short commute radius (${property.distanceKm} km)`;
      } else if (property.distanceKm <= 5.0) {
        distanceScore = 72;
        distanceRationale = `Within regional metro transit zone (${property.distanceKm} km)`;
      } else {
        distanceScore = 50;
        distanceRationale = `Greater distance from core center (${property.distanceKm} km)`;
      }
    } else if (property.distanceMins) {
      distanceScore = Math.max(40, 100 - property.distanceMins * 3);
      distanceRationale = `Estimated ${property.distanceMins} mins dispatch distance`;
    }

    // 2. Search Relevance (0 - 100)
    let searchRelevanceScore = 75;
    let searchRelevanceRationale = 'General marketplace browsing';
    if (context.query && context.query.trim()) {
      const q = context.query.toLowerCase().trim();
      const titleMatch = property.title.toLowerCase().includes(q);
      const neighborhoodMatch = property.neighborhood.toLowerCase().includes(q);
      const addressMatch = property.address.toLowerCase().includes(q);
      const typeMatch = (property.propertyType || '').toLowerCase().includes(q);
      const amenityMatch = (property.amenities || []).some((a) => a.toLowerCase().includes(q));

      if (titleMatch && neighborhoodMatch) {
        searchRelevanceScore = 100;
        searchRelevanceRationale = 'Exact match on title and neighborhood';
      } else if (neighborhoodMatch || titleMatch) {
        searchRelevanceScore = 92;
        searchRelevanceRationale = `Direct match on ${neighborhoodMatch ? 'neighborhood (' + property.neighborhood + ')' : 'unit title'}`;
      } else if (addressMatch || typeMatch) {
        searchRelevanceScore = 84;
        searchRelevanceRationale = 'Keyword match on street address or unit classification';
      } else if (amenityMatch) {
        searchRelevanceScore = 78;
        searchRelevanceRationale = 'Secondary match on demanded amenity feature';
      } else {
        searchRelevanceScore = 45;
        searchRelevanceRationale = 'Partial contextual similarity';
      }
    }

    // 3. Budget Match (0 - 100)
    let budgetMatchScore = 85;
    let budgetRationale = 'Within standard market pricing';
    const rent = property.rentMonthly;
    if (context.targetBudgetMax && context.targetBudgetMax > 0) {
      const max = context.targetBudgetMax;
      const min = context.targetBudgetMin || 0;

      if (rent >= min && rent <= max) {
        budgetMatchScore = 100;
        budgetRationale = `Perfect budget fit: KSh ${rent.toLocaleString()} (Budget: KSh ${min.toLocaleString()} - ${max.toLocaleString()})`;
      } else if (rent > max) {
        const overPct = ((rent - max) / max) * 100;
        budgetMatchScore = Math.max(10, Math.round(90 - overPct * 2));
        budgetRationale = `Exceeds max budget by ${overPct.toFixed(0)}% (KSh ${rent.toLocaleString()})`;
      } else {
        budgetMatchScore = 95;
        budgetRationale = `Well below max budget constraint (KSh ${rent.toLocaleString()})`;
      }
    }

    // 4. Property Type (0 - 100)
    let propertyTypeScore = 80;
    let propertyTypeRationale = `Categorized as ${property.propertyType || 'Residential'}`;
    if (context.targetPropertyType && context.targetPropertyType !== 'ALL') {
      const target = context.targetPropertyType.toLowerCase();
      const current = (property.propertyType || property.title).toLowerCase();

      if (current.includes(target) || target.includes(current)) {
        propertyTypeScore = 100;
        propertyTypeRationale = `Exact property type match (${property.propertyType})`;
      } else if (
        (target.includes('bed') && current.includes('bed')) ||
        (target.includes('studio') && current.includes('bedsitter'))
      ) {
        propertyTypeScore = 70;
        propertyTypeRationale = 'Compatible residential layout variant';
      } else {
        propertyTypeScore = 30;
        propertyTypeRationale = `Different layout (${property.propertyType}) vs searched (${context.targetPropertyType})`;
      }
    }

    // 5. Availability Freshness (0 - 100)
    const freshness = classifyVacancyFreshness(
      property.availability_confirmed_at || property.availability_updated_at
    );
    let availabilityFreshnessScore = freshness.confidenceScore;
    let availabilityFreshnessRationale = `Availability verified ${freshness.label} (${freshness.displayBadge || freshness.shortLabel})`;

    // 6. Verification (0 - 100)
    let verificationScore = 60;
    let verificationRationale = 'Standard platform submission';
    if (property.isVerified) {
      verificationScore = 100;
      verificationRationale = 'Verified Landlord KYC, Title/Lease proof & on-site physical inspection passed';
    } else if (property.availability_confirmed_by) {
      verificationScore = 80;
      verificationRationale = `Caretaker verification confirmed by ${property.availability_confirmed_by}`;
    }

    // 7. User Preferences (0 - 100)
    let userPreferencesScore = 82;
    let userPreferencesRationale = 'High amenity coverage';
    if (context.userPreferredAmenities && context.userPreferredAmenities.length > 0) {
      const matchedAmenities = context.userPreferredAmenities.filter((pref) =>
        (property.amenities || []).some((a) => a.toLowerCase().includes(pref.toLowerCase()))
      );
      const ratio = matchedAmenities.length / context.userPreferredAmenities.length;
      userPreferencesScore = Math.round(50 + ratio * 50);
      userPreferencesRationale = `Matches ${matchedAmenities.length} of ${context.userPreferredAmenities.length} preferred amenities (${matchedAmenities.join(', ')})`;
    } else {
      const coreAmenitiesCount = (property.amenities || []).length;
      userPreferencesScore = Math.min(100, 60 + coreAmenitiesCount * 5);
      userPreferencesRationale = `${coreAmenitiesCount} verified amenity features listed`;
    }

    // 8. Property Quality (0 - 100)
    const photosCount = (property.images || []).length;
    const hasSmartLock = Boolean(property.smartLockId);
    let propertyQualityScore = Math.min(100, photosCount * 14 + (hasSmartLock ? 20 : 0) + (property.sqft ? 10 : 0));
    let propertyQualityRationale = `${photosCount} high-res photos${hasSmartLock ? ' + Keyless Smart Lock' : ''} (${property.sqft || 500} sqft)`;

    // 9. Listing Completeness (0 - 100)
    const hasDeposit = Boolean(property.deposit);
    const hasUtilities = property.utilityEst !== undefined;
    const hasUnitNo = Boolean(property.unitNumber);
    const hasHighlights = (property.highlights || []).length >= 2;
    let listingCompletenessScore = 70;
    let listingCompletenessRationale = 'Core parameters specified with standard lease terms';
    if (hasDeposit && hasUtilities && hasUnitNo && hasHighlights) {
      listingCompletenessScore = 100;
      listingCompletenessRationale = '100% complete: transparent deposit, unit number & utility breakdown';
    } else {
      listingCompletenessScore = 78;
      listingCompletenessRationale = 'Core parameters specified with standard lease terms';
    }

    // 10. Viewing Availability (0 - 100)
    let viewingAvailabilityScore = 70;
    let viewingAvailabilityRationale = 'Scheduled viewing appointment required';
    if (property.instantTourAvailable) {
      viewingAvailabilityScore = 100;
      viewingAvailabilityRationale = 'Instant View Now dispatch active with on-site host';
    } else if (property.caretaker?.isOnline) {
      viewingAvailabilityScore = 88;
      viewingAvailabilityRationale = `Host ${property.caretaker.name} online for quick slots`;
    }

    // 11. Historical Engagement (0 - 100)
    const rating = property.caretaker?.rating || 4.8;
    const reviews = property.caretaker?.reviewsCount || 50;
    let historicalEngagementScore = Math.min(100, Math.round(rating * 18 + Math.min(reviews, 50) * 0.2));
    let historicalEngagementRationale = `Host rating ${rating}★ across ${reviews} verified tours`;

    const breakdown: RankingSignalsBreakdown = {
      distanceScore,
      searchRelevanceScore,
      budgetMatchScore,
      propertyTypeScore,
      availabilityFreshnessScore,
      verificationScore,
      userPreferencesScore,
      propertyQualityScore,
      listingCompletenessScore,
      viewingAvailabilityScore,
      historicalEngagementScore,
    };

    const w = this.weights;
    const weightedSum =
      breakdown.distanceScore * w.distance +
      breakdown.searchRelevanceScore * w.searchRelevance +
      breakdown.budgetMatchScore * w.budgetMatch +
      breakdown.propertyTypeScore * w.propertyType +
      breakdown.availabilityFreshnessScore * w.availabilityFreshness +
      breakdown.verificationScore * w.verification +
      breakdown.userPreferencesScore * w.userPreferences +
      breakdown.propertyQualityScore * w.propertyQuality +
      breakdown.listingCompletenessScore * w.listingCompleteness +
      breakdown.viewingAvailabilityScore * w.viewingAvailability +
      breakdown.historicalEngagementScore * w.historicalEngagement;

    const totalScore = Number(weightedSum.toFixed(1));

    const rationales = {
      distance: distanceRationale,
      searchRelevance: searchRelevanceRationale,
      budgetMatch: budgetRationale,
      propertyType: propertyTypeRationale,
      availabilityFreshness: availabilityFreshnessRationale,
      verification: verificationRationale,
      userPreferences: userPreferencesRationale,
      propertyQuality: propertyQualityRationale,
      listingCompleteness: listingCompletenessRationale,
      viewingAvailability: viewingAvailabilityRationale,
      historicalEngagement: historicalEngagementRationale,
    };

    return { breakdown, rationales, totalScore };
  }

  /**
   * Main Ranking Pipeline:
   * 1. Evaluates all properties organically using legitimate marketplace signals.
   * 2. Sorts purely by organic score.
   * 3. Completely distinguishes and isolates sponsored advertising logic:
   *    - Sponsored properties are clearly labelled with 'SPONSORED'.
   *    - Highest-paying advertiser NEVER corrupts the organic match score.
   *    - Sponsored listings are placed in designated promotional slots with full disclosure.
   */
  public rankProperties(
    properties: Property[],
    context: SearchContext = {}
  ): {
    rankedResults: RankedPropertyResult[];
    organicWinner?: RankedPropertyResult;
    sponsoredCount: number;
    auditLog: string;
  } {
    const hasSynced = PromotionsDb.hasSyncedBackend();
    // Phase 1: Pure Organic Evaluation
    const evaluated: RankedPropertyResult[] = properties.map((prop) => {
      const { breakdown, rationales, totalScore } = this.evaluatePropertySignals(prop, context);
      const dbCampaign = PromotionsDb.getActiveCampaignForProperty(prop.id);
      const isSponsored = hasSynced
        ? Boolean(dbCampaign || ACTIVE_SPONSORED_CAMPAIGNS[prop.id])
        : Boolean(prop.isSponsored || ACTIVE_SPONSORED_CAMPAIGNS[prop.id] || dbCampaign);
      const sponsoredCampaign: SponsoredCampaignMeta | undefined = dbCampaign
        ? {
            campaignId: dbCampaign.id,
            advertiserName: dbCampaign.landlordName,
            bidAmountKsh: dbCampaign.pricePaidKsh,
            targetKeyword: `${dbCampaign.neighborhood} ${dbCampaign.packageName}`,
            promotedHeadline: `${dbCampaign.packageName}: ${dbCampaign.propertyTitle} (${dbCampaign.durationDays}d Active)`,
          }
        : ACTIVE_SPONSORED_CAMPAIGNS[prop.id];

      return {
        property: prop,
        totalOrganicScore: totalScore,
        organicRank: 0, // Assigned after organic sort
        isSponsored,
        sponsoredLabel: isSponsored ? 'SPONSORED' : null,
        badgeLabel: dbCampaign?.badgeLabel || (isSponsored ? 'Sponsored' : undefined),
        sponsoredCampaign,
        breakdown,
        signalRationales: rationales,
        finalDisplayRank: 0,
      };
    });

    // Sort strictly by organic score descending
    evaluated.sort((a, b) => b.totalOrganicScore - a.totalOrganicScore);

    // Assign true organic ranks (1-indexed)
    evaluated.forEach((item, idx) => {
      item.organicRank = idx + 1;
    });

    const organicWinner = evaluated[0];

    // Phase 2: Separate Advertising Logic (bounded boost without overriding organic scores or filters)
    const sponsoredItems = evaluated.filter((item) => item.isSponsored);

    let finalDisplay: RankedPropertyResult[] = [];

    if (sponsoredItems.length > 0) {
      sponsoredItems.sort((a, b) => {
        const bidA = a.sponsoredCampaign?.bidAmountKsh || 0;
        const bidB = b.sponsoredCampaign?.bidAmountKsh || 0;
        return bidB - bidA;
      });

      // Cap boosted search top placements cleanly so marketplace results stay balanced
      const promotedTop = sponsoredItems.slice(0, 2);
      const promotedIds = new Set(promotedTop.map((p) => p.property.id));
      finalDisplay.push(...promotedTop);

      evaluated.forEach((item) => {
        if (!promotedIds.has(item.property.id)) {
          finalDisplay.push(item);
        }
      });
    } else {
      finalDisplay = [...evaluated];
    }

    // Assign final display ranks
    finalDisplay.forEach((item, idx) => {
      item.finalDisplayRank = idx + 1;
    });

    const auditLog = organicWinner
      ? `Ranking processed: ${properties.length} units evaluated across 11 signals. Organic leader: ${organicWinner.property.title} (${organicWinner.totalOrganicScore} pts). Sponsored separation active: ${sponsoredItems.length} sponsored campaign(s) labeled.`
      : `Ranking processed: 0 units matched current criteria.`;

    return {
      rankedResults: finalDisplay,
      organicWinner,
      sponsoredCount: sponsoredItems.length,
      auditLog,
    };
  }
}

export const SearchRankingEngine = new SearchRankingProcessor();
