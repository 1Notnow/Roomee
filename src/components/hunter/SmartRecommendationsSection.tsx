import React, { useState, useEffect, useMemo } from 'react';
import { Property } from '../../types/index.ts';
import {
  Sparkles,
  MapPin,
  Zap,
  CheckCircle2,
  Star,
  ShieldCheck,
  ArrowRight,
  Sliders,
  RotateCcw,
  Info,
  Check,
  Home,
  Tag,
  Eye,
  BookmarkCheck,
  SlidersHorizontal
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.tsx';
import { SavedSearchesDb, SavedSearchRecord } from '../../data/savedSearchesDb.ts';
import { PromotionsDb } from '../../data/promotionsDb.ts';
import { promotionClient } from '../../services/promotionClient.ts';
import {
  RecommendationPreferencesModal,
  RecommendationPreferences,
  DEFAULT_PREFERENCES,
} from './RecommendationPreferencesModal.tsx';
import { RecommendationCarouselSkeleton } from '../ui/SkeletonLoader.tsx';

interface SmartRecommendationsSectionProps {
  properties: Property[];
  onSelectProperty: (property: Property) => void;
  onRequestInstantViewing: (property: Property) => void;
  userBudgetMax?: number;
  userLocation?: string;
  className?: string;
  isLoading?: boolean;
}

export interface ScoredProperty {
  property: Property;
  score: number;
  reasons: string[];
  isSponsored: boolean;
  matchedSignals: {
    location: boolean;
    budget: boolean;
    propertyType: boolean;
    bedrooms: boolean;
    amenities: number;
    availability: boolean;
    verified: boolean;
    savedSearches: boolean;
  };
}

const PREFERENCES_STORAGE_KEY = 'roomee_recommendation_preferences_v1';

export const SmartRecommendationsSection: React.FC<SmartRecommendationsSectionProps> = ({
  properties,
  onSelectProperty,
  onRequestInstantViewing,
  userBudgetMax = 35000,
  userLocation = 'Westlands',
  className = '',
  isLoading = false,
}) => {
  const { isDark } = useTheme();

  // Persistent User Preferences
  const [preferences, setPreferences] = useState<RecommendationPreferences>(() => {
    try {
      const stored = localStorage.getItem(PREFERENCES_STORAGE_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {}
    return {
      ...DEFAULT_PREFERENCES,
      maxBudget: userBudgetMax || DEFAULT_PREFERENCES.maxBudget,
      preferredNeighborhood: userLocation || DEFAULT_PREFERENCES.preferredNeighborhood,
    };
  });

  const [isPreferencesModalOpen, setIsPreferencesModalOpen] = useState(false);
  const [sponsoredInfoModalProperty, setSponsoredInfoModalProperty] = useState<Property | null>(null);
  const [savedSearches, setSavedSearches] = useState<SavedSearchRecord[]>(() => SavedSearchesDb.getAll());
  const [promoTick, setPromoTick] = useState(0);
  const [showResetFeedback, setShowResetFeedback] = useState(false);

  // Sync saved searches & live promotions updates
  useEffect(() => {
    const unsub = SavedSearchesDb.subscribe((updated) => {
      setSavedSearches(updated);
    });
    const unsubPromos = PromotionsDb.subscribe(() => {
      setPromoTick((t) => t + 1);
    });
    return () => {
      unsub();
      unsubPromos();
    };
  }, []);

  // Save preferences changes to localStorage
  const handleSavePreferences = (newPrefs: RecommendationPreferences) => {
    setPreferences(newPrefs);
    try {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(newPrefs));
    } catch {}
  };

  // Reset preferences to default and clear overrides
  const handleResetPreferences = () => {
    const reset = {
      ...DEFAULT_PREFERENCES,
      preferredNeighborhood: userLocation || 'Westlands',
    };
    setPreferences(reset);
    try {
      localStorage.removeItem(PREFERENCES_STORAGE_KEY);
    } catch {}
    setShowResetFeedback(true);
    setTimeout(() => setShowResetFeedback(false), 3000);
  };

  // 9-Signal Recommendation Scoring Algorithm (STRICTLY REAL PROPERTIES ONLY)
  const scoredRecommendations = useMemo(() => {
    if (!properties || properties.length === 0) return [];

    const scored: ScoredProperty[] = properties.map((prop) => {
      let score = 25; // Base organic score
      const reasons: string[] = [];
      const matchedSignals = {
        location: false,
        budget: false,
        propertyType: false,
        bedrooms: false,
        amenities: 0,
        availability: false,
        verified: false,
        savedSearches: false,
      };

      // 1. Preferred Location Signal (Max +20)
      const targetLoc = (preferences.preferredNeighborhood || userLocation || '').toLowerCase();
      const propEstate = (prop.neighborhood || '').toLowerCase();
      const propCity = (prop.city || '').toLowerCase();

      if (targetLoc === 'all nairobi' || (targetLoc && (propEstate.includes(targetLoc) || propCity.includes(targetLoc)))) {
        score += 20;
        matchedSignals.location = true;
        reasons.push(`In your preferred area (${prop.neighborhood})`);
      } else if (prop.distanceKm && prop.distanceKm <= 2.5) {
        score += 14;
        matchedSignals.location = true;
        reasons.push(`${prop.distanceKm} km from target location`);
      }

      // 2. Budget Signal (Max +18)
      if (prop.rentMonthly <= preferences.maxBudget) {
        score += 14;
        matchedSignals.budget = true;
        if (prop.rentMonthly <= preferences.maxBudget * 0.75) {
          score += 4;
          reasons.push(`High value: KSh ${prop.rentMonthly.toLocaleString()} (under KSh ${preferences.maxBudget.toLocaleString()} cap)`);
        } else {
          reasons.push(`Within budget (KSh ${prop.rentMonthly.toLocaleString()}/mo)`);
        }
      } else if (prop.rentMonthly <= preferences.maxBudget * 1.1) {
        score += 5;
        reasons.push(`Near budget target`);
      }

      // 3. Property Type Signal (Max +10)
      if (preferences.propertyType === 'ANY') {
        score += 7;
        matchedSignals.propertyType = true;
      } else {
        const reqType = preferences.propertyType.toLowerCase();
        const propType = (prop.propertyType || prop.title || '').toLowerCase();
        if (propType.includes(reqType)) {
          score += 10;
          matchedSignals.propertyType = true;
          reasons.push(`Matches ${preferences.propertyType} layout`);
        }
      }

      // 4. Bedroom Requirements Signal (Max +10)
      if (preferences.bedrooms === 'ANY') {
        score += 7;
        matchedSignals.bedrooms = true;
      } else {
        const reqBeds = preferences.bedrooms;
        if (reqBeds === '0' && prop.bedrooms === 0) {
          score += 10;
          matchedSignals.bedrooms = true;
          reasons.push('Matches Studio / Bedsitter request');
        } else if (reqBeds === '1' && prop.bedrooms === 1) {
          score += 10;
          matchedSignals.bedrooms = true;
          reasons.push('Matches 1 Bedroom layout');
        } else if (reqBeds === '2' && prop.bedrooms === 2) {
          score += 10;
          matchedSignals.bedrooms = true;
          reasons.push('Matches 2 Bedrooms layout');
        } else if (reqBeds === '3+' && prop.bedrooms >= 3) {
          score += 10;
          matchedSignals.bedrooms = true;
          reasons.push('Matches 3+ Bedrooms requirement');
        }
      }

      // 5. Must-Have Amenities Signal (Max +15)
      if (preferences.requiredAmenities.length > 0 && prop.amenities) {
        const matched = preferences.requiredAmenities.filter((reqAm) =>
          prop.amenities.some((a) => a.toLowerCase().includes(reqAm.toLowerCase()))
        );
        matchedSignals.amenities = matched.length;
        const amenityRatio = matched.length / preferences.requiredAmenities.length;
        score += Math.round(amenityRatio * 15);
        if (matched.length > 0) {
          reasons.push(`Has ${matched.slice(0, 2).join(' & ')}`);
        }
      }

      // 6. Availability & Freshness Signal (Max +12)
      if (prop.status === 'vacant_now' || prop.availability_status === 'VACANT_NOW') {
        score += 8;
        matchedSignals.availability = true;
        if (prop.freshness_category === 'LIVE' || prop.freshness_category === 'Recently Confirmed') {
          score += 4;
          reasons.push('Live verified vacancy · Move-in ready today');
        } else {
          reasons.push('Move-in ready today');
        }
      }

      // 7. Verified Status Signal (Max +8)
      if (prop.isVerified) {
        score += 5;
        matchedSignals.verified = true;
        if (prop.caretaker?.rating && prop.caretaker.rating >= 4.8) {
          score += 3;
          reasons.push(`Verified host (${prop.caretaker.rating}★ rating)`);
        } else {
          reasons.push('Roomee physical inspection verified');
        }
      }

      // 8. Previous Saved Searches Signal (Max +10)
      if (preferences.useSavedSearches && savedSearches.length > 0) {
        const matchesSavedSearch = savedSearches.some((ss) => {
          const locMatch = ss.location && (propEstate.includes(ss.location.toLowerCase()) || propCity.includes(ss.location.toLowerCase()));
          const budgetMatch = prop.rentMonthly <= (ss.maxBudget || preferences.maxBudget);
          return locMatch || budgetMatch;
        });

        if (matchesSavedSearch) {
          score += 10;
          matchedSignals.savedSearches = true;
          reasons.push('Aligned with your saved search history');
        }
      }

      // 9. Explicit User Preference Boosters
      if (preferences.prioritizeInstantTour && prop.instantTourAvailable) {
        score += 5;
        reasons.push('Instant View Now unlock ready');
      }
      if (preferences.prioritizeVerified && prop.isVerified) {
        score += 3;
      }

      // Check live active promotion status from backend-synced PromotionsDb
      const activePromo = PromotionsDb.getActiveCampaignForProperty(prop.id);
      const isSponsored = PromotionsDb.hasSyncedBackend()
        ? Boolean(activePromo)
        : Boolean(activePromo || prop.isSponsored);

      // Cap organic match score at 99% for authenticity
      const finalScore = Math.min(99, Math.max(52, score));

      return {
        property: prop,
        score: finalScore,
        reasons: reasons.slice(0, 3), // Top 3 human-readable match factors
        isSponsored,
        matchedSignals,
      };
    });

    // Sort by recommendation score descending, placing top matches first
    // Strictly preserve real listings without generating fictional records
    return scored.sort((a, b) => b.score - a.score);
  }, [properties, preferences, userLocation, savedSearches, promoTick]);

  // Record session-deduplicated impressions for visible sponsored recommendations
  useEffect(() => {
    if (isLoading || scoredRecommendations.length === 0) return;
    const visible = scoredRecommendations.slice(0, 6);
    for (const item of visible) {
      if (!item.isSponsored) continue;
      const activePromo = PromotionsDb.getActiveCampaignForProperty(item.property.id);
      if (activePromo) {
        void promotionClient.recordAnalyticsEvent({
          campaignId: activePromo.id,
          listingId: item.property.id,
          eventType: 'IMPRESSION',
          surface: 'FEATURED_CAROUSEL',
        });
      }
    }
  }, [isLoading, scoredRecommendations]);

  if (isLoading) {
    return <RecommendationCarouselSkeleton count={3} className={className} />;
  }

  if (!properties || properties.length === 0) return null;

  return (
    <div className={`space-y-3 pt-2 ${className}`}>
      {/* SECTION HEADER: "Recommended for You" */}
      <div className="flex flex-col gap-2 px-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-teal-600/15 dark:bg-teal-400/15 text-teal-700 dark:text-teal-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Recommended for You
            </h3>
          </div>

          {/* Header Action Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleResetPreferences}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-[11px] flex items-center gap-1"
              title="Reset recommendations"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline font-bold">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPreferencesModalOpen(true)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-teal-300 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
              <span>Personalize</span>
            </button>
          </div>
        </div>

        {/* Active Personalization Summary Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-[10px] text-slate-600 dark:text-slate-400">
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center gap-1 font-medium">
            <MapPin className="w-2.5 h-2.5 text-teal-600" />
            <span>{preferences.preferredNeighborhood}</span>
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 font-mono font-medium">
            ≤ KSh {preferences.maxBudget.toLocaleString()}
          </span>
          {preferences.bedrooms !== 'ANY' && (
            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 font-medium">
              {preferences.bedrooms === '0' ? 'Studio' : `${preferences.bedrooms} Bed`}
            </span>
          )}
          {preferences.requiredAmenities.length > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 shrink-0 font-medium">
              {preferences.requiredAmenities.length} Amenities
            </span>
          )}
        </div>

        {/* Reset Feedback Notification */}
        {showResetFeedback && (
          <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs flex items-center justify-between animate-fade-in">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
              <span>Recommendations reset to default market baseline.</span>
            </div>
            <button
              onClick={() => setShowResetFeedback(false)}
              className="text-teal-600 dark:text-teal-400 font-bold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* HORIZONTAL CAROUSEL OF REAL RECOMMENDED LISTINGS */}
      <div className="flex gap-3.5 overflow-x-auto no-scrollbar py-2.5 -mx-4 px-4 scroll-smooth">
        {scoredRecommendations.slice(0, 6).map(({ property, score, reasons, isSponsored }) => {
          return (
            <div
              key={property.id}
              onClick={() => {
                if (isSponsored) {
                  PromotionsDb.recordClick(property.id, 'FEATURED_CAROUSEL');
                }
                onSelectProperty(property);
              }}
              className={`group roomee-listing-card-hover w-[290px] sm:w-[310px] shrink-0 bg-white dark:bg-[#121c2d] rounded-2xl border cursor-pointer overflow-hidden flex flex-col justify-between shadow-xs ${
                isSponsored
                  ? 'border-amber-300 dark:border-amber-800/80 bg-amber-50/10'
                  : 'border-slate-200 dark:border-slate-800 hover:border-teal-500/50'
              }`}
            >
              <div>
                {/* Image Banner with Badges & Sponsored Tag */}
                <div className="relative h-36 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={
                      property.images && property.images.length > 0
                        ? property.images[0]
                        : '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'
                    }
                    alt={property.title}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.src =
                        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80';
                    }}
                    className="w-full h-full object-cover roomee-card-img-zoom"
                  />

                  {/* Top-Left: Match Score Badge */}
                  <div className="absolute top-2.5 left-2.5 bg-slate-950/85 backdrop-blur-md text-teal-300 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] border border-teal-500/40 shadow-md flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-teal-400" />
                    <span>{score}% Match</span>
                  </div>

                  {/* Top-Right: CLEARLY LABELED SPONSORED BADGE */}
                  {isSponsored && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSponsoredInfoModalProperty(property);
                      }}
                      className="absolute top-2.5 right-2.5 bg-amber-500 text-slate-950 px-2 py-0.5 rounded-md font-mono font-bold text-[9px] uppercase tracking-wider shadow-md flex items-center gap-1 cursor-pointer hover:bg-amber-400 transition-colors"
                      title="Promoted partner listing. Click to view transparency disclosure."
                    >
                      <span>SPONSORED</span>
                      <Info className="w-2.5 h-2.5 stroke-[3]" />
                    </button>
                  )}

                  {/* Bottom-Left: Live Availability */}
                  <div className="absolute bottom-2.5 left-2.5 bg-slate-950/80 backdrop-blur-md text-white px-2 py-0.5 rounded-md font-semibold text-[10px] shadow-md">
                    {property.status === 'vacant_now'
                      ? 'Vacant Now'
                      : property.availableDate || 'Available Soon'}
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-3.5 space-y-2.5">
                  {/* Title & Location */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {property.title}
                      {property.unitNumber ? ` · ${property.unitNumber}` : ''}
                    </h4>
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {property.neighborhood}, {property.city}
                      </span>
                    </div>
                  </div>

                  {/* Price & Bedroom Specs */}
                  <div className="flex items-baseline justify-between font-mono pt-0.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      KSh {property.rentMonthly.toLocaleString()}
                      <span className="text-[10px] text-slate-400 font-normal">/mo</span>
                    </span>

                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      {property.bedrooms === 0 ? 'Studio' : `${property.bedrooms} Bed`}
                      {property.sqft ? ` · ${property.sqft} sqft` : ''}
                    </span>
                  </div>

                  {/* Match highlights */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
                    {reasons.slice(0, 2).map((r, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-300 leading-tight"
                      >
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0 stroke-[3]" />
                        <span className="truncate">{r}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons: "View Now" Button */}
              <div className="p-3 pt-0 flex gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isSponsored) {
                      const activePromo = PromotionsDb.getActiveCampaignForProperty(property.id);
                      if (activePromo) {
                        void promotionClient.recordAnalyticsEvent({
                          campaignId: activePromo.id,
                          listingId: property.id,
                          eventType: 'VIEW_NOW_REQUEST',
                          surface: 'FEATURED_CAROUSEL',
                        });
                      }
                    }
                    onRequestInstantViewing(property);
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-98"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>View Now</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isSponsored) {
                      PromotionsDb.recordClick(property.id, 'FEATURED_CAROUSEL');
                    }
                    onSelectProperty(property);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                  title="View full property details"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Control Personalization Modal */}
      <RecommendationPreferencesModal
        isOpen={isPreferencesModalOpen}
        onClose={() => setIsPreferencesModalOpen(false)}
        currentPreferences={preferences}
        onSavePreferences={handleSavePreferences}
        onResetPreferences={handleResetPreferences}
      />

      {/* SPONSORED LISTING TRANSPARENCY MODAL */}
      {sponsoredInfoModalProperty && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#121c2d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
              <Tag className="w-5 h-5" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Sponsored Listing Disclosure
              </h4>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>{sponsoredInfoModalProperty.title}</strong> is a promoted partner property.
              In accordance with Roomee's Commercial Integrity standards:
            </p>

            <ul className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5 list-disc pl-4">
              <li>Sponsored properties must pass the exact same physical inspection and verification audits as organic listings.</li>
              <li>Advertising fees do NOT fabricate fake match ratings or hide unit defects.</li>
              <li>Sponsored labels are clearly marked across the platform.</li>
            </ul>

            <button
              type="button"
              onClick={() => setSponsoredInfoModalProperty(null)}
              className="w-full py-2 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold rounded-xl cursor-pointer hover:opacity-90"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
