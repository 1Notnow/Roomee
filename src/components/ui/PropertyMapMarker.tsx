import React from 'react';
import { Property } from '../../types/index.ts';

interface PropertyMapMarkerProps {
  property: Property;
  isSelected?: boolean;
  onClick: (property: Property) => void;
  className?: string;
}

export const PropertyMapMarker: React.FC<PropertyMapMarkerProps> = ({
  property,
  isSelected = false,
  onClick,
  className = '',
}) => {
  const formattedPrice = property.rentMonthly >= 1000
    ? `${Math.round(property.rentMonthly / 1000)}k`
    : `${property.rentMonthly}`;

  const isReserved = property.status === 'reserved' || property.availability_status === 'RESERVED';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(property);
      }}
      className={`relative group inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full font-mono text-xs font-bold transition-all duration-200 cursor-pointer shadow-lg select-none backdrop-blur-md
        ${
          isSelected
            ? 'bg-[#0F766E] text-white ring-4 ring-teal-400/35 border border-teal-300/60 scale-110 z-30 shadow-teal-950/45'
            : isReserved
            ? 'bg-slate-800/90 text-slate-300 border border-white/10 opacity-85'
            : 'bg-white/90 dark:bg-[#101B2D]/88 text-slate-900 dark:text-slate-100 hover:bg-teal-50 dark:hover:bg-[#14233A] border border-slate-200/90 dark:border-white/15 hover:scale-105'
        } ${className}`}
      aria-label={`Property ${property.title}, KSh ${property.rentMonthly} per month`}
    >
      {property.instantTourAvailable && !isReserved && (
        <span className="inline-flex h-2 w-2 rounded-full bg-teal-400 ring-2 ring-teal-400/30 shrink-0" />
      )}
      <span className="tracking-tight tabular-nums">KSh {formattedPrice}</span>

      {/* Downward triangle pointer */}
      <span
        className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 transform ${
          isSelected
            ? 'bg-[#0F766E]'
            : isReserved
            ? 'bg-slate-800/90'
            : 'bg-white/90 dark:bg-[#101B2D]/88'
        }`}
      />
    </button>
  );
};
