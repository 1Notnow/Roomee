import React, { useMemo, useState } from 'react';
import { Property } from '../../types/index.ts';
import { FilterCriteria, DEFAULT_FILTERS } from './FilterModal.tsx';
import { SavedSearchesDb, SavedSearchRecord } from '../../data/savedSearchesDb.ts';
import { authClient } from '../../services/authClient.ts';
import { BnbPriceRangeControl } from './BnbPriceRangeControl.tsx';
import { BNB_AMENITY_NAMES, matchesBnbAmenity } from './BnbAmenitiesFilter.tsx';
import {
  Search,
  X,
  RotateCcw,
  MapPin,
  Check,
  ShieldCheck,
  Bell,
  SlidersHorizontal,
  PanelLeftClose,
  Mail,
  BellRing,
} from 'lucide-react';

export const SIDEBAR_AMENITIES = [
  'Parking',
  'Water',
  'Wi-Fi',
  'Security',
  'CCTV',
  'Balcony',
  'Lift',
  'Generator',
  'Borehole',
  'Gym',
  'Swimming Pool',
] as const;

export const COMMERCIAL_AMENITIES = [
  '3-Phase Power',
  'Street Frontage',
  'High Foot Traffic',
  'Display Shelves',
  'CCTV',
  'Security',
  'Backup Generator',
  'Wi-Fi',
  'Water',
  'Parking',
  'Storage Room',
  'Permit Ready',
] as const;

export const SIDEBAR_PROPERTY_TYPES = [
  'Single Room',
  'Bedsitter',
  'Studio',
  'Apartment',
  'Maisonette',
  'House',
  'Villa',
] as const;

export const COMMERCIAL_PROPERTY_TYPES = [
  'Shop',
  'Kiosk',
  'Office',
  'Shelves',
] as const;

export const RADIUS_STEPS: FilterCriteria['distance'][] = [
  '1 km',
  '3 km',
  '5 km',
  '10 km',
  '20 km',
];

export const BUDGET_PRESETS: Array<{
  label: string;
  min: number;
  max: number;
}> = [
  { label: 'Any', min: 0, max: 200000 },
  { label: 'Under 15K', min: 0, max: 15000 },
  { label: '15K – 30K', min: 15000, max: 30000 },
  { label: '30K – 60K', min: 30000, max: 60000 },
  { label: '60K – 100K', min: 60000, max: 100000 },
  { label: '100K+', min: 100000, max: 200000 },
];

export const BNB_BUDGET_PRESETS: Array<{
  label: string;
  min: number;
  max: number;
}> = [
  { label: 'Any', min: 0, max: 200000 },
  { label: 'Under 5K', min: 0, max: 5000 },
  { label: '5K – 8K', min: 5000, max: 8000 },
  { label: '8K – 12K', min: 8000, max: 12000 },
  { label: '12K – 20K', min: 12000, max: 20000 },
  { label: '20K+', min: 20000, max: 200000 },
];

export const COMMERCIAL_BUDGET_PRESETS: Array<{
  label: string;
  min: number;
  max: number;
}> = [
  { label: 'Any', min: 0, max: 200000 },
  { label: 'Under 10K', min: 0, max: 10000 },
  { label: '10K – 25K', min: 10000, max: 25000 },
  { label: '25K – 60K', min: 25000, max: 60000 },
  { label: '60K – 120K', min: 60000, max: 120000 },
  { label: '120K+', min: 120000, max: 200000 },
];

export function matchesAmenityFilter(property: Property, reqAmenity: string): boolean {
  const rLower = reqAmenity.toLowerCase();
  if (rLower === 'water') {
    return property.amenities.some((a) => a.toLowerCase().includes('water'));
  }
  if (rLower === 'cctv') {
    return property.amenities.some((a) => a.toLowerCase().includes('cctv'));
  }
  if (rLower === 'lift') {
    return property.amenities.some((a) => {
      const aLower = a.toLowerCase();
      return aLower.includes('lift') || aLower.includes('elevator');
    });
  }
  if (rLower === 'borehole') {
    return property.amenities.some((a) => a.toLowerCase().includes('borehole'));
  }
  if (rLower === '3-phase power' || rLower === 'street frontage' || rLower === 'high foot traffic' || rLower === 'display shelves' || rLower === 'storage room' || rLower === 'permit ready') {
    return property.amenities.some((a) => a.toLowerCase().includes(rLower) || rLower.includes(a.toLowerCase()));
  }
  return matchesBnbAmenity(property, reqAmenity);
}

