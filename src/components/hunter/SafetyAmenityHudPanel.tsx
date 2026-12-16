import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HeartPulse,
  Loader2,
  MapPin,
  Shield,
  ShieldCheck,
  ShoppingCart,
  X,
} from 'lucide-react';
import {
  GroundingSourceLink,
  SAFETY_AMENITY_CATEGORIES,
  SAFETY_AMENITY_META,
  SafetyAmenityCategory,
  SafetyAmenityPin,
  SafetyAmenityVisibility,
  SafetyEssentialsInsightSummary,
} from '../../types/safetyAmenities.ts';
import { formatDistanceKm } from '../../utils/safetyAmenities.ts';

interface SafetyAmenityHudPanelProps {
  variant: 'desktop' | 'mobile' | 'embedded';
  isLayerEnabled: boolean;
  onToggleLayer: () => void;
  visibility: SafetyAmenityVisibility;
  onToggleCategory: (category: SafetyAmenityCategory) => void;
  onSetAllVisibility: (enabled: boolean) => void;
  insight: SafetyEssentialsInsightSummary;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onFocusPin: (pin: SafetyAmenityPin) => void;
  isLoading: boolean;
  attribution: string | null;
  groundingSummary?: string | null;
  groundingLinks?: GroundingSourceLink[];
  onCloseMobile?: () => void;
}

export function renderCategoryIcon(
  category: SafetyAmenityCategory,
  className = 'w-3.5 h-3.5'
) {
  if (category === 'police') return <Shield className={className} />;
  if (category === 'hospital') return <HeartPulse className={className} />;
  return <ShoppingCart className={className} />;
}

