import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  Droplet,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Map,
  List,
  BedDouble,
  Bath,
  Heart,
  Eye,
  CheckCircle2,
  Building2,
  Star,
  Users,
  Bell,
  Megaphone,
  CalendarCheck,
  Store,
  Layers,
  Maximize2,
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { ReviewsDb } from '../../data/reviewsDb.ts';
import { getCombinedPublicProperties } from '../../utils/hostListings.ts';
import { PropertyListingGridSkeleton } from '../ui/SkeletonLoader.tsx';
import { SavedSearchRecord } from '../../data/savedSearchesDb.ts';
import { PromotionsDb } from '../../data/promotionsDb.ts';
import { promotionClient } from '../../services/promotionClient.ts';
import {
  isCommercialProperty,
  getCommercialCategory,
  getCommercialShortBadge,
  getListingUnitLabel,
  formatListingPrimarySpec,
  getPriceSuffix,
} from '../../utils/propertyLabels.ts';

interface EstateBenchmark {
  name: string;
  searchToken: string;
  type: string;
  avgRent1Bed: string;
  avgStudio: string;
  waterReliability: string;
  safetyRating: string;
  commuteToCBD: string;
  fallbackVacancies: number;
  image: string;
  highlights: string[];
}

const POPULAR_ESTATES: EstateBenchmark[] = [
  {
    name: 'Westlands',
    searchToken: 'Westlands',
    type: 'Commercial & Arts Hub',
    avgRent1Bed: 'KSh 65,000',
    avgStudio: 'KSh 35,000',
    waterReliability: '98% (Borehole + City)',
    safetyRating: '4.8 / 5',
    commuteToCBD: '15 mins',
    fallbackVacancies: 14,
    image: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80',
    highlights: ['24/7 CCTV & Smart Gate Access', 'Backup Borehole & Generator', 'Walkable to Sarit & Westgate'],
  },
  {
    name: 'Kilimani',
    searchToken: 'Kilimani',
    type: 'Green Residential & Dining',
    avgRent1Bed: 'KSh 45,000',
    avgStudio: 'KSh 25,000',
    waterReliability: '95% (Borehole + City)',
    safetyRating: '4.7 / 5',
    commuteToCBD: '20 mins',
    fallbackVacancies: 9,
    image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80',
    highlights: ['Tree-Lined Compounds', 'Fibre-Ready Apartments', 'Close to Yaya Centre & Hospitals'],
  },
  {
    name: 'Parklands',
    searchToken: 'Parklands',
    type: 'Medical & Academic Quarter',
    avgRent1Bed: 'KSh 38,000',
    avgStudio: 'KSh 18,000',
    waterReliability: '92% (City + Tank)',
    safetyRating: '4.9 / 5',
    commuteToCBD: '12 mins',
    fallbackVacancies: 11,
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80',
    highlights: ['Near Aga Khan & MP Shah', 'Gated Family Courtyards', 'Quick Expressway Access'],
  },
  {
    name: 'Riverside Drive',
    searchToken: 'Riverside',
    type: 'Diplomatic Waterfront Corridor',
    avgRent1Bed: 'KSh 85,000',
    avgStudio: 'KSh 50,000',
    waterReliability: '99% (Dual Supply)',
    safetyRating: '5.0 / 5',
    commuteToCBD: '18 mins',
    fallbackVacancies: 6,
    image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80',
    highlights: ['Embassy-Grade Perimeter Security', 'Quiet Riverfront Balconies', 'Private Gym & Heated Pool'],
  },
  {
    name: 'Lavington',
    searchToken: 'Lavington',
    type: 'Leafy Suburban Estates',
    avgRent1Bed: 'KSh 55,000',
    avgStudio: 'KSh 32,000',
    waterReliability: '96% (Borehole)',
    safetyRating: '4.9 / 5',
    commuteToCBD: '22 mins',
    fallbackVacancies: 7,
    image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=600&q=80',
    highlights: ['Spacious Low-Density Blocks', 'Top International Schools Nearby', 'Lavington Mall & Junction Hub'],
  },
  {
    name: 'Upper Hill',
    searchToken: 'Upper Hill',
    type: 'Financial & Corporate District',
    avgRent1Bed: 'KSh 58,000',
    avgStudio: 'KSh 30,000',
    waterReliability: '97% (City + Borehole)',
    safetyRating: '4.8 / 5',
    commuteToCBD: '8 mins',
    fallbackVacancies: 8,
    image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80',
    highlights: ['Walk-to-Work Corporate Towers', 'High-Speed Elevators & Access Control', 'Expressway & CBD Proximity'],
  },
];

