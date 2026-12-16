import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';

export const BNB_SLIDER_MIN = 0;
export const BNB_SLIDER_MAX = 25000;
export const BNB_SLIDER_STEP = 500;
export const BNB_UNLIMITED_MAX = 200000;

export const BNB_NIGHTLY_PRESETS: Array<{
  label: string;
  min: number;
  max: number;
}> = [
  { label: 'Any', min: 0, max: BNB_UNLIMITED_MAX },
  { label: 'Under 5K', min: 0, max: 5000 },
  { label: '5K – 8K', min: 5000, max: 8000 },
  { label: '8K – 12K', min: 8000, max: 12000 },
  { label: '12K – 20K', min: 12000, max: 20000 },
  { label: '20K+', min: 20000, max: BNB_UNLIMITED_MAX },
];

export function formatBnbBudgetSummary(minPrice: number, maxPrice: number): string {
  const hasMin = minPrice > 0;
  const hasMax = maxPrice < BNB_UNLIMITED_MAX;
  if (!hasMin && !hasMax) return 'Any nightly budget';
  if (hasMin && !hasMax) return `KSh ${minPrice.toLocaleString()}+ /night`;
  if (!hasMin && hasMax) return `Up to KSh ${maxPrice.toLocaleString()} /night`;
  return `KSh ${minPrice.toLocaleString()} – ${maxPrice.toLocaleString()} /night`;
}

interface BnbPriceRangeControlProps {
  minPrice: number;
  maxPrice: number;
  onChange: (minPrice: number, maxPrice: number) => void;
  matchingCount?: number;
  compact?: boolean;
  onReset?: () => void;
}

