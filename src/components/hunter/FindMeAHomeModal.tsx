import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Search, 
  MapPin, 
  Home, 
  DollarSign, 
  Calendar, 
  Radio, 
  Check, 
  X, 
  SlidersHorizontal, 
  ChevronRight, 
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Compass,
  Footprints,
  Eye,
  Lock,
  Zap,
  Building2,
  AlertCircle
} from 'lucide-react';
import { Property } from '../../types/index.ts';
import { HomeMatchResults } from './HomeMatchResults.tsx';

export type PropertyTypeOption = 
  | 'Single Room'
  | 'Bedsitter'
  | 'Studio'
  | '1 Bedroom'
  | '2 Bedroom'
  | '3 Bedroom'
  | 'House';

export type MoveInOption = 
  | 'Immediately'
  | 'This Week'
  | 'This Month'
  | 'Choose Date';

export type SearchRadiusOption = 
  | '1 km'
  | '3 km'
  | '5 km'
  | '10 km';

export type RequirementOption = 
  | 'Parking'
  | 'Water'
  | 'Security'
  | 'Wi-Fi'
  | 'Balcony'
  | 'Furnished'
  | 'Pet Friendly';

interface FindMeAHomeModalProps {
  allProperties: Property[];
  onClose: () => void;
  onSelectProperty: (property: Property) => void;
  onRequestInstantViewing: (property: Property) => void;
  onReserveProperty: (property: Property) => void;
}

