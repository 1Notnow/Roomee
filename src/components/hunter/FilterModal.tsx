import React, { useState, useMemo } from 'react';
import { Property } from '../../types/index.ts';
import { X, RotateCcw, Check, ShieldCheck, ChevronDown, Bell } from 'lucide-react';
import { SavedSearchesDb } from '../../data/savedSearchesDb.ts';
import { BnbPriceRangeControl } from './BnbPriceRangeControl.tsx';
import { BnbAmenitiesFilter } from './BnbAmenitiesFilter.tsx';
import { matchesAmenityFilter } from './HunterFilterSidebar.tsx';

export interface FilterCriteria {
  listingPurpose: 'Rent' | 'Buy' | 'BNB' | 'Commercial';
  propertyTypes: string[];
  minPrice: number;
  maxPrice: number;
  bedrooms: 'Any' | '1' | '2' | '3' | '4' | '5+';
  bathrooms: 'Any' | '1' | '2' | '3+';
  distance: '1 km' | '3 km' | '5 km' | '10 km' | '20 km';
  availability: string[];
  amenities: string[];
  verifiedOnly: boolean;
}

export const DEFAULT_FILTERS: FilterCriteria = {
  listingPurpose: 'Rent',
  propertyTypes: [],
  minPrice: 0,
  maxPrice: 200000,
  bedrooms: 'Any',
  bathrooms: 'Any',
  distance: '10 km',
  availability: ['Vacant Now'],
  amenities: [],
  verifiedOnly: false,
};

interface FilterModalProps {
  currentFilters: FilterCriteria;
  allProperties: Property[];
  onApplyFilters: (filters: FilterCriteria) => void;
  onClose: () => void;
}