export const BnbPriceRangeControl: React.FC<BnbPriceRangeControlProps> = ({
  minPrice,
  maxPrice,
  onChange,
  matchingCount,
  compact = false,
  onReset,
}) => {
  const isUnlimitedMax = maxPrice >= BNB_UNLIMITED_MAX;
  const isActive = minPrice > 0 || !isUnlimitedMax;

  const [minText, setMinText] = useState<string>(minPrice > 0 ? String(minPrice) : '');
  const [maxText, setMaxText] = useState<string>(!isUnlimitedMax ? String(maxPrice) : '');

  useEffect(() => {
    setMinText(minPrice > 0 ? String(minPrice) : '');
  }, [minPrice]);

  useEffect(() => {
    setMaxText(!isUnlimitedMax ? String(maxPrice) : '');
  }, [maxPrice, isUnlimitedMax]);

  const sliderMinVal = Math.max(
    BNB_SLIDER_MIN,
    Math.min(BNB_SLIDER_MAX - BNB_SLIDER_STEP, minPrice)
  );
  const sliderMaxVal = isUnlimitedMax
    ? BNB_SLIDER_MAX
    : Math.min(BNB_SLIDER_MAX, Math.max(sliderMinVal + BNB_SLIDER_STEP, maxPrice));

  const minPercent = (sliderMinVal / BNB_SLIDER_MAX) * 100;
  const maxPercent = (sliderMaxVal / BNB_SLIDER_MAX) * 100;

  const handleMinSlider = (rawVal: number) => {
    const cap = isUnlimitedMax ? BNB_SLIDER_MAX - BNB_SLIDER_STEP : Math.max(BNB_SLIDER_MIN, sliderMaxVal - BNB_SLIDER_STEP);
    const nextMin = Math.min(cap, Math.max(BNB_SLIDER_MIN, rawVal));
    onChange(nextMin, maxPrice);
  };

  const handleMaxSlider = (rawVal: number) => {
    const floor = Math.min(BNB_SLIDER_MAX, sliderMinVal + BNB_SLIDER_STEP);
    const clamped = Math.max(floor, Math.min(BNB_SLIDER_MAX, rawVal));
    const nextMax = clamped >= BNB_SLIDER_MAX ? BNB_UNLIMITED_MAX : clamped;
    onChange(minPrice, nextMax);
  };

  const handleMinInputChange = (val: string) => {
    setMinText(val);
    if (!val.trim()) {
      onChange(0, maxPrice);
      return;
    }
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed)) return;
    const bounded = Math.max(0, parsed);
    if (isUnlimitedMax || bounded <= maxPrice) {
      onChange(bounded, maxPrice);
    }
  };

  const commitMinInput = () => {
    if (!minText.trim()) {
      onChange(0, maxPrice);
      return;
    }
    const parsed = Math.max(0, parseInt(minText, 10) || 0);
    const clamped = !isUnlimitedMax && parsed > maxPrice ? maxPrice : parsed;
    setMinText(clamped > 0 ? String(clamped) : '');
    onChange(clamped, maxPrice);
  };

  const handleMaxInputChange = (val: string) => {
    setMaxText(val);
    if (!val.trim()) {
      onChange(minPrice, BNB_UNLIMITED_MAX);
      return;
    }
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed)) return;
    if (parsed >= minPrice) {
      const nextMax = parsed >= BNB_UNLIMITED_MAX ? BNB_UNLIMITED_MAX : parsed;
      onChange(minPrice, nextMax);
    }
  };

  const commitMaxInput = () => {
    if (!maxText.trim()) {
      onChange(minPrice, BNB_UNLIMITED_MAX);
      return;
    }
    const parsed = Math.max(0, parseInt(maxText, 10) || 0);
    if (parsed === 0 || parsed >= BNB_UNLIMITED_MAX) {
      setMaxText('');
      onChange(minPrice, BNB_UNLIMITED_MAX);
      return;
    }
    const clamped = Math.max(minPrice, parsed);
    setMaxText(String(clamped));
    onChange(minPrice, clamped);
  };

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
            Nightly Budget Range
          </span>
          <span className="text-xs font-bold text-[#0F766E] dark:text-teal-300 tabular-nums">
            {formatBnbBudgetSummary(minPrice, maxPrice)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {typeof matchingCount === 'number' && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {matchingCount} {matchingCount === 1 ? 'stay' : 'stays'}
            </span>
          )}
          {isActive && (
            <button
              type="button"
              onClick={() => {
                onChange(0, BNB_UNLIMITED_MAX);
                onReset?.();
              }}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Dual-Thumb Nightly Price Range Slider */}
      <div className="space-y-1.5 pt-1">
        <div className="relative h-6 flex items-center select-none">
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 relative overflow-hidden">
            <div
              className="absolute top-0 bottom-0 rounded-full bg-[#0F766E] dark:bg-teal-400"
              style={{
                left: `${Math.max(0, Math.min(100, minPercent))}%`,
                right: `${Math.max(0, Math.min(100, 100 - maxPercent))}%`,
              }}
            />
          </div>

          <input
            type="range"
            aria-label="Minimum nightly price slider"
            min={BNB_SLIDER_MIN}
            max={BNB_SLIDER_MAX}
            step={BNB_SLIDER_STEP}
            value={sliderMinVal}
            onChange={(e) => handleMinSlider(parseInt(e.target.value, 10))}
            className="absolute inset-0 w-full h-full appearance-none bg-transparent pointer-events-none cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#0F766E] [&::-webkit-slider-thumb]:shadow-md [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#0F766E] [&::-moz-range-thumb]:shadow-md"
          />

          <input
            type="range"
            aria-label="Maximum nightly price slider"
            min={BNB_SLIDER_MIN}
            max={BNB_SLIDER_MAX}
            step={BNB_SLIDER_STEP}
            value={sliderMaxVal}
            onChange={(e) => handleMaxSlider(parseInt(e.target.value, 10))}
            className="absolute inset-0 w-full h-full appearance-none bg-transparent pointer-events-none cursor-pointer [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#0F766E] [&::-webkit-slider-thumb]:shadow-md [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#0F766E] [&::-moz-range-thumb]:shadow-md"
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>KSh 0</span>
          <span>12,500</span>
          <span>25,000+ /night</span>
        </div>
      </div>

      {/* Min / Max Numeric Filter Inputs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Min /night (KSh)
          </label>
          <input
            type="number"
            aria-label="Minimum nightly price (KSh)"
            min={0}
            step={500}
            value={minText}
            onChange={(e) => handleMinInputChange(e.target.value)}
            onBlur={commitMinInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitMinInput();
            }}
            placeholder="0"
            className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F766E] dark:focus:border-teal-400"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Max /night (KSh)
          </label>
          <input
            type="number"
            aria-label="Maximum nightly price (KSh)"
            min={0}
            step={500}
            value={maxText}
            onChange={(e) => handleMaxInputChange(e.target.value)}
            onBlur={commitMaxInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitMaxInput();
            }}
            placeholder="Any (25,000+)"
            className="w-full px-3 py-2 bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums placeholder:text-slate-400 focus:outline-hidden focus:border-[#0F766E] dark:focus:border-teal-400"
          />
        </div>
      </div>

      {/* Quick Nightly Presets */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
        {BNB_NIGHTLY_PRESETS.map((preset) => {
          const isSelected = minPrice === preset.min && maxPrice === preset.max;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.min, preset.max)}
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
    </div>
  );
};
