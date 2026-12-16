import React, { useState, useMemo } from 'react';
import { 
  Check, 
  Plus, 
  Search, 
  Sparkles, 
  Trash2, 
  Info,
  Droplets,
  Zap,
  BatteryCharging,
  Wifi,
  Shield,
  Video,
  Fence,
  Lock,
  ArrowUpCircle,
  Sun,
  Building,
  Shirt,
  Car,
  Users,
  Dumbbell,
  Waves,
  TreePine,
  Baby,
  Dog,
  DoorClosed,
  Box,
  ShowerHead,
  Grid,
  Bath,
  CheckCircle2,
  X
} from 'lucide-react';
import { AmenityCategory, AmenityItem } from '../../types/landlord.ts';
import { 
  AMENITY_CATEGORIES, 
  STANDARD_AMENITIES,
  getAmenitiesByCategory,
  createCustomAmenityRecord,
  resolveAmenityNames
} from '../../data/amenitiesCatalog.ts';

interface AmenitiesStepViewProps {
  selectedAmenityIds: string[];
  customAmenities?: AmenityItem[];
  onChange: (amenityIds: string[], customAmenities: AmenityItem[], names: string[]) => void;
}

// Map Lucide icons dynamically
const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  Droplets,
  Zap,
  BatteryCharging,
  Wifi,
  Shield,
  Video,
  Fence,
  Lock,
  ArrowUpCircle,
  Sun,
  Building,
  Shirt,
  Car,
  Users,
  Dumbbell,
  Waves,
  TreePine,
  Baby,
  Dog,
  DoorClosed,
  Box,
  ShowerHead,
  Grid,
  Bath,
};