export const FilterModal: React.FC<FilterModalProps> = ({
  currentFilters,
  allProperties,
  onApplyFilters,
  onClose,
}) => {
  const [filters, setFilters] = useState<FilterCriteria>(currentFilters);
  const [savedAlertToast, setSavedAlertToast] = useState<boolean>(false);

  const handleSaveAsAlert = () => {
    SavedSearchesDb.create({
      location: 'Nairobi',
      minBudget: filters.minPrice,
      maxBudget: filters.maxPrice,
      propertyTypes: filters.propertyTypes,
      bedrooms: filters.bedrooms === 'Any' ? 'Any' : (filters.bedrooms === '5+' ? '4+' : filters.bedrooms as any),
      amenities: filters.amenities,
      availabilityRequirement: filters.availability.includes('Vacant Now') ? 'VACANT_NOW' : 'ANY',
      alertsEnabled: true
    });
    setSavedAlertToast(true);
    setTimeout(() => setSavedAlertToast(false), 2500);
  };

  const commercialTypesList = ['Shop', 'Kiosk', 'Office', 'Shelves'];
  const propertyTypesList =
    filters.listingPurpose === 'Commercial'
      ? commercialTypesList
      : [
          'Single Room',
          'Bedsitter',
          'Studio',
          'Apartment',
          'Maisonette',
          'House',
          'Villa',
          'Hostel',
          'Land',
        ];

  const commercialAmenitiesList = [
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
  ];

  // Amenities requested by user
  const amenitiesList =
    filters.listingPurpose === 'Commercial'
      ? commercialAmenitiesList
      : [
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
        ];

  // Toggle Property Type multi-select
  const togglePropertyType = (type: string) => {
    setFilters((prev) => ({
      ...prev,
      propertyTypes: prev.propertyTypes.includes(type)
        ? prev.propertyTypes.filter((t) => t !== type)
        : [...prev.propertyTypes, type],
    }));
  };

  // Toggle Availability
  const toggleAvailability = (item: string) => {
    setFilters((prev) => ({
      ...prev,
      availability: prev.availability.includes(item)
        ? prev.availability.filter((a) => a !== item)
        : [...prev.availability, item],
    }));
  };

  // Toggle Amenity
  const toggleAmenity = (item: string) => {
    setFilters((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(item)
        ? prev.amenities.filter((a) => a !== item)
        : [...prev.amenities, item],
    }));
  };

  // Calculate matching properties count dynamically
  const matchingCount = useMemo(() => {
    return allProperties.filter((p) => {
      // Listing Purpose
      if (filters.listingPurpose === 'BNB') {
        if (p.mode !== 'bnb') return false;
      } else if (filters.listingPurpose === 'Buy') {
        if (p.mode !== 'buy' && p.rentMonthly < 500000) return false;
      } else if (filters.listingPurpose === 'Commercial') {
        if (p.mode !== 'commercial') return false;
      } else {
        if (p.mode === 'bnb' || p.mode === 'buy' || p.mode === 'commercial') return false;
      }

      // Min & Max Price
      const effectiveRate = p.mode === 'bnb' ? (p.nightlyRate || p.rentMonthly) : p.rentMonthly;
      if (filters.minPrice > 0 && effectiveRate < filters.minPrice) return false;
      if (filters.maxPrice < 200000 && effectiveRate > filters.maxPrice) return false;

      // Property Type
      if (filters.propertyTypes.length > 0) {
        const pType = (p.propertyType || '').toLowerCase();
        const cCat = (p.commercialCategory || '').toLowerCase();
        const matchesType = filters.propertyTypes.some((t) => {
          const target = t.toLowerCase();
          return pType.includes(target) || (cCat && cCat === target);
        });
        if (!matchesType) return false;
      }

      // Bedrooms (residential modes only)
      if (filters.listingPurpose !== 'Commercial' && filters.bedrooms !== 'Any') {
        if (filters.bedrooms === '5+') {
          if (p.bedrooms < 5) return false;
        } else {
          const targetBed = parseInt(filters.bedrooms, 10);
          if (p.bedrooms !== targetBed) return false;
        }
      }

      // Bathrooms
      if (filters.bathrooms !== 'Any') {
        if (filters.bathrooms === '3+') {
          if (p.bathrooms < 3) return false;
        } else {
          const targetBath = parseInt(filters.bathrooms, 10);
          if (Math.floor(p.bathrooms) !== targetBath) return false;
        }
      }

      // Distance
      const maxDistKm = parseInt(filters.distance.replace(' km', ''), 10);
      const propDist = p.distanceKm || (p.distanceMiles ? p.distanceMiles * 1.6 : 0.8);
      if (propDist > maxDistKm) return false;

      // Amenities
      if (filters.amenities.length > 0) {
        const hasAllAmenities = filters.amenities.every((req) =>
          matchesAmenityFilter(p, req)
        );
        if (!hasAllAmenities) return false;
      }

      // Verification
      if (filters.verifiedOnly && !p.isVerified) return false;

      return true;
    }).length;
  }, [allProperties, filters]);

  const handleReset = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleApply = () => {
    onApplyFilters(filters);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center animate-fade-in select-none">
      {/* Mobile Bottom-Sheet Container */}
      <div className="w-full max-w-lg bg-white rounded-t-3xl shadow-2xl flex flex-col max-h-[92vh] animate-slide-up border-t border-slate-200">
        {/* Pull handle */}
        <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 mb-1" />

        {/* Title & Close Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 shrink-0">
          <h2 className="text-xl font-bold text-slate-900">
            Filters
          </h2>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Filters Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-xs text-slate-800 no-scrollbar">
          {/* 1. LISTING PURPOSE */}
          <div>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Listing Purpose
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['Rent', 'Buy', 'BNB', 'Commercial'] as const).map((purpose) => {
                const isSelected = filters.listingPurpose === purpose;
                return (
                  <button
                    key={purpose}
                    type="button"
                    onClick={() =>
                      setFilters({
                        ...filters,
                        listingPurpose: purpose,
                        propertyTypes: [],
                        ...(purpose === 'Commercial'
                          ? { bedrooms: 'Any', bathrooms: 'Any', amenities: [] }
                          : {}),
                      })
                    }
                    className={`py-2.5 rounded-xl font-bold text-xs text-center border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    {purpose}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. PROPERTY TYPE */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {filters.listingPurpose === 'Commercial' ? 'Commercial Space Type' : 'Property Type'}
              </h3>
              {filters.propertyTypes.length > 0 && (
                <span className="text-[10px] font-bold text-sky-600">
                  {filters.propertyTypes.length} selected
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {propertyTypesList.map((type) => {
                const isSelected = filters.propertyTypes.includes(type);
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => togglePropertyType(type)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    <span>{type}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. BUDGET (Monthly Rent or BNB Nightly Rate) */}
          {filters.listingPurpose === 'BNB' ? (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <BnbPriceRangeControl
                minPrice={filters.minPrice}
                maxPrice={filters.maxPrice}
                onChange={(minPrice, maxPrice) =>
                  setFilters((prev) => ({ ...prev, minPrice, maxPrice }))
                }
                matchingCount={matchingCount}
              />
            </div>
          ) : (
            <div>
              <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
                Monthly Budget
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] font-semibold text-slate-500 block mb-1">
                    Min Price
                  </span>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">
                      KSh
                    </span>
                    <input
                      type="number"
                      step="1000"
                      min="0"
                      value={filters.minPrice === 0 ? '' : filters.minPrice}
                      onChange={(e) =>
                        setFilters({
                          ...filters,
                          minPrice: e.target.value ? parseInt(e.target.value, 10) : 0,
                        })
                      }
                      placeholder="0"
                      className="w-full pl-11 pr-3 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-900 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-semibold text-slate-500 block mb-1">
                    Max Price
                  </span>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400">
                      KSh
                    </span>
                    <input
                      type="number"
                      step="5000"
                      min="5000"
                      value={filters.maxPrice >= 200000 ? '' : filters.maxPrice}
                      onChange={(e) =>
                        setFilters({
                          ...filters,
                          maxPrice: e.target.value ? parseInt(e.target.value, 10) : 200000,
                        })
                      }
                      placeholder="Any (200k+)"
                      className="w-full pl-11 pr-3 py-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-900 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center gap-1.5 mt-2 overflow-x-auto no-scrollbar pb-1">
                {(filters.listingPurpose === 'Commercial'
                  ? [
                      { label: 'Under 10K', min: 0, max: 10000 },
                      { label: '10K - 25K', min: 10000, max: 25000 },
                      { label: '25K - 60K', min: 25000, max: 60000 },
                      { label: '60K - 120K', min: 60000, max: 120000 },
                      { label: '120K+', min: 120000, max: 200000 },
                    ]
                  : [
                      { label: 'Under 15K', min: 0, max: 15000 },
                      { label: '15K - 30K', min: 15000, max: 30000 },
                      { label: '30K - 60K', min: 30000, max: 60000 },
                      { label: '60K - 100K', min: 60000, max: 100000 },
                      { label: '100K+', min: 100000, max: 200000 },
                    ]
                ).map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setFilters({
                        ...filters,
                        minPrice: p.min || 0,
                        maxPrice: p.max || 200000,
                      })
                    }
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-[10px] font-semibold text-slate-700 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4. BEDROOMS & 5. BATHROOMS (Hidden for Commercial Spaces) */}
          {filters.listingPurpose !== 'Commercial' && (
            <>
              <div>
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
                  Bedrooms
                </h3>
                <div className="grid grid-cols-6 gap-1.5">
                  {(['Any', '1', '2', '3', '4', '5+'] as const).map((bed) => {
                    const isSelected = filters.bedrooms === bed;
                    return (
                      <button
                        key={bed}
                        type="button"
                        onClick={() => setFilters({ ...filters, bedrooms: bed })}
                        className={`py-2 rounded-xl text-center font-bold text-xs border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {bed}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
                  Bathrooms
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {(['Any', '1', '2', '3+'] as const).map((bath) => {
                    const isSelected = filters.bathrooms === bath;
                    return (
                      <button
                        key={bath}
                        type="button"
                        onClick={() => setFilters({ ...filters, bathrooms: bath })}
                        className={`py-2 rounded-xl text-center font-bold text-xs border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {bath}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* 6. DISTANCE */}
          <div>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Distance
            </h3>
            <div className="grid grid-cols-5 gap-1.5">
              {(['1 km', '3 km', '5 km', '10 km', '20 km'] as const).map((dist) => {
                const isSelected = filters.distance === dist;
                return (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setFilters({ ...filters, distance: dist })}
                    className={`py-2 rounded-xl text-center font-bold text-xs border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {dist}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7. AVAILABILITY */}
          <div>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Availability
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {['Vacant Now', 'Available Soon'].map((avail) => {
                const isSelected = filters.availability.includes(avail);
                return (
                  <button
                    key={avail}
                    type="button"
                    onClick={() => toggleAvailability(avail)}
                    className={`py-2.5 px-3 rounded-xl font-bold text-xs border flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={avail === 'Vacant Now' ? 'text-emerald-500' : 'text-amber-500'}>
                        ●
                      </span>
                      <span>{avail}</span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8. AMENITIES */}
          {filters.listingPurpose === 'BNB' ? (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <BnbAmenitiesFilter
                selectedAmenities={filters.amenities}
                onChange={(nextAmenities) =>
                  setFilters((prev) => ({ ...prev, amenities: nextAmenities }))
                }
                bnbProperties={allProperties.filter((p) => p.mode === 'bnb')}
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Amenities
                </h3>
                {filters.amenities.length > 0 && (
                  <span className="text-[10px] font-bold text-sky-600">
                    {filters.amenities.length} selected
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {amenitiesList.map((amenity) => {
                  const isSelected = filters.amenities.includes(amenity);
                  return (
                    <button
                      key={amenity}
                      type="button"
                      onClick={() => toggleAmenity(amenity)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      <span>{amenity}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 9. VERIFICATION */}
          <div>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Verification
            </h3>

            <button
              type="button"
              onClick={() =>
                setFilters({ ...filters, verifiedOnly: !filters.verifiedOnly })
              }
              className={`w-full p-3.5 rounded-2xl border flex items-center justify-between transition-all cursor-pointer ${
                filters.verifiedOnly
                  ? 'border-emerald-500 bg-emerald-50/70 text-slate-900'
                  : 'border-slate-200 hover:border-slate-300 bg-white text-slate-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    filters.verifiedOnly
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <span className="text-xs font-bold block">
                    Verified properties only
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Physical inspections, landlord titles & keys pre-validated
                  </span>
                </div>
              </div>

              <div
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                  filters.verifiedOnly
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {filters.verifiedOnly && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </button>
          </div>
        </div>

        {/* 10. BOTTOM BUTTONS: Reset, Set Smart Alert, Show Properties */}
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-white shrink-0 flex flex-col gap-2">
          {savedAlertToast && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 animate-fade-in">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Smart alert saved! You'll be notified when matching units are vacant.</span>
            </div>
          )}

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="py-3 px-3 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              title="Reset Filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAsAlert}
              className="py-3 px-3 rounded-2xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors active:scale-95"
              title="Save current filters as an alert"
            >
              <Bell className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden xs:inline">Set Alert</span>
            </button>

            <button
              type="button"
              onClick={handleApply}
              className="flex-1 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-lg shadow-slate-900/15 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Show {matchingCount} Properties</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