interface ExploreTabProps {
  properties?: Property[];
  savedPropertyIds?: string[];
  onToggleFavorite?: (id: string, e?: React.MouseEvent) => void;
  onSelectProperty?: (property: Property) => void;
  onRequestInstantViewing?: (property: Property) => void;
  onBookBnb?: (property: Property) => void;
  onFilterEstateInHome?: (estateName: string, searchToken: string, preferredView: 'map' | 'list') => void;
  onOpenFindMeAHome?: () => void;
  onOpenHostProfile?: (profileId: string, hostName: string) => void;
  onSubscribeAlert?: (initialValues: Partial<SavedSearchRecord>) => void;
  isLoading?: boolean;
}

export const ExploreTab: React.FC<ExploreTabProps> = ({
  properties = [],
  savedPropertyIds = [],
  onToggleFavorite,
  onSelectProperty,
  onRequestInstantViewing,
  onBookBnb,
  onFilterEstateInHome,
  onOpenFindMeAHome,
  onSubscribeAlert,
  isLoading = false,
}) => {
  const [selectedEstateName, setSelectedEstateName] = useState<string | null>(null);
  const [unitFilter, setUnitFilter] = useState<'ALL' | 'STUDIO' | '1BR' | '2BR_PLUS'>('ALL');
  const [commercialFilter, setCommercialFilter] = useState<'all' | 'shop' | 'kiosk' | 'office' | 'shelves'>('all');
  const [isLoadingEstateUnits, setIsLoadingEstateUnits] = useState<boolean>(false);
  const [promoTick, setPromoTick] = useState<number>(0);
  const estateLoadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubPromos = PromotionsDb.subscribe(() => setPromoTick((t) => t + 1));
    void PromotionsDb.syncFromBackend();
    return () => {
      unsubPromos();
      if (estateLoadTimerRef.current !== null) {
        window.clearTimeout(estateLoadTimerRef.current);
      }
    };
  }, []);

  const featuredSpotlightItems = useMemo(() => {
    void promoTick;
    const synced = PromotionsDb.getSyncedPlacements();
    const results: Array<{ campaignId: string; badgeLabel: string; property: Property }> = [];
    const seen = new Set<string>();
    for (const p of synced) {
      if (seen.has(p.listingId)) continue;
      const prop = properties.find((item) => item.id === p.listingId);
      if (!prop || prop.status === 'reserved' || prop.availability_status === 'RESERVED') continue;
      seen.add(prop.id);
      results.push({ campaignId: p.campaignId, badgeLabel: p.badgeLabel, property: prop });
      if (results.length >= 4) break;
    }
    return results;
  }, [properties, promoTick]);

  useEffect(() => {
    if (isLoading || selectedEstateName || featuredSpotlightItems.length === 0) return;
    for (const item of featuredSpotlightItems) {
      void promotionClient.recordAnalyticsEvent({
        campaignId: item.campaignId,
        listingId: item.property.id,
        eventType: 'IMPRESSION',
        surface: 'FEATURED_CAROUSEL',
      });
    }
  }, [isLoading, selectedEstateName, featuredSpotlightItems]);

  const triggerEstateLoadTransition = (durationMs = 240) => {
    if (estateLoadTimerRef.current !== null) {
      window.clearTimeout(estateLoadTimerRef.current);
    }
    setIsLoadingEstateUnits(true);
    estateLoadTimerRef.current = window.setTimeout(() => {
      setIsLoadingEstateUnits(false);
      estateLoadTimerRef.current = null;
    }, durationMs);
  };

  const estateMatchesMap = useMemo(() => {
    const map: Record<string, Property[]> = {};
    for (const estate of POPULAR_ESTATES) {
      const token = estate.searchToken.toLowerCase();
      map[estate.name] = properties.filter((p) => {
        const hay = `${p.neighborhood} ${p.address} ${p.title}`.toLowerCase();
        return hay.includes(token);
      });
    }
    return map;
  }, [properties]);

  const selectedEstate = useMemo(
    () => POPULAR_ESTATES.find((e) => e.name === selectedEstateName) || null,
    [selectedEstateName]
  );

  const selectedEstateProperties = useMemo(() => {
    if (!selectedEstate) return [];
    const base = estateMatchesMap[selectedEstate.name] || [];
    if (unitFilter === 'ALL') return base;
    if (unitFilter === 'STUDIO') {
      return base.filter(
        (p) =>
          p.bedrooms === 0 ||
          (p.propertyType || '').toLowerCase().includes('studio') ||
          (p.propertyType || '').toLowerCase().includes('bedsitter')
      );
    }
    if (unitFilter === '1BR') {
      return base.filter((p) => p.bedrooms === 1);
    }
    return base.filter((p) => p.bedrooms >= 2);
  }, [selectedEstate, estateMatchesMap, unitFilter]);

  if (selectedEstate) {
    const allMatches = estateMatchesMap[selectedEstate.name] || [];
    const vacantCount = allMatches.filter((p) => p.status === 'vacant_now').length;

    return (
      <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-4 space-y-5 no-scrollbar bg-transparent pb-6">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setSelectedEstateName(null);
                setUnitFilter('ALL');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl roomee-glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Estates</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {onSubscribeAlert && (
                <button
                  type="button"
                  onClick={() =>
                    onSubscribeAlert({
                      location: selectedEstate.name,
                      neighborhoods: [selectedEstate.name],
                      propertyTypes: ['1 Bedroom Apartment', 'Studio'],
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-500/10 dark:bg-teal-400/12 backdrop-blur-md border border-teal-500/30 dark:border-teal-400/25 text-xs font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-teal-500/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Alert Me</span>
                </button>
              )}
              {onFilterEstateInHome && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onFilterEstateInHome(selectedEstate.name, selectedEstate.searchToken, 'map')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl roomee-glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500 transition-colors cursor-pointer"
                  >
                    <Map className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Show on Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onFilterEstateInHome(selectedEstate.name, selectedEstate.searchToken, 'list')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Open Full Feed</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Estate Hero Card */}
          <div className="roomee-glass-panel rounded-3xl overflow-hidden">
            <div className="relative h-44 sm:h-52 w-full bg-slate-200 dark:bg-slate-800">
              <img
                src={selectedEstate.image}
                alt={selectedEstate.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/35 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-white">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-teal-300 font-semibold mb-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Nairobi Verified Neighborhood</span>
                  </div>
                  <h2 className="text-2xl font-bold leading-tight">{selectedEstate.name}</h2>
                  <p className="text-xs text-slate-200 mt-0.5">{selectedEstate.type}</p>
                </div>
                <span className="self-start sm:self-end text-xs font-semibold bg-emerald-600 text-white px-3 py-1 rounded-full shadow-xs">
                  {vacantCount > 0 ? vacantCount : allMatches.length} Available Listings
                </span>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-2xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Avg 1 Bedroom
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums text-sm">
                    {selectedEstate.avgRent1Bed}/mo
                  </span>
                </div>
                <div className="p-3 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-2xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Avg Studio
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums text-sm">
                    {selectedEstate.avgStudio}/mo
                  </span>
                </div>
                <div className="p-3 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-2xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Water & Power
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                    {selectedEstate.waterReliability}
                  </span>
                </div>
                <div className="p-3 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-2xl">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Safety & CBD Commute
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 block">
                    {selectedEstate.safetyRating} · {selectedEstate.commuteToCBD}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedEstate.highlights.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/60"
                  >
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>{h}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Unit Filter Chips + Matching Listings */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Properties in {selectedEstate.name} ({selectedEstateProperties.length})</span>
              </h3>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'ALL', label: 'All Units' },
                    { id: 'STUDIO', label: 'Studio / Bedsitter' },
                    { id: '1BR', label: '1 Bedroom' },
                    { id: '2BR_PLUS', label: '2+ Bedrooms' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setUnitFilter(tab.id);
                      triggerEstateLoadTransition(200);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      unitFilter === tab.id
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-teal-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {isLoading || isLoadingEstateUnits ? (
              <PropertyListingGridSkeleton count={4} layout="estate-grid" />
            ) : selectedEstateProperties.length === 0 ? (
              <div className="roomee-glass-card rounded-2xl p-6 text-center space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No units matched this bedroom filter in {selectedEstate.name}.
                </p>
                <div className="flex items-center justify-center gap-2">
                  {unitFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setUnitFilter('ALL')}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Show All {allMatches.length} Units
                    </button>
                  )}
                  {onOpenFindMeAHome && (
                    <button
                      type="button"
                      onClick={onOpenFindMeAHome}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Use Find Me A Home
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {selectedEstateProperties.map((prop) => {
                  const isSaved = savedPropertyIds.includes(prop.id);
                  return (
                    <div
                      key={prop.id}
                      onClick={() => onSelectProperty?.(prop)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectProperty?.(prop);
                        }
                      }}
                      className="roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl overflow-hidden cursor-pointer flex flex-col group"
                    >
                      <div className="relative h-40 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={prop.images?.[0] || selectedEstate.image}
                          alt={prop.title}
                          loading="lazy"
                          className="w-full h-full object-cover roomee-card-img-zoom"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                              prop.status === 'vacant_now'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {prop.status === 'vacant_now' ? 'Vacant Now' : 'Reserved / Soon'}
                          </span>
                          {prop.propertyType && (
                            <span className="text-[10px] font-semibold bg-slate-900/80 text-white px-2 py-0.5 rounded-full backdrop-blur-xs">
                              {prop.propertyType}
                            </span>
                          )}
                          {PromotionsDb.getActiveCampaignForProperty(prop.id) && (
                            <span className="text-[10px] font-extrabold bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full uppercase tracking-wider">
                              {PromotionsDb.getActiveCampaignForProperty(prop.id)?.badgeLabel || 'Sponsored'}
                            </span>
                          )}
                        </div>
                        {onToggleFavorite && (
                          <button
                            type="button"
                            onClick={(e) => onToggleFavorite(prop.id, e)}
                            aria-label={isSaved ? 'Remove from saved' : 'Save property'}
                            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isSaved ? 'fill-rose-500 text-rose-500' : 'text-white'
                              }`}
                            />
                          </button>
                        )}
                        <div className="absolute bottom-2.5 left-3 right-3 text-white flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold truncate">{prop.title}</h4>
                            <p className="text-[11px] text-slate-200 truncate">{prop.address}</p>
                          </div>
                          <span className="text-sm font-bold text-teal-300 whitespace-nowrap tabular-nums">
                            KSh {Number(prop.mode === 'bnb' ? (prop.nightlyRate || prop.rentMonthly) : prop.rentMonthly || 0).toLocaleString()}
                            <span className="text-[10px] font-normal text-slate-300">
                              {prop.mode === 'bnb' ? '/night' : '/mo'}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="p-3.5 flex items-center justify-between gap-2">
                        {isCommercialProperty(prop) ? (
                          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 min-w-0">
                            <Store className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                            <span className="font-medium truncate">
                              {formatListingPrimarySpec(prop)}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <BedDouble className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                              <span>{prop.bedrooms === 0 ? 'Studio' : `${prop.bedrooms} Bed`}</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Bath className="w-3.5 h-3.5 text-sky-500" />
                              <span>{prop.bathrooms} Bath</span>
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          {onRequestInstantViewing && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRequestInstantViewing(prop);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Instant Tour</span>
                            </button>
                          )}
                          <span className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold">
                            Details →
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain p-4 space-y-5 no-scrollbar bg-transparent pb-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
            Explore Estates
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Compare estate rental rates, utility reliability, and tap any estate to browse live homes.
          </p>
        </div>

        {/* FIND ME A HOME Trigger in Explore Tab */}
        {onOpenFindMeAHome && (
          <button
            type="button"
            onClick={onOpenFindMeAHome}
            className="w-full p-3.5 bg-gradient-to-r from-slate-950 via-slate-900 to-teal-950 text-white rounded-2xl shadow-md border border-teal-500/40 flex items-center justify-between gap-3 text-left transition-all hover:shadow-lg cursor-pointer group active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center shrink-0 border border-teal-500/30">
                <Sparkles className="w-4 h-4 text-teal-300" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-teal-300 block">
                  Find Me A Home
                </span>
                <p className="text-xs text-slate-300 mt-0.5">
                  Match by location, budget & move-in date.
                </p>
              </div>
            </div>
            <span className="w-8 h-8 rounded-full bg-teal-500 text-slate-950 flex items-center justify-center shrink-0 group-hover:translate-x-1 transition-transform">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        )}

        {/* Featured & Promoted Marketplace Spotlight */}
        {featuredSpotlightItems.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-500 shrink-0" />
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                    Featured &amp; Sponsored Listings
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Paid spotlight placements across verified Nairobi listings
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 shrink-0">
                Sponsored
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {featuredSpotlightItems.map(({ campaignId, badgeLabel, property: prop }) => {
                const isSaved = savedPropertyIds.includes(prop.id);
                const price = prop.mode === 'bnb' ? prop.nightlyRate || prop.rentMonthly : prop.rentMonthly;
                return (
                  <div
                    key={campaignId}
                    onClick={() => {
                      void promotionClient.recordAnalyticsEvent({
                        campaignId,
                        listingId: prop.id,
                        eventType: 'LISTING_VIEW',
                        surface: 'FEATURED_CAROUSEL',
                      });
                      onSelectProperty?.(prop);
                    }}
                    className="roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl border-amber-400/50 dark:border-amber-400/30 overflow-hidden cursor-pointer flex flex-col group"
                  >
                    <div className="relative h-36 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={prop.images?.[0]}
                        alt={prop.title}
                        loading="lazy"
                        className="w-full h-full object-cover roomee-card-img-zoom"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                        {badgeLabel}
                      </span>
                      {onToggleFavorite && (
                        <button
                          type="button"
                          onClick={(e) => {
                            if (!isSaved) {
                              void promotionClient.recordAnalyticsEvent({
                                campaignId,
                                listingId: prop.id,
                                eventType: 'FAVORITE_SAVE',
                                surface: 'FEATURED_CAROUSEL',
                              });
                            }
                            onToggleFavorite(prop.id, e);
                          }}
                          aria-label={isSaved ? 'Remove from saved' : 'Save property'}
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Heart className={`w-4 h-4 ${isSaved ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                        </button>
                      )}
                      <div className="absolute bottom-2.5 left-3 right-3 text-white flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold truncate">{prop.title}</h4>
                          <p className="text-[11px] text-slate-200 truncate">{prop.neighborhood}</p>
                        </div>
                        <span className="text-sm font-bold text-teal-300 tabular-nums shrink-0">
                          KSh {Number(price || 0).toLocaleString()}
                          <span className="text-[10px] font-normal text-slate-300">
                            {prop.mode === 'bnb' ? '/night' : '/mo'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Available BNB Listings Showcase */}
        {(() => {
          const listingPool =
            properties.length > 0 ? properties : getCombinedPublicProperties();
          const availableBnbListings = listingPool.filter((p) => {
            if (p.mode !== 'bnb') return false;
            return (
              p.status !== 'reserved' &&
              p.status !== 'occupied' &&
              p.availability_status !== 'RESERVED' &&
              p.availability_status !== 'OCCUPIED' &&
              p.availability_status !== 'OFF_MARKET'
            );
          });

          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                    Available BNB Listings
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Verified short-stay suites ready for nightly booking &amp; self check-in
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#0F766E] dark:text-teal-300 tabular-nums whitespace-nowrap shrink-0 pt-0.5">
                  {availableBnbListings.length} Available
                </span>
              </div>

              {isLoading ? (
                <PropertyListingGridSkeleton count={2} layout="estate-grid" />
              ) : availableBnbListings.length === 0 ? (
                <div className="roomee-glass-card rounded-2xl p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    No BNB listings are currently open
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Set an alert to get notified as soon as a short-stay suite opens up.
                  </p>
                  {onSubscribeAlert && (
                    <button
                      type="button"
                      onClick={() =>
                        onSubscribeAlert({
                          location: 'Westlands',
                          propertyTypes: ['Furnished BNB Studio', '1BR Serviced BNB Loft'],
                        })
                      }
                      className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Alert Me for BNB Stays</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {availableBnbListings.map((bnb) => {
                    const isSaved = savedPropertyIds.includes(bnb.id);
                    const nightlyPrice = Number(bnb.nightlyRate || bnb.rentMonthly || 0);
                    const ratingSummary = ReviewsDb.getBnbRatingSummary(bnb.id);
                    const activePromo = PromotionsDb.getActiveCampaignForProperty(bnb.id);

                    return (
                      <div
                        key={bnb.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectProperty?.(bnb)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectProperty?.(bnb);
                          }
                        }}
                        className="w-full text-left roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between group"
                      >
                        <div className="relative h-40 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <img
                            src={
                              bnb.images?.[0] ||
                              '/src/assets/images/scandi_studio_apartment_1791131381057.jpg'
                            }
                            alt={bnb.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.src =
                                '/src/assets/images/scandi_studio_apartment_1791131381057.jpg';
                            }}
                            className="w-full h-full object-cover roomee-card-img-zoom"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs whitespace-nowrap">
                              {bnb.availableDate || 'Available Tonight'}
                            </span>
                            {activePromo && (
                              <span className="text-[10px] font-extrabold bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap">
                                {activePromo.badgeLabel || 'Sponsored'}
                              </span>
                            )}
                          </div>

                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={(e) => onToggleFavorite(bnb.id, e)}
                              aria-label={isSaved ? 'Remove from saved' : 'Save BNB listing'}
                              className="absolute top-2 right-2 w-9 h-9 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  isSaved ? 'fill-rose-500 text-rose-500' : 'text-white'
                                }`}
                              />
                            </button>
                          )}

                          <div className="absolute bottom-2.5 left-3 right-3 text-white flex items-end justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold leading-snug truncate">
                                {bnb.title}
                              </h4>
                              <p className="text-[11px] text-slate-200 truncate">
                                {bnb.neighborhood} · {bnb.address}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-teal-300 whitespace-nowrap tabular-nums shrink-0">
                              KSh {nightlyPrice.toLocaleString()}
                              <span className="text-[10px] font-normal text-slate-300">
                                /night
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                <span className="inline-flex items-center gap-1 font-medium">
                                  <BedDouble className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                                  <span>{bnb.bedrooms === 0 ? 'Studio' : `${bnb.bedrooms} Bed`}</span>
                                </span>
                                <span aria-hidden="true" className="text-slate-400">·</span>
                                <span className="inline-flex items-center gap-1 font-medium">
                                  <Users className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                  <span>Up to {bnb.maxGuests || 2} guests</span>
                                </span>
                                <span aria-hidden="true" className="text-slate-400">·</span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                  {bnb.instantBook ? 'Instant Book' : 'Self Check-in'}
                                </span>
                              </div>

                              {ratingSummary && ratingSummary.reviewCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                  <span>{ratingSummary.avgRating.toFixed(1)}</span>
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                              {bnb.highlights?.length
                                ? bnb.highlights.slice(0, 2).join(' · ')
                                : bnb.description}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                              {bnb.propertyType || 'Serviced BNB'}
                              {bnb.minNights && bnb.minNights > 1 ? ` · Min ${bnb.minNights} nights` : ''}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (onBookBnb) {
                                    onBookBnb(bnb);
                                  } else {
                                    onSelectProperty?.(bnb);
                                  }
                                }}
                                className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                              >
                                <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                                <span>Book Stay</span>
                              </button>
                              <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                                <span>Details</span>
                                <ArrowRight className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* Commercial Spaces Showcase (Shops · Kiosks · Offices · Shelves) */}
        {(() => {
          const listingPool =
            properties.length > 0 ? properties : getCombinedPublicProperties();
          const allCommercialListings = listingPool.filter((p) => {
            if (!isCommercialProperty(p)) return false;
            return (
              p.status !== 'reserved' &&
              p.status !== 'occupied' &&
              p.availability_status !== 'RESERVED' &&
              p.availability_status !== 'OCCUPIED' &&
              p.availability_status !== 'OFF_MARKET'
            );
          });
          const filteredCommercial =
            commercialFilter === 'all'
              ? allCommercialListings
              : allCommercialListings.filter((p) => getCommercialCategory(p) === commercialFilter);

          const commercialTabs: Array<{ id: 'all' | 'shop' | 'kiosk' | 'office' | 'shelves'; label: string; count: number }> = [
            { id: 'all', label: 'All Commercial', count: allCommercialListings.length },
            {
              id: 'shop',
              label: 'Shops',
              count: allCommercialListings.filter((p) => getCommercialCategory(p) === 'shop').length,
            },
            {
              id: 'kiosk',
              label: 'Kiosks',
              count: allCommercialListings.filter((p) => getCommercialCategory(p) === 'kiosk').length,
            },
            {
              id: 'office',
              label: 'Offices',
              count: allCommercialListings.filter((p) => getCommercialCategory(p) === 'office').length,
            },
            {
              id: 'shelves',
              label: 'Shelves',
              count: allCommercialListings.filter((p) => getCommercialCategory(p) === 'shelves').length,
            },
          ];

          return (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                    <span>Commercial Spaces (Shops · Kiosks · Offices · Shelves)</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    High-footfall retail storefronts, express kiosks, serviced offices, and display shelves across Nairobi
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#0F766E] dark:text-teal-300 tabular-nums whitespace-nowrap shrink-0 pt-0.5">
                  {filteredCommercial.length} Available
                </span>
              </div>

              {/* Commercial Category Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {commercialTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCommercialFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors tabular-nums flex items-center gap-1.5 ${
                      commercialFilter === tab.id
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'roomee-glass-card text-slate-600 dark:text-slate-300 hover:border-teal-400'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] ${
                        commercialFilter === tab.id ? 'text-teal-100' : 'text-slate-400'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  </button>
                ))}
              </div>

              {isLoading ? (
                <PropertyListingGridSkeleton count={2} layout="estate-grid" />
              ) : filteredCommercial.length === 0 ? (
                <div className="roomee-glass-card rounded-2xl p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    No {commercialFilter === 'all' ? 'commercial spaces' : commercialFilter} available right now
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Get notified immediately when new shops, kiosks, offices, or retail shelves are verified.
                  </p>
                  {onSubscribeAlert && (
                    <button
                      type="button"
                      onClick={() =>
                        onSubscribeAlert({
                          location: 'Westlands',
                          propertyTypes: ['Shop', 'Kiosk', 'Office', 'Shelves'],
                        })
                      }
                      className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>Alert Me for Commercial Spaces</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredCommercial.map((comm) => {
                    const isSaved = savedPropertyIds.includes(comm.id);
                    const monthlyPrice = Number(comm.rentMonthly || 0);
                    const activePromo = PromotionsDb.getActiveCampaignForProperty(comm.id);

                    return (
                      <div
                        key={comm.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectProperty?.(comm)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectProperty?.(comm);
                          }
                        }}
                        className="w-full text-left roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between group"
                      >
                        <div className="relative h-40 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <img
                            src={
                              comm.images?.[0] ||
                              'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80'
                            }
                            alt={comm.title}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src =
                                '/src/assets/images/loft_downtown_apartment_1791131368216.jpg';
                            }}
                            className="w-full h-full object-cover roomee-card-img-zoom"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs whitespace-nowrap">
                              {getCommercialShortBadge(comm)} · Vacant Now
                            </span>
                            {activePromo && (
                              <span className="text-[10px] font-extrabold bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full uppercase tracking-wider whitespace-nowrap">
                                {activePromo.badgeLabel || 'Sponsored'}
                              </span>
                            )}
                          </div>

                          {onToggleFavorite && (
                            <button
                              type="button"
                              onClick={(e) => onToggleFavorite(comm.id, e)}
                              aria-label={isSaved ? 'Remove from saved' : 'Save commercial listing'}
                              className="absolute top-2 right-2 w-9 h-9 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  isSaved ? 'fill-rose-500 text-rose-500' : 'text-white'
                                }`}
                              />
                            </button>
                          )}

                          <div className="absolute bottom-2.5 left-3 right-3 text-white flex items-end justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold leading-snug truncate">
                                {comm.title}
                              </h4>
                              <p className="text-[11px] text-slate-200 truncate">
                                {comm.neighborhood} · {comm.address}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-teal-300 whitespace-nowrap tabular-nums shrink-0">
                              KSh {monthlyPrice.toLocaleString()}
                              <span className="text-[10px] font-normal text-slate-300">
                                {getPriceSuffix(comm)}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-200">
                                  <Layers className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                                  <span>{getListingUnitLabel(comm)}</span>
                                </span>
                                <span aria-hidden="true" className="text-slate-400">·</span>
                                <span className="inline-flex items-center gap-1 font-medium">
                                  <Maximize2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                                  <span>{comm.sqft} sq ft</span>
                                </span>
                                {comm.commercialSpecs?.footTraffic && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-400">·</span>
                                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                      {comm.commercialSpecs.footTraffic} Traffic
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                              {comm.commercialSpecs?.targetUse
                                ? `Ideal for ${comm.commercialSpecs.targetUse}`
                                : comm.highlights?.length
                                ? comm.highlights.slice(0, 2).join(' · ')
                                : comm.description}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                              {comm.commercialSpecs?.powerSupply || comm.propertyType || 'Commercial Space'}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {onRequestInstantViewing && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRequestInstantViewing(comm);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                                >
                                  <Eye className="w-3.5 h-3.5 shrink-0" />
                                  <span>Instant Tour</span>
                                </button>
                              )}
                              <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                                <span>Details</span>
                                <ArrowRight className="w-3 h-3" />
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* Neighborhood Cards Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Popular Nairobi Estates
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Tap any estate to view listings
            </span>
          </div>

          {isLoading ? (
            <PropertyListingGridSkeleton count={4} layout="estate-grid" />
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {POPULAR_ESTATES.map((n) => {
              const matchingProps = estateMatchesMap[n.name] || [];
              const liveVacant = matchingProps.filter((p) => p.status === 'vacant_now').length;
              const badgeCount = liveVacant > 0 ? liveVacant : matchingProps.length || n.fallbackVacancies;

              return (
                <button
                  key={n.name}
                  type="button"
                  onClick={() => {
                    setUnitFilter('ALL');
                    setSelectedEstateName(n.name);
                    triggerEstateLoadTransition(240);
                  }}
                  className="w-full text-left roomee-glass-card roomee-glass-card-hover roomee-listing-card-hover rounded-2xl overflow-hidden flex flex-col cursor-pointer group"
                >
                  <div className="relative h-32 w-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={n.image}
                      alt={n.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src =
                          '/src/assets/images/scandi_studio_apartment_1791131381057.jpg';
                      }}
                      className="w-full h-full object-cover roomee-card-img-zoom"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/85 via-slate-900/25 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-white">
                      <div className="min-w-0">
                        <h4 className="text-base font-semibold leading-tight truncate">
                          {n.name}
                        </h4>
                        <span className="text-xs text-slate-200 font-normal block truncate">
                          {n.type}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium bg-emerald-600 text-white px-2.5 py-0.5 rounded-full shrink-0">
                        {badgeCount} Vacant Now
                      </span>
                    </div>
                  </div>

                  {/* Metrics grid */}
                  <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between w-full">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2.5 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-xl">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">
                          Avg 1 Bedroom
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {n.avgRent1Bed}/mo
                        </span>
                      </div>

                      <div className="p-2.5 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-xl">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium">
                          Avg Studio
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                          {n.avgStudio}/mo
                        </span>
                      </div>

                      <div className="p-2.5 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-xl flex items-center gap-2">
                        <Droplet className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                            Water & Power
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs truncate block">
                            {n.waterReliability}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 bg-white/60 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 rounded-xl flex items-center gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                            Safety Score
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs block">
                            {n.safetyRating}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1 flex items-center justify-between text-xs font-semibold text-teal-700 dark:text-teal-400">
                      <span>
                        {matchingProps.length > 0
                          ? `Browse ${matchingProps.length} verified home${matchingProps.length === 1 ? '' : 's'} in ${n.name}`
                          : `Explore ${n.name} availability`}
                      </span>
                      <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          )}
        </div>
      </div>
    </div>
  );
};
