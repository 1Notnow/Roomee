import React, { useState } from 'react';
import {
  X,
  Sliders,
  RotateCcw,
  Check,
  MapPin,
  DollarSign,
  Home,
  ShieldCheck,
  Zap,
  Sparkles,
  Search,
  CheckCircle2
} from 'lucide-react';

export interface RecommendationPreferences {
  preferredNeighborhood: string;
  maxBudget: number;
  bedrooms: string; // 'ANY' | '0' | '1' | '2' | '3+'
  propertyType: string; // 'ANY' | 'Apartment' | 'Studio' | 'Bedsitter' | 'Loft'
  requiredAmenities: string[];
  prioritizeVerified: boolean;
  prioritizeInstantTour: boolean;
  useSavedSearches: boolean;
}

export const DEFAULT_PREFERENCES: RecommendationPreferences = {
  preferredNeighborhood: 'Westlands',
  maxBudget: 35000,
  bedrooms: 'ANY',
  propertyType: 'ANY',
  requiredAmenities: ['Constant Water', 'CCTV Security'],
  prioritizeVerified: true,
  prioritizeInstantTour: true,
  useSavedSearches: true,
};

const NAIROBI_NEIGHBORHOODS = [
  'All Nairobi',
  'Westlands',
  'Kilimani',
  'Ngara',
  'Parklands',
  'Kileleshwa',
  'Lavington',
  'Riverside',
  'South B',
];

const AMENITY_OPTIONS = [
  'Constant Water',
  'Borehole Water',
  'Wi-Fi',
  'Free Wi-Fi in Lobby',
  'CCTV Security',
  'Biometric Gate Access',
  'Parking',
  'Balcony',
  'Keyless Lock',
  'Instant Shower',
  'Token Power Meter',
];

interface RecommendationPreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPreferences: RecommendationPreferences;
  onSavePreferences: (prefs: RecommendationPreferences) => void;
  onResetPreferences: () => void;
}

export const RecommendationPreferencesModal: React.FC<RecommendationPreferencesModalProps> = ({
  isOpen,
  onClose,
  currentPreferences,
  onSavePreferences,
  onResetPreferences,
}) => {
  const [prefs, setPrefs] = useState<RecommendationPreferences>(currentPreferences);

  if (!isOpen) return null;

  const toggleAmenity = (amenity: string) => {
    setPrefs((prev) => {
      const exists = prev.requiredAmenities.includes(amenity);
      return {
        ...prev,
        requiredAmenities: exists
          ? prev.requiredAmenities.filter((a) => a !== amenity)
          : [...prev.requiredAmenities, amenity],
      };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences(prefs);
    onClose();
  };

  const handleReset = () => {
    setPrefs(DEFAULT_PREFERENCES);
    onResetPreferences();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white dark:bg-[#121c2d] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-teal-600/10 dark:bg-teal-400/10 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Control Personalization
                </h2>
                <p className="text-xs text-slate-500">
                  Tailor your "Recommended for You" algorithm signals
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
          {/* Preferred Location */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-600" />
              <span>Preferred Location / Estate</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {NAIROBI_NEIGHBORHOODS.map((loc) => {
                const isSelected = prefs.preferredNeighborhood === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, preferredNeighborhood: loc })}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    {loc}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Maximum Budget */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-teal-600" />
                <span>Target Maximum Budget</span>
              </label>
              <span className="font-mono font-bold text-sm text-teal-700 dark:text-teal-400">
                KSh {prefs.maxBudget.toLocaleString()}/mo
              </span>
            </div>

            <input
              type="range"
              min="8000"
              max="80000"
              step="1000"
              value={prefs.maxBudget}
              onChange={(e) => setPrefs({ ...prefs, maxBudget: Number(e.target.value) })}
              className="w-full accent-teal-600 cursor-pointer"
            />

            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono mt-1">
              <span>KSh 8,000</span>
              <span>KSh 35,000 (Avg)</span>
              <span>KSh 80,000+</span>
            </div>

            <div className="flex gap-1.5 mt-2">
              {[15000, 25000, 35000, 50000].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setPrefs({ ...prefs, maxBudget: b })}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[10px] font-mono text-slate-700 dark:text-slate-300 transition-colors"
                >
                  KSh {b / 1000}k
                </button>
              ))}
            </div>
          </div>

          {/* Bedrooms & Property Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5 text-teal-600" />
                <span>Bedrooms</span>
              </label>
              <select
                value={prefs.bedrooms}
                onChange={(e) => setPrefs({ ...prefs, bedrooms: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="ANY">Any Bedrooms</option>
                <option value="0">Studio / Bedsitter (0 Bed)</option>
                <option value="1">1 Bedroom</option>
                <option value="2">2 Bedrooms</option>
                <option value="3+">3+ Bedrooms</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                Property Type
              </label>
              <select
                value={prefs.propertyType}
                onChange={(e) => setPrefs({ ...prefs, propertyType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="ANY">Any Type</option>
                <option value="Apartment">Apartment</option>
                <option value="Studio">Studio</option>
                <option value="Bedsitter">Bedsitter</option>
                <option value="Loft">Executive Loft</option>
              </select>
            </div>
          </div>

          {/* Must-Have Amenities */}
          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
              Must-Have Amenities ({prefs.requiredAmenities.length} selected)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {AMENITY_OPTIONS.map((am) => {
                const isSelected = prefs.requiredAmenities.includes(am);
                return (
                  <button
                    key={am}
                    type="button"
                    onClick={() => toggleAmenity(am)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      isSelected
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-600/60 ring-1 ring-teal-600/30'
                        : 'bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 text-teal-600" />}
                    <span>{am}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Explicit Signals & Ranking Switches */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-mono">
              Ranking Signal Controls
            </h4>

            <label className="flex items-center justify-between cursor-pointer">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <strong className="text-slate-900 dark:text-slate-100 block text-xs">
                    Prioritize Verified Status
                  </strong>
                  <span className="text-[10px] text-slate-500">
                    Boost listings with on-site verified caretakers and physical keys
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.prioritizeVerified}
                onChange={(e) => setPrefs({ ...prefs, prioritizeVerified: e.target.checked })}
                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500 shrink-0 fill-amber-500" />
                <div>
                  <strong className="text-slate-900 dark:text-slate-100 block text-xs">
                    Prioritize Instant View Now
                  </strong>
                  <span className="text-[10px] text-slate-500">
                    Favor units where on-demand door unlock is active today
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.prioritizeInstantTour}
                onChange={(e) => setPrefs({ ...prefs, prioritizeInstantTour: e.target.checked })}
                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-sky-600 shrink-0" />
                <div>
                  <strong className="text-slate-900 dark:text-slate-100 block text-xs">
                    Incorporate Previous Saved Searches
                  </strong>
                  <span className="text-[10px] text-slate-500">
                    Learn from your saved searches in Roomee
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                checked={prefs.useSavedSearches}
                onChange={(e) => setPrefs({ ...prefs, useSavedSearches: e.target.checked })}
                className="w-4 h-4 rounded text-teal-600 focus:ring-teal-500 cursor-pointer"
              />
            </label>
          </div>
        </form>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Recommendations</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply Preferences</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