export const FindMeAHomeModal: React.FC<FindMeAHomeModalProps> = ({
  allProperties,
  onClose,
  onSelectProperty,
  onRequestInstantViewing,
  onReserveProperty,
}) => {
  // Step state: 'form' | 'searching' | 'results'
  const [step, setStep] = useState<'form' | 'searching' | 'results'>('form');

  // Form State
  const [locationInput, setLocationInput] = useState<string>('Westlands');
  const [selectedPropertyTypes, setSelectedPropertyTypes] = useState<PropertyTypeOption[]>(['1 Bedroom']);
  const [minBudget, setMinBudget] = useState<number>(10000);
  const [maxBudget, setMaxBudget] = useState<number>(40000);
  const [selectedMoveIn, setSelectedMoveIn] = useState<MoveInOption>('Immediately');
  const [customMoveInDate, setCustomMoveInDate] = useState<string>('');
  const [selectedRadius, setSelectedRadius] = useState<SearchRadiusOption>('5 km');
  const [selectedRequirements, setSelectedRequirements] = useState<RequirementOption[]>([
    'Parking',
    'Water',
    'Security',
    'Wi-Fi',
  ]);

  // Results State
  const [searchAnimationPhase, setSearchAnimationPhase] = useState<number>(0);

  // Preset location chips for fast selection in Nairobi
  const popularLocations = [
    'Westlands',
    'Kilimani',
    'Parklands',
    'Ngara',
    'Riverside',
    'Upper Hill',
    'CBD',
    'Lavington',
    'Karen',
  ];

  const propertyTypeOptions: PropertyTypeOption[] = [
    'Single Room',
    'Bedsitter',
    'Studio',
    '1 Bedroom',
    '2 Bedroom',
    '3 Bedroom',
    'House',
  ];

  const moveInOptions: MoveInOption[] = [
    'Immediately',
    'This Week',
    'This Month',
    'Choose Date',
  ];

  const radiusOptions: SearchRadiusOption[] = [
    '1 km',
    '3 km',
    '5 km',
    '10 km',
  ];

  const requirementOptions: RequirementOption[] = [
    'Parking',
    'Water',
    'Security',
    'Wi-Fi',
    'Balcony',
    'Furnished',
    'Pet Friendly',
  ];

  const togglePropertyType = (type: PropertyTypeOption) => {
    setSelectedPropertyTypes((prev) =>
      prev.includes(type)
        ? prev.length > 1
          ? prev.filter((t) => t !== type)
          : prev
        : [...prev, type]
    );
  };

  const toggleRequirement = (req: RequirementOption) => {
    setSelectedRequirements((prev) =>
      prev.includes(req) ? prev.filter((r) => r !== req) : [...prev, req]
    );
  };

  // Helper to normalize property type from property record
  const checkPropertyTypeMatch = (prop: Property, types: PropertyTypeOption[]): boolean => {
    const rawType = (prop.propertyType || '').toLowerCase();
    const title = prop.title.toLowerCase();

    return types.some((t) => {
      if (t === 'Single Room') {
        return rawType.includes('single') || title.includes('single room');
      }
      if (t === 'Bedsitter') {
        return rawType.includes('bedsitter') || title.includes('bedsitter');
      }
      if (t === 'Studio') {
        return rawType.includes('studio') || (prop.bedrooms === 0 && !rawType.includes('bedsitter') && !rawType.includes('single'));
      }
      if (t === '1 Bedroom') {
        return prop.bedrooms === 1 || rawType.includes('1 bed') || title.includes('1br') || title.includes('1 bedroom');
      }
      if (t === '2 Bedroom') {
        return prop.bedrooms === 2 || rawType.includes('2 bed') || title.includes('2br') || title.includes('2 bedroom');
      }
      if (t === '3 Bedroom') {
        return prop.bedrooms === 3 || rawType.includes('3 bed') || title.includes('3br') || title.includes('3 bedroom');
      }
      if (t === 'House') {
        return rawType.includes('house') || rawType.includes('cottage') || rawType.includes('villa') || title.includes('house') || title.includes('villa');
      }
      return false;
    });
  };

  // Helper to check requirement on a property
  const checkRequirementMatch = (prop: Property, req: RequirementOption): boolean => {
    const amenities = prop.amenities.map((a) => a.toLowerCase());
    const desc = prop.description.toLowerCase();

    if (req === 'Parking') {
      return amenities.some((a) => a.includes('parking')) || desc.includes('parking');
    }
    if (req === 'Water') {
      return amenities.some((a) => a.includes('water') || a.includes('borehole')) || desc.includes('water');
    }
    if (req === 'Security') {
      return (
        amenities.some((a) => a.includes('security') || a.includes('cctv') || a.includes('guard')) ||
        desc.includes('security')
      );
    }
    if (req === 'Wi-Fi') {
      return (
        amenities.some((a) => a.includes('fiber') || a.includes('wi-fi') || a.includes('internet')) ||
        desc.includes('fiber') ||
        desc.includes('internet')
      );
    }
    if (req === 'Balcony') {
      return amenities.some((a) => a.includes('balcony')) || desc.includes('balcony');
    }
    if (req === 'Furnished') {
      return (
        amenities.some((a) => a.includes('furnished')) ||
        desc.includes('furnished') ||
        prop.highlights.some((h) => h.toLowerCase().includes('furnished'))
      );
    }
    if (req === 'Pet Friendly') {
      return (
        amenities.some((a) => a.includes('pet friendly') || a.includes('pet')) ||
        desc.includes('pet') ||
        prop.highlights.some((h) => h.toLowerCase().includes('pet'))
      );
    }
    return false;
  };

  // Execute matching animation before revealing ranked results
  const handleFindMyHome = () => {
    setStep('searching');
    setSearchAnimationPhase(0);

    // Progression of animated searching phases
    const interval = setInterval(() => {
      setSearchAnimationPhase((p) => (p < 3 ? p + 1 : p));
    }, 500);

    setTimeout(() => {
      clearInterval(interval);
      setStep('results');
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div 
        className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ========================================================================= */}
        {/* HEADER                                                                    */}
        {/* ========================================================================= */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                Smart Match Engine
              </span>
              <h3 className="text-base font-bold tracking-wide">
                FIND ME A HOME
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {step === 'results' && (
              <button
                onClick={() => setStep('form')}
                className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3 text-emerald-400" />
                <span>Refine</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* BODY (FORM vs SEARCHING vs RESULTS)                                       */}
        {/* ========================================================================= */}

        {/* 1. INPUT FORM */}
        {step === 'form' && (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
            {/* Top Subtitle */}
            <p className="text-xs text-slate-600">
              Answer a few questions to find the perfect vacant home from actual database records.
            </p>

            {/* Question 1: Where do you want to live? */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-sky-600" />
                <span>Where do you want to live?</span>
              </label>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="Enter estate, town or neighborhood (e.g. Westlands, Kilimani)"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-hidden focus:border-slate-900 focus:bg-white transition-all shadow-inner"
                />
              </div>

              {/* Popular Neighborhood Suggestions */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                {popularLocations.map((loc) => {
                  const isSelected = locationInput.toLowerCase() === loc.toLowerCase();
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setLocationInput(loc)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                      }`}
                    >
                      {loc}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question 2: Property type */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-sky-600" />
                <span>Property type</span>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {propertyTypeOptions.map((type) => {
                  const isSelected = selectedPropertyTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => togglePropertyType(type)}
                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span>{type}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question 3: Budget (Minimum & Maximum) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Budget (Monthly Rent in KSh)</span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Minimum
                  </span>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                      KSh
                    </span>
                    <input
                      type="number"
                      step={1000}
                      value={minBudget}
                      onChange={(e) => setMinBudget(Number(e.target.value))}
                      className="w-full pl-11 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-hidden focus:border-slate-900 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Maximum
                  </span>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                      KSh
                    </span>
                    <input
                      type="number"
                      step={1000}
                      value={maxBudget}
                      onChange={(e) => setMaxBudget(Number(e.target.value))}
                      className="w-full pl-11 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-hidden focus:border-slate-900 focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Question 4: Move-in */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-sky-600" />
                <span>Move-in</span>
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {moveInOptions.map((opt) => {
                  const isSelected = selectedMoveIn === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedMoveIn(opt)}
                      className={`p-2.5 rounded-xl border text-center text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedMoveIn === 'Choose Date' && (
                <div className="pt-1">
                  <input
                    type="date"
                    value={customMoveInDate}
                    onChange={(e) => setCustomMoveInDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-hidden focus:border-slate-900"
                  />
                </div>
              )}
            </div>

            {/* Question 5: Search radius */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-sky-600" />
                <span>Search radius</span>
              </label>

              <div className="grid grid-cols-4 gap-2">
                {radiusOptions.map((rad) => {
                  const isSelected = selectedRadius === rad;
                  return (
                    <button
                      key={rad}
                      type="button"
                      onClick={() => setSelectedRadius(rad)}
                      className={`p-2.5 rounded-xl border text-center text-xs font-mono font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      {rad}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Question 6: Requirements */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                <span>Requirements</span>
              </label>

              <div className="flex flex-wrap gap-2">
                {requirementOptions.map((req) => {
                  const isSelected = selectedRequirements.includes(req);
                  return (
                    <button
                      key={req}
                      type="button"
                      onClick={() => toggleRequirement(req)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <span>{req}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2. ANIMATED SEARCHING STATE */}
        {step === 'searching' && (
          <div className="p-8 sm:p-12 flex-1 flex flex-col items-center justify-center text-center space-y-6">
            {/* Animated Radar Pulse */}
            <div className="relative w-28 h-28 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-emerald-500/20 animate-ping" />
              <div className="absolute inset-2 rounded-full border-2 border-emerald-500/40 animate-pulse" />
              <div className="w-16 h-16 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-2xl border-2 border-emerald-400">
                <Sparkles className="w-7 h-7 text-emerald-400 animate-spin" />
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-bold text-slate-900">
                Searching available homes…
              </h3>
              <p className="text-xs text-slate-500 max-w-sm font-mono">
                Running matching against ACTUAL AVAILABLE PROPERTY DATA in {locationInput || 'Nairobi'} within {selectedRadius}…
              </p>
            </div>

            {/* Stepped progress indicators */}
            <div className="w-full max-w-xs space-y-2 text-left">
              <div className="flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${searchAnimationPhase >= 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                <span className={searchAnimationPhase >= 0 ? 'font-bold text-slate-900' : 'text-slate-400'}>
                  Querying verified rentable units…
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${searchAnimationPhase >= 1 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                <span className={searchAnimationPhase >= 1 ? 'font-bold text-slate-900' : 'text-slate-400'}>
                  Filtering by budget (KSh {minBudget.toLocaleString()} – {maxBudget.toLocaleString()})…
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className={`w-2 h-2 rounded-full ${searchAnimationPhase >= 2 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                <span className={searchAnimationPhase >= 2 ? 'font-bold text-slate-900' : 'text-slate-400'}>
                  Calculating amenity match scores…
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 3. RANKED MATCHES RESULTS */}
        {step === 'results' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <HomeMatchResults
              properties={allProperties}
              criteria={{
                location: locationInput,
                propertyTypes: selectedPropertyTypes,
                minBudget,
                maxBudget,
                moveIn: selectedMoveIn,
                searchRadiusKm: parseInt(selectedRadius.replace(/[^0-9]/g, '')) || 5,
                requirements: selectedRequirements,
              }}
              onViewProperty={(prop) => {
                onSelectProperty(prop);
                onClose();
              }}
              onViewNow={(prop) => {
                onRequestInstantViewing(prop);
                onClose();
              }}
              onRefineCriteria={() => setStep('form')}
            />
          </div>
        )}

        {/* ========================================================================= */}
        {/* FOOTER CTA                                                                */}
        {/* ========================================================================= */}
        {step === 'form' && (
          <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] bg-slate-50 border-t border-slate-200 flex items-center gap-2">
            <button
              onClick={handleFindMyHome}
              className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-slate-900/20 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>FIND MY HOME</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