export const AmenitiesStepView: React.FC<AmenitiesStepViewProps> = ({
  selectedAmenityIds = [],
  customAmenities = [],
  onChange,
}) => {
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<AmenityCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAddingCustom, setIsAddingCustom] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('');
  const [customCategory, setCustomCategory] = useState<AmenityCategory>('UTILITIES');
  const [customError, setCustomError] = useState<string | null>(null);

  // Toggle selection for a single amenity
  const handleToggleAmenity = (amenityId: string) => {
    const isSelected = selectedAmenityIds.includes(amenityId);
    const newSelectedIds = isSelected
      ? selectedAmenityIds.filter((id) => id !== amenityId)
      : [...selectedAmenityIds, amenityId];

    const names = resolveAmenityNames(newSelectedIds, customAmenities);
    onChange(newSelectedIds, customAmenities, names);
  };

  // Select all or clear all in a specific category
  const handleToggleCategory = (categoryKey: AmenityCategory) => {
    const categoryItems = getAmenitiesByCategory(categoryKey, customAmenities);
    const categoryItemIds = categoryItems.map((item) => item.id);
    const allSelected = categoryItemIds.every((id) => selectedAmenityIds.includes(id));

    let newSelectedIds: string[];
    if (allSelected) {
      // Deselect all in category
      newSelectedIds = selectedAmenityIds.filter((id) => !categoryItemIds.includes(id));
    } else {
      // Select all in category
      const toAdd = categoryItemIds.filter((id) => !selectedAmenityIds.includes(id));
      newSelectedIds = [...selectedAmenityIds, ...toAdd];
    }

    const names = resolveAmenityNames(newSelectedIds, customAmenities);
    onChange(newSelectedIds, customAmenities, names);
  };

  // Add a new custom amenity relationally
  const handleAddCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      setCustomError('Please enter an amenity name');
      return;
    }

    const trimmed = customName.trim();
    // Check if standard or custom already exists with this name
    const existing = [...STANDARD_AMENITIES, ...customAmenities].find(
      (a) => a.name.toLowerCase() === trimmed.toLowerCase()
    );

    if (existing) {
      // If it exists already, just select it!
      if (!selectedAmenityIds.includes(existing.id)) {
        const newIds = [...selectedAmenityIds, existing.id];
        onChange(newIds, customAmenities, resolveAmenityNames(newIds, customAmenities));
      }
      setCustomName('');
      setIsAddingCustom(false);
      setCustomError(null);
      return;
    }

    const newRecord = createCustomAmenityRecord(trimmed, customCategory);
    const newCustomList = [...customAmenities, newRecord];
    const newSelectedIds = [...selectedAmenityIds, newRecord.id];
    const names = resolveAmenityNames(newSelectedIds, newCustomList);

    onChange(newSelectedIds, newCustomList, names);
    setCustomName('');
    setIsAddingCustom(false);
    setCustomError(null);
  };

  // Remove a custom amenity record
  const handleRemoveCustomAmenity = (customId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newCustomList = customAmenities.filter((c) => c.id !== customId);
    const newSelectedIds = selectedAmenityIds.filter((id) => id !== customId);
    const names = resolveAmenityNames(newSelectedIds, newCustomList);
    onChange(newSelectedIds, newCustomList, names);
  };

  // Filter items by category and search
  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return AMENITY_CATEGORIES.map((catMeta) => {
      const items = getAmenitiesByCategory(catMeta.key, customAmenities);
      const matchingItems = items.filter((item) => {
        if (!query) return true;
        return (
          item.name.toLowerCase().includes(query) ||
          (item.description && item.description.toLowerCase().includes(query))
        );
      });

      return {
        ...catMeta,
        items: matchingItems,
        totalItems: items.length,
        selectedCount: items.filter((item) => selectedAmenityIds.includes(item.id)).length,
      };
    }).filter((cat) => {
      if (activeCategoryFilter !== 'ALL' && cat.key !== activeCategoryFilter) {
        return false;
      }
      return cat.items.length > 0;
    });
  }, [searchQuery, activeCategoryFilter, customAmenities, selectedAmenityIds]);

  // Overall statistics
  const totalSelectedCount = selectedAmenityIds.length;

  return (
    <div className="space-y-6 animate-fade-in text-slate-900 dark:text-slate-100">
      {/* ========================================================
          HEADER & SUBTITLE
          ======================================================== */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-teal-500/15 border border-teal-500/30 text-teal-700 dark:text-teal-300 flex items-center justify-center font-bold text-xs">
              <Sparkles className="w-3.5 h-3.5 stroke-[2.5]" />
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              AMENITIES & FEATURES
            </h3>
          </div>
          <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/25">
            Multi-Select Enabled
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Highlight what makes your unit desirable. Selected features are stored relationally for high-precision tenant searches.
        </p>
      </div>

      {/* ========================================================
          SELECTION SUMMARY BAR & ACTIONS
          ======================================================== */}
      <div className="bg-gradient-to-br from-[#0B1220] via-[#101B2D] to-[#115E59] text-white p-3.5 sm:p-4 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex flex-col items-center justify-center font-mono shrink-0">
            <span className="text-sm font-bold text-teal-300 leading-none">
              {totalSelectedCount}
            </span>
            <span className="text-[8px] text-slate-300 uppercase tracking-tighter">Selected</span>
          </div>
          <div>
            <div className="text-xs font-bold text-white">
              {totalSelectedCount === 0 ? 'No Amenities Selected Yet' : `${totalSelectedCount} Amenities Active`}
            </div>
            <div className="text-[10px] text-slate-300">
              Listings with 8+ amenities receive up to 3.8x more viewing bookings
            </div>
          </div>
        </div>

        {/* Action: + Add Other Amenity */}
        <button
          type="button"
          onClick={() => {
            setIsAddingCustom(true);
            setCustomError(null);
          }}
          className="h-9 px-4 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5 stroke-[3]" />
          <span>+ Add Other Amenity</span>
        </button>
      </div>

      {/* ========================================================
          MODAL / INLINE DRAWER: ADD CUSTOM AMENITY
          ======================================================== */}
      {isAddingCustom && (
        <form 
          onSubmit={handleAddCustomSubmit}
          className="p-4 rounded-2xl border border-teal-500/35 bg-teal-500/10 space-y-3 animate-fade-in"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-teal-900 dark:text-teal-200">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>Add Custom Relational Amenity</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAddingCustom(false);
                setCustomError(null);
              }}
              className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 text-xs p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Amenity Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => {
                  setCustomName(e.target.value);
                  if (customError) setCustomError(null);
                }}
                placeholder="e.g. Solar Water Heating, Sauna, In-Unit Washing Machine..."
                autoFocus
                className="roomee-glass-input w-full h-10 px-3 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100"
              />
              {customError && (
                <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1 font-semibold">{customError}</p>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as AmenityCategory)}
                className="roomee-glass-input w-full h-10 px-2.5 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                <option value="UTILITIES">UTILITIES</option>
                <option value="SECURITY">SECURITY</option>
                <option value="BUILDING">BUILDING</option>
                <option value="LIFESTYLE">LIFESTYLE</option>
                <option value="INTERIOR">INTERIOR</option>
                <option value="CUSTOM">OTHER / CUSTOM</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsAddingCustom(false);
                setCustomError(null);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5 text-teal-200 stroke-[3]" />
              <span>Save & Include Amenity</span>
            </button>
          </div>
        </form>
      )}

      {/* ========================================================
          SEARCH BAR & CATEGORY FILTER TABS
          ======================================================== */}
      <div className="space-y-2.5">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search amenities (e.g. Borehole, CCTV, Parking, Wardrobes, Gym...)"
            className="roomee-glass-input w-full h-10 pl-9 pr-20 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-[10px] font-bold text-slate-500 dark:text-slate-300 hover:text-slate-700 bg-white/60 dark:bg-white/10 px-2 py-0.5 rounded"
            >
              Clear
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setActiveCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
              activeCategoryFilter === 'ALL'
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'bg-white/55 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10'
            }`}
          >
            All Categories ({totalSelectedCount})
          </button>

          {AMENITY_CATEGORIES.map((cat) => {
            const count = getAmenitiesByCategory(cat.key, customAmenities)
              .filter((item) => selectedAmenityIds.includes(item.id)).length;
            const isCurrent = activeCategoryFilter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategoryFilter(cat.key)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap flex items-center gap-1 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-[#0F766E] text-white shadow-xs'
                    : 'bg-white/55 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.title}</span>
                {count > 0 && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono ${
                    isCurrent ? 'bg-white/20 text-white font-bold' : 'bg-slate-200/70 dark:bg-white/15 text-slate-800 dark:text-slate-200'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================
          STRUCTURED CATEGORY BLOCKS
          ======================================================== */}
      <div className="space-y-6">
        {filteredCategories.map((cat) => {
          const allInCategorySelected = cat.items.length > 0 && cat.items.every((it) => selectedAmenityIds.includes(it.id));

          return (
            <div 
              key={cat.key}
              className="bg-white/45 dark:bg-slate-900/40 rounded-2xl border border-slate-200/70 dark:border-white/10 p-4 space-y-3"
            >
              {/* Category Subheader */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{cat.icon}</span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-wide">
                        {cat.title}
                      </h4>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${cat.badgeColor}`}>
                        {cat.selectedCount} / {cat.totalItems} selected
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 hidden sm:block">
                      {cat.subtitle}
                    </p>
                  </div>
                </div>

                {/* Bulk Select / Clear in Category */}
                <button
                  type="button"
                  onClick={() => handleToggleCategory(cat.key)}
                  className="text-[11px] font-bold text-slate-700 dark:text-slate-200 px-2.5 py-1 rounded-lg border border-slate-200/70 dark:border-white/15 bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  {allInCategorySelected ? 'Deselect All' : 'Select All'}
                </button>
              </div>

              {/* Grid of Multi-Select Amenity Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {cat.items.map((item) => {
                  const isChecked = selectedAmenityIds.includes(item.id);
                  const IconComp = item.iconName ? ICON_MAP[item.iconName] : null;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleAmenity(item.id)}
                      className={`p-3 rounded-xl border text-left flex items-start justify-between gap-2.5 transition-colors cursor-pointer relative group ${
                        isChecked
                          ? 'border-teal-500 bg-teal-500/15 text-slate-900 dark:text-slate-100 shadow-xs ring-1 ring-teal-500/30'
                          : 'border-slate-200/70 dark:border-white/10 bg-white/65 dark:bg-slate-900/55 hover:border-teal-400/50 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {/* Icon Badge */}
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm ${
                          isChecked 
                            ? 'bg-[#0F766E] text-white' 
                            : 'bg-slate-200/70 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                        }`}>
                          {IconComp ? (
                            <IconComp className="w-4 h-4 stroke-[2.2]" />
                          ) : (
                            <span>{item.emoji || '✨'}</span>
                          )}
                        </div>

                        {/* Title & Description */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold leading-tight truncate">
                              {item.name}
                            </span>
                            {item.isCustom && (
                              <span className="px-1 py-0.5 rounded text-[8px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 shrink-0">
                                Custom
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className={`text-[10px] mt-0.5 line-clamp-1 leading-normal ${
                              isChecked ? 'text-teal-800 dark:text-teal-300' : 'text-slate-500 dark:text-slate-400'
                            }`}>
                              {item.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Checkbox indicator & delete for custom */}
                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        {item.isCustom && (
                          <span
                            onClick={(e) => handleRemoveCustomAmenity(item.id, e)}
                            title="Remove custom amenity"
                            className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </span>
                        )}
                        <div className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                          isChecked
                            ? 'bg-[#0F766E] border-[#0F766E] text-white'
                            : 'border-slate-300 dark:border-white/25 bg-white/70 dark:bg-slate-900/60'
                        }`}>
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {filteredCategories.length === 0 && (
          <div className="text-center py-8 bg-white/45 dark:bg-slate-900/40 rounded-2xl border border-dashed border-slate-300 dark:border-white/20 p-6 space-y-2">
            <Info className="w-6 h-6 text-slate-400 mx-auto" />
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">No matching amenities found</div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              No results for "{searchQuery}". You can add it directly as a new feature below.
            </p>
            <button
              type="button"
              onClick={() => {
                setCustomName(searchQuery);
                setIsAddingCustom(true);
                setSearchQuery('');
              }}
              className="mt-2 px-3 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>Add "{searchQuery}" as Custom Amenity</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
