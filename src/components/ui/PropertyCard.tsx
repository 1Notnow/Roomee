import React, { useEffect, useState } from 'react';
import { Property } from '../../types/index.ts';
import { useTheme } from '../../context/ThemeContext.tsx';
import { VacancyBadge } from './VacancyBadge.tsx';
import { VerifiedBadge } from './VerifiedBadge.tsx';
import { Heart, Zap, BedDouble, Bath, MapPin, Megaphone, Building2 } from 'lucide-react';
import { PromotionsDb } from '../../data/promotionsDb.ts';

interface PropertyCardProps {
  property: Property;
  onSelect: (property: Property) => void;
  onInstantTour?: (property: Property) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (propertyId: string) => void;
  className?: string;
  horizontal?: boolean;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  onSelect,
  onInstantTour,
  isFavorite = false,
  onToggleFavorite,
  className = '',
  horizontal = false,
}) => {
  const { isDark } = useTheme();
  const [, setPromoTick] = useState(0);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    return PromotionsDb.subscribe(() => setPromoTick((t) => t + 1));
  }, []);

  const activeCampaign = PromotionsDb.getActiveCampaignForProperty(property.id);
  const isSponsored = PromotionsDb.hasSyncedBackend()
    ? Boolean(activeCampaign)
    : Boolean(activeCampaign || property.isSponsored);
  const sponsoredBadgeLabel = activeCampaign?.badgeLabel || 'Sponsored';

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleFavorite) {
      onToggleFavorite(property.id);
    }
  };

  const handleInstantTourClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onInstantTour) {
      onInstantTour(property);
    } else {
      onSelect(property);
    }
  };

  const isReserved = property.status === 'reserved' || property.availability_status === 'RESERVED';
  const imageSrc = property.images?.[0];

  return (
    <div
      onClick={() => onSelect(property)}
      className={`group relative rounded-2xl overflow-hidden backdrop-blur-md transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out md:hover:-translate-y-0.5 cursor-pointer border ${
        isSponsored
          ? isDark
            ? 'bg-[#101B2D]/82 border-teal-400/45 hover:border-teal-300/70 shadow-[0_10px_32px_rgba(15,118,110,0.2)]'
            : 'bg-white/88 border-teal-500/45 hover:border-teal-600/70 shadow-[0_8px_28px_rgba(15,118,110,0.12)]'
          : isDark
          ? 'bg-[#101B2D]/78 border-white/12 hover:border-white/25 shadow-[0_10px_30px_rgba(2,6,23,0.42)]'
          : 'bg-white/84 border-slate-200/80 hover:border-teal-500/35 shadow-[0_6px_24px_rgba(15,23,42,0.06)]'
      } ${horizontal ? 'flex flex-row gap-3 p-3' : 'flex flex-col'} ${className}`}
    >
      {/* Property Image Container */}
      <div
        className={`relative overflow-hidden ${
          horizontal ? 'w-28 h-28 sm:w-32 sm:h-32 rounded-xl shrink-0' : 'w-full h-48 sm:h-52 rounded-t-2xl'
        } bg-slate-200 dark:bg-slate-800`}
      >
        {imageSrc && !imgError ? (
          <img
            src={imageSrc}
            alt={property.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-teal-900/80 via-slate-900 to-[#0B1220] flex flex-col items-center justify-center text-teal-300/80 gap-1.5">
            <Building2 className="w-7 h-7" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {property.neighborhood || 'Roomee'}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-transparent" />

        {/* Favorite Button */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className="absolute top-2.5 right-2.5 p-2 rounded-full bg-slate-950/55 hover:bg-slate-950/75 backdrop-blur-md border border-white/15 text-white transition-transform active:scale-90 cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : 'text-white'}`}
            />
          </button>
        )}

        {/* Instant Tour Ribbon */}
        {property.instantTourAvailable && !isReserved && (
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0F766E]/90 backdrop-blur-md border border-white/20 text-white text-[10px] font-bold tracking-wide uppercase shadow-sm">
            <Zap className="w-3 h-3 fill-white" />
            <span>View Now</span>
          </div>
        )}

        {/* Sponsored / Featured Promotion Disclosure */}
        {isSponsored && (
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/95 backdrop-blur-sm text-slate-950 text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
            <Megaphone className="w-2.5 h-2.5" />
            <span>{sponsoredBadgeLabel}</span>
          </div>
        )}
      </div>

      {/* Property Details Body */}
      <div className={`flex flex-col justify-between min-w-0 ${horizontal ? 'flex-1 py-0.5' : 'p-3.5 space-y-2.5'}`}>
        <div>
          {/* Top Row: Vacancy Status & Verification */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <VacancyBadge
              status={property.availability_status || property.status}
              freshness={property.freshness_category || 'LIVE'}
            />
            {property.isVerified && <VerifiedBadge />}
          </div>

          {/* Title & Unit */}
          <h3
            className={`font-bold text-sm sm:text-base leading-tight truncate ${
              isDark ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            {property.title} {property.unitNumber ? `· Unit ${property.unitNumber}` : ''}
          </h3>

          {/* Location */}
          <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
            <MapPin className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
            <span className="truncate">{property.neighborhood || property.address}</span>
            {property.distanceMins && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{property.distanceMins} min away</span>
              </>
            )}
          </div>

          {/* Beds / Baths */}
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 mt-2 font-medium">
            <div className="flex items-center gap-1">
              <BedDouble className="w-3.5 h-3.5 text-slate-400" />
              <span>{property.bedrooms} Bed{property.bedrooms !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex items-center gap-1">
              <Bath className="w-3.5 h-3.5 text-slate-400" />
              <span>{property.bathrooms} Bath{property.bathrooms !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>

        {/* Footer: Price & View Now CTA */}
        <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 dark:border-white/10 mt-2 gap-2">
          <div className="min-w-0">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider block font-semibold">
              Rent
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-base sm:text-lg font-bold tabular-nums text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
                KSh {property.rentMonthly.toLocaleString()}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">/mo</span>
            </div>
          </div>

          {property.instantTourAvailable && !isReserved ? (
            <button
              type="button"
              onClick={handleInstantTourClick}
              className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-bold flex items-center gap-1.5 transition-transform active:scale-95 shadow-sm shadow-teal-900/15 cursor-pointer min-h-[38px] whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5 fill-white" />
              <span>View Now</span>
            </button>
          ) : isReserved ? (
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100/90 dark:bg-white/10 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
              Reserved
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(property)}
              className="px-3 py-1.5 rounded-xl border border-slate-300/80 dark:border-white/15 bg-white/75 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-white/10 transition-colors cursor-pointer min-h-[38px] whitespace-nowrap shrink-0"
            >
              Details
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