export const SafetyAmenityHudPanel: React.FC<SafetyAmenityHudPanelProps> = ({
  variant,
  isLayerEnabled,
  onToggleLayer,
  visibility,
  onToggleCategory,
  onSetAllVisibility,
  insight,
  isExpanded,
  onToggleExpand,
  onFocusPin,
  isLoading,
  attribution,
  groundingSummary,
  groundingLinks = [],
  onCloseMobile,
}) => {
  const activeCategoryCount = SAFETY_AMENITY_CATEGORIES.filter(
    (cat) => visibility[cat]
  ).length;
  const totalVisiblePins = SAFETY_AMENITY_CATEGORIES.reduce(
    (sum, cat) => sum + (visibility[cat] ? insight.countsByCategory[cat] : 0),
    0
  );

  const isEmbedded = variant === 'embedded';
  const showBody = variant === 'mobile' || isEmbedded ? true : isLayerEnabled;
  const showNearestList = variant === 'mobile' || isEmbedded || isExpanded;

  const wrapperClass = isEmbedded
    ? 'space-y-2.5'
    : `pointer-events-auto bg-white/92 dark:bg-[#0F172A]/92 backdrop-blur-xl rounded-2xl border border-slate-200/85 dark:border-white/12 shadow-xl overflow-hidden transition-colors ${
        variant === 'mobile' ? 'w-full max-w-[320px]' : ''
      }`;

  return (
    <div className={wrapperClass}>
      {/* Header */}
      <div
        className={`${
          isEmbedded ? 'pb-2 border-b border-slate-200/70 dark:border-white/10' : 'px-3 py-2.5'
        } flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck
            className={`w-4 h-4 shrink-0 ${
              isLayerEnabled
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <div className="min-w-0">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate block">
              Safety &amp; Essentials
            </span>
            {isLayerEnabled && insight.readinessScore > 0 && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums block truncate">
                Readiness {insight.readinessScore}/100 · {insight.readinessLabel}
              </span>
            )}
          </div>
          {isLoading && (
            <Loader2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 animate-spin shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleLayer}
            className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              isLayerEnabled
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {isLayerEnabled ? 'On' : 'Off'}
          </button>

          {variant === 'desktop' && isLayerEnabled && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={
                isExpanded
                  ? 'Collapse safety insights'
                  : 'Expand safety insights'
              }
              title={
                isExpanded ? 'Hide nearest insights' : 'Show nearest insights'
              }
            >
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          )}

          {(variant === 'mobile' || isEmbedded) && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close safety panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Buttons & Nearest List */}
      {showBody && (
        <div
          className={
            isEmbedded
              ? 'space-y-2.5'
              : 'px-3 pb-3 pt-2 border-t border-slate-100 dark:border-white/10 space-y-2.5'
          }
        >
          {!isLayerEnabled ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Safety and essentials pins are hidden. Turn the layer <strong>On</strong> to view nearby police stations, hospitals, and supermarkets.
            </p>
          ) : (
            <>
              <div
                className="grid grid-cols-3 gap-1.5"
                role="group"
                aria-label="Filter safety and essential amenity pins"
              >
                {SAFETY_AMENITY_CATEGORIES.map((category) => {
                  const meta = SAFETY_AMENITY_META[category];
                  const active = visibility[category];
                  const count = insight.countsByCategory[category];

                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => onToggleCategory(category)}
                      aria-pressed={active}
                      className={`min-h-[36px] flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? `${meta.activeChipClass} shadow-2xs`
                          : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 opacity-75'
                      }`}
                      title={`${active ? 'Hide' : 'Show'} ${meta.label} (${count} nearby)`}
                    >
                      {renderCategoryIcon(category, 'w-3.5 h-3.5 shrink-0')}
                      <span className="truncate">{meta.label}</span>
                      <span
                        className={`text-[10px] font-bold tabular-nums px-1 rounded ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick All / Clear & Status Row */}
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="truncate tabular-nums">
                  {totalVisiblePins} visible {totalVisiblePins === 1 ? 'pin' : 'pins'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onSetAllVisibility(activeCategoryCount < 3)
                  }
                  className="text-[11px] font-semibold text-[#0F766E] dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer shrink-0"
                >
                  {activeCategoryCount < 3 ? 'Show all 3' : 'Clear pins'}
                </button>
              </div>

              {/* Nearest Safety & Essentials Insights */}
              {showNearestList && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400 shrink-0" />
                      <span className="truncate">
                        Nearest to {insight.referenceLabel}
                      </span>
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200/70 dark:divide-white/10 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/50 overflow-hidden">
                    {SAFETY_AMENITY_CATEGORIES.map((category) => {
                      const meta = SAFETY_AMENITY_META[category];
                      const nearest = insight.nearestByCategory[category];
                      const pin = nearest.pin;

                      if (!pin) {
                        return (
                          <div
                            key={category}
                            className="flex items-center justify-between px-2.5 py-2 text-[11px] text-slate-400"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {renderCategoryIcon(category, 'w-3.5 h-3.5')}
                              <span>{meta.singularLabel}</span>
                            </span>
                            <span>{isLoading ? 'Locating...' : 'None in radius'}</span>
                          </div>
                        );
                      }

                      const etaLabel =
                        nearest.distanceKm !== null && nearest.distanceKm <= 1.2
                          ? `${nearest.walkMins}m walk`
                          : `${nearest.driveMins}m drive`;

                      return (
                        <button
                          key={category}
                          type="button"
                          onClick={() => onFocusPin(pin)}
                          className="w-full min-h-[44px] flex items-center justify-between gap-2 px-2.5 py-2 hover:bg-teal-50/70 dark:hover:bg-teal-950/35 text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0 shadow-2xs"
                              style={{ backgroundColor: meta.hex }}
                            >
                              {renderCategoryIcon(category, 'w-3 h-3')}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#0F766E] dark:group-hover:text-teal-300">
                                {pin.name}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {meta.singularLabel}
                                {pin.address ? ` · ${pin.address.split(',')[0]}` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <div className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                              {nearest.distanceKm !== null
                                ? formatDistanceKm(nearest.distanceKm)
                                : '—'}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              {etaLabel}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {groundingSummary && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                      {groundingSummary}
                    </p>
                  )}

                  {groundingLinks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {groundingLinks.slice(0, 3).map((link, idx) => (
                        <a
                          key={`${link.uri}_${idx}`}
                          href={link.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-[#0F766E] dark:text-teal-300 hover:underline max-w-full truncate"
                        >
                          <span className="truncate">{link.title}</span>
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}

                  {attribution && (
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 flex items-center justify-between pt-0.5">
                      <span>{attribution}</span>
                      <span>Tap pin for route</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
