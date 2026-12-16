import React, { useMemo, useState } from 'react';
import { Property } from '../../types/index.ts';
import {
  buildPropertyComparison,
  COMPARISON_FEATURE_KEYS,
  MAX_COMPARE_PROPERTIES,
} from '../../utils/propertyComparison.ts';
import {
  isCommercialProperty,
  getListingUnitLabel,
  formatListingPrimarySpec,
} from '../../utils/propertyLabels.ts';
import {
  Building2,
  Bus,
  Check,
  CheckCircle2,
  CreditCard,
  Eye,
  GraduationCap,
  HeartPulse,
  MapPin,
  Minus,
  Plus,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

export interface PropertyComparisonDrawerProps {
  selectedProperties: Property[];
  availableProperties: Property[];
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onAddProperty: (property: Property) => void;
  onRemoveProperty: (propertyId: string) => void;
  onClearAll: () => void;
  onViewDetails: (property: Property) => void;
  onBookViewing: (property: Property) => void;
}

type SectionFocus = 'all' | 'pricing' | 'features' | 'distances';

export const PropertyComparisonDrawer: React.FC<
  PropertyComparisonDrawerProps
> = ({
  selectedProperties,
  availableProperties,
  isOpen,
  onOpen,
  onClose,
  onAddProperty,
  onRemoveProperty,
  onClearAll,
  onViewDetails,
  onBookViewing,
}) => {
  const [sectionFocus, setSectionFocus] = useState<SectionFocus>('all');
  const [highlightWinners, setHighlightWinners] = useState<boolean>(true);
  const [isTrayMinimized, setIsTrayMinimized] = useState<boolean>(false);

  const comparison = useMemo(
    () => buildPropertyComparison(selectedProperties),
    [selectedProperties]
  );

  const candidateProperties = useMemo(
    () =>
      availableProperties.filter(
        (candidate) => !selectedProperties.some((s) => s.id === candidate.id)
      ),
    [availableProperties, selectedProperties]
  );

  const emptySlotsCount = Math.max(
    0,
    MAX_COMPARE_PROPERTIES - comparison.summaries.length
  );

  const winnerCellClass = (isWinner: boolean) =>
    highlightWinners && isWinner
      ? 'bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200 font-semibold'
      : 'text-slate-800 dark:text-slate-200';

  if (selectedProperties.length === 0 && !isOpen) {
    return null;
  }

  return (
    <>
      {/* 1. COMPACT FLOATING COMPARISON TRAY (When properties selected & drawer closed) */}
      {!isOpen && selectedProperties.length > 0 && (
        <div
          role="region"
          aria-label="Property comparison selection bar"
          className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-3xl"
        >
          {isTrayMinimized ? (
            <div className="mx-auto w-fit bg-slate-900 dark:bg-[#172033] text-white border border-slate-700 dark:border-slate-700 rounded-2xl shadow-xl px-3.5 py-2 flex items-center gap-2.5">
              <Scale className="w-4 h-4 text-teal-400 shrink-0" />
              <span className="text-xs font-semibold tabular-nums whitespace-nowrap">
                Compare ({selectedProperties.length}/{MAX_COMPARE_PROPERTIES})
              </span>
              <button
                type="button"
                onClick={onOpen}
                className="px-3 py-1 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Drawer
              </button>
              <button
                type="button"
                onClick={() => setIsTrayMinimized(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
                title="Expand selection tray"
                aria-label="Expand comparison tray"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="bg-white/95 dark:bg-[#172033]/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {/* Left: 3 Slots */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0 pr-1">
                  <Scale className="w-4 h-4 text-[#0F766E] dark:text-teal-400" />
                  <span className="tabular-nums whitespace-nowrap">
                    {selectedProperties.length}/{MAX_COMPARE_PROPERTIES}
                  </span>
                </div>

                {selectedProperties.map((prop) => (
                  <div
                    key={prop.id}
                    className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 shrink-0 max-w-[175px]"
                  >
                    <img
                      src={prop.images[0]}
                      alt={prop.title}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=200&q=80';
                      }}
                      className="w-7 h-7 rounded-lg object-cover shrink-0 bg-slate-200 dark:bg-slate-700"
                    />
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 block truncate">
                        {prop.title}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 block tabular-nums">
                        KSh {prop.rentMonthly.toLocaleString()}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveProperty(prop.id)}
                      className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                      aria-label={`Remove ${prop.title} from comparison`}
                      title="Remove"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {Array.from({ length: emptySlotsCount }).map((_, idx) => (
                  <button
                    key={`empty-slot-${idx}`}
                    type="button"
                    onClick={onOpen}
                    className="px-2.5 py-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 hover:border-teal-500 hover:text-[#0F766E] dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    + Select unit
                  </button>
                ))}
              </div>

              {/* Right: Actions */}
              <div className="flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClearAll}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setIsTrayMinimized(true)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Minimize bar"
                  aria-label="Minimize comparison bar"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpen}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    Compare Side-by-Side ({selectedProperties.length})
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. SLIDE-OVER SIDE-BY-SIDE COMPARISON DRAWER */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Side-by-side property comparison drawer"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex justify-end animate-fade-in"
          onClick={onClose}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-full bg-white dark:bg-[#0f172a] text-slate-900 dark:text-slate-100 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-slide-up"
          >
            {/* Drawer Header */}
            <header className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                    Property Comparison Drawer
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>
                    {selectedProperties.length} of {MAX_COMPARE_PROPERTIES} selected
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Features, Pricing & Proximity to Amenities</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setHighlightWinners((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    highlightWinners
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Highlight Best</span>
                </button>

                {selectedProperties.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  aria-label="Close comparison drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Section Focus Tabs */}
            <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-3 overflow-x-auto no-scrollbar shrink-0">
              <div
                role="tablist"
                aria-label="Comparison section focus"
                className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit"
              >
                {(
                  [
                    { id: 'all', label: 'All Specs' },
                    { id: 'pricing', label: 'Pricing' },
                    { id: 'features', label: 'Features' },
                    { id: 'distances', label: 'Amenity Distances' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={sectionFocus === tab.id}
                    onClick={() => setSectionFocus(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      sectionFocus === tab.id
                        ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap hidden md:inline">
                Distances computed from property GPS coordinates
              </span>
            </div>

            {/* Main Scrollable Side-by-Side Matrix */}
            <div className="flex-1 overflow-auto">
              {selectedProperties.length === 0 ? (
                <div className="p-8 sm:p-12 text-center space-y-4 max-w-lg mx-auto">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-[#0F766E] dark:text-teal-400 flex items-center justify-center mx-auto">
                    <Scale className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Select up to 3 properties to compare
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Pick listings from the Hunter map, list view, or choose directly below to compare monthly rent, utilities, verified features, and distances to transit, shopping, campuses, and hospitals.
                    </p>
                  </div>

                  {candidateProperties.length > 0 && (
                    <div className="pt-2 space-y-2 text-left">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Quick-add available properties
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {candidateProperties.slice(0, 4).map((candidate) => (
                          <button
                            key={candidate.id}
                            type="button"
                            onClick={() => onAddProperty(candidate)}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500 bg-slate-50 dark:bg-[#172033] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block truncate">
                                {candidate.title}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate tabular-nums">
                                {candidate.neighborhood} · KSh{' '}
                                {candidate.rentMonthly.toLocaleString()}
                              </span>
                            </div>
                            <Plus className="w-4 h-4 text-[#0F766E] dark:text-teal-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="min-w-[720px]">
                  <table className="w-full border-collapse text-left text-xs">
                    {/* STICKY PROPERTY COLUMNS HEADER */}
                    <thead className="sticky top-0 z-20 bg-white dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800 shadow-2xs">
                      <tr>
                        <th className="w-48 sm:w-56 p-4 align-bottom sticky left-0 z-30 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                            Specification
                          </span>
                          <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500 block mt-0.5">
                            {comparison.summaries.length === 1
                              ? 'Add 1–2 more units to compare'
                              : `${comparison.summaries.length} properties side-by-side`}
                          </span>
                        </th>

                        {comparison.summaries.map(({ property }) => (
                          <th
                            key={property.id}
                            className="w-1/3 min-w-[210px] p-3.5 align-top border-r border-slate-100 dark:border-slate-800/70 last:border-r-0 font-normal"
                          >
                            <div className="space-y-2.5">
                              {/* Property Thumbnail */}
                              <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                                <img
                                  src={property.images[0]}
                                  alt={property.title}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.src =
                                      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=500&q=80';
                                  }}
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => onRemoveProperty(property.id)}
                                  className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-rose-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                                  title="Remove from comparison"
                                  aria-label={`Remove ${property.title}`}
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Title, Address, Verification */}
                              <div className="space-y-0.5">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-1">
                                    {property.title}
                                  </h3>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="truncate">
                                    {property.neighborhood}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="shrink-0">
                                    {property.unitNumber}
                                  </span>
                                  {property.isVerified && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                                        <ShieldCheck className="w-3 h-3" />
                                        <span>Verified</span>
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Quick Actions */}
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onBookViewing(property);
                                  }}
                                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer text-center"
                                >
                                  Book Tour
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onViewDetails(property);
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Details</span>
                                </button>
                              </div>
                            </div>
                          </th>
                        ))}

                        {/* Empty Add-Property Slot Columns */}
                        {Array.from({ length: emptySlotsCount }).map(
                          (_, slotIdx) => (
                            <th
                              key={`slot-header-${slotIdx}`}
                              className="w-1/3 min-w-[200px] p-3.5 align-middle border-r border-slate-100 dark:border-slate-800/70 last:border-r-0 font-normal"
                            >
                              <div className="h-full min-h-[168px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3.5 flex flex-col items-center justify-center text-center gap-2.5">
                                <Plus className="w-5 h-5 text-slate-400" />
                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                  Add Property #{selectedProperties.length + slotIdx + 1}
                                </span>
                                {candidateProperties.length > 0 && (
                                  <select
                                    aria-label={`Select property for slot ${
                                      selectedProperties.length + slotIdx + 1
                                    }`}
                                    defaultValue=""
                                    onChange={(e) => {
                                      const picked = candidateProperties.find(
                                        (p) => p.id === e.target.value
                                      );
                                      if (picked) onAddProperty(picked);
                                      e.target.value = '';
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer"
                                  >
                                    <option value="" disabled>
                                      Choose a listing...
                                    </option>
                                    {candidateProperties.map((cand) => (
                                      <option key={cand.id} value={cand.id}>
                                        {cand.title} · {cand.neighborhood} (KSh{' '}
                                        {cand.rentMonthly.toLocaleString()})
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            </th>
                          )
                        )}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {/* ==================================================
                          SECTION 1: PRICING & MOVE-IN COSTS
                          ================================================== */}
                      {(sectionFocus === 'all' ||
                        sectionFocus === 'pricing') && (
                        <>
                          <tr className="bg-slate-100/80 dark:bg-slate-900/80">
                            <th
                              colSpan={1 + MAX_COMPARE_PROPERTIES}
                              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200"
                            >
                              <span className="inline-flex items-center gap-2">
                                <CreditCard className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                                <span>Pricing & Move-In Costs</span>
                              </span>
                            </th>
                          </tr>

                          {/* Monthly Rent */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Monthly Rent
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.lowestRentId ===
                                s.property.id;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-bold">
                                      KSh {s.property.rentMonthly.toLocaleString()}/mo
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Lowest</span>
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`rent-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Security Deposit */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Refundable Deposit
                            </th>
                            {comparison.summaries.map((s) => (
                              <td
                                key={s.property.id}
                                className="px-4 py-3 tabular-nums text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800/70"
                              >
                                KSh {s.property.deposit.toLocaleString()}
                              </td>
                            ))}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`dep-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Estimated Utilities */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Est. Monthly Utilities
                            </th>
                            {comparison.summaries.map((s) => (
                              <td
                                key={s.property.id}
                                className="px-4 py-3 tabular-nums text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800/70"
                              >
                                KSh {s.property.utilityEst.toLocaleString()}/mo
                              </td>
                            ))}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`util-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Total Monthly Est */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Total Monthly (Rent + Utilities)
                            </th>
                            {comparison.summaries.map((s) => (
                              <td
                                key={s.property.id}
                                className="px-4 py-3 tabular-nums font-semibold text-slate-900 dark:text-slate-100 border-r border-slate-100 dark:border-slate-800/70"
                              >
                                KSh {s.monthlyTotalEst.toLocaleString()}/mo
                              </td>
                            ))}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`totmo-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Move-in Total */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Total Move-In (1st Mo + Deposit)
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.lowestMoveInId ===
                                s.property.id;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>
                                      KSh {s.moveInTotal.toLocaleString()}
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Lowest</span>
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`movein-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Availability */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Availability
                            </th>
                            {comparison.summaries.map(({ property }) => {
                              const isReserved =
                                property.status === 'reserved' ||
                                property.availability_status === 'RESERVED';
                              return (
                                <td
                                  key={property.id}
                                  className="px-4 py-3 border-r border-slate-100 dark:border-slate-800/70"
                                >
                                  <span
                                    className={`font-semibold block ${
                                      isReserved
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {isReserved ? 'Reserved Hold' : 'Vacant Now'}
                                  </span>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {property.availableDate}
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`avail-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>
                        </>
                      )}

                      {/* ==================================================
                          SECTION 2: UNIT SPECS & FEATURES
                          ================================================== */}
                      {(sectionFocus === 'all' ||
                        sectionFocus === 'features') && (
                        <>
                          <tr className="bg-slate-100/80 dark:bg-slate-900/80">
                            <th
                              colSpan={1 + MAX_COMPARE_PROPERTIES}
                              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200"
                            >
                              <span className="inline-flex items-center gap-2">
                                <Building2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                                <span>Unit Specifications & Features</span>
                              </span>
                            </th>
                          </tr>

                          {/* Bedrooms & Bathrooms */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Layout & Rooms
                            </th>
                            {comparison.summaries.map(({ property }) => (
                              <td
                                key={property.id}
                                className="px-4 py-3 tabular-nums text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800/70"
                              >
                                <span className="font-semibold block">
                                  {isCommercialProperty(property)
                                    ? formatListingPrimarySpec(property)
                                    : `${
                                        property.bedrooms === 0
                                          ? 'Studio / Bedsitter'
                                          : `${property.bedrooms} Bedroom${
                                              property.bedrooms > 1 ? 's' : ''
                                            }`
                                      } · ${property.bathrooms} Bath`}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Floor {property.floor} ·{' '}
                                  {property.propertyType || getListingUnitLabel(property)}
                                </span>
                              </td>
                            ))}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`rooms-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Floor Area */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Floor Area
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.largestSqftId ===
                                s.property.id;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>
                                      {s.property.sqft.toLocaleString()} sq ft (~
                                      {s.sqftApproxSqm} m²)
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Largest</span>
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    ~KSh {s.pricePerSqft.toLocaleString()} / sq ft
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`area-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Matched Features Summary Count */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Features Score
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.mostFeaturesId ===
                                s.property.id;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>
                                      {s.matchedAmenityCount} of{' '}
                                      {COMPARISON_FEATURE_KEYS.length} specs
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Most Equipped</span>
                                      </span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`featcount-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Individual Normalized Features */}
                          {COMPARISON_FEATURE_KEYS.map((feat) => (
                            <tr key={feat.key}>
                              <th className="px-4 py-2.5 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                                {feat.label}
                              </th>
                              {comparison.summaries.map((s) => {
                                const hasFeat = Boolean(s.featureMap[feat.key]);
                                return (
                                  <td
                                    key={s.property.id}
                                    className="px-4 py-2.5 border-r border-slate-100 dark:border-slate-800/70"
                                  >
                                    {hasFeat ? (
                                      <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                        <span>Included</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
                                        <Minus className="w-3.5 h-3.5" />
                                        <span>Not listed</span>
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                              {Array.from({ length: emptySlotsCount }).map(
                                (_, i) => (
                                  <td
                                    key={`feat-${feat.key}-empty-${i}`}
                                    className="px-4 py-2.5 text-slate-400"
                                  >
                                    —
                                  </td>
                                )
                              )}
                            </tr>
                          ))}

                          {/* All Listed Property Amenities */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800 align-top">
                              All Building Amenities
                            </th>
                            {comparison.summaries.map(({ property }) => (
                              <td
                                key={property.id}
                                className="px-4 py-3 text-slate-700 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800/70 align-top leading-relaxed"
                              >
                                {property.amenities.join(' · ')}
                              </td>
                            ))}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`allam-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>
                        </>
                      )}

                      {/* ==================================================
                          SECTION 3: DISTANCE FROM NEARBY AMENITIES
                          ================================================== */}
                      {(sectionFocus === 'all' ||
                        sectionFocus === 'distances') && (
                        <>
                          <tr className="bg-slate-100/80 dark:bg-slate-900/80">
                            <th
                              colSpan={1 + MAX_COMPARE_PROPERTIES}
                              className="px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200"
                            >
                              <span className="inline-flex items-center gap-2">
                                <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" />
                                <span>Distance from Nearby Amenities</span>
                              </span>
                            </th>
                          </tr>

                          {/* Transit Hub */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              <span className="inline-flex items-center gap-1.5">
                                <Bus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                                <span>Nearest Transit Hub</span>
                              </span>
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.closestTransitId ===
                                s.property.id;
                              const metric = s.distances.nearestTransit;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold">
                                      {metric.distanceKm.toFixed(1)} km ·{' '}
                                      {metric.travelMins} min{' '}
                                      {metric.travelMode}
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        Closest
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    {metric.landmarkName}
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`transit-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Shopping & Supermarkets */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              <span className="inline-flex items-center gap-1.5">
                                <ShoppingBag className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                                <span>Shopping & Groceries</span>
                              </span>
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.closestShoppingId ===
                                s.property.id;
                              const metric = s.distances.nearestShopping;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold">
                                      {metric.distanceKm.toFixed(1)} km ·{' '}
                                      {metric.travelMins} min{' '}
                                      {metric.travelMode}
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        Closest
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    {metric.landmarkName}
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`shop-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Hospital & Clinics */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              <span className="inline-flex items-center gap-1.5">
                                <HeartPulse className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                                <span>Hospital & Medical Care</span>
                              </span>
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.closestHospitalId ===
                                s.property.id;
                              const metric = s.distances.nearestHospital;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold">
                                      {metric.distanceKm.toFixed(1)} km ·{' '}
                                      {metric.travelMins} min{' '}
                                      {metric.travelMode}
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        Closest
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    {metric.landmarkName}
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`hosp-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* University & Schools */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              <span className="inline-flex items-center gap-1.5">
                                <GraduationCap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                <span>Nearest University / Campus</span>
                              </span>
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.closestCampusId ===
                                s.property.id;
                              const metric = s.distances.nearestCampus;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold">
                                      {metric.distanceKm.toFixed(1)} km ·{' '}
                                      {metric.travelMins} min{' '}
                                      {metric.travelMode}
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        Closest
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    {metric.landmarkName}
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`camp-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Nairobi CBD */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Distance to Nairobi CBD
                            </th>
                            {comparison.summaries.map((s) => {
                              const isBest =
                                comparison.winners.closestCbdId ===
                                s.property.id;
                              const metric = s.distances.cbdDistance;
                              return (
                                <td
                                  key={s.property.id}
                                  className={`px-4 py-3 tabular-nums border-r border-slate-100 dark:border-slate-800/70 ${winnerCellClass(
                                    isBest
                                  )}`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold">
                                      {metric.distanceKm.toFixed(1)} km · ~
                                      {metric.travelMins} min{' '}
                                      {metric.travelMode}
                                    </span>
                                    {highlightWinners && isBest && (
                                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                        Closest
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                    {metric.landmarkName}
                                  </span>
                                </td>
                              );
                            })}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`cbd-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>

                          {/* Assigned Caretaker Proximity */}
                          <tr>
                            <th className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-[#0f172a] border-r border-slate-200/80 dark:border-slate-800">
                              Caretaker On-Site Proximity
                            </th>
                            {comparison.summaries.map(({ property }) => (
                              <td
                                key={property.id}
                                className="px-4 py-3 tabular-nums text-slate-800 dark:text-slate-200 border-r border-slate-100 dark:border-slate-800/70"
                              >
                                <span className="font-semibold block">
                                  {property.caretaker?.distanceMins || 3} mins
                                  away · {property.caretaker?.name || 'On-site'}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Responds in{' '}
                                  {property.caretaker?.responseTime || '3 mins'}{' '}
                                  · ★ {property.caretaker?.rating || '4.9'}
                                </span>
                              </td>
                            ))}
                            {Array.from({ length: emptySlotsCount }).map(
                              (_, i) => (
                                <td
                                  key={`ct-empty-${i}`}
                                  className="px-4 py-3 text-slate-400"
                                >
                                  —
                                </td>
                              )
                            )}
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
