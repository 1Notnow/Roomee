import React, { useMemo } from 'react';
import {
  Wifi,
  UtensilsCrossed,
  Laptop,
  KeyRound,
  Shirt,
  Car,
  Waves,
  Zap,
  Sun,
  Dumbbell,
  Tv,
  PawPrint,
  ShieldCheck,
  Droplets,
  RotateCcw,
} from 'lucide-react';
import { Property } from '../../types/index.ts';

export interface BnbAmenityOption {
  id: string;
  label: string;
  shortLabel?: string;
}

export const BNB_AMENITY_OPTIONS: BnbAmenityOption[] = [
  { id: 'Wi-Fi', label: 'Wi-Fi' },
  { id: 'Kitchen', label: 'Kitchen' },
  { id: 'Dedicated Workspace', label: 'Dedicated Workspace', shortLabel: 'Workspace' },
  { id: 'Self Check-in', label: 'Self Check-in' },
  { id: 'Washer', label: 'Washer' },
  { id: 'Parking', label: 'Parking' },
  { id: 'Swimming Pool', label: 'Swimming Pool', shortLabel: 'Pool' },
  { id: 'Backup Generator', label: 'Backup Generator', shortLabel: 'Generator' },
  { id: 'Balcony', label: 'Balcony' },
  { id: 'Gym', label: 'Gym' },
  { id: 'Smart TV', label: 'Smart TV' },
  { id: 'Pet Friendly', label: 'Pet Friendly' },
  { id: 'Security', label: '24/7 Security', shortLabel: 'Security' },
  { id: 'Hot Shower', label: 'Hot Shower' },
];

export const BNB_AMENITY_NAMES = BNB_AMENITY_OPTIONS.map((a) => a.id);

export function matchesBnbAmenity(property: Property, reqAmenity: string): boolean {
  const rLower = reqAmenity.trim().toLowerCase();
  return property.amenities.some((a) => {
    const aLower = a.toLowerCase();
    if (rLower === 'wi-fi' || rLower === 'wifi') {
      return aLower.includes('wi-fi') || aLower.includes('wifi') || aLower.includes('fiber') || aLower.includes('internet');
    }
    if (rLower === 'kitchen') {
      return aLower.includes('kitchen');
    }
    if (rLower === 'dedicated workspace' || rLower === 'workspace') {
      return aLower.includes('workspace') || aLower.includes('desk') || aLower.includes('study');
    }
    if (rLower === 'self check-in') {
      return aLower.includes('self check-in') || aLower.includes('keyless') || aLower.includes('smart lock');
    }
    if (rLower === 'washer') {
      return aLower.includes('washer') || aLower.includes('laundry') || aLower.includes('w/d');
    }
    if (rLower === 'parking') {
      return aLower.includes('parking') || aLower.includes('garage') || aLower.includes('driveway');
    }
    if (rLower === 'swimming pool') {
      return aLower.includes('pool');
    }
    if (rLower === 'backup generator' || rLower === 'generator') {
      return aLower.includes('generator') || aLower.includes('inverter');
    }
    if (rLower === 'balcony') {
      return aLower.includes('balcony') || aLower.includes('terrace') || aLower.includes('patio');
    }
    if (rLower === 'gym') {
      return aLower.includes('gym') || aLower.includes('fitness');
    }
    if (rLower === 'smart tv') {
      return aLower.includes('smart tv') || aLower.includes('tv');
    }
    if (rLower === 'pet friendly') {
      return aLower.includes('pet');
    }
    if (rLower === 'security') {
      return aLower.includes('security') || aLower.includes('guard') || aLower.includes('gate') || aLower.includes('cctv');
    }
    if (rLower === 'hot shower') {
      return aLower.includes('hot shower') || aLower.includes('heated shower');
    }
    return aLower.includes(rLower);
  });
}

function renderAmenityIcon(amenityId: string, isSelected: boolean) {
  const cls = `w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-[#0F766E] dark:text-teal-400'}`;
  switch (amenityId) {
    case 'Wi-Fi':
      return <Wifi className={cls} />;
    case 'Kitchen':
      return <UtensilsCrossed className={cls} />;
    case 'Dedicated Workspace':
      return <Laptop className={cls} />;
    case 'Self Check-in':
      return <KeyRound className={cls} />;
    case 'Washer':
      return <Shirt className={cls} />;
    case 'Parking':
      return <Car className={cls} />;
    case 'Swimming Pool':
      return <Waves className={cls} />;
    case 'Backup Generator':
      return <Zap className={cls} />;
    case 'Balcony':
      return <Sun className={cls} />;
    case 'Gym':
      return <Dumbbell className={cls} />;
    case 'Smart TV':
      return <Tv className={cls} />;
    case 'Pet Friendly':
      return <PawPrint className={cls} />;
    case 'Security':
      return <ShieldCheck className={cls} />;
    case 'Hot Shower':
      return <Droplets className={cls} />;
    default:
      return <ShieldCheck className={cls} />;
  }
}

interface BnbAmenitiesFilterProps {
  selectedAmenities: string[];
  onChange: (nextAmenities: string[]) => void;
  bnbProperties: Property[];
  compact?: boolean;
}

export const BnbAmenitiesFilter: React.FC<BnbAmenitiesFilterProps> = ({
  selectedAmenities,
  onChange,
  bnbProperties,
  compact = false,
}) => {
  const amenityCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const option of BNB_AMENITY_OPTIONS) {
      counts[option.id] = bnbProperties.filter((p) => matchesBnbAmenity(p, option.id)).length;
    }
    return counts;
  }, [bnbProperties]);

  const toggleAmenity = (amenityId: string) => {
    if (selectedAmenities.includes(amenityId)) {
      onChange(selectedAmenities.filter((a) => a !== amenityId));
    } else {
      onChange([...selectedAmenities, amenityId]);
    }
  };

  const visibleOptions = compact ? BNB_AMENITY_OPTIONS.slice(0, 10) : BNB_AMENITY_OPTIONS;

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
            BNB Amenities
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {selectedAmenities.length === 0
              ? 'Filter stays by essentials, kitchen & workspace'
              : `${selectedAmenities.length} ${selectedAmenities.length === 1 ? 'amenity' : 'amenities'} selected`}
          </span>
        </div>

        {selectedAmenities.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visibleOptions.map((option) => {
          const isSelected = selectedAmenities.includes(option.id);
          const count = amenityCounts[option.id] ?? 0;

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => toggleAmenity(option.id)}
              aria-pressed={isSelected}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                isSelected
                  ? 'bg-[#0F766E] border-[#0F766E] text-white shadow-xs'
                  : count === 0
                  ? 'bg-slate-50/70 dark:bg-[#0B1220]/50 border-slate-200/80 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-slate-300'
                  : 'bg-slate-50 dark:bg-[#0B1220] hover:bg-teal-50/70 dark:hover:bg-teal-950/40 border-slate-200 dark:border-slate-700 hover:border-teal-400 text-slate-800 dark:text-slate-200'
              }`}
            >
              {renderAmenityIcon(option.id, isSelected)}
              <span>{option.label}</span>
              <span
                className={`text-[11px] font-medium ${
                  isSelected
                    ? 'text-teal-100'
                    : count === 0
                    ? 'text-slate-400 dark:text-slate-600'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                ({count})
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