export function countActiveSidebarFilters(filters: FilterCriteria, searchQuery: string): number {
  let count = 0;
  if (searchQuery.trim().length > 0) count += 1;
  if (filters.minPrice > 0 || filters.maxPrice < 200000) count += 1;
  if (filters.distance !== DEFAULT_FILTERS.distance) count += 1;
  if (filters.amenities.length > 0) count += filters.amenities.length;
  if (filters.propertyTypes.length > 0) count += filters.propertyTypes.length;
  if (filters.bedrooms !== 'Any') count += 1;
  if (filters.verifiedOnly) count += 1;
  return count;
}

interface HunterFilterSidebarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  filters: FilterCriteria;
  onChangeFilters: (next: FilterCriteria) => void;
  currentLocation: string;
  onOpenLocationModal: () => void;
  allProperties: Property[];
  matchingCount: number;
  isOpen: boolean;
  onClose: () => void;
  onOpenAlertModal?: (initialValues: Partial<SavedSearchRecord>) => void;
}

export const HunterFilterSidebar: React.FC<HunterFilterSidebarProps> = ({
  searchQuery,
  onSearchChange,
  filters,
  onChangeFilters,
  currentLocation,
  onOpenLocationModal,
  allProperties,
  matchingCount,
  isOpen,
  onClose,
  onOpenAlertModal,
}) => {
  const [alertSaved, setAlertSaved] = useState(false);
  const [sidebarEmailOn, setSidebarEmailOn] = useState(true);
  const [sidebarPushOn, setSidebarPushOn] = useState(true);

  const activeFilterCount = useMemo(
    () => countActiveSidebarFilters(filters, searchQuery),
    [filters, searchQuery]
  );

  const displayedAmenities = useMemo(
    () =>
      filters.listingPurpose === 'BNB'
        ? BNB_AMENITY_NAMES
        : filters.listingPurpose === 'Commercial'
        ? [...COMMERCIAL_AMENITIES]
        : [...SIDEBAR_AMENITIES],
    [filters.listingPurpose]
  );

  // Per-amenity inventory count across active listing mode properties
  const amenityCounts = useMemo(() => {
    const modeScopedProps =
      filters.listingPurpose === 'BNB'
        ? allProperties.filter((p) => p.mode === 'bnb')
        : filters.listingPurpose === 'Buy'
        ? allProperties.filter((p) => p.mode === 'buy' || p.rentMonthly >= 500000)
        : filters.listingPurpose === 'Commercial'
        ? allProperties.filter((p) => p.mode === 'commercial')
        : allProperties.filter((p) => p.mode !== 'bnb' && p.mode !== 'buy' && p.mode !== 'commercial');

    const counts: Record<string, number> = {};
    for (const amenity of displayedAmenities) {
      counts[amenity] = modeScopedProps.filter((p) => matchesAmenityFilter(p, amenity)).length;
    }
    return counts;
  }, [allProperties, displayedAmenities, filters.listingPurpose]);

  const radiusIndex = Math.max(0, RADIUS_STEPS.indexOf(filters.distance));

  const toggleAmenity = (amenity: string) => {
    const nextAmenities = filters.amenities.includes(amenity)
      ? filters.amenities.filter((a) => a !== amenity)
      : [...filters.amenities, amenity];
    onChangeFilters({ ...filters, amenities: nextAmenities });
  };

  const togglePropertyType = (type: string) => {
    const nextTypes = filters.propertyTypes.includes(type)
      ? filters.propertyTypes.filter((t) => t !== type)
      : [...filters.propertyTypes, type];
    onChangeFilters({ ...filters, propertyTypes: nextTypes });
  };

  const handleMinPriceChange = (raw: string) => {
    const parsed = raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
    const boundedMin = parsed > filters.maxPrice && filters.maxPrice < 200000
      ? filters.maxPrice
      : parsed;
    onChangeFilters({ ...filters, minPrice: boundedMin });
  };

  const handleMaxPriceChange = (raw: string) => {
    const parsed = raw ? Math.max(5000, parseInt(raw, 10) || 200000) : 200000;
    const boundedMax = Math.min(200000, Math.max(parsed, filters.minPrice));
    onChangeFilters({ ...filters, maxPrice: boundedMax });
  };

  const handleResetAll = () => {
    onChangeFilters({
      ...DEFAULT_FILTERS,
      listingPurpose: filters.listingPurpose,
    });
    onSearchChange('');
  };

  const buildAlertInitialValues = (): Partial<SavedSearchRecord> => {
    const hood = searchQuery.trim() || currentLocation.split(',')[0]?.trim() || 'Westlands';
    const mappedTypes =
      filters.listingPurpose === 'BNB'
        ? ['BNB / Short Stay']
        : filters.listingPurpose === 'Commercial'
        ? filters.propertyTypes.length > 0
          ? filters.propertyTypes
          : ['Shop', 'Kiosk', 'Office', 'Shelves']
        : filters.propertyTypes.length > 0
        ? filters.propertyTypes
        : ['1 Bedroom Apartment'];
    return {
      location: hood,
      neighborhoods: [hood],
      minBudget: filters.minPrice,
      maxBudget: filters.maxPrice,
      propertyTypes: mappedTypes,
      bedrooms:
        filters.bedrooms === 'Any'
          ? 'Any'
          : filters.bedrooms === '5+'
          ? '4+'
          : (filters.bedrooms as '1' | '2' | '3' | '4+'),
      amenities: filters.amenities,
      availabilityRequirement: filters.availability.includes('Vacant Now') ? 'VACANT_NOW' : 'ANY',
      channels: {
        email: sidebarEmailOn,
        push: sidebarPushOn,
      },
      subscriberEmail: authClient.getStoredUser()?.email,
    };
  };

  const handleSaveAlert = () => {
    const initial = buildAlertInitialValues();
    if (sidebarEmailOn && !initial.subscriberEmail && onOpenAlertModal) {
      onOpenAlertModal(initial);
      return;
    }
    SavedSearchesDb.create({
      location: initial.location || 'Nairobi',
      neighborhoods: initial.neighborhoods,
      minBudget: initial.minBudget ?? filters.minPrice,
      maxBudget: initial.maxBudget ?? filters.maxPrice,
      propertyTypes: initial.propertyTypes,
      bedrooms: initial.bedrooms,
      amenities: initial.amenities,
      availabilityRequirement: initial.availabilityRequirement,
      channels: { email: sidebarEmailOn, push: sidebarPushOn },
      subscriberEmail: initial.subscriberEmail,
      alertsEnabled: true,
    });
    setAlertSaved(true);
    setTimeout(() => setAlertSaved(false), 3000);
  };

  if (!isOpen) return null;

  const shortLocation = currentLocation.split(',')[0] || 'Nairobi';
  const budgetLabel =
    filters.minPrice === 0 && filters.maxPrice >= 200000
      ? 'Any budget'
      : filters.maxPrice >= 200000
      ? `KSh ${filters.minPrice.toLocaleString()}+`
      : `KSh ${filters.minPrice.toLocaleString()} – ${filters.maxPrice.toLocaleString()}`;

  const sidebarContent = (
    <aside
      aria-label="Property search and filters"
      className="flex flex-col h-full w-full bg-white/85 dark:bg-[#0B1220]/88 backdrop-blur-xl text-slate-900 dark:text-slate-100 border-r border-slate-200/80 dark:border-white/12 select-text"
    >
      {/* Sidebar Header */}
      <div className="px-4 py-3.5 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Search &amp; Filters
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {matchingCount} of {allProperties.length} properties match
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleResetAll}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors flex items-center gap-1 cursor-pointer"
              title="Reset all filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title="Hide filter sidebar"
            aria-label="Hide filter sidebar"
          >
            <PanelLeftClose className="hidden lg:block w-4 h-4" />
            <X className="lg:hidden w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Filter Controls */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5 divide-y divide-slate-100 dark:divide-slate-800/80 no-scrollbar">
        {/* 1. Keyword Search & Target Neighborhood */}
        <section className="space-y-2.5">
          <label
            htmlFor="sidebar-keyword-search"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Search Estate or Landmark
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="sidebar-keyword-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Westlands, Kilimani, Rhapta..."
              className="w-full pl-9 pr-8 py-2.5 text-xs roomee-glass-input rounded-xl"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search text"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 min-w-0 text-xs text-slate-600 dark:text-slate-400">
              <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
              <span className="truncate font-medium">{currentLocation}</span>
            </div>
            <button
              type="button"
              onClick={onOpenLocationModal}
              className="text-xs font-semibold text-[#0F766E] dark:text-teal-300 hover:underline shrink-0 cursor-pointer"
            >
              Change area
            </button>
          </div>
        </section>

        {/* 2. Price Range */}
        <section className="pt-4 space-y-3">
          {filters.listingPurpose === 'BNB' ? (
            <BnbPriceRangeControl
              minPrice={filters.minPrice}
              maxPrice={filters.maxPrice}
              onChange={(minPrice, maxPrice) =>
                onChangeFilters({ ...filters, minPrice, maxPrice })
              }
              matchingCount={matchingCount}
              compact
            />
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Price Range (Monthly)
                </h3>
                <span className="text-xs font-semibold text-[#0F766E] dark:text-teal-300 tabular-nums">
                  {budgetLabel}
                </span>
              </div>

              {/* Min / Max Numeric Inputs */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="sidebar-min-price"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Min (KSh)
                  </label>
                  <input
                    id="sidebar-min-price"
                    type="number"
                    min={0}
                    step={1000}
                    value={filters.minPrice === 0 ? '' : filters.minPrice}
                    onChange={(e) => handleMinPriceChange(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 roomee-glass-input rounded-xl text-xs font-semibold tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sidebar-max-price"
                    className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                  >
                    Max (KSh)
                  </label>
                  <input
                    id="sidebar-max-price"
                    type="number"
                    min={5000}
                    step={5000}
                    value={filters.maxPrice >= 200000 ? '' : filters.maxPrice}
                    onChange={(e) => handleMaxPriceChange(e.target.value)}
                    placeholder="200,000+"
                    className="w-full px-3 py-2 roomee-glass-input rounded-xl text-xs font-semibold tabular-nums"
                  />
                </div>
              </div>

              {/* Interactive Max Budget Slider */}
              <div className="space-y-1">
                <input
                  type="range"
                  aria-label="Maximum monthly rent slider"
                  min={5000}
                  max={200000}
                  step={5000}
                  value={filters.maxPrice}
                  onChange={(e) => handleMaxPriceChange(e.target.value)}
                  className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#0F766E]"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>5,000</span>
                  <span>100,000</span>
                  <span>200,000+</span>
                </div>
              </div>

              {/* Quick Budget Presets */}
              <div className="grid grid-cols-3 gap-1.5">
                {(filters.listingPurpose === 'Commercial'
                  ? COMMERCIAL_BUDGET_PRESETS
                  : BUDGET_PRESETS
                ).map((preset) => {
                  const isSelected =
                    filters.minPrice === preset.min && filters.maxPrice === preset.max;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          minPrice: preset.min,
                          maxPrice: preset.max,
                        })
                      }
                      className={`min-h-[34px] px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer tabular-nums truncate ${
                        isSelected
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* 3. Location Radius */}
        <section className="pt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Location Radius
            </h3>
            <span className="text-xs font-semibold text-[#0F766E] dark:text-teal-300 tabular-nums">
              Within {filters.distance} of {shortLocation}
            </span>
          </div>

          <input
            type="range"
            aria-label="Location radius in kilometers"
            min={0}
            max={RADIUS_STEPS.length - 1}
            step={1}
            value={radiusIndex}
            onChange={(e) => {
              const idx = parseInt(e.target.value, 10);
              const nextDist = RADIUS_STEPS[idx] || '10 km';
              onChangeFilters({ ...filters, distance: nextDist });
            }}
            className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#0F766E]"
          />

          <div className="grid grid-cols-5 gap-1.5">
            {RADIUS_STEPS.map((dist) => {
              const isSelected = filters.distance === dist;
              return (
                <button
                  key={dist}
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, distance: dist })}
                  className={`min-h-[36px] py-1.5 px-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer tabular-nums ${
                    isSelected
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {dist}
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Amenity Types */}
        <section className="pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {filters.listingPurpose === 'BNB'
                ? 'BNB Amenities'
                : filters.listingPurpose === 'Commercial'
                ? 'Commercial Features'
                : 'Amenity Types'}
            </h3>
            {filters.amenities.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, amenities: [] })}
                className="text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:underline cursor-pointer"
              >
                Clear ({filters.amenities.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {displayedAmenities.map((amenity) => {
              const isSelected = filters.amenities.includes(amenity);
              const count = amenityCounts[amenity] ?? 0;
              return (
                <button
                  key={amenity}
                  type="button"
                  onClick={() => toggleAmenity(amenity)}
                  aria-pressed={isSelected}
                  className={`min-h-[38px] px-2.5 py-2 rounded-xl border text-left transition-colors flex items-center justify-between gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-teal-50 dark:bg-teal-950/60 border-[#0F766E] dark:border-teal-500 text-[#0F766E] dark:text-teal-200 font-semibold'
                      : 'bg-white dark:bg-[#0B1220]/70 hover:bg-slate-50 dark:hover:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0 text-xs">
                    <span
                      className={`w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span className="truncate">{amenity}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 5. Bedrooms & Property Type */}
        <section className="pt-4 space-y-3">
          {filters.listingPurpose !== 'Commercial' && (
            <div>
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                Bedrooms
              </h3>
              <div className="grid grid-cols-6 gap-1">
                {(['Any', '1', '2', '3', '4', '5+'] as const).map((bed) => {
                  const isSelected = filters.bedrooms === bed;
                  return (
                    <button
                      key={bed}
                      type="button"
                      onClick={() => onChangeFilters({ ...filters, bedrooms: bed })}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                        isSelected
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {bed}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {filters.listingPurpose === 'Commercial' ? 'Commercial Space Type' : 'Property Type'}
              </h3>
              {filters.propertyTypes.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ ...filters, propertyTypes: [] })}
                  className="text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(filters.listingPurpose === 'Commercial'
                ? COMMERCIAL_PROPERTY_TYPES
                : SIDEBAR_PROPERTY_TYPES
              ).map((type) => {
                const isSelected = filters.propertyTypes.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => togglePropertyType(type)}
                    className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0F766E] text-white border-[#0F766E] font-semibold'
                        : 'bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. Verified Only & Smart Alert */}
        <section className="pt-4 pb-2 space-y-2.5">
          <button
            type="button"
            onClick={() =>
              onChangeFilters({ ...filters, verifiedOnly: !filters.verifiedOnly })
            }
            role="switch"
            aria-checked={filters.verifiedOnly}
            className={`w-full p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
              filters.verifiedOnly
                ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-500 text-slate-900 dark:text-white'
                : 'bg-slate-50 dark:bg-[#0B1220]/70 hover:bg-slate-100 dark:hover:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
            }`}
          >
            <div className="flex items-center gap-2.5 text-left min-w-0">
              <ShieldCheck
                className={`w-4 h-4 shrink-0 ${
                  filters.verifiedOnly
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <span className="block text-xs font-semibold truncate">
                  Verified properties only
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Pre-inspected units &amp; landlord titles
                </span>
              </div>
            </div>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                filters.verifiedOnly
                  ? 'bg-emerald-600 justify-end'
                  : 'bg-slate-300 dark:bg-slate-600 justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>

          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1220]/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Notify me on new matches
              </span>
              {onOpenAlertModal && (
                <button
                  type="button"
                  onClick={() => onOpenAlertModal(buildAlertInitialValues())}
                  className="text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:underline cursor-pointer"
                >
                  Customize
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={sidebarEmailOn}
                onClick={() =>
                  setSidebarEmailOn((v) => (!v ? true : sidebarPushOn ? false : true))
                }
                className={`min-h-[34px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  sidebarEmailOn
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </button>

              <button
                type="button"
                aria-pressed={sidebarPushOn}
                onClick={() =>
                  setSidebarPushOn((v) => (!v ? true : sidebarEmailOn ? false : true))
                }
                className={`min-h-[34px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  sidebarPushOn
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <BellRing className="w-3.5 h-3.5" />
                <span>Push</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveAlert}
              className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-teal-400" />
              <span>Save search alert</span>
            </button>

            {alertSaved && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Subscribed for {shortLocation} listings.</span>
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Mobile Footer CTA */}
      <div className="lg:hidden p-3 border-t border-slate-200/70 dark:border-white/10 bg-white/85 dark:bg-[#0B1220]/90 backdrop-blur-md flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleResetAll}
          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer tabular-nums"
        >
          View {matchingCount} Properties
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Collapsible Left Sidebar */}
      <div className="hidden lg:flex lg:w-[300px] xl:w-[320px] shrink-0 h-full min-h-0">
        {sidebarContent}
      </div>

      {/* Mobile / Tablet Slide-Over Drawer */}
      <div className="lg:hidden fixed inset-0 z-50 flex animate-fade-in">
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
        <div className="relative z-10 w-full max-w-xs sm:max-w-sm h-full shadow-2xl animate-scale-in">
          {sidebarContent}
        </div>
      </div>
    </>
  );
};
